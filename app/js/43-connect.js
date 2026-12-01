/* ================= Настройки → AI and Настройки → Услуги (docs/DECISIONS.md D9, D10, D15) ================= */
SCREENS.ai = async el => {
  const st = aiState(), list = st.providers;
  const row = (p, i) => `<div class="ios-row prov${p.on === false ? ' off' : ''}"><span class="ios-ic">${icon(p.kind === 'nano' ? 'glass' : p.kind === 'gemini' ? 'star' : 'cloud')}</span>
    <span class="ios-row-text"><b>${esc(p.name || AI_KINDS[p.kind].name)}</b><small>${esc([AI_KINDS[p.kind].name, p.model, p.kind === 'openai' ? p.url : ''].filter(Boolean).join(' · '))}</small></span>
    <span class="prov-btns"><button class="iconbtn" data-up="${i}" ${i ? '' : 'disabled'} aria-label="↑">${icon('up')}</button><button class="iconbtn" data-edit="${i}" aria-label="${esc(t('pf.edit'))}">${icon('pen')}</button></span></div>`;
  el.innerHTML = `${topbar(esc(t('ai.title')))}<div class="pad settings" lang="${UI_LANG}">
    <p class="muted">${esc(t('ai.intro'))}</p>
    <h3 class="ios-group-title">${esc(t('ai.providers'))}</h3>
    ${list.length ? `<div class="ios-group">${list.map(row).join('')}</div><p class="muted small">${esc(t('ai.order'))}</p>` : `<div class="card"><p class="muted">${esc(t('ai.none'))}</p></div>`}
    <div class="btnrow"><button class="btn accent" data-add="gemini">${icon('plus')}Gemini</button><button class="btn ghost" data-add="openai">${icon('plus')}${esc(t('ai.local'))}</button>${nanoAvailable() ? `<button class="btn ghost" data-add="nano">${icon('plus')}Gemini Nano</button>` : ''}</div>
    <div class="card"><h3>${icon('bulb')}${esc(t('ai.what'))}</h3><p class="muted small">${esc(t('ai.whatText'))}</p></div>
    <div class="card"><h3>${icon('info')}${esc(t('ai.localTitle'))}</h3><p class="muted small">${esc(t('ai.localText'))}</p></div></div>`;
  el.addEventListener('click', async e => {
    const a = e.target.closest('[data-add]'); if (a) { const p = { id: uid(), kind: a.dataset.add, name: '', url: AI_KINDS[a.dataset.add].url, model: AI_KINDS[a.dataset.add].model, key: '', on: true }; if (await providerSheet(p, true)) { list.push(p); saveApp(); refresh(); } return; }
    const ed = e.target.closest('[data-edit]'); if (ed) { const i = +ed.dataset.edit, r = await providerSheet(list[i]); if (r === 'delete') list.splice(i, 1); if (r) { saveApp(); refresh(); } return; }
    const up = e.target.closest('[data-up]'); if (up) { const i = +up.dataset.up; [list[i - 1], list[i]] = [list[i], list[i - 1]]; saveApp(); refresh(); }
  });
};
async function providerSheet(p, isNew) {
  const d = { ...p }, k = AI_KINDS[d.kind];
  const v = await sheet({ title: isNew ? t('ai.add', { k: k.name }) : (d.name || k.name), body: `
    <label class="fld"><span>${esc(t('ai.name'))}</span><input class="field" data-f="name" value="${esc(d.name)}" placeholder="${esc(k.name)}"></label>
    ${d.kind !== 'nano' ? `<label class="fld"><span>${esc(t('ai.url'))}</span><input class="field mono" data-f="url" value="${esc(d.url)}" inputmode="url" spellcheck="false"></label>
    <label class="fld"><span>${esc(d.kind === 'gemini' ? t('ai.keyGemini') : t('ai.keyOpt'))}</span><input class="field mono" data-f="key" type="password" value="${esc(d.key)}" spellcheck="false" autocomplete="off"></label>
    <label class="fld"><span>${esc(t('ai.model'))}</span><input class="field mono" data-f="model" value="${esc(d.model)}" spellcheck="false" list="ai-models"><datalist id="ai-models"></datalist></label>` : `<p class="muted small">${esc(t('ai.nanoText'))}</p>`}
    <div class="rows"><div class="row"><span>${icon('check')}${esc(t('ai.on'))}</span><button class="switch${d.on !== false ? ' on' : ''}" data-on role="switch"><i></i></button></div></div>
    <p class="muted small" data-out></p>`,
    actions: [{ id: 'test', label: t('ai.test'), icon: 'bolt' }, ...(d.kind === 'openai' ? [{ id: 'models', label: t('ai.models'), icon: 'layers' }] : []), { id: 'save', label: t('btn.save'), kind: 'primary' }, ...(isNew ? [] : [{ id: 'delete', label: t('ai.remove'), kind: 'ghost row danger-text', icon: 'trash' }])],
    onMount: (s, o) => {
      s.addEventListener('input', e => { const f = e.target.dataset.f; if (f) d[f] = e.target.value.trim(); });
      s.addEventListener('click', async e => {
        if (e.target.closest('[data-on]')) { d.on = d.on === false; e.target.closest('[data-on]').classList.toggle('on', d.on); return; }
        const act = e.target.closest('[data-act]'); if (!act || !['test', 'models'].includes(act.dataset.act)) return;
        e.stopImmediatePropagation();
        const out = s.querySelector('[data-out]'); out.textContent = t('ai.thinking');
        try {
          if (act.dataset.act === 'models') {
            const r = await Net.request('GET', d.url.replace(/\/$/, '') + '/models', { headers: d.key ? { Authorization: 'Bearer ' + d.key } : {}, timeout: 15000 });
            const ids = ((await r.json()).data || []).map(x => x.id); s.querySelector('#ai-models').innerHTML = ids.map(x => `<option value="${esc(x)}">`).join('');
            if (!d.model && ids[0]) { d.model = ids[0]; s.querySelector('[data-f="model"]').value = ids[0]; }
            out.textContent = t('ai.modelsFound', { n: ids.length });
          } else { const txt = await askProvider(d, 'Reply with the single word OK.', ''); out.textContent = t('ai.works', { a: plain(txt, 60) }); }
        } catch (er) { out.textContent = t('ai.failed') + ' ' + (er.message || er); }
      }, true);
    } });
  if (v === 'save') { Object.assign(p, d); return true; }
  return v === 'delete' ? 'delete' : false;
}

