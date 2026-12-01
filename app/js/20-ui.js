/* ================= Screen framework: navigation, sheets, toasts, icons, sounds ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

const ICONS = {
  back: '<path d="M15 18l-6-6 6-6"/>', next: '<path d="M9 18l6-6-6-6"/>', close: '<path d="M18 6L6 18M6 6l12 12"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', up: '<path d="M18 15l-6-6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6L9 17l-5-5"/>',
  more: '<circle cx="5" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.7" fill="currentColor" stroke="none"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  flame: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-3-2 2-3 4-3 7a6 6 0 0 0 6 6z"/><path d="M12 21a2.5 2.5 0 0 1-2.5-2.5c0-1.5 1-2.5 2.5-4 1.5 1.5 2.5 2.5 2.5 4A2.5 2.5 0 0 1 12 21z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
  reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.6v.4"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  flag: '<path d="M5 21V4M5 4h12l-2.5 4 2.5 4H5"/>', grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor"/>', pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
  book: '<path d="M4 19V6a2 2 0 0 1 2-2h14v13H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h14"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4v3h-4z"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.6.5.8 1.3.8 2.4h6c0-1.1.2-1.9.8-2.4A6 6 0 0 0 12 3z"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  text: '<path d="M5 6h14M5 10h14M5 14h9M5 18h11"/>', eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4"/>', image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>', moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>', chart: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  gem: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 6 3-6M12 9v12"/>', palette: '<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-1.2-1-1.5-1-2.6 0-.9.7-1.7 1.7-1.7H16a5 5 0 0 0 5-5c0-3.9-4-7-9-7z"/><circle cx="7.5" cy="11" r="1.2" fill="currentColor"/><circle cx="10" cy="7" r="1.2" fill="currentColor"/><circle cx="15" cy="7.5" r="1.2" fill="currentColor"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 2 3-2M9 20l3-2 3 2"/>',
  text2: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>', glass: '<path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  vibrate: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 8v8M21 8v8"/>', cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A3.8 3.8 0 0 1 17.5 18z"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  folderPlus: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v6M9 14h6"/>'
};
const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ''}</svg>`;

/* ---------- navigation: a stack of screens; Android back and the browser back both go through back() ----------
   (from BingO's engine) The browser history holds at most ONE extra entry (a "trap") while there is somewhere to go
   back to: a screen above the first one, or an open sheet. The browser's back button uses up the trap, the app goes
   one step back and sets a new trap if it is still needed. One entry instead of one per screen means in-app back
   buttons and home() never leave stale entries behind. */
const SCREENS = {}, NAV = [];
let root, histTrap = false, histSkip = 0, trapRemovePending = false;
const needTrap = () => NAV.length > 1 || overlays.length > 0;
function syncHistory() {
  if (trapRemovePending) return;
  if (needTrap() && !histTrap) { history.pushState({ trap: 1 }, ''); histTrap = true; }
  else if (!needTrap() && histTrap) { trapRemovePending = true; histSkip++; history.back(); }
}
function go(screen, params = {}, opt = {}) {
  const cur = NAV[NAV.length - 1];
  if (cur) { cur.y = window.scrollY; leave(cur); }
  if (opt.replace) NAV.pop();
  NAV.push({ screen, params });
  render();
}
function leave(e) { if (e.onLeave) { try { e.onLeave(); } catch (x) { } e.onLeave = null; } }
async function back() {
  if (closeTopOverlay()) return 'blocked';
  if (NAV.length <= 1) return false;
  const cur = NAV[NAV.length - 1];
  if (cur.guard && !(await cur.guard())) return 'blocked';
  leave(cur); NAV.pop(); render(true);
  return 'popped';
}
function backTo(screen) { while (NAV.length > 1 && NAV[NAV.length - 1].screen !== screen && tabGroup(NAV[NAV.length - 1].screen) !== 'module') leave(NAV.pop()); render(true); }
function home() { while (NAV.length > 1) leave(NAV.pop()); render(); }
/* Android's back button: 'h' means the app handled it; '' lets Android close the app */
window.__back = () => { if (!overlays.length && NAV.length <= 1) return ''; back(); return 'h'; };
window.addEventListener('popstate', async () => {
  if (trapRemovePending) { trapRemovePending = false; histTrap = false; histSkip = Math.max(0, histSkip - 1); syncHistory(); return; }
  if (histSkip) { histSkip--; return; }   /* our own history.back() from syncHistory */
  histTrap = false;
  await back();
  syncHistory();
});
/* render() is in 21-motion.js: a fresh element per screen, the tab docks and the page transitions */
const refresh = () => { const e = NAV[NAV.length - 1]; if (e) { e.y = window.scrollY; render(true); } };

