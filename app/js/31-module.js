/* ================= A module's own page: exams, units and lessons, and the module menu ================= */
const blockKinds = l => [...new Set(l.content.map(b => b.type).filter(x => ['image', 'audio', 'video'].includes(x)))];

/* A module has its own tab bar (D3): Учене (this screen) · Изпити · Табло (36-dash.js) · Още */
async function moduleCtx(el, id) {
  const m = await loadModule(id);
  if (!m) { toast(t('mod.gone')); home(); return null; }
  const p = await loadProgress(id), st = moduleStats(m, p), running = await idb.get('kv', 'exam:' + id);
  moduleLook(el, m); el.setAttribute('lang', m.lang);
  syncDock(NAV[NAV.length - 1].screen, { id });
  return { m, p, st, running, runningExam: running && m.exams.find(x => x.id === running.exam) };
}
/* the nav bar of a module tab: back to the Library, the module's name, its menu */
const modBar = (m, title) => topbar(esc(title), { right: `<button class="iconbtn" data-menu aria-label="${esc(t('mod.menu'))}">${icon('more')}</button>` });

function examCardHTML(m, p, st, x) {
  const best = st.best[x.id], scale = m.scales[x.scale], tries = p.exams.filter(e => e.exam === x.id).length;
  const res = best ? applyScale(scale, best.points, best.max, m.lang) : null;
  return `<div class="examcard">
    <div class="ex-top"><span class="ex-ic">${icon('layers')}</span><div><b>${esc(x.title)}</b>
      <small lang="${UI_LANG}">${[x.minutes ? t('ex.minutes', { n: x.minutes }) : null, tn('n.tasks', x.count), t('ex.points', { n: fmtPts(x.max, UI_LANG) })].filter(Boolean).map(esc).join(' · ')}</small></div></div>
    ${x.description ? `<p class="ex-desc">${richInline(x.description)}</p>` : ''}
    <div class="ex-bottom">${res ? `<button class="best" data-history="${esc(x.id)}" lang="${UI_LANG}">${icon('trophy')}<span>${esc(t('ex.best'))}: <b lang="${esc(m.lang)}">${esc(res.text)}</b> · ${esc(tn('n.tries', tries))}</span></button>` : `<span class="muted small" lang="${UI_LANG}">${esc(t('ex.never'))}</span>`}
      <button class="btn accent small" data-exam="${esc(x.id)}">${esc(t('ex.start'))}</button></div></div>`;
}
const resumeHTML = (c) => c.runningExam ? `<button class="resume" data-resume lang="${UI_LANG}">${icon('clock')}<span><b>${esc(t('ex.resume'))}</b><small lang="${esc(c.m.lang)}">${esc(c.runningExam.title)}</small></span>${icon('next')}</button>` : '';
function moduleClicks(el, c) {
  const { m, p } = c, id = m.id;
  el.addEventListener('click', e => {
    const a = e.target.closest('[data-lesson],[data-exam],[data-history],[data-menu],[data-resume],[data-gotab],[data-drill],[data-progress]'); if (!a) return;
    if (a.hasAttribute('data-progress')) return moduleProgressSheet(id, { inModule: true });
    if (a.dataset.drill) return go('drill', { id, kind: a.dataset.drill });
    if (a.dataset.lesson) return go('lesson', { id, lesson: a.dataset.lesson });
    if (a.dataset.exam) return startExam(m, a.dataset.exam, !!c.runningExam);
    if (a.dataset.history) return examHistory(m, p, a.dataset.history);
    if (a.dataset.gotab) return goTab(a.dataset.gotab);
    if (a.hasAttribute('data-resume')) return go('exam', { id, resume: true });
    if (a.hasAttribute('data-menu')) return moduleMenu(m, p);
  });
}

