/* ================= Настройки (an app tab, D3) =================
   Language · Look (theme incl. AMOLED, Liquid glass, Smoothness, animations, haptics, sound) → Персонализиране
   (the full customiser, 39-customize.js) · Studying · About · Erase. */
const segHTML = (key, opts, cur, extra = '') => `<div class="seg${extra}" data-key="${key}">${opts.map(([v, label]) => `<button data-v="${v}" class="${cur === v ? 'on' : ''}"${APP.settings.palette && key === 'theme' ? ' disabled' : ''}>${esc(label)}</button>`).join('')}</div>`;
const swHTML = key => `<button class="switch${APP.settings[key] !== false && APP.settings[key] ? ' on' : ''}" data-sw="${key}" role="switch" aria-checked="${!!APP.settings[key]}"><i></i></button>`;

function smoothSetting() {
  const s = APP.settings, mode = smoothMode(), now = smoothLevel();
  const text = (mode === 'auto' ? t('fx.autoNow', { l: t('fx.' + now) }) + ' ' : '') + t('fx.' + now + 'Hint');
  return `<p class="fx-title">${esc(t('fx.title'))}</p>
    ${segHTML('smooth', [['auto', t('fx.auto')], ['full', t('fx.full')], ['balanced', t('fx.balanced')], ['light', t('fx.light')]], mode, ' fx-seg')}
    <p class="muted small">${esc(s.glass !== false ? text : t('fx.noGlass'))}</p>
    ${mode === 'auto' && SMOOTH.auto !== 'full' ? `<button class="btn ghost block small" data-recheck>${icon('reset')}${esc(t('fx.recheck'))}</button>` : ''}`;
}

SCREENS.settings = async el => {
  const s = APP.settings;
  let used = '';
  try { const e = await navigator.storage.estimate(); used = fmtNum(e.usage / 1048576, UI_LANG, 1) + ' MB'; } catch (e) { }
  el.innerHTML = `<header class="apphead"><div class="brand">${esc(APP_NAME)}</div>${headPills()}</header>
    <div class="pad settings" lang="${UI_LANG}"><h1 class="screen-title">${esc(t('set.title'))}</h1>
    <section class="card"><h3>${icon('globe')}${esc(t('set.lang'))}</h3>${segHTML('lang', [['auto', t('set.auto')], ['bg', 'Български'], ['en', 'English']], s.lang)}<p class="muted small">${esc(t('set.langHint'))}</p></section>
    <section class="card"><h3>${icon('moon')}${esc(t('set.theme'))}</h3>${segHTML('theme', [['auto', t('set.auto')], ['light', t('set.light')], ['dark', t('set.dark')], ['amoled', 'AMOLED']], s.theme)}
      ${s.palette ? `<p class="muted small">${esc(t('look.paletteOn'))}</p>` : ''}
      <div class="rows">
        <div class="row"><span>${icon('glass')}${esc(t('set.glass'))}</span>${swHTML('glass')}</div></div>
      <p class="muted small">${esc(t('set.glassHint'))}</p>
      ${smoothSetting()}
      <button class="ios-row cust-row" data-custom><span class="ios-ic">${icon('palette')}</span><span class="ios-row-text"><b>${esc(t('look.title'))}</b><small>${esc(t('look.sub'))}</small></span>${icon('next', 'chev')}</button></section>
    <div class="ios-group">
      <button class="ios-row" data-goscreen="ai"><span class="ios-ic">${icon('glass')}</span><span class="ios-row-text"><b>${esc(t('ai.title'))}</b><small>${esc(aiProviders().length ? aiProviders().map(p => p.name || AI_KINDS[p.kind].name).join(' → ') : t('ai.offShort'))}</small></span>${icon('next', 'chev')}</button>
      <button class="ios-row" data-goscreen="services"><span class="ios-ic">${icon('cloud')}</span><span class="ios-row-text"><b>${esc(t('sv.title'))}</b><small>${esc(t('sv.sub'))}</small></span>${icon('next', 'chev')}</button></div>
    <section class="card rows">
      <div class="row"><span>${icon('bolt')}${esc(t('set.motion'))}</span>${swHTML('motion')}</div>
      <div class="row"><span>${icon('vibrate')}${esc(t('set.haptics'))}</span>${swHTML('haptics')}</div>
      <div class="row"><span>${icon('sound')}${esc(t('set.sound'))}</span>${swHTML('sound')}</div>
      <div class="row"><span>${icon('layers')}${esc(t('set.shuffle'))}</span>${swHTML('shuffle')}</div>
      <p class="muted small">${esc(t('set.shuffleHint'))}</p>
      <div class="row"><span>${icon('check')}${esc(t('set.multiCount'))}</span>${swHTML('multiCount')}</div>
      <p class="muted small">${esc(t('set.multiCountHint'))}</p></section>
    <section class="card"><h3>${icon('info')}${esc(t('set.about'))}</h3>
      <p><b>${esc(APP_NAME)}</b> ${esc(APP_VERSION)}</p><p class="muted small">${esc(t('set.aboutText'))}</p>
      ${used ? `<p class="muted small">${esc(t('set.storage', { n: used }))}</p>` : ''}
      <p class="sample" lang="bg">Ж ж · Д д · Л л · К к · Ц ц · Щ щ · Ю ю · Я я</p>
      <p class="muted small">${esc(t('set.fonts'))}</p></section>
    <button class="btn ghost danger-text block" data-wipe>${icon('trash')}${esc(t('set.wipe'))}</button></div>`;
  el.addEventListener('click', async e => {
    const b = e.target.closest('.seg button');
    if (b && !b.disabled) { s[b.parentNode.dataset.key] = b.dataset.v; saveApp(); applySettings(); return setTimeout(refresh, 220); }
    const w = e.target.closest('[data-sw]');
    if (w) { const k = w.dataset.sw; s[k] = !(s[k] !== false && s[k]); saveApp(); applySettings(); w.classList.toggle('on', s[k]); w.setAttribute('aria-checked', s[k]); if (k === 'haptics' && s[k]) haptic('right'); if (k === 'glass') setTimeout(refresh, 220); return; }
    if (e.target.closest('[data-recheck]')) { smoothRecheck(); return refresh(); }
    if (e.target.closest('[data-custom]')) return go('customize');
    const gs = e.target.closest('[data-goscreen]'); if (gs) return go(gs.dataset.goscreen);
    if (e.target.closest('[data-wipe]') && await confirmBox(t('set.wipeTitle'), t('set.wipeText'), t('set.wipeOk'), true)) {
      (await db()).close(); dbp = null; indexedDB.deleteDatabase(DB_NAME); APP = JSON.parse(JSON.stringify(APP_DEFAULT)); setTimeout(() => location.reload(), 300);
    }
  });
};
