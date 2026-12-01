/* ================= The look: theme, Liquid glass, Smoothness, the customiser (docs/DECISIONS.md D1, D2, D12) =================
   <html> carries the state the CSS reads:
     data-theme="light|dark"   data-amoled="1"   data-glass="1"   data-fx="full|balanced|light"   data-depth="1"
     inline style: a custom palette (every colour), --rk (corner roundness), --depth, --font, font-size (text size)
   A custom palette (a preset or your own colours, from BandUp's customiser) replaces the light/dark colours.
   A module's colour is still the accent inside the module unless „Цветове на модулите“ is off. */

/* ---------- colours you can edit, grouped as in BandUp's customiser ---------- */
const TOKENS = [
  ['look.gBack', [['bg', 'look.bg'], ['surface', 'look.surface'], ['surface-2', 'look.surface2'], ['surface-3', 'look.surface3']]],
  ['look.gText', [['ink', 'look.ink'], ['ink-2', 'look.ink2'], ['ink-3', 'look.ink3'], ['line', 'look.line']]],
  ['look.gAccent', [['primary', 'look.primary'], ['good', 'look.good'], ['bad', 'look.bad'], ['meh', 'look.meh'], ['gold', 'look.gold'], ['flame', 'look.flame'], ['gem', 'look.gem']]]
];
const TOKLIST = TOKENS.flatMap(g => g[1].map(x => x[0]));
const P = (bg, surface, s2, s3, ink, ink2, ink3, line, primary, good, bad, meh, gold, flame, gem) => ({ bg, surface, 'surface-2': s2, 'surface-3': s3, ink, 'ink-2': ink2, 'ink-3': ink3, line, primary, good, bad, meh, gold, flame, gem });
const PRESETS = [
  ['paper', P('#F6F3EC', '#FFFFFF', '#EFEBE2', '#E6E1D6', '#1D1B24', '#5F5A6B', '#8C879A', '#E2DDD2', '#4B3FE0', '#17A35A', '#E2474B', '#D99400', '#F5A524', '#FF7A1A', '#2BA3D9')],
  ['ocean', P('#EEF5FA', '#FFFFFF', '#E1ECF4', '#CFDDE9', '#0B1E2D', '#4A6175', '#8297A8', '#D3E0EA', '#0077B6', '#2A9D8F', '#E63946', '#E9892B', '#F2C14E', '#F77F00', '#00A6C8')],
  ['forest', P('#F1F4EE', '#FFFFFF', '#E4EADF', '#D3DCCB', '#14231A', '#4E6152', '#8A9A8C', '#D9E1D3', '#2D6A4F', '#40916C', '#C8553D', '#D98E04', '#E9C46A', '#E76F51', '#2A9DB0')],
  ['sunset', P('#FFF4EE', '#FFFFFF', '#FCE7DD', '#F6D5C6', '#2B1B17', '#6E4C43', '#A3857C', '#F2D9CE', '#E8505B', '#2BA84A', '#D7263D', '#F49D37', '#F6C344', '#F46036', '#38B6FF')],
  ['lavender', P('#F5F3FF', '#FFFFFF', '#ECE8FB', '#DDD6F7', '#1E1638', '#5B5378', '#9A93B5', '#E2DCF7', '#7C3AED', '#16A34A', '#DC2626', '#D97706', '#EAB308', '#F97316', '#0EA5E9')],
  ['graphite', P('#121212', '#1E1E1E', '#2A2A2A', '#363636', '#F2F2F2', '#B3B3B3', '#7A7A7A', '#3A3A3A', '#8AB4F8', '#81C995', '#F28B82', '#FDBA4D', '#FDD663', '#F6AE2D', '#78D9EC')],
  ['midnight', P('#0D1321', '#1A2539', '#243250', '#2E3F63', '#F0EBD8', '#B7BDC8', '#7D869A', '#33476A', '#6C9BFF', '#4ADE80', '#F87171', '#FBBF24', '#FACC15', '#FB923C', '#67E8F9')],
  ['oled', P('#000000', '#101012', '#1C1C1F', '#29292D', '#FFFFFF', '#C7C7CC', '#8E8E93', '#2C2C2E', '#FF9F0A', '#30D158', '#FF453A', '#FFD60A', '#FFD60A', '#FF9F0A', '#64D2FF')]
];
const FONTS = [['sofia', "'Sofia Sans'"], ['clean', "'Commissioner'"], ['modern', "'Manrope'"], ['rounded', "'Ubuntu'"], ['serif', "'Lora'"]];
const fontStack = k => `${(FONTS.find(f => f[0] === k) || FONTS[0])[1]}, 'Sofia Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;

const hexRGB = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lumOf = hex => { const [r, g, b] = hexRGB(hex).map(v => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const rgba = (hex, a) => `rgba(${hexRGB(hex).join(', ')}, ${a})`;
const isHex = v => /^#[0-9a-f]{6}$/i.test(v || '');

/* the colours in use right now (for the colour pickers) */
function currentColor(k) {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim();
  if (isHex(v)) return v.toUpperCase();
  if (/^#[0-9a-f]{8}$/i.test(v)) return v.slice(0, 7).toUpperCase();
  const m = v.match(/rgba?\(([^)]+)\)/); if (m) { const [r, g, b] = m[1].split(',').map(x => parseFloat(x)); return '#' + [r, g, b].map(x => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  return '#888888';
}

const PALETTE_VARS = ['--bg', '--surface', '--surface-2', '--surface-3', '--ink', '--ink-2', '--ink-3', '--line', '--sep', '--primary', '--good', '--bad', '--meh', '--gold', '--flame', '--gem',
  '--good-bg', '--bad-bg', '--meh-bg', '--glass', '--glass-strong', '--glass-edge', '--glass-line', '--primary-ink'];
function applyPalette(pal) {
  const st = document.documentElement.style;
  PALETTE_VARS.forEach(v => st.removeProperty(v));
  if (!pal) return null;
  const dark = lumOf(pal.bg) < 0.4;
  TOKLIST.forEach(k => { if (isHex(pal[k])) st.setProperty('--' + k, pal[k]); });
  st.setProperty('--sep', pal.line); st.setProperty('--primary-ink', inkOn(pal.primary));
  ['good', 'bad', 'meh'].forEach(k => st.setProperty(`--${k}-bg`, rgba(pal[k], dark ? 0.16 : 0.12)));
  st.setProperty('--glass', rgba(pal.surface, dark ? 0.58 : 0.62)); st.setProperty('--glass-strong', rgba(pal.surface, 0.8));
  st.setProperty('--glass-edge', dark ? 'rgba(255, 255, 255, .16)' : 'rgba(255, 255, 255, .75)'); st.setProperty('--glass-line', dark ? 'rgba(255, 255, 255, .08)' : 'rgba(0, 0, 0, .08)');
  return dark;
}

function applySettings() {
  const s = APP.settings, html = document.documentElement;
  const sysDark = window.AndroidUI && AndroidUI.night ? (() => { try { return AndroidUI.night(); } catch (e) { return matchMedia('(prefers-color-scheme: dark)').matches; } })() : matchMedia('(prefers-color-scheme: dark)').matches;
  const palDark = applyPalette(s.palette);
  const dark = palDark != null ? palDark : s.theme === 'dark' || s.theme === 'amoled' || (s.theme === 'auto' && sysDark);
  html.dataset.theme = dark ? 'dark' : 'light';
  if (!s.palette && s.theme === 'amoled') html.dataset.amoled = '1'; else delete html.dataset.amoled;
  if (s.glass !== false) html.dataset.glass = '1'; else delete html.dataset.glass;
  smoothApply();
  html.classList.toggle('still', !motionOn());
  html.style.fontSize = (16 * clamp(+s.textSize || 1, 0.85, 1.3)) + 'px';
  html.style.setProperty('--rk', String(clamp(s.radius == null ? 1 : +s.radius, 0, 2)));
  html.style.setProperty('--depth', (+s.depth || 0) + 'px'); if (+s.depth > 0) html.dataset.depth = '1'; else delete html.dataset.depth;
  html.style.setProperty('--font', fontStack(s.font)); html.style.setProperty('--font-d', fontStack(s.font));
  UI_LANG = s.lang === 'auto' ? ((navigator.language || 'en').toLowerCase().startsWith('bg') ? 'bg' : 'en') : s.lang;
  html.lang = UI_LANG;
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = currentColor('bg');
  if (DOCK.el && DOCK.group) { DOCK.key = ''; const cur = NAV[NAV.length - 1]; if (cur) syncDock(cur.screen, cur.params); }
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (APP.settings.theme === 'auto') applySettings(); });
window.__systemTheme = () => { if (APP.settings.theme === 'auto') applySettings(); };

/* ================= Smoothness (from BingO, which took it from LToTS): how much glass the app draws =================
   Авто · Пълно · Балансирано · Леко.
   - Full: real blur under all the glass. Balanced: blur only under the bars that float over content.
   - Light: frosted glass, no blur anywhere — the cheapest to draw.
   - Auto: starts at Full and watches how long frames really take while the app moves; when frames keep missing
     (two windows of 120 frames in a row with at least 30% of them 1.5× too slow), it steps down one level.
     The result is remembered for this device ("Измери отново" starts again from Full). */
const FX_LEVELS = ['full', 'balanced', 'light'];
const FX_KEY = 'shelly.smoothAuto';
const SMOOTH = { auto: 'full' };
try { const a = localStorage.getItem(FX_KEY); if (FX_LEVELS.includes(a)) SMOOTH.auto = a; } catch (e) { }
const smoothMode = () => (FX_LEVELS.includes(APP.settings.smooth) ? APP.settings.smooth : 'auto');
const smoothLevel = () => (smoothMode() === 'auto' ? SMOOTH.auto : smoothMode());
function smoothSave(level) { SMOOTH.auto = level; try { localStorage.setItem(FX_KEY, level); } catch (e) { } }
function smoothRecheck() { smoothSave('full'); jank.reset(); applySettings(); }
function smoothApply() { document.documentElement.dataset.fx = smoothLevel(); }
const jank = {
  frames: 0, late: 0, bad: 0, quietUntil: 0, budget: 0, last: 0, until: 0, raf: 0,
  reset() { this.frames = this.late = this.bad = 0; this.quietUntil = 0; this.budget = 0; },
  add(now, dt) {
    if (!this.quietUntil) this.quietUntil = now + 3000;   /* ignore the first moments (startup) */
    if (dt > 4 && (!this.budget || dt < this.budget)) this.budget = Math.max(dt, 6.5);   /* the screen's own interval */
    if (now < this.quietUntil || !this.budget) return false;
    this.frames++; if (dt > this.budget * 1.5) this.late++;
    if (this.frames < 120) return false;
    const bad = this.late >= 120 * 0.3;
    this.frames = this.late = 0;
    this.bad = bad ? this.bad + 1 : 0;
    if (this.bad >= 2) { this.bad = 0; this.quietUntil = now + 3000; return true; }
    return false;
  }
};
function jankFrame(now) {
  jank.raf = 0;
  if (document.hidden || now > jank.until) { jank.last = 0; return; }
  if (jank.last) { const dt = now - jank.last; if (dt < 250 && jank.add(now, dt) && smoothMode() === 'auto' && APP.settings.glass !== false) { const next = SMOOTH.auto === 'full' ? 'balanced' : 'light'; if (next !== SMOOTH.auto) { smoothSave(next); smoothApply(); } } }
  jank.last = now;
  jank.raf = requestAnimationFrame(jankFrame);
}
function jankWake() {
  if (smoothMode() !== 'auto' || SMOOTH.auto === 'light' || APP.settings.glass === false) return;
  jank.until = performance.now() + 1500;
  if (!jank.raf) jank.raf = requestAnimationFrame(jankFrame);
}
['scroll', 'pointerdown', 'touchmove'].forEach(ev => window.addEventListener(ev, jankWake, { passive: true, capture: true }));

/* ================= Portrait on phones (BingO's 68c-orient.js) =================
   The Android app locks itself (MainActivity.applyOrientation): portrait on phones, any orientation on tablets,
   unfolded foldables and near-square screens. A browser can't lock a page, so a phone turned sideways in the
   web version is asked to turn back. Same rule: short side under 600 px and long side > 1.45 × the short side. */
(function orientInit() {
  if (window.AndroidUI) return;
  const phone = () => { const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height); return a < 600 && b / Math.max(1, a) > 1.45; };
  const el = document.createElement('div'); el.id = 'rotatehint'; el.setAttribute('role', 'alert');
  const draw = () => { el.innerHTML = `<div><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><rect x="20" y="8" width="24" height="44" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M50 40a18 18 0 0 1-14 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M36 50l0 5 5-1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><b>${esc(t('rot.title'))}</b><span>${esc(t('rot.text'))}</span></div>`; };
  const upd = () => { const on = phone() && innerWidth > innerHeight; if (on && !el.isConnected) { draw(); document.body.appendChild(el); } document.documentElement.classList.toggle('sideways', on); };
  addEventListener('resize', upd); addEventListener('orientationchange', upd);
  try { if (matchMedia('(display-mode: standalone)').matches && screen.orientation && screen.orientation.lock && phone()) screen.orientation.lock('portrait').catch(() => { }); } catch (e) { }
  setTimeout(upd, 0);
})();