/* ---------- bottom sheets ---------- */
const overlays = [];
function closeTopOverlay() { const o = overlays[overlays.length - 1]; if (!o) return false; if (o.dismiss !== false) o.close(null); return true; }
function sheet({ title, body = '', actions = [], dismiss = true, onMount, wide }) {
  return new Promise(resolve => {
    const el = h(`<div class="overlay"><div class="sheet${wide ? ' wide' : ''}" role="dialog" aria-modal="true">
      <div class="grip"></div>${title ? `<h2 class="sheet-title">${esc(title)}</h2>` : ''}<div class="sheet-body">${body}</div>
      ${actions.length ? `<div class="sheet-actions">${actions.map(a => `<button class="btn ${a.kind || 'ghost'}" data-act="${esc(a.id)}">${a.icon ? icon(a.icon) : ''}${esc(a.label)}</button>`).join('')}</div>` : ''}
    </div></div>`);
    const o = { dismiss, close(v) { if (o.done) return; o.done = true; overlays.splice(overlays.indexOf(o), 1); el.classList.add('out'); setTimeout(() => el.remove(), 220); syncHistory(); resolve(v); } };
    overlays.push(o); syncHistory();
    el.addEventListener('click', ev => {
      const a = ev.target.closest('[data-act]'); if (a) return o.close(a.dataset.act);
      if (ev.target === el && dismiss) o.close(null);
    });
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    onMount && onMount(el.querySelector('.sheet'), o);
  });
}
const confirmBox = (title, text, ok, danger) => sheet({ title, body: `<p>${esc(text)}</p>`, actions: [{ id: 'no', label: t('btn.cancel') }, { id: 'yes', label: ok, kind: danger ? 'danger' : 'primary' }] }).then(v => v === 'yes');

function toast(msg, kind = '') {
  const el = h(`<div class="toast ${kind}" role="status">${esc(msg)}</div>`);
  document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 300); }, 2600);
}

/* ---------- theme and language: applySettings() is in 23-look.js (theme, glass, smoothness, customiser) ---------- */
/* Module screens take the module's colour and language (so Cyrillic gets the right letter shapes) */
function moduleLook(el, m) { const c = accentFor(m); el.style.setProperty('--accent', c); el.style.setProperty('--accent-ink', inkOn(c)); }
/* a module's colour is the accent inside it (D1), unless „Цветове на модулите“ is off (D12) */
const accentFor = m => (APP.settings.moduleColors === false || !m || !m.color ? (getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#007AFF') : m.color);
function inkOn(hex) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255; return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.6 ? '#1B1A22' : '#FFFFFF'; }

/* ---------- sound (tiny synth, no files) ---------- */
let actx = null;
function sound(kind) {
  haptic(kind);
  if (!APP.settings.sound) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = { right: [[660, 0], [880, 0.09]], wrong: [[220, 0], [196, 0.12]], done: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]] }[kind] || [];
    for (const [f, at] of notes) {
      const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + at;
      o.type = kind === 'wrong' ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.25);
    }
  } catch (e) { }
}

/* ---------- haptics: a light tick with the sound of an answer (D12) ---------- */
function haptic(kind) {
  if (!APP.settings.haptics || !navigator.vibrate) return;
  try { navigator.vibrate({ right: 12, wrong: [10, 50, 14], done: [12, 60, 12, 60, 20], tap: 6 }[kind] || 0); } catch (e) { }
}

/* ---------- confetti ---------- */
function confetti() {
  if (!APP.settings.motion) return;
  const c = h('<canvas class="confetti"></canvas>'), x = c.getContext('2d'), W = c.width = innerWidth * devicePixelRatio, H = c.height = innerHeight * devicePixelRatio;
  document.body.appendChild(c);
  const cs = getComputedStyle(document.documentElement), cols = ['--accent', '--good', '--gold', '--primary'].map(v => cs.getPropertyValue(v).trim() || '#888');
  const ps = Array.from({ length: 120 }, () => ({ x: W / 2, y: H * 0.3, vx: (Math.random() - 0.5) * 22, vy: -Math.random() * 18 - 6, r: (Math.random() * 5 + 3) * devicePixelRatio, c: cols[Math.random() * cols.length | 0], a: Math.random() * 6 }));
  let f = 0;
  (function step() {
    x.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += 0.55; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += 0.15; x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); }
    if (++f < 110 && c.isConnected) requestAnimationFrame(step); else c.remove();
  })();
}

/* ---------- small view helpers ---------- */
function ring(pct, label, cls = '') {
  const r = 26, C = 2 * Math.PI * r, p = clamp(pct, 0, 1);
  return `<div class="ring ${cls}"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" class="track"/><circle cx="32" cy="32" r="${r}" class="fill" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}"/></svg><span>${label}</span></div>`;
}
const bar = (pct, cls = '') => `<div class="bar ${cls}"><i style="width:${clamp(pct, 0, 1) * 100}%"></i></div>`;
const topbar = (title, opts = {}) => `<header class="topbar ${opts.cls || ''}">${opts.noBack ? '<span class="tb-gap"></span>' : `<button class="iconbtn" data-back aria-label="${esc(t('nav.back'))}">${icon(opts.closeIcon ? 'close' : 'back')}</button>`}<div class="tb-title">${title}</div>${opts.right || '<span class="tb-gap"></span>'}</header>`;
document.addEventListener('click', e => { if (e.target.closest('[data-back]')) back(); });
