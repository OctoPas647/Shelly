/* ================= Home: the module library, folders and module progress (D17) ================= */
const modIcon = (m, id) => (typeof m.icon === 'string' && /[./]/.test(m.icon) ? `<img data-media="${esc(m.icon)}" alt="">` : `<span>${esc(m.icon || m.title.trim().charAt(0).toUpperCase())}</span>`);

/* The pills on top of the app tabs: streak (with a freeze held), gems, XP */
function headPills() {
  const streak = streakNow();
  return `<div class="head-stats">
    <span class="pill flame${streak ? ' on' : ''}" title="${esc(t('lib.streak'))}">${icon('flame')}<span class="num">${streak}</span>${APP.freezes ? `<i class="frz" title="${esc(tn('gem.freezes', APP.freezes))}">${icon('snow')}</i>` : ''}</span>
    <span class="pill gem" title="${esc(t('gem.gems'))}">${icon('gem')}<span class="num">${APP.gems || 0}</span></span>
    <span class="pill xp" title="${esc(t('lib.xp'))}">${icon('bolt')}<span class="num">${APP.xp}</span></span></div>`;
}
/* today's goal as a small ring (D4) */
function goalCard() {
  const today = APP.days[todayKey()] || 0, goal = APP.goals.daily || 30, done = today >= goal;
  return `<button class="goalcard card${done ? ' done' : ''}" data-gotab="profile">${ring(today / goal, done ? icon('check') : `<span class="num">${today}</span>`, 'small goal-ring')}
    <span><b>${esc(done ? t('goal.doneToday') : t('goal.today'))}</b><small>${esc(t('goal.progress', { a: today, b: goal }))}</small></span>${icon('next', 'chev')}</button>`;
}

/* One module card with progress bar, tappable % progress pill, and quick menu */
function moduleCardHTML({ rec, prog, m }) {
  m = m || prepareModule(rec.json);
  const st = moduleStats(m, prog), c = accentFor(m), pctNum = Math.round(st.pct * 100);
  const pctCls = pctNum >= 100 && (st.total || st.examsTaken) ? ' done' : (st.done || st.tried || st.examsTaken || st.tasksTried ? ' started' : '');
  let line = st.total ? tn('n.lessonsDone', st.total, { done: st.done }) : (st.examsTaken ? tn('n.examsDone', st.examsTaken) : tn('n.exams', m.exams.length));
  if (st.total && !st.done && st.tried) line += ' · ' + tn('prog.tried', st.tried);
  const g = APP.goals.modules[m.id], days = g && g.date ? daysBetween(todayKey(), g.date) : null;
  const extra = [
    st.total && st.examsTaken ? `<span class="mc-mitem">${icon('layers')}${esc(tn('n.examsDone', st.examsTaken))}</span>` : '',
    prog.xp ? `<span class="mc-mitem">${icon('bolt')}${prog.xp}</span>` : '',
    days != null && days >= 0 ? `<span class="mc-mitem">${icon('calendar')}${esc(days === 0 ? t('goal.examToday') : tn('goal.daysLeft', days))}</span>` : ''
  ].filter(Boolean).join('<span class="mc-sep" aria-hidden="true">·</span>');
  return `<div class="modcard" style="--accent:${c};--accent-ink:${inkOn(c)}" lang="${esc(m.lang)}">
    <button class="mc-open" data-open="${esc(m.id)}" type="button">
      <div class="mc-icon" data-mod="${esc(m.id)}">${modIcon(m)}</div>
      <div class="mc-main"><b>${esc(m.title)}</b>${m.subtitle ? `<small>${esc(m.subtitle)}</small>` : ''}
        ${bar(st.pct)}<span class="mc-meta" lang="${UI_LANG}"><span class="mc-mitem">${esc(line)}</span>${extra ? '<span class="mc-sep" aria-hidden="true">·</span>' + extra : ''}</span></div>
    </button>
    <div class="mc-side" lang="${UI_LANG}">
      <button class="mc-pct num${pctCls}" data-mod-prog="${esc(m.id)}" type="button" aria-label="${esc(t('prog.view'))}" title="${esc(t('prog.view'))}">${pctCls === ' done' ? icon('check') : ''}${pctNum}%</button>
      <button class="iconbtn mc-more" data-mod-menu="${esc(m.id)}" type="button" aria-label="${esc(t('mod.menu'))}">${icon('more')}</button>
    </div></div>`;
}

