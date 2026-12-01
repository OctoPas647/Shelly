/* ================= Study sessions from the stats (docs/DECISIONS.md D8) =================
   kind: diag (one task per skill; a missed skill gets a second task at the end) · train (the skills that cost the
   most points) · review (the mistakes notebook) · skill / mistake (a drill from the Табло).
   After a mistake on a twin task the same task comes back at once with new numbers (BingO's "близнак"). */
const DRILL_MODE = { diag: 'd', train: 't', review: 'r', skill: 't', mistake: 't', ai: 't' };
const AI_TASKS = new Map();   /* AI-made task sets, kept only while the app is open */

SCREENS.drill = async (el, { id, kind, ref }, nav) => {
  const m = await loadModule(id); if (!m) return back();
  const s = await statsGet(id), prog = await loadProgress(id);
  const plan = kind === 'ai' ? (AI_TASKS.get(ref) || []) : kind === 'diag' ? planDiagnostic(m, s) : kind === 'review' ? planReview(m, s) : kind === 'skill' ? planSkill(m, s, ref) : kind === 'mistake' ? planMistake(m, s, ref) : planTraining(m, s).tasks;
  if (!plan.length) { toast(t('dr.nothing')); return back(); }
  const tasks = plan.slice(), before = Object.fromEntries(m.skillList.map(k => [k.id, (s.skills[k.id] || { p: BKT.prior }).p]));
  const P = { i: 0, phase: 'answer', res: [], xp: 0, done: false, twinned: new Set(), second: new Set(), started: Date.now() };
  moduleLook(el, m); el.setAttribute('lang', m.lang);
  const title = t('dr.' + kind) + (kind === 'skill' && m.skillById[ref] ? ': ' + m.skillById[ref].name : '');
  el.innerHTML = `<header class="playbar"><button class="iconbtn" data-back aria-label="${esc(t('nav.close'))}">${icon('close')}</button>${bar(0, 'pbar')}<span class="pcount" lang="${UI_LANG}"></span>${aiReady() ? `<button class="iconbtn" data-ai-hint aria-label="${esc(t('ai.hint'))}">${icon('glass')}</button>` : ''}</header>
    <main class="playmain"><p class="kicker drill-kind" lang="${UI_LANG}">${esc(title)}</p><div class="drill-task"></div></main>
    <footer class="checkbar" lang="${UI_LANG}"><div class="verdict"></div><button class="btn accent big" data-main></button></footer>`;
  const box = el.querySelector('.drill-task'), foot = el.querySelector('.checkbar'), btn = foot.querySelector('[data-main]'), verdict = foot.querySelector('.verdict');
  nav.guard = async () => P.done || !P.res.length || confirmBox(t('pr.leaveTitle'), t('pr.leave'), t('pr.leaveOk'), true);
  nav.onLeave = stopMedia;
  let view = null, resp = null;
  const show = () => {
    stopMedia();
    const task = tasks[P.i]; P.phase = 'answer'; P.shown = Date.now();
    view = taskView(task, m, { mode: 'practice', seed: uid(), onChange: () => { if (P.phase === 'answer') btn.disabled = !(view.ready() || task.type === 'order'); } });
    box.innerHTML = ''; box.appendChild(view.el); window.scrollTo(0, 0);
    el.querySelector('.pcount').textContent = `${P.i + 1} / ${tasks.length}`;
    el.querySelector('.pbar i').style.width = (P.i / tasks.length * 100) + '%';
    foot.className = 'checkbar'; verdict.innerHTML = ''; btn.textContent = t('pr.check'); btn.disabled = task.type !== 'order';
  };
  const check = () => {
    const task = tasks[P.i]; resp = view.get();
    let res = scoreTask(task, resp, m.lang);
    const k = view.hintsUsed(); if (k && res.points > 0) res = { ...res, points: roundTo(res.points * HINT_FACTORS[Math.min(3, k)], 2), hinted: k };
    const right = res.status === 'right', mis = right ? null : mistakeOf(task, resp, m.lang);
    const gain = right ? XP.right : res.status === 'partial' ? XP.partial : 0; P.xp += gain;
    res.mistake = mis; P.res.push({ task, res, resp });
    recordTask(prog, task, res);
    statsAnswer(m, task, res, { mode: DRILL_MODE[kind], secs: (Date.now() - P.shown) / 1000, hints: k, mistake: mis, xp: gain });
    view.show(res); sound(right || res.status === 'partial' ? 'right' : 'wrong');
    foot.className = 'checkbar ' + (right ? 'good' : res.status === 'partial' ? 'meh' : 'bad');
    let extra = '';
    if (!right) {
      const orig = m.taskById[task.id];
      if (orig && orig.vars && !P.twinned.has(task.id)) { P.twinned.add(task.id); tasks.splice(P.i + 1, 0, makeTwin(orig, uid(), m.lang)); extra = t('dr.twin'); }
      else if (kind === 'diag' && task.skill && !P.second.has(task.skill)) {
        P.second.add(task.skill);
        const more = allTasks(m).find(x => x.skill === task.skill && x.id !== task.id && !tasks.some(y => y.id === x.id));
        if (more) { tasks.push(asked(more, m)); extra = t('dr.second'); }
      }
    }
    verdict.innerHTML = `${statusIcon(res.status)}<span><b>${esc(right ? t(PRAISE[Math.random() * PRAISE.length | 0]) : res.status === 'partial' ? t('pr.partial') : t('pr.wrong'))}</b>${mis ? `<small class="mis" lang="${esc(m.lang)}">${icon('bulb')} ${richInline(mistakeText(m, mis))}</small>` : ''}${extra ? `<small>${esc(extra)}</small>` : ''}${!right && aiReady() ? `<button class="aibtn" data-ai-explain>${icon('glass')}${esc(t('ai.explain'))}</button>` : ''}</span>`;
    P.phase = 'next'; btn.textContent = P.i === tasks.length - 1 ? t('pr.finish') : t('pr.next'); btn.disabled = false;
    el.querySelector('.pcount').textContent = `${P.i + 1} / ${tasks.length}`;
  };
  el.addEventListener('click', e => {
    if (e.target.closest('[data-ai-explain]')) { const r = P.res[P.res.length - 1]; return r && aiExplain(m, r.task, r.resp); }
    if (e.target.closest('[data-ai-hint]') && P.phase === 'answer') return aiHint(m, tasks[P.i]);
    if (e.target.closest('[data-ai-note]')) return aiNote(m, kind, P.res);
  });
  btn.addEventListener('click', () => { if (P.phase === 'answer') return check(); if (++P.i < tasks.length) show(); else finish(); });
  box.addEventListener('submit-answer', () => { if (P.phase === 'answer' && !btn.disabled) check(); });

  async function finish() {
    P.done = true; stopMedia();
    addXP(prog, P.xp); await saveProgress(prog);
    const ok = P.res.filter(r => r.res.status === 'right').length, secs = (Date.now() - P.started) / 1000;
    statsSession(m, DRILL_MODE[kind], P.res.length, ok, secs);
    const s2 = await statsGet(id), moved = m.skillList.map(k => ({ k, a: before[k.id], b: (s2.skills[k.id] || { p: BKT.prior }).p })).filter(x => Math.abs(x.b - x.a) > 0.005).sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a));
    if (ok / P.res.length >= 0.7) { sound('done'); confetti(); }
    foot.remove(); el.querySelector('.playbar').outerHTML = topbar(esc(title), { closeIcon: true, cls: 'no-large' });
    el.querySelector('.playmain').innerHTML = `<div class="result pad" lang="${UI_LANG}">
      <div class="res-hero pass">${ring(ok / P.res.length, `${ok}/${P.res.length}`, 'big')}<h1>${esc(t('dr.done'))}</h1>
        <div class="res-stats"><span>${icon('bolt')}+${P.xp} XP</span><span>${icon('clock')}${fmtClock(secs)}</span></div></div>
      ${moved.length ? `<div class="card"><h3>${icon('target')}${esc(t('dr.moved'))}</h3>${chHBars(moved.map(x => ({ label: x.k.name, value: x.b * 100, max: 100, mark: x.a * 100, color: x.b >= x.a ? 'var(--good)' : 'var(--bad)', right: `${x.b >= x.a ? '▲' : '▼'} ${Math.round(x.b * 100)}%`, tip: `${Math.round(x.a * 100)}% → ${Math.round(x.b * 100)}%` })), { max: 100, markLegend: t('dr.before') })}</div>` : ''}
      ${aiReady() ? `<button class="btn ghost block" data-ai-note>${icon('glass')}${esc(t('ai.note'))}</button>` : ''}
      <div class="res-actions"><button class="btn ghost" data-again>${icon('reset')}${esc(t('dr.again'))}</button><button class="btn accent" data-dash>${icon('chart')}${esc(t('dr.toDash'))}</button></div></div>`;
    el.querySelector('[data-again]').onclick = () => go('drill', { id, kind: kind === 'diag' || kind === 'ai' ? 'train' : kind, ref }, { replace: true });
    el.querySelector('[data-dash]').onclick = () => { while (NAV.length > 1 && tabGroup(NAV[NAV.length - 1].screen) !== 'module') leave(NAV.pop()); go('mdash', { id }, { replace: tabGroup(NAV[NAV.length - 1].screen) === 'module' }); };
    window.scrollTo(0, 0);
  }
  show();
};
