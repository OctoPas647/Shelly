/* ================= Progress, XP, streak, gems and achievements =================
   Module progress lives with the module (and travels with it when shared "with progress").
   XP, the streak, gems, streak freezes and achievements belong to the app (docs/DECISIONS.md D4, D5):
   they keep counting across every module. No hearts: nothing ever stops you mid-study (D5). */
const XP = { right: 10, partial: 5, lesson: 20, exam: 60 };
const GEMS = { lesson: 5, perfect: 3, exam: 10, goal: 10, freezeCost: 50, freezeMax: 2 };

function recordTask(p, task, res) {
  const s = p.tasks[task.id] || (p.tasks[task.id] = { n: 0, ok: 0 });
  s.n++; if (res.status === 'right') s.ok++; s.last = Date.now();
  APP.counts.tasks++; if (res.status === 'right') APP.counts.right++;
}
function finishLesson(p, lesson, share) {
  const s = p.lessons[lesson.id] || (p.lessons[lesson.id] = { best: 0, runs: 0, done: false });
  s.runs++; s.best = Math.max(s.best, roundTo(share, 3)); s.last = Date.now();
  const was = s.done; if (share >= (lesson.practice ? lesson.practice.pass : 0)) s.done = true;
  if (share >= 0.999) { APP.counts.perfect++; addGems(GEMS.perfect); }
  if (!was && s.done) { APP.counts.lessons++; addGems(GEMS.lesson); }
  return !was && s.done;
}
function finishExam() { APP.counts.exams++; addGems(GEMS.exam); }
function lessonState(p, l) { return p.lessons[l.id] || { best: 0, runs: 0, done: false }; }
function moduleStats(m, p) {
  const total = m.lessonList.length;
  let done = 0, tried = 0;
  const units = m.units.map(u => {
    let uDone = 0, uTried = 0;
    for (const l of u.lessons) {
      const s = lessonState(p, l);
      if (s.done) { done++; uDone++; } else if (s.runs > 0) { tried++; uTried++; }
    }
    return { id: u.id, title: u.title, total: u.lessons.length, done: uDone, tried: uTried, pct: u.lessons.length ? uDone / u.lessons.length : 0 };
  });
  const unitsTotal = units.length, unitsDone = units.filter(u => u.total > 0 && u.done === u.total).length;
  const taskIds = Object.keys(m.taskById || {}), tasksTotal = taskIds.length;
  let tasksDone = 0, tasksTried = 0, taskAttempts = 0, taskRight = 0;
  for (const tid of taskIds) {
    const ts = p.tasks && p.tasks[tid];
    if (!ts) continue;
    if (ts.n > 0) { tasksTried++; taskAttempts += ts.n; taskRight += ts.ok || 0; }
    if (ts.ok > 0) tasksDone++;
  }
  const exams = p.exams || [], best = {};
  for (const e of exams) if (!best[e.exam] || e.points / e.max > best[e.exam].points / best[e.exam].max) best[e.exam] = e;
  const examsTotal = m.exams.length, examsTaken = exams.length, examsUnique = Object.keys(best).length;
  const pct = total ? done / total : (examsTotal ? examsUnique / examsTotal : 0);
  return { total, done, tried, pct, best, last: exams[exams.length - 1], units, unitsTotal, unitsDone, tasksTotal, tasksDone, tasksTried, taskAttempts, taskRight, examsTotal, examsTaken, examsUnique };
}
/* Combined progress across all installed modules inside a folder (D17) */
function folderStats(items) {
  let lessonsTotal = 0, lessonsDone = 0, lessonsTried = 0, examsTaken = 0, xp = 0, completedMods = 0, pctSum = 0;
  for (const { m, prog } of items) {
    const st = moduleStats(m, prog);
    lessonsTotal += st.total; lessonsDone += st.done; lessonsTried += st.tried;
    examsTaken += st.examsTaken; xp += prog.xp || 0; pctSum += st.pct;
    if (st.pct >= 0.999 && (st.total > 0 || st.examsTaken > 0)) completedMods++;
  }
  const count = items.length;
  const pct = lessonsTotal ? lessonsDone / lessonsTotal : (count ? pctSum / count : 0);
  return { count, lessonsTotal, lessonsDone, lessonsTried, examsTaken, xp, completedMods, pct };
}

