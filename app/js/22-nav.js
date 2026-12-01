/* ================= Two tab bars (docs/DECISIONS.md D3) =================
   App level, outside modules:  Библиотека · Статистики · Профил · Настройки   (Library is the root of the stack)
   Module level, inside one:    Учене · Изпити · Табло · Още                    (tinted with the module's colour)
   Both are ONE floating Liquid glass element that lives outside the pages (#tabdock, from BingO's 64-nav.js):
   pages change under it; it never gets rebuilt, moved or animated with them. Its highlight ("lens") is measured
   from the selected tab, so it fits any number of tabs. You leave a module with the back button at the top. */

const APP_TABS = [['library', 'home', 'tab.library'], ['stats', 'chart', 'tab.stats'], ['profile', 'user', 'tab.profile'], ['settings', 'settings', 'tab.settings']];
const MOD_TABS = [['module', 'book', 'tab.learn'], ['mexams', 'layers', 'tab.exams'], ['mdash', 'chart', 'tab.dash'], ['mmore', 'more', 'tab.more']];
const tabGroup = s => (APP_TABS.some(x => x[0] === s) ? 'app' : MOD_TABS.some(x => x[0] === s) ? 'module' : null);
/* the module tabs a module really has: Изпити only when it has exams */
const modTabsFor = m => MOD_TABS.filter(([id]) => id !== 'mexams' || (m && m.exams.length));

const DOCK = { el: null, key: '', on: null, mod: null };
function syncDock(screen, params = {}) {
  const g = tabGroup(screen);
  if (!DOCK.el) {
    if (!g) return;
    DOCK.el = h(`<nav id="tabdock" class="tabbar dock" aria-label="${esc(t('tab.menu'))}"><i class="tab-lens" aria-hidden="true"></i><div class="tab-btns"></div></nav>`);
    document.body.appendChild(DOCK.el);
    DOCK.el.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { haptic('tap'); goTab(b.dataset.tab); } });
    if ('ResizeObserver' in window) new ResizeObserver(() => placeLens(DOCK.el, false)).observe(DOCK.el);
  }
  const el = DOCK.el;
  el.classList.toggle('off', !g); el.inert = !g;
  if (!g) { DOCK.on = null; return; }
  let tabs = APP_TABS, accent = null;
  if (g === 'module') {
    const m = modCache.get(params.id);
    if (!m) {   /* not loaded yet: load it, then draw the dock if we are still on that module */
      loadModule(params.id).then(mm => { const cur = NAV[NAV.length - 1]; if (mm && cur && cur.params.id === params.id && tabGroup(cur.screen) === 'module') syncDock(cur.screen, cur.params); });
      if (DOCK.mod !== params.id) { el.classList.add('off'); return; }
    } else { DOCK.mod = m.id; tabs = modTabsFor(m); accent = accentFor(m); }
    if (!m && DOCK.mod === params.id) tabs = null;   /* keep the buttons that are there */
  } else DOCK.mod = null;
  el.dataset.group = g;
  if (accent) { el.style.setProperty('--accent', accent); el.style.setProperty('--accent-ink', inkOn(accent)); }
  else { el.style.removeProperty('--accent'); el.style.removeProperty('--accent-ink'); }
  if (tabs) {
    const key = UI_LANG + '|' + g + '|' + tabs.map(x => x[0]).join(',');
    if (key !== DOCK.key) {
      DOCK.key = key;
      el.querySelector('.tab-btns').innerHTML = tabs.map(([id, ic, label]) => `<button data-tab="${id}" type="button">${icon(ic)}<span>${esc(t(label))}</span></button>`).join('');
      el.setAttribute('aria-label', t('tab.menu'));
    }
  }
  el.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === screen; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const wasHidden = DOCK.on == null || DOCK.group !== g; DOCK.on = screen; DOCK.group = g;
  placeLens(el, !wasHidden);
}
/* put a tab bar's lens under its selected button; animate = slide there from where it is now */
function placeLens(bar, animate) {
  const lens = bar && bar.querySelector('.tab-lens'), on = bar && bar.querySelector('button.on');
  if (!lens) return;
  if (!on || !on.offsetWidth) { lens.style.opacity = '0'; return; }
  if (!animate) lens.style.transition = 'none';
  lens.style.opacity = '';
  lens.style.width = on.offsetWidth + 'px';
  lens.style.transform = `translateX(${on.offsetLeft}px)`;
  if (!animate) { lens.offsetWidth; lens.style.transition = ''; }
}

/* App tabs: the Library stays the root; any other tab opens on top of it, so Android back goes to the Library.
   Module tabs: they replace each other on top of the Library, so back leaves the module.
   Tapping the tab you are on scrolls it to the top, as on iOS. */
function goTab(to) {
  const cur = NAV[NAV.length - 1];
  if (!cur || to === cur.screen) { window.scrollTo({ top: 0, behavior: motionOn() ? 'smooth' : 'auto' }); return; }
  if (tabGroup(to) === 'module') return go(to, { id: cur.params.id }, { replace: tabGroup(cur.screen) === 'module' });
  if (to === 'library') return home();
  while (NAV.length > 1) leave(NAV.pop());
  go(to);
}
/* open a module on one of its tabs (from the Library, Статистики, Профил …) */
function openModule(id, tab = 'module') { while (NAV.length > 1) leave(NAV.pop()); go(tab, { id }); }