/* One folder card on the Library screen: icon, name, combined progress, module preview chips */
function folderCardHTML(folder, items) {
  const fst = folderStats(items), fc = folder.color || '#007AFF', pctNum = Math.round(fst.pct * 100);
  const pctCls = items.length && pctNum >= 100 && (fst.lessonsTotal || fst.examsTaken) ? ' done' : (fst.lessonsDone || fst.lessonsTried || fst.examsTaken ? ' started' : '');
  const chips = items.length ? `<div class="fc-mods">${items.slice(0, 3).map(({ m }) => `<span class="fc-chip" style="--mc:${accentFor(m)}" lang="${esc(m.lang)}"><i></i>${esc(m.title)}</span>`).join('')}${items.length > 3 ? `<span class="fc-chip more num">+${items.length - 3}</span>` : ''}</div>` : '';
  const fmeta = [
    `<span class="mc-mitem">${esc(tn('n.modules', items.length))}</span>`,
    fst.lessonsTotal ? `<span class="mc-mitem">${esc(tn('n.lessonsDone', fst.lessonsTotal, { done: fst.lessonsDone }))}</span>` : '',
    fst.xp ? `<span class="mc-mitem">${icon('bolt')}${fst.xp}</span>` : ''
  ].filter(Boolean).join('<span class="mc-sep" aria-hidden="true">·</span>');
  return `<div class="foldercard" style="--accent:${esc(fc)};--accent-ink:${inkOn(fc)}" lang="${UI_LANG}">
    <button class="fc-open" data-folder="${esc(folder.id)}" type="button">
      <div class="fc-icon"><span>${esc(folder.icon || '📁')}</span></div>
      <div class="fc-main"><b>${esc(folder.name)}</b>
        ${items.length ? bar(fst.pct) : ''}
        <span class="mc-meta">${fmeta}</span>
        ${chips}</div>
    </button>
    <div class="mc-side">
      ${items.length ? `<span class="mc-pct num${pctCls}">${pctCls === ' done' ? icon('check') : ''}${pctNum}%</span>` : '<span class="mc-pct num">—</span>'}
      <button class="iconbtn mc-more" data-folder-menu="${esc(folder.id)}" type="button" aria-label="${esc(t('fld.menu'))}">${icon('more')}</button>
    </div></div>`;
}

SCREENS.library = async el => {
  const mods = await listModules(), today = APP.days[todayKey()] || 0;
  const items = mods.map(x => ({ ...x, m: prepareModule(x.rec.json) }));
  const folders = APP.folders || [];
  const inFolder = new Set(folders.flatMap(f => f.modules));
  const loose = items.filter(x => !inFolder.has(x.rec.id));
  const hour = new Date().getHours(), hello = t(hour < 5 ? 'hi.night' : hour < 12 ? 'hi.morning' : hour < 18 ? 'hi.day' : 'hi.evening');
  const name = (APP.profile.name || '').trim().split(/\s+/)[0];
  const newFldBtn = `<button class="btn ghost small new-fld-btn" data-new-folder type="button">${icon('folderPlus')}${esc(t('fld.new'))}</button>`;
  let body = '';
  if (folders.length) {
    const fCards = folders.map(f => folderCardHTML(f, items.filter(x => f.modules.includes(x.rec.id)))).join('');
    body += `<div class="sec-head"><h2 class="sec-title">${esc(t('fld.title'))}</h2>${newFldBtn}</div><div class="folderlist">${fCards}</div>`;
    if (loose.length) body += `<h2 class="sec-title">${esc(t('fld.other'))}</h2><div class="modlist">${loose.map(moduleCardHTML).join('')}</div>`;
  } else if (items.length) {
    body += `<div class="sec-head"><h2 class="sec-title">${esc(t('lib.mine'))}</h2>${newFldBtn}</div><div class="modlist">${items.map(moduleCardHTML).join('')}</div>`;
  } else {
    body += emptyLibrary();
  }
  el.innerHTML = `
    <header class="apphead"><div class="brand">${esc(APP_NAME)}</div>${headPills()}</header>
    <section class="pad" lang="${UI_LANG}">
      <h1 class="hello">${esc(name ? t('hi.named', { hi: hello, name }) : hello)}</h1>
      <p class="muted">${esc(mods.length ? (today ? t('lib.today', { xp: today }) : t('lib.pick')) : t('lib.emptySub'))}</p>
      ${mods.length ? goalCard() : ''}
      ${body}
      <button class="addcard" data-add type="button">${icon('plus')}<span><b>${esc(t('lib.add'))}</b><small>${esc(t('lib.addHint'))}</small></span></button>
      ${!mods.length && !folders.length ? `<button class="btn ghost block new-fld-empty" data-new-folder type="button">${icon('folderPlus')}${esc(t('fld.new'))}</button>` : ''}
    </section>`;
  el.querySelectorAll('.mc-icon[data-mod]').forEach(x => hydrateMedia(x, x.dataset.mod));
  el.addEventListener('click', e => {
    const p = e.target.closest('[data-mod-prog]'); if (p) return moduleProgressSheet(p.dataset.modProg);
    const mm = e.target.closest('[data-mod-menu]'); if (mm) return libraryModuleMenu(mm.dataset.modMenu);
    const fm = e.target.closest('[data-folder-menu]'); if (fm) return folderMenu(fm.dataset.folderMenu);
    const f = e.target.closest('[data-folder]'); if (f) return go('folder', { id: f.dataset.folder });
    const o = e.target.closest('[data-open]'); if (o) return go('module', { id: o.dataset.open });
    const g = e.target.closest('[data-gotab]'); if (g) return goTab(g.dataset.gotab);
    if (e.target.closest('[data-new-folder]')) return folderEditorSheet(null).then(ok => ok && refresh());
    if (e.target.closest('[data-add]')) return pickAndAdd();
  });
};