/* ---------- Учене: the path of units and lessons ---------- */
SCREENS.module = async (el, { id }) => {
  const c = await moduleCtx(el, id); if (!c) return;
  const { m, p, st } = c;
  let n = 0;
  const unitHTML = m.units.map(u => {
    const done = u.lessons.filter(l => lessonState(p, l).done).length;
    return `<section class="unit"><div class="unit-head"><div><small class="kicker">${esc(t('mod.unit', { n: m.units.indexOf(u) + 1 }))}</small><h2>${esc(u.title)}</h2>${u.description ? `<p>${richInline(u.description)}</p>` : ''}</div>${ring(u.lessons.length ? done / u.lessons.length : 0, `${done}/${u.lessons.length}`, 'small')}</div>
      <ol class="path">${u.lessons.map(l => {
        const s = lessonState(p, l), k = ++n, tasks = l.practice ? l.practice.tasks.length : 0;
        return `<li><button class="lesson${s.done ? ' done' : s.runs ? ' tried' : ''}" data-lesson="${esc(l.id)}">
          <span class="node">${s.done ? icon('check') : k}</span>
          <span class="l-main"><b>${esc(l.title)}</b>${l.summary ? `<small>${richInline(l.summary)}</small>` : ''}
            <span class="chips" lang="${UI_LANG}">${l.content.length ? `<i>${icon('book')}${esc(t('mod.lessonChip'))}</i>` : ''}${blockKinds(l).map(k2 => `<i>${icon(k2 === 'image' ? 'image' : k2 === 'audio' ? 'sound' : 'play')}</i>`).join('')}${tasks ? `<i>${icon('pen')}${esc(tn('n.tasks', tasks))}</i>` : ''}${s.runs ? `<i class="score">${Math.round(s.best * 100)}%</i>` : ''}</span></span>
        </button></li>`;
      }).join('')}</ol></section>`;
  }).join('');
  const goal = APP.goals.modules[m.id], days = goal && goal.date ? daysBetween(todayKey(), goal.date) : null;
  /* the study engine (D8): what to do today, from the stats */
  let study = '';
  if (m.skillList.length) {
    const sts = await statsGet(m.id), plan = todayPlan(m, sts, goalOf(m).date);
    study = `<div class="card plan study-card" lang="${UI_LANG}"><h3>${icon('bolt')}${esc(t('ds.today'))}</h3>
      <p class="muted small">${esc(plan.focus.length ? t('ds.focus', { s: plan.focus.map(k => k.name).join(', ') }) : t('ds.allStrong'))} · ${esc(t('ds.minutes', { a: plan.doneMin, b: plan.minutes }))}</p>
      <div class="plan-steps">${(plan.steps.length ? plan.steps : ['train']).map((k, i) => `<button class="btn ${i ? 'ghost' : 'accent'} small" data-drill="${k}">${icon(k === 'diag' ? 'target' : k === 'review' ? 'reset' : 'bolt')}${esc(k === 'review' ? t('dr.reviewN', { n: plan.due }) : t('dr.' + k))}</button>`).join('')}</div></div>`;
  }
  el.innerHTML = `
    <div class="hero">
      ${topbar('', { right: `<button class="iconbtn" data-menu aria-label="${esc(t('mod.menu'))}">${icon('more')}</button>`, cls: 'on-accent no-large' })}
      <div class="hero-body"><div class="hero-icon">${modIcon(m)}</div><div class="hero-text"><h1>${esc(m.title)}</h1>${m.subtitle ? `<p>${esc(m.subtitle)}</p>` : ''}</div>
      <button class="hero-ring" data-progress type="button" aria-label="${esc(t('prog.view'))}" title="${esc(t('prog.view'))}">${ring(st.pct, Math.round(st.pct * 100) + '%', 'on-accent')}</button></div>
      <div class="hero-stats" lang="${UI_LANG}">${st.total ? `<span>${icon('book')}${esc(tn('n.lessonsDone', st.total, { done: st.done }))}</span>` : ''}${m.exams.length ? `<span>${icon('layers')}${esc(tn('n.examsDone', p.exams.length))}</span>` : ''}<span>${icon('bolt')}${p.xp || 0} XP</span>${days != null && days >= 0 ? `<span>${icon('calendar')}${esc(days === 0 ? t('goal.examToday') : tn('goal.daysLeft', days))}</span>` : ''}</div>
    </div>
    <div class="pad">
      ${resumeHTML(c)}${study}
      ${m.units.length ? unitHTML : `<div class="card empty-tab"><p class="muted" lang="${UI_LANG}">${esc(t('mod.onlyExams'))}</p>${m.exams.map(x => examCardHTML(m, p, st, x)).join('')}</div>`}
    </div>`;
  el.querySelector('.hero .topbar').classList.add('no-large');
  hydrateMedia(el, m.id);
  moduleClicks(el, c);
};

