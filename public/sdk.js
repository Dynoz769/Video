// Game SDK. Loaded by every game's screen.html (TV) and controller.html (phone).
// The game runs in an iframe; the parent page owns the WebSocket and relays messages.
//
// Screen events:     init {players}, players {players}, input {pid, data}
// Screen calls:      Party.send(pid, data), Party.broadcast(data), Party.end()
// Controller events: init {me, players}, players {players}, msg {data}
// Controller calls:  Party.input(data), Party.vibrate(ms)
const Party = (() => {
  const handlers = {};
  const state = { players: [], me: null };

  function post(type, payload = {}) {
    parent.postMessage({ party: true, type, ...payload }, '*');
  }

  window.addEventListener('message', (e) => {
    if (e.source !== parent || !e.data || !e.data.party) return;
    const m = e.data;
    if (m.players) state.players = m.players;
    if (m.me) state.me = m.me;
    if (m.type === 'init' && m.lang && typeof I18N !== 'undefined') I18N.set(m.lang);
    for (const fn of handlers[m.type] || []) fn(m);
  });

  window.addEventListener('load', () => post('ready'));

  return {
    on(type, fn) {
      (handlers[type] ||= []).push(fn);
      return this;
    },
    get players() {
      return state.players.filter((p) => p.online);
    },
    get me() {
      return state.me;
    },
    player(pid) {
      return state.players.find((p) => p.pid === pid);
    },
    send: (pid, data) => post('to', { pid, data }),
    broadcast: (data) => post('to', { pid: null, data }),
    end: () => post('end'),
    input: (data) => post('input', { data }),
    vibrate: (ms = 30) => navigator.vibrate?.(ms),
  };
})();

// Shared helper: escape text before putting it in innerHTML.
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