/* ---------- Folder screen: combined progress + the modules inside ---------- */
SCREENS.folder = async (el, { id }) => {
  const folder = folderById(id);
  if (!folder) { home(); return; }
  const mods = await listModules();
  const items = mods.filter(x => folder.modules.includes(x.rec.id)).map(x => ({ ...x, m: prepareModule(x.rec.json) }));
  const fst = folderStats(items), fc = folder.color || '#007AFF';
  el.style.setProperty('--accent', fc); el.style.setProperty('--accent-ink', inkOn(fc));
  el.innerHTML = `
    <div class="hero folder-hero">
      ${topbar('', { right: `<button class="iconbtn" data-folder-menu="${esc(folder.id)}" aria-label="${esc(t('fld.menu'))}">${icon('more')}</button>`, cls: 'on-accent no-large' })}
      <div class="hero-body"><div class="hero-icon"><span>${esc(folder.icon || '📁')}</span></div>
        <div class="hero-text"><h1>${esc(folder.name)}</h1><p>${esc(items.length ? tn('n.modules', items.length) : t('fld.empty'))}</p></div>
        ${items.length ? ring(fst.pct, Math.round(fst.pct * 100) + '%', 'on-accent') : ''}</div>
      ${items.length ? `<div class="hero-stats" lang="${UI_LANG}">
        ${fst.lessonsTotal ? `<span>${icon('book')}${esc(tn('n.lessonsDone', fst.lessonsTotal, { done: fst.lessonsDone }))}</span>` : ''}
        ${fst.examsTaken ? `<span>${icon('layers')}${esc(tn('n.examsDone', fst.examsTaken))}</span>` : ''}
        <span>${icon('bolt')}${fst.xp} XP</span></div>` : ''}
    </div>
    <div class="pad" lang="${UI_LANG}">
      ${items.length ? `<div class="modlist">${items.map(moduleCardHTML).join('')}</div>`
        : `<div class="card empty-tab"><h3>${icon('folder')}${esc(t('fld.empty'))}</h3><p class="muted">${esc(t('fld.emptyText'))}</p>
            ${mods.length ? `<button class="btn accent" data-pick-mods type="button">${icon('plus')}${esc(t('fld.pickMods'))}</button>` : ''}</div>`}
      ${mods.length && items.length ? `<button class="btn ghost block folder-pick-btn" data-pick-mods type="button">${icon('grid')}${esc(t('fld.pickMods'))}</button>` : ''}
      <button class="addcard" data-add-here type="button">${icon('plus')}<span><b>${esc(t('fld.addHere'))}</b><small>${esc(t('lib.addHint'))}</small></span></button>
    </div>`;
  el.querySelector('.hero .topbar').classList.add('no-large');
  el.querySelectorAll('.mc-icon[data-mod]').forEach(x => hydrateMedia(x, x.dataset.mod));
  el.addEventListener('click', e => {
    const p = e.target.closest('[data-mod-prog]'); if (p) return moduleProgressSheet(p.dataset.modProg);
    const mm = e.target.closest('[data-mod-menu]'); if (mm) return libraryModuleMenu(mm.dataset.modMenu);
    const fm = e.target.closest('[data-folder-menu]'); if (fm) return folderMenu(fm.dataset.folderMenu, { inFolder: true });
    const o = e.target.closest('[data-open]'); if (o) return go('module', { id: o.dataset.open });
    if (e.target.closest('[data-pick-mods]')) return folderModulesSheet(folder.id).then(ok => ok && refresh());
    if (e.target.closest('[data-add-here]')) return pickAndAdd(folder.id);
  });
};

function emptyLibrary() {
  return `<div class="empty">
    <svg viewBox="0 0 200 140" class="empty-art" aria-hidden="true">
      <rect x="38" y="30" width="96" height="78" rx="14" class="ea-back"/><rect x="58" y="20" width="96" height="78" rx="14" class="ea-mid"/>
      <rect x="78" y="10" width="96" height="78" rx="14" class="ea-front"/><path d="M126 34v30M111 49h30" class="ea-plus"/>
      <circle cx="40" cy="118" r="5" class="ea-dot"/><circle cx="170" cy="112" r="4" class="ea-dot2"/><circle cx="182" cy="28" r="3" class="ea-dot"/>
    </svg>
    <h2>${esc(t('lib.emptyTitle'))}</h2><p>${esc(t('lib.emptyText'))}</p></div>`;
}