/* ---------- Изпити: the module's practice exams ---------- */
SCREENS.mexams = async (el, { id }) => {
  const c = await moduleCtx(el, id); if (!c) return;
  const { m, p, st } = c;
  el.innerHTML = `${modBar(m, t('tab.exams'))}<div class="pad" lang="${UI_LANG}">
    <p class="muted">${esc(t('mod.examsIntro'))}</p>
    ${resumeHTML(c)}${m.exams.map(x => examCardHTML(m, p, st, x)).join('')}</div>`;
  hydrateMedia(el, m.id);
  moduleClicks(el, c);
};

/* ---------- Още: share, goal and exam date, about, reset, remove ---------- */
SCREENS.mmore = async (el, { id }) => {
  const c = await moduleCtx(el, id); if (!c) return;
  const { m, p, st } = c, goal = APP.goals.modules[m.id] || {}, fld = folderOf(m.id);
  const progSub = t('prog.summary', { pct: Math.round(st.pct * 100), line: st.total ? tn('n.lessonsDone', st.total, { done: st.done }) : tn('n.examsDone', st.examsTaken) });
  const row = (act, ic, label, sub = '', cls = '') => `<button class="ios-row ${cls}" data-act="${act}"><span class="ios-ic">${icon(ic)}</span><span class="ios-row-text"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${icon('next', 'chev')}</button>`;
  el.innerHTML = `${modBar(m, t('tab.more'))}<div class="pad" lang="${UI_LANG}">
    <div class="modpreview"><div class="mc-icon">${modIcon(m)}</div><div><b lang="${esc(m.lang)}">${esc(m.title)}</b>${m.subtitle ? `<small lang="${esc(m.lang)}">${esc(m.subtitle)}</small>` : ''}<small>${esc(t('mod.version', { v: m.version }))}${m.author ? ' · ' + esc(t('mod.by', { a: m.author })) : ''}</small></div></div>
    <h3 class="ios-group-title">${esc(t('more.study'))}</h3>
    <div class="ios-group">${row('progress', 'chart', t('prog.module'), progSub)}${svc().google.on ? row('gcal', 'calendar', t('gg.calOne'), t('gg.calOneHint')) : ''}${row('goal', 'calendar', t('goal.module'), goal.date ? t('goal.line', { d: fmtWhen(new Date(goal.date + 'T12:00').getTime(), { day: 'numeric', month: 'long', year: 'numeric' }), r: goal.target != null ? goal.target : '—' }) : t('goal.none'))}</div>
    <h3 class="ios-group-title">${esc(t('more.module'))}</h3>
    <div class="ios-group">${row('folder', 'folder', t('fld.one'), fld ? `${fld.icon || '📁'} ${fld.name}` : t('fld.none'))}${row('share', 'share', t('mod.share'))}${row('about', 'info', t('mod.about'))}</div>
    <h3 class="ios-group-title">${esc(t('more.danger'))}</h3>
    <div class="ios-group">${row('reset', 'reset', t('mod.reset'), '', 'danger-text')}${row('remove', 'trash', t('mod.remove'), '', 'danger-text')}</div></div>`;
  hydrateMedia(el, m.id);
  el.addEventListener('click', async e => {
    const a = e.target.closest('[data-act]'); if (a) return moduleAction(m, p, a.dataset.act);
    if (e.target.closest('[data-menu]')) moduleMenu(m, p);
  });
};

