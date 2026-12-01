/* ================= Статистики: the app-wide stats tab (docs/DECISIONS.md D11) =================
   Only what crosses modules: streak, XP, today's goal, active days, and one card per module with its
   headline number that opens that module's Табло. Everything about one module lives in its Табло (37-dash.js). */

/* XP per day for the last n days, oldest first */
function xpDays(n) { const out = [], today = todayKey(); for (let i = n - 1; i >= 0; i--) { const k = dayShift(today, -i); out.push([k, APP.days[k] || 0]); } return out; }
const weekdayShort = key => fmtWhen(new Date(key + 'T12:00').getTime(), { weekday: 'short' }).replace('.', '');

/* a module's headline: its best exam result on its own scale, or how much of the path is done */
function moduleHeadline(m, p, s) {
  const fc = s && forecastResult(m, s, p);
  if (fc) return { big: fc.res.text, small: t('st.forecastOf') };
  const st = moduleStats(m, p);
  const bests = Object.values(st.best);
  if (bests.length) {
    const last = bests.sort((a, b) => b.at.localeCompare(a.at))[0], x = m.exams.find(e => e.id === last.exam);
    if (x) return { big: applyScale(m.scales[x.scale], last.points, last.max, m.lang).text, small: t('st.bestOf', { exam: x.title }) };
  }
  if (st.total) return { big: Math.round(st.pct * 100) + '%', small: tn('n.lessonsDone', st.total, { done: st.done }) };
  return { big: '–', small: t('st.notStarted') };
}

SCREENS.stats = async el => {
  const mods = await listModules();
  const today = APP.days[todayKey()] || 0, goal = APP.goals.daily || 30;
  const last7 = xpDays(7), active7 = last7.filter(d => d[1] > 0).length, activeAll = Object.values(APP.days).filter(v => v > 0).length;
  const lessonsAll = sum(mods.map(({ rec, prog }) => moduleStats(prepareModule(rec.json), prog).done)), lessonsMax = sum(mods.map(({ rec }) => prepareModule(rec.json).lessonList.length));
  const acc = APP.counts.tasks ? APP.counts.right / APP.counts.tasks : null;
  const days14 = xpDays(14), allStats = await Promise.all(mods.map(x => statsGet(x.rec.id)));
  const mins = Math.round(sum(allStats.map(studySecs)) / 60);
  const cards = mods.map(({ rec, prog }, i) => {
    const m = prepareModule(rec.json), st = moduleStats(m, prog), hl = moduleHeadline(m, prog, allStats[i]), c = accentFor(m);
    const pctNum = Math.round(st.pct * 100);
    return `<button class="card st-mod" data-dash="${esc(m.id)}" style="--accent:${c};--accent-ink:${inkOn(c)}" lang="${esc(m.lang)}">
      <div class="mc-icon small" data-mod="${esc(m.id)}">${modIcon(m)}</div>
      <span class="st-mod-main"><b>${esc(m.title)}</b><small lang="${UI_LANG}">${esc(hl.small)}${st.total && hl.big !== pctNum + '%' ? ` · ${pctNum}%` : ''}</small>${bar(st.pct)}</span>
      <span class="st-mod-big num">${esc(hl.big)}</span>${icon('next', 'chev')}</button>`;
  }).join('');
  el.innerHTML = `<header class="apphead"><div class="brand">${esc(APP_NAME)}</div>${headPills()}</header>
    <section class="pad" lang="${UI_LANG}"><h1 class="screen-title">${esc(t('tab.stats'))}</h1>
      <div class="kpis">
        ${chStat(t('st.streak'), streakNow(), { sub: t('st.best', { n: APP.streak.best || 0 }) })}
        ${chStat(t('st.xp'), APP.xp, { sub: t('st.todayXp', { n: today }) })}
        ${chStat(t('st.activeDays'), activeAll, { sub: t('st.last7', { n: active7 }) })}
        ${chStat(t('st.accuracy'), acc == null ? '–' : Math.round(acc * 100), { unit: acc == null ? '' : '%', sub: tn('st.answers', APP.counts.tasks) })}
        ${chStat(t('ds.time'), mins >= 120 ? Math.round(mins / 6) / 10 : mins, { unit: mins >= 120 ? ' h' : ' min', sub: t('st.studyTime') })}
        ${chStat(t('gem.gems'), APP.gems || 0, { sub: tn('gem.freezes', APP.freezes) })}
      </div>
      <div class="card"><h3>${icon('target')}${esc(t('st.rings'))}</h3>
        ${chRings([
          { p: today / goal, color: 'var(--ring-1)', label: t('st.ringGoal'), value: `${today}/${goal} XP` },
          { p: active7 / 7, color: 'var(--ring-2)', label: t('st.ringWeek'), value: `${active7}/7` },
          { p: lessonsMax ? lessonsAll / lessonsMax : 0, color: 'var(--ring-3)', label: t('st.ringLessons'), value: `${lessonsAll}/${lessonsMax}` }])}</div>
      <div class="card"><h3>${icon('bolt')}${esc(t('st.xp14'))}</h3>
        ${chCols(days14.map(([k, v]) => ({ label: weekdayShort(k).slice(0, 2), value: v, cap: v ? String(v) : '', color: k === todayKey() ? 'var(--accent)' : v >= goal ? 'var(--ch-3)' : 'var(--ch-1)', tip: fmtWhen(new Date(k + 'T12:00').getTime(), { day: 'numeric', month: 'short' }) + ': ' + v + ' XP' })), { label: t('st.xp14') })}</div>
      <div class="card"><h3>${icon('calendar')}${esc(t('st.calendar'))}</h3>${chHeat(APP.days, { weeks: 18, label: t('st.calendar') })}
        ${APP.frozen.length ? `<p class="muted small">${icon('snow')} ${esc(tn('st.frozen', APP.frozen.length))}</p>` : ''}</div>
      ${mods.length ? `<h2 class="sec-title">${esc(t('st.byModule'))}</h2><div class="st-mods">${cards}</div>` : `<div class="card"><p class="muted">${esc(t('st.noModules'))}</p></div>`}
    </section>`;
  el.querySelectorAll('.mc-icon[data-mod]').forEach(x => hydrateMedia(x, x.dataset.mod));
  el.addEventListener('click', e => { const d = e.target.closest('[data-dash]'); if (d) openModule(d.dataset.dash, 'mdash'); });
};