/* ---------- Folder sheets: create/edit, pick modules, move module, folder menu ---------- */
function folderModChecklistHTML(items, selectedSet, currentFolderId) {
  if (!items.length) return `<p class="muted small">${esc(t('fld.noMods'))}</p>`;
  return `<div class="fmod-list">${items.map(({ rec, prog, m }) => {
    const st = moduleStats(m, prog), c = accentFor(m), checked = selectedSet.has(rec.id);
    const other = folderOf(rec.id);
    const inOther = other && other.id !== currentFolderId ? other.name : '';
    return `<label class="fmod-row${checked ? ' on' : ''}" style="--accent:${c};--accent-ink:${inkOn(c)}">
      <input type="checkbox" data-fmod="${esc(rec.id)}"${checked ? ' checked' : ''}>
      <div class="mc-icon tiny" data-mod="${esc(m.id)}">${modIcon(m)}</div>
      <span class="fmod-text"><b lang="${esc(m.lang)}">${esc(m.title)}</b>
        <small lang="${UI_LANG}">${Math.round(st.pct * 100)}%${st.total ? ' · ' + esc(tn('n.lessonsDone', st.total, { done: st.done })) : ''}${inOther ? ' · ' + esc(t('fld.inOther', { name: inOther })) : ''}</small></span>
    </label>`;
  }).join('')}</div>`;
}

async function folderEditorSheet(folderId, preselectIds = []) {
  const existing = folderId ? folderById(folderId) : null;
  const mods = await listModules(), items = mods.map(x => ({ ...x, m: prepareModule(x.rec.json) }));
  const draft = existing
    ? { name: existing.name, icon: existing.icon || '📁', color: existing.color || '#007AFF', modules: new Set(existing.modules) }
    : { name: '', icon: '📁', color: FOLDER_COLORS[(APP.folders || []).length % FOLDER_COLORS.length], modules: new Set(preselectIds) };
  const v = await sheet({
    title: existing ? t('fld.edit') : t('fld.new'),
    body: `
      <div class="fld-preview" style="--accent:${esc(draft.color)};--accent-ink:${inkOn(draft.color)}">
        <div class="fc-icon"><span>${esc(draft.icon)}</span></div>
        <div><b data-fprev-name>${esc(draft.name || t('fld.new'))}</b><small data-fprev-cnt>${esc(tn('n.modules', draft.modules.size))}</small></div>
      </div>
      <label class="fld"><span>${esc(t('fld.name'))}</span>
        <input class="field" data-fname maxlength="40" value="${esc(draft.name)}" placeholder="${esc(t('fld.namePh'))}" autocomplete="off"></label>
      <p class="fx-title">${esc(t('fld.icon'))}</p>
      <div class="avgrid">${FOLDER_ICONS.map(ic => `<button type="button" data-fic="${ic}" class="${ic === draft.icon ? 'on' : ''}">${ic}</button>`).join('')}</div>
      <p class="fx-title">${esc(t('fld.color'))}</p>
      <div class="swatches">${FOLDER_COLORS.map(c => `<button type="button" data-fcol="${c}" style="--sw:${c}" class="${c === draft.color ? 'on' : ''}" aria-label="${c}"></button>`).join('')}</div>
      ${items.length ? `<p class="fx-title">${esc(t('fld.modules'))}</p><p class="muted small">${esc(t('fld.modulesHint'))}</p>${folderModChecklistHTML(items, draft.modules, existing ? existing.id : null)}` : ''}`,
    actions: [{ id: 'cancel', label: t('btn.cancel') }, { id: 'save', label: t('btn.save'), kind: 'primary' }],
    onMount: (s, o) => {
      s.querySelectorAll('.mc-icon[data-mod]').forEach(x => hydrateMedia(x, x.dataset.mod));
      const inp = s.querySelector('[data-fname]'), saveBtn = s.querySelector('[data-act="save"]');
      const prev = s.querySelector('.fld-preview'), pName = s.querySelector('[data-fprev-name]'), pCnt = s.querySelector('[data-fprev-cnt]');
      const syncSave = () => { if (saveBtn) saveBtn.disabled = !draft.name.trim(); };
      syncSave();
      if (!existing && inp) setTimeout(() => inp.focus(), 80);
      inp.addEventListener('input', () => { draft.name = inp.value; pName.textContent = draft.name.trim() || t('fld.new'); syncSave(); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && draft.name.trim()) { e.preventDefault(); o.close('save'); } });
      s.addEventListener('click', e => {
        const ic = e.target.closest('[data-fic]');
        if (ic) { draft.icon = ic.dataset.fic; prev.querySelector('.fc-icon span').textContent = draft.icon; s.querySelectorAll('[data-fic]').forEach(b => b.classList.toggle('on', b === ic)); }
        const cl = e.target.closest('[data-fcol]');
        if (cl) { draft.color = cl.dataset.fcol; prev.style.setProperty('--accent', draft.color); prev.style.setProperty('--accent-ink', inkOn(draft.color)); s.querySelectorAll('[data-fcol]').forEach(b => b.classList.toggle('on', b === cl)); }
      });
      s.addEventListener('change', e => {
        if (!e.target.matches('[data-fmod]')) return;
        const id = e.target.dataset.fmod;
        if (e.target.checked) draft.modules.add(id); else draft.modules.delete(id);
        e.target.closest('.fmod-row')?.classList.toggle('on', e.target.checked);
        pCnt.textContent = tn('n.modules', draft.modules.size);
      });
    }
  });
  if (v !== 'save') return null;
  if (!draft.name.trim()) { toast(t('fld.nameReq')); return null; }
  const saved = existing
    ? updateFolder(existing.id, { name: draft.name, icon: draft.icon, color: draft.color, modules: [...draft.modules] })
    : createFolder({ name: draft.name, icon: draft.icon, color: draft.color, modules: [...draft.modules] });
  if (saved) toast(t(existing ? 'fld.saved' : 'fld.created'), 'good');
  return saved;
}

