/* ================= Профил: Duolingo-style (docs/DECISIONS.md D4, D5), from BandUp's 34-profile.js =================
   Name + emoji avatar on a colour, joined date, exam countdown, a stats grid, this week's XP, goals (daily goal,
   exam date + target per module), the streak-freeze shop (gems), achievements, and backup & restore. */
const AVATARS = ['🎓', '🦊', '🐼', '🐯', '🦁', '🐨', '🐸', '🐙', '🦄', '🐝', '🚀', '⚡', '🎧', '📚', '🌍', '🔥', '🦉', '🐺', '🐧', '🌟', '🧠', '🔬', '🎨', '⚽'];
const AVCOL = ['#007AFF', '#0E9BDB', '#34C759', '#F5A800', '#FF9500', '#FF2D55', '#AF52DE', '#5856D6', '#1C1C1E', '#8E8E93'];
const DAILY_GOALS = [10, 20, 30, 50, 100];

/* the nearest exam date among the modules (D4) */
function nearestExam(mods) {
  let best = null;
  for (const { rec } of mods) {
    const g = APP.goals.modules[rec.id]; if (!g || !g.date) continue;
    const d = daysBetween(todayKey(), g.date); if (d < 0) continue;
    if (!best || d < best.d) best = { d, title: rec.json.title };
  }
  return best;
}

SCREENS.profile = async el => {
  const pr = APP.profile, mods = await listModules();
  const name = pr.name || t('pf.learner');
  const joined = pr.joined ? fmtWhen(pr.joined, { month: 'long', year: 'numeric' }) : '';
  const ex = nearestExam(mods), wk = xpDays(7), wmax = Math.max(APP.goals.daily || 10, ...wk.map(w => w[1]));
  const acc = APP.counts.tasks ? Math.round(APP.counts.right / APP.counts.tasks * 100) + '%' : '–';
  const achN = ACHIEVEMENTS.filter(a => APP.ach[a.id]).length;
  const stat = (ic, cls, v, l) => `<div class="pst ${cls}"><span class="psic">${icon(ic)}</span><div><b class="num">${esc(v)}</b><span>${esc(l)}</span></div></div>`;
  const goalsList = mods.map(({ rec }) => {
    const g = APP.goals.modules[rec.id] || {}, c = APP.settings.moduleColors === false ? 'var(--primary)' : rec.json.color || 'var(--primary)';
    const d = g.date ? daysBetween(todayKey(), g.date) : null;
    return `<button class="ios-row" data-goal="${esc(rec.id)}"><span class="ios-ic" style="color:${c}">${icon('calendar')}</span><span class="ios-row-text"><b lang="${esc(rec.json.lang)}">${esc(rec.json.title)}</b><small>${esc(g.date ? (d >= 0 ? tn('goal.daysLeft', d) : t('goal.passed')) + (g.target != null ? ' · ' + t('goal.aim', { r: g.target }) : '') : t('goal.none'))}</small></span>${icon('next', 'chev')}</button>`;
  }).join('');
  el.innerHTML = `<header class="apphead"><div class="brand">${esc(APP_NAME)}</div>${headPills()}</header>
    <section class="pad" lang="${UI_LANG}">
      <div class="phead"><div class="avatar" style="--av:${esc(pr.color)}">${esc(pr.avatar)}</div>
        <div class="pinfo"><h1>${esc(name)}</h1><p class="muted">${joined ? esc(t('pf.joined', { d: joined })) : ''}</p>
          <p class="pflags">${ex ? `<span>${icon('calendar')}${esc(ex.d === 0 ? t('goal.examToday') : tn('pf.examIn', ex.d, { title: ex.title }))}</span>` : ''}<span>${icon('trophy')}${esc(tn('pf.badges', achN))}</span></p></div>
        <button class="btn small ghost" data-edit>${icon('pen')}${esc(t('pf.edit'))}</button></div>

      <h2 class="sec-title">${esc(t('pf.stats'))}</h2>
      <div class="pstats">
        ${stat('flame', 'c-streak', streakNow(), t('st.streak'))}
        ${stat('trophy', 'c-best', APP.streak.best || 0, t('pf.bestStreak'))}
        ${stat('bolt', 'c-xp', APP.xp, t('st.xp'))}
        ${stat('gem', 'c-gem', APP.gems || 0, t('gem.gems'))}
        ${stat('book', 'c-les', APP.counts.lessons, t('pf.lessons'))}
        ${stat('check', 'c-acc', acc, t('st.accuracy'))}
        ${stat('layers', 'c-ex', APP.counts.exams, t('pf.exams'))}
        ${stat('star', 'c-star', APP.counts.perfect, t('pf.perfect'))}
      </div>

      <div class="card"><h3>${icon('bolt')}${esc(t('pf.week'))}</h3>
        <div class="xpweek">${wk.map(([d, v]) => `<div class="xpd${d === todayKey() ? ' now' : ''}${v >= APP.goals.daily ? ' hit' : ''}"><span class="xpv num">${v || ''}</span><i style="--h:${Math.round(v / wmax * 100)}"></i><span class="xpl">${esc(weekdayShort(d).slice(0, 2))}</span></div>`).join('')}</div>
        <p class="muted small">${esc(t('pf.weekLine', { n: sum(wk.map(w => w[1])), g: APP.goals.daily }))}</p></div>

      <h2 class="sec-title">${esc(t('pf.goals'))}</h2>
      <div class="card"><h3>${icon('target')}${esc(t('goal.daily'))}</h3>
        <div class="seg" data-key="dailyGoal">${DAILY_GOALS.map(g => `<button data-dg="${g}" class="${APP.goals.daily === g ? 'on' : ''}">${g}</button>`).join('')}</div>
        <p class="muted small">${esc(t('goal.dailyHint', { n: GEMS.goal }))}</p></div>
      ${mods.length ? `<h3 class="ios-group-title">${esc(t('goal.exams'))}</h3><div class="ios-group">${goalsList}</div>` : ''}

      <h2 class="sec-title">${esc(t('gem.shop'))}</h2>
      <div class="card shop"><span class="shop-ic">${icon('snow')}</span><div class="shop-text"><b>${esc(t('gem.freeze'))}</b><small>${esc(t('gem.freezeHint', { max: GEMS.freezeMax }))}</small>
        <small class="muted">${esc(tn('gem.freezes', APP.freezes))}</small></div>
        <button class="btn accent small" data-buy ${APP.freezes >= GEMS.freezeMax || APP.gems < GEMS.freezeCost ? 'disabled' : ''}>${icon('gem')}<span class="num">${GEMS.freezeCost}</span></button></div>

      <h2 class="sec-title">${esc(t('pf.achievements'))} <span class="muted small">${achN}/${ACHIEVEMENTS.length}</span></h2>
      <div class="achgrid">${ACHIEVEMENTS.map(a => { const [h2, n] = achProgress(a), on = !!APP.ach[a.id]; return `<div class="ach${on ? ' on' : ''}" title="${esc(t('ach.' + a.id + '.d'))}"><span class="ach-ic">${icon(a.ic)}</span><b>${esc(t('ach.' + a.id))}</b><small>${esc(t('ach.' + a.id + '.d'))}</small>${on ? `<em>${icon('check')}${esc(fmtWhen(APP.ach[a.id], { day: 'numeric', month: 'short' }))}</em>` : `${bar(h2 / n)}<em class="num">${h2}/${n} · ${icon('gem')}${a.gems}</em>`}</div>`; }).join('')}</div>

      <h2 class="sec-title">${esc(t('bk.title'))}</h2>
      <div class="card"><p class="muted small">${esc(t('bk.text'))}</p>
        <div class="btnrow"><button class="btn ghost" data-backup>${icon('download')}${esc(t('bk.make'))}</button><button class="btn ghost" data-restore>${icon('upload')}${esc(t('bk.restore'))}</button></div></div>
    </section>`;
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-edit]')) return editProfile().then(ok => ok && refresh());
    const dg = e.target.closest('[data-dg]'); if (dg) { APP.goals.daily = +dg.dataset.dg; saveApp(); return setTimeout(refresh, 200); }
    const g = e.target.closest('[data-goal]'); if (g) { const m = await loadModule(g.dataset.goal); if (m && await goalSheet(m)) refresh(); return; }
    if (e.target.closest('[data-buy]')) { if (buyFreeze()) { sound('done'); toast(t('gem.bought'), 'good'); refresh(); } return; }
    if (e.target.closest('[data-backup]')) return backupFlow();
    if (e.target.closest('[data-restore]')) return restoreFlow();
  });
};

