const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

let ws;
let room = null;
let players = [];
let games = [];
let current = null; // running game id
let frameReady = false;
let queue = [];
let retry = 0;
const CATEGORIES = ['party', 'brain', 'board', 'coop'];

function store(key, val) {
  try {
    val == null ? sessionStorage.removeItem(key) : sessionStorage.setItem(key, val);
  } catch {}
}
function load(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function toast(text) {
  const t = $('toast');
  t.textContent = text;
  t.classList.remove('hidden');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add('hidden'), 2500);
}

function wsSend(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onopen = () => {
    retry = 0;
    $('offline').classList.add('hidden');
    $('offline').textContent = t('reconnecting');
    wsSend({ t: 'host', code: load('sp-code'), key: load('sp-key'), lang: I18N.lang });
  };
  ws.onclose = () => {
    $('offline').classList.remove('hidden');
    setTimeout(connect, Math.min(1000 * 2 ** retry++, 8000));
  };
  ws.onmessage = (e) => onMessage(JSON.parse(e.data));
}

function onMessage(m) {
  switch (m.t) {
    case 'room': {
      if (room && room.code !== m.code) closeGame(false); // old room expired
      room = m;
      store('sp-code', m.code);
      store('sp-key', m.key);
      showRoom();
      break;
    }
    case 'error':
      $('offline').textContent = t(`err_${m.error}`);
      $('offline').classList.remove('hidden');
      break;
    case 'players':
      players = m.players;
      renderRoster();
      toFrame({ type: 'players', players });
      break;
    case 'player_in': {
      const p = players.find((x) => x.pid === m.pid);
      if (p) toast(t('joined_toast', { name: p.name }));
      break;
    }
    case 'input':
      toFrame({ type: 'input', pid: m.pid, data: m.data });
      break;
    case 'pick':
      m.id ? startGame(m.id) : closeGame();
      break;
  }
}

function joinBase() {
  // Phones can't reach "localhost", so swap in the machine's LAN address.
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname);
  return local && room.lan ? `${location.protocol}//${room.lan}:${location.port || room.port}` : location.origin;
}

function showRoom() {
  const base = joinBase();
  const url = `${base}/join?code=${room.code}`;
  $('qr').src = `/qr?text=${encodeURIComponent(url)}`;
  $('joinUrl').textContent = `${base.replace(/^https?:\/\//, '')}/join`;
  $('codeChip').textContent = room.code;
  $('code').innerHTML = `<span>${room.code.slice(0, 3)}</span><span>${room.code.slice(3)}</span>`;
}

function avatar(p) {
  return `<div class="avatar ${p.online ? '' : 'off'}" style="--c:${p.color}">${p.leader ? '<span class="crown">👑</span>' : ''}${esc(p.name[0].toUpperCase())}</div>`;
}

function renderRoster() {
  const online = players.filter((p) => p.online);
  $('playersTitle').textContent = t('players_count', { n: online.length });
  $('roster').innerHTML = players.length
    ? players.map((p) => `<div class="p">${avatar(p)}<small>${esc(p.name)}</small></div>`).join('')
    : `<div class="empty muted">${esc(t('waiting_players'))}</div>`;
  const leader = players.find((p) => p.leader);
  $('catalogHint').textContent = leader ? t('leader_picks', { name: leader.name }) : t('pick_game');
}

function renderGames() {
  const card = (g) => `<button class="game" style="--c:${g.color}" data-id="${g.id}">
        <span class="icon">${g.icon}</span><b>${esc(tr(g.name))}</b><small>${esc(tr(g.desc))}</small>
        <small>${esc(t('player_range', g))}</small></button>`;
  $('games').innerHTML = CATEGORIES.map((c) => {
    const list = games.filter((g) => g.cat === c);
    return list.length ? `<h4>${esc(t(`cat_${c}`))}</h4><div class="grid">${list.map(card).join('')}</div>` : '';
  }).join('');
  $('games').onclick = (e) => {
    const b = e.target.closest('.game');
    if (b) startGame(b.dataset.id);
  };
}

function startGame(id) {
  const g = games.find((x) => x.id === id);
  if (!g) return;
  const online = players.filter((p) => p.online).length;
  if (online < g.min) return toast(t('needs_players', { game: tr(g.name), n: g.min }));
  current = id;
  frameReady = false;
  queue = [];
  $('frame').src = `/games/${id}/screen.html`;
  $('stage').classList.add('on');
  wsSend({ t: 'game', id });
}

function closeGame(notify = true) {
  if (!current) return;
  current = null;
  frameReady = false;
  $('frame').src = 'about:blank';
  $('stage').classList.remove('on');
  if (notify) wsSend({ t: 'game', id: null });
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
    $('frame').contentWindow.postMessage({ party: true, type: 'init', players, lang: I18N.lang }, '*');
    queue.splice(0).forEach(toFrame);
  } else if (m.type === 'to') {
    wsSend({ t: 'to', pid: m.pid, data: m.data });
  } else if (m.type === 'end') {
    closeGame();
  }
});

$('quit').onclick = () => closeGame();

$('langSwitch').onclick = (e) => {
  const lang = e.target.dataset.lang;
  if (!lang || lang === I18N.lang) return;
  I18N.set(lang);
  wsSend({ t: 'lang', lang }); // phones follow the TV's language
  renderRoster();
  renderGames();
};

fetch('/games/games.json')
  .then((r) => r.json())
  .then((list) => {
    games = list;
    renderGames();
  });
renderRoster();
connect();