async function folderModulesSheet(folderId) {
  const folder = folderById(folderId); if (!folder) return false;
  const mods = await listModules(), items = mods.map(x => ({ ...x, m: prepareModule(x.rec.json) }));
  const sel = new Set(folder.modules);
  const v = await sheet({
    title: folder.name,
    body: `<p class="muted small">${esc(t('fld.modulesHint'))}</p>${folderModChecklistHTML(items, sel, folder.id)}`,
    actions: [{ id: 'cancel', label: t('btn.cancel') }, { id: 'save', label: t('btn.save'), kind: 'primary' }],
    onMount: s => {
      s.querySelectorAll('.mc-icon[data-mod]').forEach(x => hydrateMedia(x, x.dataset.mod));
      s.addEventListener('change', e => {
        if (!e.target.matches('[data-fmod]')) return;
        const id = e.target.dataset.fmod;
        if (e.target.checked) sel.add(id); else sel.delete(id);
        e.target.closest('.fmod-row')?.classList.toggle('on', e.target.checked);
      });
    }
  });
  if (v !== 'save') return false;
  updateFolder(folder.id, { modules: [...sel] });
  toast(t('fld.saved'), 'good');
  return true;
}

async function folderMenu(folderId, opts = {}) {
  const f = folderById(folderId); if (!f) return;
  const idx = APP.folders.findIndex(x => x.id === folderId);
  const actions = [
    { id: 'pick', label: t('fld.pickMods'), icon: 'grid', kind: 'ghost row' },
    { id: 'edit', label: t('fld.edit'), icon: 'pen', kind: 'ghost row' }
  ];
  if (idx > 0) actions.push({ id: 'up', label: t('fld.moveUp'), icon: 'up', kind: 'ghost row' });
  if (idx >= 0 && idx < APP.folders.length - 1) actions.push({ id: 'down', label: t('fld.moveDown'), icon: 'down', kind: 'ghost row' });
  actions.push({ id: 'del', label: t('fld.delete'), icon: 'trash', kind: 'ghost row danger-text' });
  const v = await sheet({ title: `${f.icon || '📁'} ${f.name}`, body: '', actions });
  if (v === 'pick') return folderModulesSheet(folderId).then(ok => ok && refresh());
  if (v === 'edit') return folderEditorSheet(folderId).then(ok => ok && refresh());
  if (v === 'up') { moveFolder(folderId, -1); return refresh(); }
  if (v === 'down') { moveFolder(folderId, 1); return refresh(); }
  if (v === 'del' && await confirmBox(t('fld.deleteTitle'), t('fld.deleteText', { name: f.name }), t('fld.delete'), true)) {
    deleteFolder(folderId); toast(t('fld.deleted'));
    if (opts.inFolder) home(); else refresh();
  }
}

async function moveToFolderSheet(modId) {
  const cur = folderOf(modId), folders = APP.folders || [];
  const rows = [
    `<button class="ios-row" data-act="pick:none" type="button"><span class="ios-ic">${icon('home')}</span><span class="ios-row-text"><b>${esc(t('fld.noneFull'))}</b></span>${!cur ? icon('check', 'ios-check') : ''}</button>`,
    ...folders.map(f => `<button class="ios-row" data-act="pick:${esc(f.id)}" type="button"><span class="ios-ic fld-ic" style="background:color-mix(in srgb, ${esc(f.color)} 18%, transparent)">${esc(f.icon || '📁')}</span><span class="ios-row-text"><b>${esc(f.name)}</b><small>${esc(tn('n.modules', f.modules.length))}</small></span>${cur && cur.id === f.id ? icon('check', 'ios-check') : ''}</button>`)
  ].join('');
  const v = await sheet({
    title: t('fld.move'),
    body: `<div class="ios-group">${rows}</div>`,
    actions: [{ id: 'new', label: t('fld.new'), icon: 'folderPlus', kind: 'ghost' }, { id: 'cancel', label: t('btn.cancel') }]
  });
  if (!v || v === 'cancel') return false;
  if (v === 'new') { const created = await folderEditorSheet(null, [modId]); return !!created; }
  if (v === 'pick:none') { setModuleFolder(modId, null); toast(t('fld.removedFrom')); return true; }
  if (v.startsWith('pick:')) {
    const target = setModuleFolder(modId, v.slice(5));
    if (target) toast(t('fld.moved', { name: target.name }), 'good');
    return true;
  }
  return false;
}

