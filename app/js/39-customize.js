/* ================= Персонализиране: the full customiser (docs/DECISIONS.md D12), from BandUp's 47-customize.js =================
   Presets, every colour, font (Bulgarian-safe only, D2), text size, corner roundness, button depth, module colours,
   and theme codes you can copy and paste to share a look. Changes apply at once and save by themselves. */

SCREENS.customize = async el => {
  const s = APP.settings, pal = s.palette;
  const slider = (k, label, min, max, step, fmt) => `<label class="fld slider"><span>${esc(label)} <output class="num">${esc(fmt(s[k] == null ? 1 : s[k]))}</output></span><input type="range" data-range="${k}" min="${min}" max="${max}" step="${step}" value="${s[k] == null ? 1 : s[k]}"></label>`;
  const presetBtn = (key, p) => `<button type="button" class="preset${(key === 'ios' && !pal) || s.preset === key && pal ? ' on' : ''}" data-preset="${key}"><span class="sw" style="background:${p.bg};border-color:${p.line}"><i style="background:${p.primary}"></i><i style="background:${p.good}"></i><i style="background:${p.flame}"></i><i style="background:${p.surface}"></i></span><span>${esc(t('preset.' + key))}</span></button>`;
  const ios = { bg: '#F2F2F7', line: '#C6C6C8', primary: '#007AFF', good: '#34C759', flame: '#FF9500', surface: '#FFFFFF' };
  el.innerHTML = `${topbar(esc(t('look.title')))}<div class="pad settings" lang="${UI_LANG}">
    <p class="muted">${esc(t('look.intro'))}</p>
    <section class="card"><h3>${icon('palette')}${esc(t('look.presets'))}</h3>
      <div class="presets">${presetBtn('ios', ios)}${PRESETS.map(([k, p]) => presetBtn(k, p)).join('')}</div>
      ${pal ? `<p class="muted small">${esc(t('look.paletteOn'))}</p>` : ''}</section>
    <section class="card"><h3>${icon('glass')}${esc(t('look.colours'))}</h3><p class="muted small">${esc(t('look.coloursHint'))}</p>
      ${TOKENS.map(([g, list]) => `<p class="fx-title">${esc(t(g))}</p><div class="colors">${list.map(([k, l]) => { const c = currentColor(k); return `<label class="cp"><input type="color" data-tok="${k}" value="${c}" aria-label="${esc(t(l))}"><span>${esc(t(l))}</span><input type="text" class="hex num" data-hex="${k}" value="${c}" maxlength="7" spellcheck="false" aria-label="${esc(t(l))} hex"></label>`; }).join('')}</div>`).join('')}
      <div class="rows"><div class="row"><span>${icon('layers')}<span class="row-text"><b>${esc(t('look.modColours'))}</b><small>${esc(t('look.modColoursHint'))}</small></span></span>${swHTML('moduleColors')}</div></div></section>
    <section class="card"><h3>${icon('text2')}${esc(t('look.type'))}</h3>
      <p class="fx-title">${esc(t('look.font'))}</p>
      <div class="seg list fontlist">${FONTS.map(([k]) => `<button data-font="${k}" class="${(s.font || 'sofia') === k ? 'on' : ''}" style="font-family:${fontStack(k).replace(/"/g, '&quot;')}" lang="bg"><b>${esc(t('font.' + k))}</b><small>Жълтата дюля беше щастлива · Quick brown fox</small></button>`).join('')}</div>
      <p class="muted small">${esc(t('look.fontHint'))}</p>
      ${slider('textSize', t('look.textSize'), 0.85, 1.3, 0.05, v => Math.round(v * 100) + '%')}
      ${slider('radius', t('look.radius'), 0, 2, 0.1, v => Math.round(v * 100) + '%')}
      ${slider('depth', t('look.depth'), 0, 8, 1, v => v ? v + ' px' : t('look.flat'))}
      <div class="demo-btns"><button class="btn accent">${esc(t('look.sample'))}</button><button class="btn ghost">${esc(t('btn.cancel'))}</button></div></section>
    <section class="card"><h3>${icon('share')}${esc(t('look.code'))}</h3><p class="muted small">${esc(t('look.codeHint'))}</p>
      <div class="btnrow"><button class="btn ghost small" data-export>${icon('copy')}${esc(t('look.copyCode'))}</button><button class="btn ghost small" data-import>${icon('upload')}${esc(t('look.pasteCode'))}</button></div></section>
    <button class="btn ghost block" data-resetlook>${icon('reset')}${esc(t('look.reset'))}</button></div>`;

  let saveT = 0;
  const later = (redraw) => { clearTimeout(saveT); saveT = setTimeout(() => { saveApp(); if (redraw) refresh(); }, 350); };
  function setTok(k, v) {
    if (!isHex(v)) return;
    if (!s.palette) { s.palette = {}; TOKLIST.forEach(x => { s.palette[x] = currentColor(x); }); s.preset = 'custom'; }
    s.palette[k] = v.toUpperCase(); applySettings();
    const c = el.querySelector(`[data-tok="${k}"]`), hx = el.querySelector(`[data-hex="${k}"]`);
    if (c && c.value.toUpperCase() !== v.toUpperCase()) c.value = v;
    if (hx && document.activeElement !== hx) hx.value = v.toUpperCase();
    later(false);
  }
  el.addEventListener('input', e => {
    const tk = e.target.closest('[data-tok]'); if (tk) return setTok(tk.dataset.tok, tk.value);
    const hx = e.target.closest('[data-hex]'); if (hx) { let v = hx.value.trim(); if (!v.startsWith('#')) v = '#' + v; return setTok(hx.dataset.hex, v); }
    const r = e.target.closest('[data-range]');
    if (r) { const k = r.dataset.range; s[k] = +r.value; applySettings(); const o = r.parentElement.querySelector('output'); if (o) o.textContent = k === 'depth' ? (s[k] ? s[k] + ' px' : t('look.flat')) : Math.round(s[k] * 100) + '%'; later(false); }
  });
  el.addEventListener('click', async e => {
    const pr = e.target.closest('[data-preset]');
    if (pr) { const k = pr.dataset.preset; if (k === 'ios') { s.palette = null; s.preset = null; } else { s.palette = { ...PRESETS.find(p => p[0] === k)[1] }; s.preset = k; } saveApp(); applySettings(); haptic('tap'); return refresh(); }
    const f = e.target.closest('[data-font]'); if (f) { s.font = f.dataset.font; saveApp(); applySettings(); el.querySelectorAll('[data-font]').forEach(b => b.classList.toggle('on', b === f)); return; }
    const w = e.target.closest('[data-sw]'); if (w) { const k = w.dataset.sw; s[k] = !(s[k] !== false && s[k]); saveApp(); applySettings(); w.classList.toggle('on', s[k]); return; }
    if (e.target.closest('[data-export]')) return themeExport();
    if (e.target.closest('[data-import]')) return themeImport().then(ok => ok && refresh());
    if (e.target.closest('[data-resetlook]') && await confirmBox(t('look.reset'), t('look.resetText'), t('look.resetOk'))) {
      Object.assign(s, { palette: null, preset: null, font: 'sofia', textSize: 1, radius: 1, depth: 0, moduleColors: true }); saveApp(); applySettings(); return refresh();
    }
  });
};

/* a theme code: the palette and the shape settings as JSON text, to copy, save or send to someone */
const THEME_KEYS = ['palette', 'font', 'textSize', 'radius', 'depth', 'moduleColors'];
function themeExport() {
  const s = APP.settings, code = JSON.stringify({ shelly: 'theme', v: 1, ...Object.fromEntries(THEME_KEYS.map(k => [k, s[k]])) });
  sheet({ title: t('look.code'), body: `<p class="muted small">${esc(t('look.codeCopyHint'))}</p><textarea rows="6" readonly class="field mono">${esc(code)}</textarea>`,
    actions: [{ id: 'copy', label: t('look.copyCode'), icon: 'copy', kind: 'primary' }],
    onMount: sh => { const ta = sh.querySelector('textarea'); ta.addEventListener('focus', () => ta.select()); } })
    .then(async v => { if (v !== 'copy') return; try { await navigator.clipboard.writeText(code); toast(t('look.copied'), 'good'); } catch (e) { toast(t('code.copyFail')); } });
}
async function themeImport() {
  let txt = '';
  const v = await sheet({ title: t('look.pasteCode'), body: `<textarea rows="6" class="field mono" data-code placeholder='{"shelly":"theme", …}'></textarea>`,
    actions: [{ id: 'go', label: t('look.apply'), kind: 'primary' }], onMount: sh => sh.querySelector('[data-code]').addEventListener('input', e => { txt = e.target.value; }) });
  if (v !== 'go') return false;
  try {
    const o = JSON.parse(txt), s = APP.settings;
    if (!o || typeof o !== 'object') throw 0;
    if (o.palette === null) s.palette = null;
    else if (isObj(o.palette)) { const p = {}; TOKLIST.forEach(k => { if (isHex(o.palette[k])) p[k] = o.palette[k].toUpperCase(); }); if (Object.keys(p).length < TOKLIST.length) throw 0; s.palette = p; s.preset = 'custom'; }
    if (FONTS.some(f => f[0] === o.font)) s.font = o.font;
    for (const [k, a, b] of [['textSize', 0.85, 1.3], ['radius', 0, 2], ['depth', 0, 8]]) if (isFinite(o[k])) s[k] = clamp(+o[k], a, b);
    if (typeof o.moduleColors === 'boolean') s.moduleColors = o.moduleColors;
    saveApp(); applySettings(); toast(t('look.applied'), 'good'); return true;
  } catch (e) { toast(t('look.badCode')); return false; }
}