async function startExam(m, examId, busy) {
  if (busy && !(await confirmBox(t('ex.replaceTitle'), t('ex.replace'), t('ex.startNew'), true))) return;
  if (busy) await idb.del('kv', 'exam:' + m.id);
  go('exam', { id: m.id, exam: examId });
}

function examHistory(m, p, examId) {
  const x = m.exams.find(e => e.id === examId), scale = m.scales[x.scale];
  const rows = p.exams.map((r, i) => [r, i]).filter(([r]) => r.exam === examId).reverse().map(([r, i]) => {
    const res = applyScale(scale, r.points, r.max, m.lang);
    return `<button class="histrow" data-act="${i}"><span><b lang="${esc(m.lang)}">${esc(res.text)}</b><small>${esc(new Date(r.at).toLocaleString(UI_LANG, { dateStyle: 'medium', timeStyle: 'short' }))} · ${esc(t('ex.pts', { p: fmtPts(r.points, UI_LANG), m: fmtPts(r.max, UI_LANG) }))}</small></span>${icon('next')}</button>`;
  }).join('');
  sheet({ title: x.title, body: `<div class="histlist">${rows}</div>` }).then(v => { if (v != null) go('exam', { id: m.id, exam: examId, record: +v }); });
}

async function moduleMenu(m, p) {
  const fld = folderOf(m.id);
  const v = await sheet({ title: m.title, body: '', actions: [
    { id: 'progress', label: t('prog.view'), icon: 'chart', kind: 'ghost row' },
    { id: 'folder', label: fld ? `${t('fld.move')} · ${fld.name}` : t('fld.move'), icon: 'folder', kind: 'ghost row' },
    { id: 'share', label: t('mod.share'), icon: 'share', kind: 'ghost row' },
    { id: 'goal', label: t('goal.module'), icon: 'calendar', kind: 'ghost row' },
    { id: 'about', label: t('mod.about'), icon: 'info', kind: 'ghost row' },
    { id: 'reset', label: t('mod.reset'), icon: 'reset', kind: 'ghost row' },
    { id: 'remove', label: t('mod.remove'), icon: 'trash', kind: 'ghost row danger-text' }] });
  if (v) moduleAction(m, p, v);
}
async function moduleAction(m, p, v) {
  if (v === 'progress') return moduleProgressSheet(m.id, { inModule: true });
  if (v === 'folder') return moveToFolderSheet(m.id).then(ok => ok && refresh());
  if (v === 'share') return shareFlow(m, p);
  if (v === 'about') return aboutModule(m);
  if (v === 'goal') return goalSheet(m).then(ok => ok && refresh());
  if (v === 'gcal') { const w = waitSheet(t('gg.loading')); try { await calendarSync(m); w.close(); toast(tn('gg.calDone', 1), 'good'); } catch (e) { w.close(); toast(e.message || String(e)); } return; }
  if (v === 'reset') {
    /* D6: reset asks about the stats too; the default keeps them (with a marker on the charts where you restarted) */
    let wipe = false;
    const r = await sheet({ title: t('mod.resetTitle'), body: `<p>${esc(t('mod.resetText'))}</p><label class="choice"><input type="checkbox" data-wipestats><span><b>${esc(t('mod.resetStats'))}</b><small>${esc(t('mod.resetStatsHint'))}</small></span></label>`,
      actions: [{ id: 'no', label: t('btn.cancel') }, { id: 'yes', label: t('mod.resetOk'), kind: 'danger' }],
      onMount: s => s.addEventListener('change', e => { if (e.target.matches('[data-wipestats]')) wipe = e.target.checked; }) });
    if (r !== 'yes') return;
    await resetModule(m.id, wipe); toast(t('mod.resetDone')); return refresh();
  }
  if (v === 'remove' && await confirmBox(t('mod.removeTitle'), t('mod.removeText', { title: m.title }), t('mod.removeOk'), true)) { await removeModule(m.id); toast(t('mod.removed')); home(); }
}
/* the exam date and the result you aim for, per module (D4): they drive the countdowns and, later, the forecast */
async function goalSheet(m) {
  const g = APP.goals.modules[m.id] || {};
  const v = await sheet({ title: t('goal.module'), body: `<p class="muted">${esc(t('goal.moduleHint'))}</p>
    <label class="fld"><span>${esc(t('goal.date'))}</span><input class="field" type="date" data-gdate value="${esc(g.date || '')}"></label>
    <label class="fld"><span>${esc(t('goal.target'))}</span><input class="field" type="number" step="any" inputmode="decimal" data-gtarget value="${g.target != null ? esc(g.target) : ''}" placeholder="${esc(t('goal.targetPh'))}"></label>`,
    actions: [{ id: 'clear', label: t('goal.clear') }, { id: 'save', label: t('btn.save'), kind: 'primary' }],
    onMount: s => { s.querySelector('[data-gdate]').addEventListener('change', e => { g.date = e.target.value; }); s.querySelector('[data-gtarget]').addEventListener('input', e => { g.target = e.target.value === '' ? null : +String(e.target.value).replace(',', '.'); }); } });
  if (v === 'clear') { delete APP.goals.modules[m.id]; saveApp(); return true; }
  if (v === 'save') { APP.goals.modules[m.id] = { date: g.date || '', target: isFinite(g.target) ? g.target : null }; saveApp(); return true; }
  return false;
}

