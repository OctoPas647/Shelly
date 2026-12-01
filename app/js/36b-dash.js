/* ================= Табло: one module's own dashboard (docs/DECISIONS.md D11) =================
   Segments Преглед · Умения · Изпити · История, a 7 д / 30 д / всичко range, and every skill or mistake opens a
   drill on it. A card whose data the module does not have (no skills, no exams, no time targets) hides itself.
   Everything comes from the stats on this phone (16-stats.js) and the module's progress. */
const DASH = { seg: 'over', range: 30 };
const pct = v => (v == null || !isFinite(v) ? '–' : Math.round(v * 100) + '%');
const STATUS_COL = { strong: 'var(--good)', mid: 'var(--meh)', weak: 'var(--bad)', new: 'var(--ink-3)' };

SCREENS.mdash = async (el, { id }) => {
  const c = await moduleCtx(el, id); if (!c) return;
  const { m, p, st } = c, s = await statsGet(id);
  const draw = () => {
    const segs = [['over', t('ds.over')], ['skills', t('ds.skills')], ['exams', t('ds.exams')], ['hist', t('ds.hist')]].filter(([k]) => k !== 'exams' || m.exams.length);
    if (!segs.some(x => x[0] === DASH.seg)) DASH.seg = 'over';
    el.innerHTML = `${modBar(m, t('tab.dash'))}<div class="pad dash" lang="${UI_LANG}">
      <div class="seg" data-key="dashseg">${segs.map(([k, l]) => `<button data-seg="${k}" class="${DASH.seg === k ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>
      <div class="rangebar">${[[7, t('ds.d7')], [30, t('ds.d30')], [0, t('ds.all')]].map(([v, l]) => `<button data-range="${v}" class="st-chip${DASH.range === v ? ' on' : ''}">${esc(l)}</button>`).join('')}</div>
      ${{ over: dashOverview, skills: dashSkills, exams: dashExams, hist: dashHistory }[DASH.seg](m, p, st, s)}</div>`;
    decorate(el);
  };
  draw();
  el.addEventListener('click', e => {
    const sg = e.target.closest('[data-seg]'); if (sg) { DASH.seg = sg.dataset.seg; return setTimeout(draw, 120); }
    const r = e.target.closest('[data-range]'); if (r) { DASH.range = +r.dataset.range; return draw(); }
    const ai = e.target.closest('[data-aitasks]');
    if (ai) { const w = waitSheet(t('ai.making')); aiMakeTasks(m, s, ai.dataset.aitasks).then(list => { w.close(); if (!list.length) return toast(t('ai.failed')); const k = uid(); AI_TASKS.set(k, list); go('drill', { id, kind: 'ai', ref: k }); }).catch(er => { w.close(); toast(t('ai.failed') + ' ' + (er.message || '')); }); return; }
    const d = e.target.closest('[data-drill]'); if (d) return go('drill', { id, kind: d.dataset.drill, ref: d.dataset.ref || null });
    const h = e.target.closest('[data-history]'); if (h) return examHistory(m, p, h.dataset.history);
    const g = e.target.closest('[data-goalset]'); if (g) return goalSheet(m).then(ok => ok && draw());
    if (e.target.closest('[data-progress]')) return moduleProgressSheet(id, { inModule: true, fromDash: true });
    if (e.target.closest('[data-menu]')) moduleMenu(m, p);
  });
};

/* the date and target: the learner's own (Профил / Още) first, else the module's */
function goalOf(m) {
  const mine = APP.goals.modules[m.id] || {}, next = m.goalInfo.dates.find(d => d >= todayKey());
  return { date: mine.date || next || null, target: mine.target != null ? mine.target : m.goalInfo.target };
}
const dayLabel = k => fmtWhen(new Date(k + 'T12:00').getTime(), { day: 'numeric', month: 'short' });

/* ---------- Преглед ---------- */
function dashOverview(m, p, st, s) {
  const rows = rowsIn(s, DASH.range), n = rows.length, ok = rows.filter(a => a[3] >= 1).length, timed = rows.filter(a => a[4]);
  const secs = sum(Object.entries(s.days).filter(([k]) => !DASH.range || daysBetween(k, todayKey()) < DASH.range).map(([, d]) => d.secs || 0));
  const fc = forecastResult(m, s, p), goal = goalOf(m), days = goal.date ? daysBetween(todayKey(), goal.date) : null;
  const plan = todayPlan(m, s, goal.date), lg = leagueOf(s.rating.r);
  let hero = '';
  if (fc) {
    const tgt = goal.target, reached = tgt != null && fc.res.value != null && fc.res.value >= tgt;
    const fcPts = s.fc.map(([k, v, lo, hi]) => ({ x: new Date(k + 'T12:00').getTime(), v, lo, hi })).filter(x => !DASH.range || Date.now() - x.x < DASH.range * DAY_MS);
    hero = `<div class="card dash-hero"><span class="kicker">${esc(t('ds.forecast'))}</span>
      <div class="fc-big" lang="${esc(m.lang)}">${esc(fc.res.text)}</div>
      <p class="muted small">${esc(t('ds.range', { lo: fc.loRes.text, hi: fc.hiRes.text }))}</p>
      <div class="pflags">${tgt != null ? `<span class="${reached ? 'ok' : ''}">${icon('target')}${esc(t('ds.target', { r: fmtNum(tgt, m.lang) }))}${reached ? ' ✓' : ''}</span>` : ''}${days != null && days >= 0 ? `<span>${icon('calendar')}${esc(days === 0 ? t('goal.examToday') : tn('goal.daysLeft', days))}</span>` : ''}
        ${tgt == null || !goal.date ? `<button class="linkbtn small" data-goalset>${esc(t('ds.setGoal'))}</button>` : ''}</div>
      ${fcPts.length > 1 ? chLine([{ name: t('ds.forecast'), pts: fcPts.map(x => ({ x: x.x, y: x.v * 100, tip: dayLabel(todayKey(new Date(x.x))) + ': ' + Math.round(x.v * 100) + '%' })) }],
        { yMin: 0, yMax: 100, yFmt: v => v + '%', band: { pts: fcPts.map(x => ({ x: x.x, lo: x.lo * 100, hi: x.hi * 100 })), label: t('ds.likely') }, refs: tgt != null && fc.scale ? [] : [], xLabels: [[fcPts[0].x, dayLabel(todayKey(new Date(fcPts[0].x)))], [fcPts[fcPts.length - 1].x, dayLabel(todayKey(new Date(fcPts[fcPts.length - 1].x)))]], h: 150 }) : ''}</div>`;
  } else if (m.skillList.length) hero = `<div class="card dash-hero"><span class="kicker">${esc(t('ds.forecast'))}</span><p>${esc(t('ds.noForecast'))}</p><button class="btn accent block" data-drill="diag">${icon('target')}${esc(t('dr.diag'))}</button></div>`;
  const planCard = m.skillList.length ? `<div class="card plan"><h3>${icon('calendar')}${esc(t('ds.today'))}</h3>
      <div class="plan-top">${ring(plan.doneMin / plan.minutes, `<span class="num">${plan.doneMin}</span>`, 'small')}<span><b>${esc(t('ds.minutes', { a: plan.doneMin, b: plan.minutes }))}</b><small>${esc(plan.focus.length ? t('ds.focus', { s: plan.focus.map(k => k.name).join(', ') }) : t('ds.allStrong'))}</small></span></div>
      <div class="plan-steps">${plan.steps.map(k => `<button class="btn ${k === plan.steps[0] ? 'accent' : 'ghost'} small" data-drill="${k}">${icon(k === 'diag' ? 'target' : k === 'review' ? 'reset' : 'bolt')}${esc(k === 'review' ? t('dr.reviewN', { n: plan.due }) : t('dr.' + k))}</button>`).join('')}</div></div>` : '';
  const perDay = Object.entries(s.days).filter(([k]) => !DASH.range || daysBetween(k, todayKey()) < DASH.range).sort((a, b) => a[0].localeCompare(b[0]));
  const accLine = perDay.filter(([, d]) => d.n).map(([k, d]) => ({ x: new Date(k + 'T12:00').getTime(), y: Math.round(d.ok / d.n * 100), tip: `${dayLabel(k)}: ${Math.round(d.ok / d.n * 100)}% · ${d.n}` }));
  const heat = Object.fromEntries(Object.entries(s.days).map(([k, d]) => [k, d.n]));
  const today = s.days[todayKey()] || { n: 0, secs: 0, xp: 0 };
  return `${hero}${planCard}
    <div class="kpis">${chStat(t('st.accuracy'), n ? Math.round(ok / n * 100) : '–', { unit: n ? '%' : '', sub: tn('st.answers', n) })}
      ${chStat(t('ds.time'), Math.round(secs / 60), { unit: ' min', sub: timed.length ? t('ds.perAnswer', { s: Math.round(sum(timed.map(a => a[4])) / timed.length) }) : '' })}
      ${chStat(t('st.lessons'), st.done, { sub: t('st.ofN', { n: st.total }) })}
      ${s.rating.games ? chStat(t('lg.title'), s.rating.r, { sub: t('lg.' + lg.id) }) : chStat('XP', p.xp || 0)}</div>
    <div class="card"><h3>${icon('target')}${esc(t('st.rings'))}</h3>${chRings([
      { p: today.n / 20, color: 'var(--ring-1)', label: t('ds.ringAnswers'), value: `${today.n}/20` },
      { p: (today.secs || 0) / 60 / (plan.minutes || 15), color: 'var(--ring-2)', label: t('ds.ringMinutes'), value: `${Math.round((today.secs || 0) / 60)}/${plan.minutes} min` },
      { p: st.pct, color: 'var(--ring-3)', label: t('st.ringLessons'), value: `${st.done}/${st.total}` }])}</div>
    ${dashProgressCard(m, p, st)}
    ${accLine.length > 1 ? `<div class="card"><h3>${icon('check')}${esc(t('ds.accOverTime'))}</h3>${chLine([{ name: t('st.accuracy'), pts: accLine }], { yMin: 0, yMax: 100, yFmt: v => v + '%', xLabels: [[accLine[0].x, dayLabel(todayKey(new Date(accLine[0].x)))], [accLine[accLine.length - 1].x, dayLabel(todayKey(new Date(accLine[accLine.length - 1].x)))]] })}</div>` : ''}
    ${s.rating.games ? leagueCard(s) : ''}
    <div class="card"><h3>${icon('calendar')}${esc(t('st.calendar'))}</h3>${chHeat(heat, { weeks: 18 })}</div>`;
}
function dashProgressCard(m, p, st) {
  const pctNum = Math.round(st.pct * 100);
  const meta = [
    st.total ? tn('n.lessonsDone', st.total, { done: st.done }) : '',
    st.unitsTotal ? `${t('prog.units')}: ${st.unitsDone}/${st.unitsTotal}` : '',
    st.tasksTotal ? t('prog.tasksOf', { done: st.tasksDone, total: st.tasksTotal }) : ''
  ].filter(Boolean).join(' · ');
  const unitRows = st.units.slice(0, 6).map(u => `<div class="dp-unit">
    <div class="dp-utop"><span lang="${esc(m.lang)}">${esc(u.title)}</span><b class="num">${u.done}/${u.total} · ${Math.round(u.pct * 100)}%</b></div>
    ${bar(u.pct)}</div>`).join('');
  return `<div class="card dash-prog">
    <div class="dp-head"><h3>${icon('book')}${esc(t('prog.module'))}</h3><span class="dp-pct num">${pctNum}%</span></div>
    ${bar(st.pct, 'dp-bar')}
    ${meta ? `<p class="muted small">${esc(meta)}</p>` : ''}
    ${unitRows ? `<div class="dp-units">${unitRows}</div>` : ''}
    <button class="btn ghost block small" data-progress type="button">${icon('chart')}${esc(t('prog.detail'))}</button>
  </div>`;
}
function leagueCard(s) {
  const lg = leagueOf(s.rating.r), nx = lg.next;
  return `<div class="card league"><span class="lg-badge lg-${lg.id}">${icon('trophy')}</span><div><b>${esc(t('lg.' + lg.id))}</b>
    <p class="muted small">${esc(nx ? t('lg.toNext', { n: nx[0] - s.rating.r, l: t('lg.' + nx[1]) }) : t('lg.top'))} · ${esc(t('lg.rating', { r: s.rating.r }))}</p>
    ${bar(nx ? (s.rating.r - lg.from) / (nx[0] - lg.from) : 1)}</div></div>`;
}

/* ---------- Умения ---------- */
function dashSkills(m, p, st, s) {
  if (!m.skillList.length) return `<div class="card"><p class="muted">${esc(t('ds.noSkills'))}</p></div>`;
  const sum_ = skillSummary(m, s), rows = rowsIn(s, DASH.range);
  const list = sum_.list.slice().sort((a, b) => b.lost - a.lost);
  const implicit = m.skillList.some(k => k.implicit);
  const skillRows = list.map(x => `<button class="skrow" data-drill="skill" data-ref="${esc(x.k.id)}">
      <span class="sk-main"><b lang="${esc(m.lang)}">${esc(x.k.name)}</b><small>${esc(t('sk.' + x.status))} · ${esc(tn('st.answers', x.st.n))}${x.st.n ? ' · ' + pct(x.st.ok / x.st.n) : ''}</small>
        ${bar(x.st.p)}</span>
      <span class="lost num" style="color:${STATUS_COL[x.status]}">−${fmtNum(roundTo(x.lost, 1), UI_LANG, 1)}</span></button>`).join('');
  const mis = topMistakes(m, rows);
  const timedSkills = m.skillList.map(k => {
    const ts = tasksOfSkill(m, k.id).filter(x => x.seconds), mine = rows.filter(a => a[2] === k.id && a[4]);
    if (!ts.length || !mine.length) return null;
    const target = sum(ts.map(x => x.seconds)) / ts.length, avg = sum(mine.map(a => a[4])) / mine.length;
    return { label: k.name, value: avg, mark: target, color: avg > target ? 'var(--meh)' : 'var(--good)', right: fmtClock(avg), tip: t('ds.paceTip', { a: fmtClock(avg), b: fmtClock(target) }) };
  }).filter(Boolean);
  return `<div class="card"><h3>${icon('target')}${esc(t('ds.lost'))}</h3><p class="muted small">${esc(t(implicit ? 'ds.lostHintUnits' : 'ds.lostHint', { a: fmtNum(roundTo(sum_.lost, 1), UI_LANG, 1), b: fmtNum(sum_.total, UI_LANG) }))}</p></div>
    <div class="sklist">${skillRows}</div>
    ${aiReady() ? `<div class="card"><h3>${icon('glass')}${esc(t('ai.newTasks'))}</h3><p class="muted small">${esc(t('ai.newTasksHint'))}</p><div class="plan-steps">${list.filter(x => x.status !== 'strong').slice(0, 3).map(x => `<button class="btn ghost small" data-aitasks="${esc(x.k.id)}">${icon('glass')}<span lang="${esc(m.lang)}">${esc(x.k.name)}</span></button>`).join('')}</div></div>` : ''}
    <h2 class="sec-title">${esc(t('ds.mistakes'))}</h2>
    ${mis.length ? `<div class="ios-group">${mis.slice(0, 8).map(x => `<button class="ios-row" data-drill="mistake" data-ref="${esc(x.code)}"><span class="ios-ic mis-ic">${icon('bulb')}</span><span class="ios-row-text"><b lang="${esc(m.lang)}">${richInline(x.text)}</b><small>${esc(tn('ds.times', x.n))}${x.skill && m.skillById[x.skill] ? ' · ' + esc(m.skillById[x.skill].name) : ''}</small></span>${icon('next', 'chev')}</button>`).join('')}</div>`
      : `<div class="card"><p class="muted small">${esc(t('ds.noMistakes'))}</p></div>`}
    ${timedSkills.length ? `<div class="card"><h3>${icon('clock')}${esc(t('ds.pace'))}</h3>${chHBars(timedSkills, { max: Math.max(...timedSkills.map(x => Math.max(x.value, x.mark))) * 1.15, markLegend: t('ds.paceTarget') })}</div>` : ''}`;
}

/* ---------- Изпити ---------- */
function dashExams(m, p, st, s) {
  const goal = goalOf(m);
  return m.exams.map(x => {
    const scale = m.scales[x.scale], recs = p.exams.filter(e => e.exam === x.id && (!DASH.range || Date.now() - Date.parse(e.at) < DASH.range * DAY_MS));
    const pts = recs.map(r => ({ x: Date.parse(r.at), y: applyScale(scale, r.points, r.max, m.lang).value ?? Math.round(r.points / r.max * 100), tip: applyScale(scale, r.points, r.max, m.lang).text + ' · ' + fmtWhen(Date.parse(r.at), { day: 'numeric', month: 'short' }) }));
    const best = st.best[x.id];
    return `<div class="card"><h3>${icon('layers')}<span lang="${esc(m.lang)}">${esc(x.title)}</span></h3>
      <div class="kpis two">${chStat(t('ex.best'), best ? applyScale(scale, best.points, best.max, m.lang).text : '–')}${chStat(t('ds.tries'), recs.length)}</div>
      ${pts.length > 1 ? chLine([{ name: x.title, pts }], { refs: goal.target != null && scale && x.scale === m.goalInfo.scale ? [{ y: goal.target, label: t('ds.target', { r: fmtNum(goal.target, m.lang) }), color: 'var(--good)' }] : [], yFmt: v => fmtNum(v, m.lang, scale && scale.round ? 1 : 0) }) : pts.length ? '' : `<p class="muted small">${esc(t('ex.never'))}</p>`}
      ${recs.length ? `<button class="btn ghost block small" data-history="${esc(x.id)}">${icon('clock')}${esc(t('ds.allTries'))}</button>` : ''}</div>`;
  }).join('');
}

/* ---------- История ---------- */
function dashHistory(m, p, st, s) {
  const from = DASH.range ? Date.now() - DASH.range * DAY_MS : 0;
  const ses = s.sessions.filter(x => x[0] >= from).slice().reverse();
  const rh = s.rating.hist.filter(([k]) => !DASH.range || daysBetween(k, todayKey()) < DASH.range).map(([k, r]) => ({ x: new Date(k + 'T12:00').getTime(), y: r, tip: dayLabel(k) + ': ' + r }));
  const MODE = { l: 'ds.mLesson', e: 'ds.mExam', d: 'dr.diag', t: 'dr.train', r: 'dr.review' };
  const rows = [...ses.map(x => ({ at: x[0], html: `<span class="ios-ic">${icon(x[1] === 'e' ? 'layers' : x[1] === 'r' ? 'reset' : x[1] === 'd' ? 'target' : 'pen')}</span><span class="ios-row-text"><b>${esc(t(MODE[x[1]] || 'ds.mLesson'))}</b><small>${esc(fmtWhen(x[0], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · ${esc(fmtClock(x[4]))}</small></span><span class="num hist-score">${x[3]}/${x[2]}</span>` })),
    ...s.resets.filter(r => r >= from).map(r => ({ at: r, html: `<span class="ios-ic danger-text">${icon('reset')}</span><span class="ios-row-text"><b>${esc(t('ds.resetMark'))}</b><small>${esc(fmtWhen(r, { day: 'numeric', month: 'short', year: 'numeric' }))}</small></span>` }))].sort((a, b) => b.at - a.at);
  return `${rh.length > 1 ? `<div class="card"><h3>${icon('trophy')}${esc(t('lg.ratingOverTime'))}</h3>${chLine([{ name: t('lg.title'), pts: rh }], { refs: LEAGUES.filter(([r]) => r > Math.min(...rh.map(x => x.y)) - 60 && r < Math.max(...rh.map(x => x.y)) + 60).map(([r, id]) => ({ y: r, label: t('lg.' + id) })) })}</div>` : ''}
    <h2 class="sec-title">${esc(t('ds.sessions'))}</h2>
    ${rows.length ? `<div class="ios-group">${rows.slice(0, 60).map(r => `<div class="ios-row">${r.html}</div>`).join('')}</div>` : `<div class="card"><p class="muted small">${esc(t('ds.noSessions'))}</p></div>`}`;
}