async function libraryModuleMenu(modId) {
  const m = await loadModule(modId); if (!m) return;
  const p = await loadProgress(modId), fld = folderOf(modId);
  const v = await sheet({
    title: m.title, body: '', actions: [
      { id: 'progress', label: t('prog.view'), icon: 'chart', kind: 'ghost row' },
      { id: 'folder', label: fld ? `${t('fld.move')} · ${fld.name}` : t('fld.move'), icon: 'folder', kind: 'ghost row' },
      { id: 'dash', label: t('tab.dash'), icon: 'target', kind: 'ghost row' },
      { id: 'share', label: t('mod.share'), icon: 'share', kind: 'ghost row' },
      { id: 'reset', label: t('mod.reset'), icon: 'reset', kind: 'ghost row' },
      { id: 'remove', label: t('mod.remove'), icon: 'trash', kind: 'ghost row danger-text' }
    ]
  });
  if (!v) return;
  if (v === 'progress') return moduleProgressSheet(modId);
  if (v === 'folder') return moveToFolderSheet(modId).then(ok => ok && refresh());
  if (v === 'dash') return openModule(modId, 'mdash');
  return moduleAction(m, p, v);
}

/* ---------- Module progress detail sheet (D17) ---------- */
async function moduleProgressSheet(modId, opts = {}) {
  const m = await loadModule(modId); if (!m) return;
  const p = await loadProgress(modId), s = await statsGet(modId), st = moduleStats(m, p);
  const c = accentFor(m), pctNum = Math.round(st.pct * 100), fld = folderOf(m.id);
  const completed = pctNum >= 100 && (st.total || st.examsTaken);
  const started = !completed && (st.done || st.tried || st.examsTaken || st.tasksTried || p.xp);
  const statusKey = completed ? 'prog.completed' : started ? 'prog.inProgress' : 'prog.notStarted';
  const statusCls = completed ? 'done' : started ? 'started' : 'idle';
  const mins = Math.round(studySecs(s) / 60);
  const acc = st.taskAttempts ? Math.round(st.taskRight / st.taskAttempts * 100) : null;
  const kpis = [];
  if (st.total) kpis.push(chStat(t('st.lessons'), `${st.done}/${st.total}`, { sub: st.tried ? tn('prog.tried', st.tried) : pctNum + '%' }));
  if (st.unitsTotal) kpis.push(chStat(t('prog.units'), `${st.unitsDone}/${st.unitsTotal}`, { sub: tn('n.units', st.unitsTotal) }));
  if (st.tasksTotal) kpis.push(chStat(t('prog.tasks'), `${st.tasksDone}/${st.tasksTotal}`, { sub: acc != null ? t('prog.accuracy', { p: acc }) : '' }));
  kpis.push(chStat('XP', p.xp || 0, { sub: mins ? mins + ' min' : '' }));

  const unitsHTML = m.units.length ? `<h3 class="ios-group-title">${esc(t('prog.byUnit'))}</h3>
    <div class="prog-units">${m.units.map((u, idx) => {
      const us = st.units[idx], up = Math.round(us.pct * 100);
      const lessonsHTML = u.lessons.map(l => {
        const ls = lessonState(p, l);
        const cls = ls.done ? 'done' : ls.runs ? 'tried' : 'new';
        const right = ls.runs ? `<span class="prog-lscore num">${Math.round(ls.best * 100)}%</span>` : `<span class="prog-lscore muted">${esc(t('prog.unstarted'))}</span>`;
        return `<button class="prog-lrow ${cls}" data-open-lesson="${esc(l.id)}" type="button">
          <span class="prog-dot">${ls.done ? icon('check') : ''}</span>
          <span class="prog-ltitle" lang="${esc(m.lang)}">${esc(l.title)}</span>${right}</button>`;
      }).join('');
      return `<details class="prog-unit"${m.units.length <= 3 ? ' open' : ''}>
        <summary class="prog-uhead">
          <div class="prog-utop"><b lang="${esc(m.lang)}">${esc(u.title)}</b><span class="prog-ucnt num">${us.done}/${us.total} · ${up}%</span>${icon('down', 'prog-chev')}</div>
          ${bar(us.pct)}
        </summary>
        <div class="prog-lessons">${lessonsHTML}</div>
      </details>`;
    }).join('')}</div>` : '';

  const examsHTML = m.exams.length ? `<h3 class="ios-group-title">${esc(t('mod.exams'))}</h3>
    <div class="ios-group">${m.exams.map(x => {
      const best = st.best[x.id], tries = (p.exams || []).filter(e => e.exam === x.id).length;
      const res = best ? applyScale(m.scales[x.scale], best.points, best.max, m.lang) : null;
      return `<div class="ios-row"><span class="ios-ic">${icon('layers')}</span>
        <span class="ios-row-text"><b lang="${esc(m.lang)}">${esc(x.title)}</b>
          <small>${esc(tries ? tn('n.tries', tries) : t('prog.noExamYet'))}</small></span>
        ${res ? `<span class="prog-exres num" lang="${esc(m.lang)}">${esc(res.text)}</span>` : ''}</div>`;
    }).join('')}</div>` : '';

  const actions = !opts.inModule
    ? [{ id: 'dash', label: t('tab.dash'), icon: 'chart', kind: 'ghost' }, { id: 'open', label: t('prog.openMod'), kind: 'primary' }]
    : opts.fromDash
      ? [{ id: 'close', label: t('btn.close'), kind: 'primary' }]
      : [{ id: 'dash', label: t('dr.toDash'), icon: 'chart', kind: 'ghost' }, { id: 'close', label: t('btn.close'), kind: 'primary' }];

  let jumpLesson = null;
  const v = await sheet({
    title: t('prog.module'),
    wide: true,
    body: `<div class="prog-sheet" style="--accent:${c};--accent-ink:${inkOn(c)}" lang="${UI_LANG}">
      <div class="prog-head">
        <div class="mc-icon" data-mod="${esc(m.id)}">${modIcon(m)}</div>
        <div class="prog-title">
          <b lang="${esc(m.lang)}">${esc(m.title)}</b>
          <div class="prog-badges"><span class="prog-status ${statusCls}">${esc(t(statusKey))}</span>
            ${fld ? `<span class="prog-fld-pill">${esc(fld.icon || '📁')} ${esc(fld.name)}</span>` : ''}</div>
        </div>
        ${ring(st.pct, pctNum + '%')}
      </div>
      <div class="kpis two">${kpis.join('')}</div>
      ${unitsHTML}${examsHTML}
    </div>`,
    actions,
    onMount: (sh, o) => {
      sh.querySelectorAll('.mc-icon[data-mod]').forEach(x => hydrateMedia(x, x.dataset.mod));
      if (motionOn()) sh.querySelectorAll('.ring .fill').forEach(circle => {
        const to = circle.getAttribute('stroke-dashoffset'), from = circle.getAttribute('stroke-dasharray');
        circle.style.transition = 'none'; circle.setAttribute('stroke-dashoffset', from);
        requestAnimationFrame(() => requestAnimationFrame(() => { circle.style.transition = ''; circle.setAttribute('stroke-dashoffset', to); }));
      });
      sh.addEventListener('click', e => {
        const lbtn = e.target.closest('[data-open-lesson]');
        if (lbtn) { jumpLesson = lbtn.dataset.openLesson; o.close('lesson'); }
      });
    }
  });
  if (v === 'lesson' && jumpLesson) {
    if (!opts.inModule) { const cur = NAV[NAV.length - 1]; if (cur) { cur.y = window.scrollY; leave(cur); } NAV.push({ screen: 'module', params: { id: m.id } }); }
    return go('lesson', { id: m.id, lesson: jumpLesson });
  }
  if (v === 'open') return go('module', { id: m.id });
  if (v === 'dash') return opts.inModule ? goTab('mdash') : openModule(m.id, 'mdash');
}