SCREENS.services = async el => {
  const s = svc(), h = s.home, g = s.google, android = !!window.AndroidAuth;
  el.innerHTML = `${topbar(esc(t('sv.title')))}<div class="pad settings" lang="${UI_LANG}">
    <p class="muted">${esc(t('sv.intro'))}</p>
    <section class="card"><h3>${icon('cloud')}${esc(t('hs.title'))}</h3><p class="muted small">${esc(t('hs.text'))}</p>
      <label class="fld"><span>${esc(t('hs.url'))}</span><input class="field mono" data-h="url" value="${esc(h.url || '')}" placeholder="http://100.79.169.111:6065/" inputmode="url" spellcheck="false"></label>
      <div class="two-fld"><label class="fld"><span>${esc(t('hs.user'))}</span><input class="field" data-h="user" value="${esc(h.user || '')}" autocomplete="off"></label>
        <label class="fld"><span>${esc(t('hs.pass'))}</span><input class="field" type="password" data-h="pass" value="${esc(h.pass || '')}" autocomplete="off"></label></div>
      <div class="rows"><div class="row"><span>${icon('clock')}<span class="row-text"><b>${esc(t('hs.auto'))}</b><small>${esc(h.last ? t('hs.last', { d: fmtWhen(h.last, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : t('hs.never'))}</small></span></span><button class="switch${h.auto ? ' on' : ''}" data-hauto role="switch"><i></i></button></div></div>
      <div class="btnrow"><button class="btn ghost small" data-htest>${icon('check')}${esc(t('hs.test'))}</button><button class="btn accent small" data-hbackup>${icon('upload')}${esc(t('hs.backup'))}</button><button class="btn ghost small" data-hrestore>${icon('download')}${esc(t('bk.restore'))}</button></div></section>
    <section class="card"><h3>${icon('globe')}Google</h3><p class="muted small">${esc(t('gg.text'))}</p>
      <div class="rows"><div class="row"><span>${icon('user')}<span class="row-text"><b>${esc(g.on ? (g.email || t('gg.signedIn')) : t('gg.off'))}</b><small>${esc(android ? t('gg.android') : t('gg.web'))}</small></span></span><button class="switch${g.on ? ' on' : ''}" data-gon role="switch"><i></i></button></div></div>
      ${g.on ? `<h3 class="ios-group-title">Google Drive</h3><div class="btnrow"><button class="btn accent small" data-dbackup>${icon('upload')}${esc(t('hs.backup'))}</button><button class="btn ghost small" data-drestore>${icon('download')}${esc(t('bk.restore'))}</button></div>
      <h3 class="ios-group-title">Google Calendar</h3><p class="muted small">${esc(t('gg.calText'))}</p>
        <label class="fld"><span>${esc(t('gg.studyAt'))}</span><input class="field" type="time" data-gat value="${esc(g.studyAt || '18:00')}"></label>
        <button class="btn ghost small block" data-cal>${icon('calendar')}${esc(t('gg.calAll'))}</button>
      <h3 class="ios-group-title">Google Sheets</h3><p class="muted small">${esc(t('gg.sheetText'))}</p>
        <div class="btnrow"><button class="btn ghost small" data-sheets>${icon('upload')}${esc(t('gg.sheetSend'))}</button>${g.sheet ? `<a class="btn ghost small" href="https://docs.google.com/spreadsheets/d/${esc(g.sheet)}" target="_blank" rel="noopener">${icon('file')}${esc(t('gg.sheetOpen'))}</a>` : ''}</div>` : ''}
    </section></div>`;
  const busy = async (label, job) => { const w = waitSheet(label); try { const r = await job(); w.close(); return r; } catch (e) { w.close(); sheet({ title: t('sv.failed'), body: `<p>${esc(e.message || e)}</p>`, actions: [{ id: 'ok', label: t('btn.ok'), kind: 'primary' }] }); return null; } };
  const pickRestore = async (items, load) => {
    if (!items || !items.length) return toast(t('sv.noBackups'));
    const v = await sheet({ title: t('bk.restore'), body: '', actions: items.slice(0, 12).map((x, i) => ({ id: String(i), label: x.label, icon: 'file', kind: 'ghost row' })) });
    if (v == null) return;
    const b = await busy(t('bk.restoring'), () => load(items[+v]));
    if (b && await confirmBox(t('bk.restoreTitle'), t('bk.restoreText', { when: new Date(b.data.at).toLocaleString(UI_LANG), n: b.data.modules.length }), t('bk.restoreOk'), true)) { await restoreBackup(b); toast(t('bk.restored'), 'good'); setTimeout(() => location.reload(), 700); }
  };
  el.addEventListener('input', e => { const k = e.target.dataset.h; if (k) { h[k] = e.target.value.trim(); saveApp(); } if (e.target.matches('[data-gat]')) { g.studyAt = e.target.value; saveApp(); } });
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-hauto]')) { h.auto = !h.auto; saveApp(); e.target.closest('[data-hauto]').classList.toggle('on', h.auto); return; }
    if (e.target.closest('[data-htest]')) { if (await busy(t('hs.testing'), davTest)) toast(t('hs.ok'), 'good'); return; }
    if (e.target.closest('[data-hbackup]')) { const n = await busy(t('bk.packing'), davBackup); if (n) { toast(t('hs.done', { n }), 'good'); refresh(); } return; }
    if (e.target.closest('[data-hrestore]')) { const l = await busy(t('hs.testing'), davList); return pickRestore(l && l.map(n => ({ label: n, n })), x => davRestore(x.n)); }
    if (e.target.closest('[data-gon]')) {
      if (!g.on) { const ok = await busy(t('gg.signing'), () => gAuth(true)); if (!ok) return; g.on = true; }
      else { g.on = false; g.email = ''; gToken = null; }
      saveApp(); return refresh();
    }
    if (e.target.closest('[data-dbackup]')) { const n = await busy(t('bk.packing'), driveBackup); if (n) toast(t('hs.done', { n }), 'good'); return; }
    if (e.target.closest('[data-drestore]')) { const l = await busy(t('gg.loading'), driveList); return pickRestore(l && l.map(f => ({ label: f.name, id: f.id })), x => driveRestore(x.id)); }
    if (e.target.closest('[data-cal]')) {
      const mods = await listModules(); let n = 0;
      const r = await busy(t('gg.loading'), async () => { for (const { rec } of mods) { const m = await loadModule(rec.id); if (m && goalOf(m).date) { await calendarSync(m); n++; } } return true; });
      if (r) toast(n ? tn('gg.calDone', n) : t('gg.noDate'), n ? 'good' : ''); return;
    }
    if (e.target.closest('[data-sheets]')) { const r = await busy(t('gg.loading'), sheetsExport); if (r) { toast(tn('gg.sheetDone', r.n), 'good'); refresh(); } }
  });
};