async function editProfile() {
  const pr = APP.profile, draft = { ...pr };
  const v = await sheet({ title: t('pf.edit'), body: `
    <div class="avpreview"><div class="avatar" style="--av:${esc(draft.color)}">${esc(draft.avatar)}</div></div>
    <label class="fld"><span>${esc(t('pf.name'))}</span><input class="field" data-pname maxlength="28" value="${esc(draft.name)}" placeholder="${esc(t('pf.namePh'))}" autocomplete="off"></label>
    <p class="fx-title">${esc(t('pf.avatar'))}</p><div class="avgrid">${AVATARS.map(a => `<button type="button" data-av="${a}" class="${a === draft.avatar ? 'on' : ''}">${a}</button>`).join('')}</div>
    <p class="fx-title">${esc(t('pf.color'))}</p><div class="swatches">${AVCOL.map(c => `<button type="button" data-avc="${c}" style="--sw:${c}" class="${c === draft.color ? 'on' : ''}" aria-label="${c}"></button>`).join('')}</div>`,
    actions: [{ id: 'save', label: t('btn.save'), kind: 'primary' }],
    onMount: s => {
      const prev = s.querySelector('.avpreview .avatar');
      s.addEventListener('input', e => { if (e.target.matches('[data-pname]')) draft.name = e.target.value.trim(); });
      s.addEventListener('click', e => {
        const a = e.target.closest('[data-av]'); if (a) { draft.avatar = a.dataset.av; prev.textContent = draft.avatar; s.querySelectorAll('[data-av]').forEach(b => b.classList.toggle('on', b === a)); }
        const c = e.target.closest('[data-avc]'); if (c) { draft.color = c.dataset.avc; prev.style.setProperty('--av', draft.color); s.querySelectorAll('[data-avc]').forEach(b => b.classList.toggle('on', b === c)); }
      });
    } });
  if (v !== 'save') return false;
  APP.profile = { ...pr, name: draft.name, avatar: draft.avatar, color: draft.color }; saveApp(); return true;
}