async function pickAndAdd(folderId = null) { const f = await Native.pickFile(); if (f) addModuleFlow(f, folderId); }

/* The whole "someone gave me a module file" flow */
async function addModuleFlow(file, targetFolderId = null) {
  const wait = waitSheet(t('imp.reading'));
  let info;
  try { info = await inspectModuleFile(file); } catch (e) { info = { fatal: 'notZip' }; }
  wait.close();
  if (info.fatal) return sheet({ title: t('imp.cantTitle'), body: `<p>${esc(t('imp.' + info.fatal))}</p>${info.detail ? `<p class="muted small">${esc(info.detail)}</p>` : ''}`, actions: [{ id: 'ok', label: t('btn.ok'), kind: 'primary' }] });
  if (info.errors.length) {
    const list = info.errors.slice(0, 10).map(e => `<li><code>${esc(e.at)}</code> ${esc(e.msg)}</li>`).join('');
    return sheet({ title: t('imp.brokenTitle'), body: `<p>${esc(t('imp.broken', { title: info.json.title || '?' }))}</p><ul class="errlist">${list}</ul>${info.errors.length > 10 ? `<p class="muted small">${esc(t('imp.more', { n: info.errors.length - 10 }))}</p>` : ''}`, actions: [{ id: 'ok', label: t('btn.ok'), kind: 'primary' }] });
  }
  const j = info.json, m = prepareModule(j);
  const facts = [tn('n.lessons', m.lessonList.length), tn('n.exams', m.exams.length), tn('n.tasks', Object.keys(m.taskById).length)].join(' · ');
  const progLine = p => { const s = moduleStats(m, p); return t('imp.progLine', { done: s.done, total: s.total, exams: p.exams.length, xp: p.xp }); };
  let body = `<div class="modpreview" style="--accent:${m.color};--accent-ink:${inkOn(m.color)}" lang="${esc(m.lang)}"><div class="mc-icon">${modIcon(m)}</div><div><b>${esc(m.title)}</b>${m.subtitle ? `<small>${esc(m.subtitle)}</small>` : ''}<small lang="${UI_LANG}">${esc(facts)}</small></div></div>`;
  if (j.author) body += `<p class="muted small">${esc(t('mod.by', { a: j.author }))} · ${esc(t('mod.version', { v: j.version }))}</p>`;
  let actions, title;
  if (info.existing) {
    title = t('imp.updateTitle');
    body += `<p>${esc(t('imp.update', { from: info.existing.json.version, to: j.version }))}</p>`;
    if (info.progress) {
      body += `<div class="progbox"><b>${esc(t('imp.fileHas'))}</b><span>${esc(progLine(info.progress))}</span></div>`;
      if (info.mine) body += `<div class="progbox"><b>${esc(t('imp.youHave'))}</b><span>${esc(progLine(info.mine))}</span></div>`;
      actions = [{ id: 'mine', label: t('imp.keepMine'), kind: 'primary' }, { id: 'theirs', label: t('imp.useTheirs') }, { id: 'fresh', label: t('imp.fresh') }];
    } else actions = [{ id: 'mine', label: t('imp.updateKeep'), kind: 'primary' }, { id: 'fresh', label: t('imp.updateFresh') }];
  } else if (info.progress) {
    title = t('imp.withProgTitle');
    body += `<p>${esc(t('imp.withProg'))}</p><div class="progbox"><b>${esc(t('imp.fileHas'))}</b><span>${esc(progLine(info.progress))}</span></div>`;
    actions = [{ id: 'theirs', label: t('imp.continueTheirs'), kind: 'primary' }, { id: 'fresh', label: t('imp.fresh') }];
  } else {
    title = t('imp.addTitle');
    if (j.description) body += `<p lang="${esc(m.lang)}">${esc(j.description)}</p>`;
    actions = [{ id: 'fresh', label: t('imp.add'), kind: 'primary' }];
  }
  const folders = APP.folders || [];
  let chosenFolder = targetFolderId || (info.existing && folderOf(j.id) ? folderOf(j.id).id : '');
  if (folders.length) {
    body += `<label class="fld"><span>${esc(t('fld.addTo'))}</span><select class="field" data-imp-folder>
      <option value="">${esc(t('fld.none'))}</option>
      ${folders.map(f => `<option value="${esc(f.id)}"${f.id === chosenFolder ? ' selected' : ''}>${esc((f.icon || '📁') + ' ' + f.name)}</option>`).join('')}
    </select></label>`;
  }
  if (info.warnings.length) body += `<p class="muted small">${esc(tn('imp.warnings', info.warnings.length))}</p>`;
  const choice = await sheet({
    title, body, actions: [...actions, { id: 'cancel', label: t('btn.cancel') }],
    onMount: s => { const sel = s.querySelector('[data-imp-folder]'); if (sel) sel.addEventListener('change', () => { chosenFolder = sel.value; }); }
  });
  if (!choice || choice === 'cancel') return;
  const prog = waitSheet(t('imp.installing'), true);
  try { await installModule(info, choice, f => prog.set(f)); }
  catch (e) { prog.close(); return sheet({ title: t('imp.cantTitle'), body: `<p>${esc(t('imp.storeFail'))}</p><p class="muted small">${esc(e.message || e)}</p>`, actions: [{ id: 'ok', label: t('btn.ok'), kind: 'primary' }] }); }
  if (folders.length) setModuleFolder(j.id, chosenFolder || null);
  prog.close();
  toast(info.existing ? t('imp.updated') : t('imp.added'), 'good');
  checkAchievements();
  if (NAV[NAV.length - 1]?.screen === 'folder') go('module', { id: j.id }); else openModule(j.id);
}

/* A small non-dismissable sheet with a spinner or a progress bar */
function waitSheet(text, withBar) {
  let api = { close() { }, set() { } };
  sheet({ body: `<div class="waiting"><div class="spinner"></div><p>${esc(text)}</p>${withBar ? bar(0, 'wbar') : ''}</div>`, dismiss: false, onMount: (s, o) => {
    api = { close: () => o.close(null), set: f => { const i = s.querySelector('.wbar i'); if (i) i.style.width = clamp(f, 0, 1) * 100 + '%'; } };
  } });
  return { close: () => api.close(), set: f => api.set(f) };
}

/* Files arriving from Android ("Open with…" or "Share to…") come in base64 chunks */
window.__incoming = (() => {
  let parts = [], name = '';
  return {
    begin(n) { parts = []; name = n || 'module.zip'; },
    chunk(b64) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); parts.push(u); },
    end() { const f = new File(parts, name, { type: 'application/zip' }); parts = []; const go2 = () => addModuleFlow(f); root ? go2() : setTimeout(go2, 500); }
  };
})();
