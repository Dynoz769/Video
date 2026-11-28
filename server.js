const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 8;
const HOST_GRACE_MS = 60_000;
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 1000;
const MSG_PER_SEC = 60; // joystick sends ~20/s, button mashing ~15/s
const COLORS = ['#ff5a5f', '#ffb400', '#00c2a8', '#3d8bfd', '#b45cff', '#ff7ac6', '#7ed957', '#ff8c42'];
const LANGS = ['en', 'ms'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GAMES = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'games', 'games.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
};

/** code -> { code, hostKey, host, players: Map<pid, player>, game, leader, hostGoneTimer } */
const rooms = new Map();

function newCode() {
  let code;
  do {
    code = Array.from(crypto.randomBytes(6), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
  } while (rooms.has(code));
  return code;
}

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal) return a.address;
  }
  return null;
}

function send(ws, msg) {
  if (ws && ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function publicPlayer(p) {
  return { pid: p.pid, name: p.name, color: p.color, online: !!p.ws, leader: false };
}

function roster(room) {
  return [...room.players.values()].map((p) => ({ ...publicPlayer(p), leader: p.pid === room.leader }));
}

function syncRoster(room) {
  const players = roster(room);
  send(room.host, { t: 'players', players });
  for (const p of room.players.values()) send(p.ws, { t: 'players', players, leader: room.leader });
}

function pickLeader(room) {
  const online = [...room.players.values()].filter((p) => p.ws);
  if (!online.some((p) => p.pid === room.leader)) room.leader = online[0]?.pid || null;
}

function closeRoom(room) {
  for (const p of room.players.values()) {
    send(p.ws, { t: 'closed' });
    p.ws?.close();
  }
  rooms.delete(room.code);
}

function handle(ws, msg) {
  const room = ws.room;
  switch (msg.t) {
    case 'host': {
      // Reclaim an existing room after a reconnect, otherwise create one.
      let r = msg.code && rooms.get(msg.code);
      if (!r || r.hostKey !== msg.key) {
        if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'error', error: 'busy' });
        r = { code: newCode(), hostKey: crypto.randomUUID(), players: new Map(), game: null, leader: null, lang: 'en' };
        rooms.set(r.code, r);
      }
      clearTimeout(r.hostGoneTimer);
      if (LANGS.includes(msg.lang)) r.lang = msg.lang;
      if (r.host && r.host !== ws) r.host.close();
      r.host = ws;
      ws.room = r;
      ws.role = 'host';
      send(ws, { t: 'room', code: r.code, key: r.hostKey, game: r.game, lan: lanAddress(), port: PORT });
      syncRoster(r);
      return;
    }
    case 'join': {
      const r = rooms.get(String(msg.code || '').toUpperCase());
      if (!r) return send(ws, { t: 'error', error: 'not_found' });
      let p = msg.pid && r.players.get(msg.pid);
      if (!p) {
        if (r.players.size >= MAX_PLAYERS) return send(ws, { t: 'error', error: 'full' });
        const name = String(msg.name || '').trim().slice(0, 12) || `Player ${r.players.size + 1}`;
        const used = new Set([...r.players.values()].map((x) => x.color));
        p = { pid: crypto.randomUUID(), name, color: COLORS.find((c) => !used.has(c)) || COLORS[0] };
        r.players.set(p.pid, p);
      }
      if (p.ws && p.ws !== ws) p.ws.close();
      p.ws = ws;
      ws.room = r;
      ws.role = 'player';
      ws.pid = p.pid;
      pickLeader(r);
      send(ws, { t: 'joined', code: r.code, me: publicPlayer(p), game: r.game, lang: r.lang });
      send(r.host, { t: 'player_in', pid: p.pid });
      syncRoster(r);
      return;
    }
  }

  if (!room) return;

  if (ws.role === 'host') {
    if (msg.t === 'to') {
      // Host -> one player, or every player when pid is missing.
      const targets = msg.pid ? [room.players.get(msg.pid)] : room.players.values();
      for (const p of targets) send(p?.ws, { t: 'msg', data: msg.data });
    } else if (msg.t === 'game') {
      room.game = GAMES.some((g) => g.id === msg.id) ? msg.id : null;
      for (const p of room.players.values()) send(p.ws, { t: 'game', id: room.game });
    } else if (msg.t === 'lang' && LANGS.includes(msg.lang)) {
      room.lang = msg.lang;
      for (const p of room.players.values()) send(p.ws, { t: 'lang', lang: room.lang });
    } else if (msg.t === 'kick') {
      const p = room.players.get(msg.pid);
      if (p) {
        send(p.ws, { t: 'closed' });
        p.ws?.close();
        room.players.delete(p.pid);
        pickLeader(room);
        syncRoster(room);
      }
    }
    return;
  }

  // Player messages.
  if (msg.t === 'input') {
    send(room.host, { t: 'input', pid: ws.pid, data: msg.data });
  } else if (msg.t === 'pick' && ws.pid === room.leader) {
    // The leader's phone asks the TV to start a game (or return to the menu).
    send(room.host, { t: 'pick', id: msg.id });
  } else if (msg.t === 'leave') {
    room.players.delete(ws.pid);
    send(room.host, { t: 'player_out', pid: ws.pid });
    ws.room = null;
    pickLeader(room);
    syncRoster(room);
  }
}

function onClose(ws) {
  const room = ws.room;
  if (!room) return;
  if (ws.role === 'host' && room.host === ws) {
    room.host = null;
    room.hostGoneTimer = setTimeout(() => closeRoom(room), HOST_GRACE_MS);
  } else if (ws.role === 'player') {
    const p = room.players.get(ws.pid);
    if (p && p.ws === ws) {
      p.ws = null;
      send(room.host, { t: 'player_out', pid: p.pid });
      pickLeader(room);
      syncRoster(room);
    }
  }
}

async function serveHttp(req, res) {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/qr') {
    const svg = await QRCode.toString(url.searchParams.get('text') || '', { type: 'svg', margin: 1 });
    res.writeHead(200, { 'Content-Type': MIME['.svg'], 'Cache-Control': 'max-age=3600' });
    return res.end(svg);
  }
  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
  }
  const routes = { '/': '/index.html', '/tv': '/host.html', '/join': '/play.html' };
  const rel = routes[url.pathname] || decodeURIComponent(url.pathname);
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  serveHttp(req, res).catch(() => {
    res.writeHead(500);
    res.end();
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
wss.on('connection', (ws) => {
  ws.alive = true;
  ws.tokens = MSG_PER_SEC;
  ws.refill = Date.now();
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', (raw) => {
    // Drop messages from a client that floods the server.
    const now = Date.now();
    ws.tokens = Math.min(MSG_PER_SEC, ws.tokens + ((now - ws.refill) / 1000) * MSG_PER_SEC);
    ws.refill = now;
    if (ws.tokens < 1) return;
    ws.tokens--;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (msg && typeof msg.t === 'string') handle(ws, msg);
  });
  ws.on('close', () => onClose(ws));
});

// Drop dead sockets so phones that lost Wi-Fi show as offline.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) ws.terminate();
    else {
      ws.alive = false;
      ws.ping();
    }
  }
}, 10_000).unref();

server.listen(PORT, () => {
  const lan = lanAddress();
  console.log(`Sofa Party running`);
  console.log(`  TV:     http://${lan || 'localhost'}:${PORT}/tv`);
  console.log(`  Phones: http://${lan || 'localhost'}:${PORT}/join`);
});

module.exports = server;
