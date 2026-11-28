const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const ls = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
    } catch {}
  },
};

let ws;
let session = null; // { code, name, pid }
let me = null;
let players = [];
let leader = null;
let games = [];
let current = null;
let frameReady = false;
let queue = [];
let retry = 0;
let wakeLock = null;

function wsSend(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onopen = () => {
    retry = 0;
    $('banner').classList.add('hidden');
    wsSend({ t: 'join', ...session });
  };
  ws.onclose = () => {
    if (!session) return;
    $('banner').classList.remove('hidden');
    setTimeout(connect, Math.min(1000 * 2 ** retry++, 8000));
  };
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
}

function onMessage(m) {
  switch (m.t) {
    case 'joined':
      me = m.me;
      session.pid = me.pid;
      ls.set(`sp-pid-${m.code}`, me.pid);
      ls.set('sp-name', me.name);
      history.replaceState(null, '', `/join?code=${m.code}`);
      $('joinView').classList.add('hidden');
      $('lobbyView').classList.remove('hidden');
      keepAwake();
      setGame(m.game);
      renderLobby();
      break;
    case 'error':
      if (session?.pid) {
        // Saved player id is stale (room gone); retry as a new player once.
        ls.set(`sp-pid-${session.code}`, null);
        session.pid = null;
        return wsSend({ t: 'join', ...session });
      }
      leave(m.error);
      break;
    case 'players':
      players = m.players;
      leader = m.leader;
      renderLobby();
      toFrame({ type: 'players', players });
      break;
    case 'game':
      setGame(m.id);
      break;
    case 'msg':
      toFrame({ type: 'msg', data: m.data });
      break;
    case 'closed':
      leave('The TV closed this room.');
      break;
  }
}

function leave(error) {
  session = null;
  current = null;
  try {
    ws?.close();
  } catch {}
  $('pad').classList.add('hidden');
  $('lobbyView').classList.add('hidden');
  $('joinView').classList.remove('hidden');
  $('banner').classList.add('hidden');
  $('err').textContent = error || '';
}

function renderLobby() {
  if (!me) return;
  const self = players.find((p) => p.pid === me.pid) || me;
  const isLeader = leader === me.pid;
  $('me').innerHTML = `
    <div class="avatar" style="--c:${self.color}">${isLeader ? '<span class="crown">👑</span>' : ''}${esc(self.name[0].toUpperCase())}</div>
    <div class="grow"><b>${esc(self.name)}</b><div class="muted">${players.filter((p) => p.online).length} in room · ${esc(session?.code || '')}</div></div>
    <button class="btn ghost" id="leaveBtn" style="padding:0.5em 1em">Leave</button>`;
  $('leaveBtn').onclick = () => {
    wsSend({ t: 'leave' });
    ls.set(`sp-pid-${session.code}`, null);
    leave();
  };

  if (isLeader) {
    $('menu').innerHTML =
      `<h2>👑 You pick the game</h2>` +
      games
        .map((g) => `<button class="g" style="--c:${g.color}" data-id="${g.id}"><span class="icon">${g.icon}</span><span><b>${esc(g.name)}</b><small>${esc(g.desc)}</small></span></button>`)
        .join('');
  } else {
    const l = players.find((p) => p.pid === leader);
    $('menu').innerHTML = `<div class="wait muted">Look at the TV <span class="dot">📺</span><br>${l ? `${esc(l.name)} is picking a game…` : 'Waiting for a game…'}</div>`;
  }
}

$('menu').addEventListener('click', (e) => {
  const b = e.target.closest('.g');
  if (b) wsSend({ t: 'pick', id: b.dataset.id });
});

function setGame(id) {
  if (id === current) return;
  current = id;
  frameReady = false;
  queue = [];
  if (id) {
    $('frame').src = `/games/${id}/controller.html`;
    $('pad').classList.remove('hidden');
  } else {
    $('frame').src = 'about:blank';
    $('pad').classList.add('hidden');
  }
}

function toFrame(msg) {
  if (!current) return;
  if (!frameReady) return void queue.push(msg);
  $('frame').contentWindow.postMessage({ party: true, ...msg }, '*');
}

window.addEventListener('message', (e) => {
  if (e.source !== $('frame').contentWindow || !e.data?.party) return;
  const m = e.data;
  if (m.type === 'ready') {
    frameReady = true;
    const self = players.find((p) => p.pid === me.pid) || me;
    $('frame').contentWindow.postMessage({ party: true, type: 'init', me: self, players }, '*');
    queue.splice(0).forEach(toFrame);
  } else if (m.type === 'input') {
    wsSend({ t: 'input', data: m.data });
  } else if (m.type === 'end' && leader === me.pid) {
    wsSend({ t: 'pick', id: null });
  }
});

async function keepAwake() {
  try {
    wakeLock = await navigator.wakeLock?.request('screen');
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session) keepAwake();
});

$('joinForm').onsubmit = (e) => {
  e.preventDefault();
  const code = $('code').value.trim().toUpperCase();
  const name = $('name').value.trim();
  if (code.length !== 6) return void ($('err').textContent = 'The code has 6 characters.');
  $('err').textContent = '';
  session = { code, name, pid: ls.get(`sp-pid-${code}`) };
  connect();
};

const urlCode = new URLSearchParams(location.search).get('code');
if (urlCode) $('code').value = urlCode.toUpperCase();
$('name').value = ls.get('sp-name') || '';
fetch('/games/games.json')
  .then((r) => r.json())
  .then((list) => {
    games = list;
    renderLobby();
  });
// Rejoin automatically after a page refresh.
if (urlCode && ls.get(`sp-pid-${urlCode.toUpperCase()}`) && $('name').value) $('joinForm').requestSubmit();
else if (urlCode) $('name').focus();