/* ---------- days ---------- */
const dayShift = (key, n) => { const [y, m, d] = key.split('-').map(Number); const x = new Date(y, m - 1, d + n, 12); return todayKey(x); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

function addXP(p, n) {
  if (!(n > 0)) return;
  if (p) p.xp = (p.xp || 0) + n;
  APP.xp += n;
  const today = todayKey(), before = APP.days[today] || 0;
  APP.days[today] = before + n;
  const keys = Object.keys(APP.days).sort(); if (keys.length > 400) keys.slice(0, keys.length - 400).forEach(k => delete APP.days[k]);
  useFreezes();
  if (APP.streak.last !== today) { APP.streak.n = APP.streak.last === dayShift(today, -1) ? APP.streak.n + 1 : 1; APP.streak.last = today; }
  APP.streak.best = Math.max(APP.streak.best || 0, APP.streak.n);
  if (before < APP.goals.daily && before + n >= APP.goals.daily) { APP.counts.goals++; addGems(GEMS.goal); setTimeout(() => toast(t('goal.reached', { n: GEMS.goal }), 'good'), 900); }
  saveApp();
  setTimeout(checkAchievements, 1200);
}
function streakNow() {
  const today = todayKey();
  return APP.streak.last === today || APP.streak.last === dayShift(today, -1) ? APP.streak.n : 0;
}
/* Streak freezes cover missed days (up to the number held) so the streak survives. Run at start and before XP. */
function useFreezes() {
  const last = APP.streak.last, today = todayKey();
  if (!last || !APP.streak.n) return 0;
  const missed = daysBetween(last, today) - 1;
  if (missed < 1 || missed > APP.freezes) return 0;
  for (let i = 1; i <= missed; i++) APP.frozen.push(dayShift(last, i));
  APP.frozen = APP.frozen.slice(-60);
  APP.freezes -= missed; APP.streak.last = dayShift(today, -1); saveApp();
  return missed;
}
function addGems(n) { if (n > 0) { APP.gems = (APP.gems || 0) + n; saveApp(); } }
function buyFreeze() {
  if (APP.freezes >= GEMS.freezeMax || APP.gems < GEMS.freezeCost) return false;
  APP.gems -= GEMS.freezeCost; APP.freezes++; saveApp(); return true;
}

/* ---------- achievements (D4) ----------
   need(): [have, needed]. Each gives gems once. Names and descriptions: STR 'ach.<id>' and 'ach.<id>.d'. */
const ACHIEVEMENTS = [
  { id: 'task1', ic: 'check', gems: 5, need: () => [APP.counts.tasks, 1] },
  { id: 'right100', ic: 'target', gems: 20, need: () => [APP.counts.right, 100] },
  { id: 'right1000', ic: 'target', gems: 100, need: () => [APP.counts.right, 1000] },
  { id: 'lesson1', ic: 'book', gems: 10, need: () => [APP.counts.lessons, 1] },
  { id: 'lesson10', ic: 'book', gems: 25, need: () => [APP.counts.lessons, 10] },
  { id: 'lesson50', ic: 'book', gems: 75, need: () => [APP.counts.lessons, 50] },
  { id: 'perfect1', ic: 'star', gems: 10, need: () => [APP.counts.perfect, 1] },
  { id: 'perfect10', ic: 'star', gems: 40, need: () => [APP.counts.perfect, 10] },
  { id: 'exam1', ic: 'layers', gems: 15, need: () => [APP.counts.exams, 1] },
  { id: 'exam5', ic: 'layers', gems: 40, need: () => [APP.counts.exams, 5] },
  { id: 'streak3', ic: 'flame', gems: 10, need: () => [APP.streak.best || 0, 3] },
  { id: 'streak7', ic: 'flame', gems: 25, need: () => [APP.streak.best || 0, 7] },
  { id: 'streak30', ic: 'flame', gems: 75, need: () => [APP.streak.best || 0, 30] },
  { id: 'streak100', ic: 'flame', gems: 200, need: () => [APP.streak.best || 0, 100] },
  { id: 'xp1000', ic: 'bolt', gems: 20, need: () => [APP.xp, 1000] },
  { id: 'xp10000', ic: 'bolt', gems: 100, need: () => [APP.xp, 10000] },
  { id: 'goal7', ic: 'trophy', gems: 30, need: () => [APP.counts.goals, 7] },
  { id: 'modules3', ic: 'grid', gems: 15, need: () => [APP.order.length, 3] }
];
function achProgress(a) { if (APP.ach[a.id]) return [1, 1]; const [h, n] = a.need(); return [Math.min(h, n), n]; }
function checkAchievements() {
  const fresh = ACHIEVEMENTS.filter(a => !APP.ach[a.id] && a.need()[0] >= a.need()[1]);
  if (!fresh.length) return;
  for (const a of fresh) { APP.ach[a.id] = Date.now(); addGems(a.gems); }
  saveApp();
  fresh.forEach((a, i) => setTimeout(() => toast(t('ach.unlocked', { name: t('ach.' + a.id), n: a.gems }), 'good'), i * 2800));
  if (fresh.length) { sound('done'); }
}