async function shareFlow(m, p) {
  const st = moduleStats(m, p), has = hasProgress(p);
  let withProg = false;
  const body = `<p>${esc(t('share.text'))}</p>
    <div class="choices">
      <label class="choice"><input type="radio" name="sp" value="0" checked><span><b>${esc(t('share.blank'))}</b><small>${esc(t('share.blankHint'))}</small></span></label>
      <label class="choice${has ? '' : ' disabled'}"><input type="radio" name="sp" value="1"${has ? '' : ' disabled'}><span><b>${esc(t('share.mine'))}</b><small>${esc(has ? t('imp.progLine', { done: st.done, total: st.total, exams: p.exams.length, xp: p.xp }) : t('share.nothing'))}</small></span></label>
    </div>`;
  const acts = [{ id: 'save', label: t('share.save'), icon: 'download' }, { id: 'send', label: t('share.send'), icon: 'share', kind: 'primary' }];
  const v = await sheet({ title: t('mod.share'), body, actions: Native.canSend() ? acts : [{ ...acts[0], kind: 'primary' }], onMount: s => s.addEventListener('change', e => { withProg = e.target.value === '1'; }) });
  if (!v) return;
  const wait = waitSheet(t('share.packing'));
  try { const { blob, name } = await exportModule(m.id, withProg); wait.close(); await Native.saveFile(blob, name, v === 'send' ? 'share' : 'save'); }
  catch (e) { wait.close(); toast(t('share.fail')); console.error(e); }
}

async function aboutModule(m) {
  const rec = await idb.get('modules', m.id), mb = (rec.bytes || 0) / 1048576;
  const rows = [[t('about.author'), m.author || '—'], [t('about.version'), m.version], [t('about.lang'), langName(m.lang)], [t('about.content'), [tn('n.units', m.units.length), tn('n.lessons', m.lessonList.length), tn('n.exams', m.exams.length), tn('n.tasks', Object.keys(m.taskById).length)].join(' · ')],
    [t('about.media'), mb ? fmtNum(mb, UI_LANG, mb < 10 ? 1 : 0) + ' MB' : '—'], [t('about.added'), new Date(rec.installedAt).toLocaleDateString(UI_LANG, { dateStyle: 'medium' })], ['ID', m.id]];
  sheet({ title: m.title, body: `${m.description ? `<p lang="${esc(m.lang)}">${richInline(m.description)}</p>` : ''}<dl class="facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`, actions: [{ id: 'ok', label: t('btn.ok'), kind: 'primary' }] });
}
const langName = code => { try { return new Intl.DisplayNames([UI_LANG], { type: 'language' }).of(code); } catch (e) { return code; } };
