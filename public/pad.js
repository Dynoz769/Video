// Shared phone-controller widgets.

// Joystick: drag inside `el` (which contains a .knob). Calls onChange([x, y]) at most every `rate` ms
// when the value changes; x and y are in -1..1.
function Joystick(el, onChange, rate = 50) {
  const knob = el.querySelector('.knob');
  let v = [0, 0];
  let sent = '';
  let active = null;
  function set(cx, cy) {
    const r = el.getBoundingClientRect();
    let dx = (cx - r.left - r.width / 2) / (r.width / 2);
    let dy = (cy - r.top - r.height / 2) / (r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    v = [dx, dy];
    knob.style.transform = `translate(${dx * 82}%, ${dy * 82}%)`;
  }
  el.addEventListener('pointerdown', (e) => { active = e.pointerId; el.setPointerCapture(e.pointerId); set(e.clientX, e.clientY); });
  el.addEventListener('pointermove', (e) => e.pointerId === active && set(e.clientX, e.clientY));
  const release = (e) => { if (e.pointerId !== active) return; active = null; v = [0, 0]; knob.style.transform = ''; };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  setInterval(() => {
    const out = v.map((n) => +n.toFixed(2));
    const key = out.join(',');
    if (key !== sent) { sent = key; onChange(out); }
  }, rate);
}

// Fires on press (not release), so taps feel instant.
function onPress(el, fn) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (!el.disabled) fn(e);
  });
}

// Wire the standard Again / Menu buttons that every game shows on its results screen.
function wireResults() {
  document.getElementById('again').onclick = () => Party.input({ again: true });
  document.getElementById('menu').onclick = () => Party.input({ menu: true });
}
