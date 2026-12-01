/* ================= Stats: the full history of how you study, per module (docs/DECISIONS.md D6, D8) =================
   Stored by the shell on this phone only (IndexedDB store "stats", one record per module id). Never inside a
   shared module; only Backup & restore moves it (15-backup.js). Kept when a module is removed, so it comes back
   if the same module is added again; on reset the learner chooses (kept stats get a marker on the charts).

   { module, answers: [[time, task, skill, share 0..1, seconds, hints, mistake, mode]],   (newest last, at most 4000)
     skills: { id: { p, n, ok, last, hist: [[time, p]], mis: { mistake: count } } },
     rating: { r, games, hist: [[day, r]] }, review: { task: { box, due, n } },
     days: { 'YYYY-MM-DD': { n, ok, secs, xp } }, sessions: [[time, mode, n, ok, secs]], fc: [[day, v, lo, hi]], resets: [time] }
   mode: l lesson · e exam · d diagnostic · t training · r review */
const STATS_MAX = 4000;
const statsCache = new Map(), statsTimers = new Map();
const emptyStats = id => ({ module: id, answers: [], skills: {}, rating: { r: 1000, games: 0, hist: [] }, review: {}, days: {}, sessions: [], fc: [], resets: [] });
function cleanStats(s, id) {
  const e = emptyStats(id); if (!isObj(s)) return e;
  for (const k of Object.keys(e)) if (s[k] != null && typeof s[k] === typeof e[k] && Array.isArray(s[k]) === Array.isArray(e[k])) e[k] = s[k];
  e.module = id; return e;
}
async function statsGet(id) {
  if (statsCache.has(id)) return statsCache.get(id);
  let s = null; try { s = await idb.get('stats', id); } catch (e) { }
  s = cleanStats(s, id); statsCache.set(id, s); return s;
}
function statsSave(s) {
  clearTimeout(statsTimers.get(s.module));
  statsTimers.set(s.module, setTimeout(() => { idb.put('stats', s).catch(e => console.error(e)); statsTimers.delete(s.module); }, 250));
}
async function statsFlush() { for (const [id, tm] of statsTimers) { clearTimeout(tm); await idb.put('stats', statsCache.get(id)); } statsTimers.clear(); }
async function statsReset(id, wipe) {
  const s = await statsGet(id);
  if (wipe) { const e = emptyStats(id); statsCache.set(id, e); await idb.put('stats', e); return; }
  s.resets.push(Date.now()); statsSave(s);
}
const statsAll = async () => { await statsFlush(); return idb.all('stats'); };
async function statsClearAll() { statsCache.clear(); await tx('stats', 'readwrite', s => s.clear()); }
async function statsPutAll(list) { for (const s of list) if (s && s.module) await idb.put('stats', cleanStats(s, s.module)); statsCache.clear(); }

const skillSt = (s, id) => s.skills[id] || (s.skills[id] = { p: BKT.prior, n: 0, ok: 0, last: 0, hist: [], mis: {} });
const dayRec = (s, k = todayKey()) => s.days[k] || (s.days[k] = { n: 0, ok: 0, secs: 0, xp: 0 });

/* One answer. o: { mode, secs, hints, mistake, xp } */
async function statsAnswer(m, task, res, o = {}) {
  if (res.status === 'ungraded') return null;
  const s = await statsGet(m.id), now = Date.now(), share = res.max ? roundTo(res.points / res.max, 2) : 0, right = res.status === 'right';
  const secs = o.secs != null ? Math.round(clamp(o.secs, 0, 900)) : null;
  s.answers.push([now, task.id, task.skill || null, share, secs, o.hints || 0, o.mistake || null, o.mode || 'l']);
  if (s.answers.length > STATS_MAX) s.answers.splice(0, s.answers.length - STATS_MAX);
  if (task.skill && m.skillById[task.skill]) {
    const k = skillSt(s, task.skill);
    k.p = roundTo(bktStep(k, right, guessOf(task)), 4); k.n++; if (right) k.ok++; k.last = now;
    if (!right && o.mistake) k.mis[o.mistake] = (k.mis[o.mistake] || 0) + 1;
    k.hist.push([now, k.p]); if (k.hist.length > 80) k.hist.shift();
  }
  const r = s.rating; r.r = eloStep(r.r, r.games, task.diff, share); r.games++;
  const today = todayKey();
  if (r.hist.length && r.hist[r.hist.length - 1][0] === today) r.hist[r.hist.length - 1][1] = r.r; else r.hist.push([today, r.r]);
  if (r.hist.length > 365) r.hist.shift();
  /* the mistakes notebook: a missed task comes back after 0/1/3/7… days; once answered right in review it climbs */
  const rv = s.review[task.id];
  if (!right || rv) { const nx = boxNext(rv, right, now); s.review[task.id] = { ...nx, n: (rv ? rv.n : 0) + (right ? 0 : 1) }; if (right && nx.box >= BOX_DAYS.length - 1) delete s.review[task.id]; }
  const d = dayRec(s); d.n++; if (right) d.ok++; if (secs) d.secs += secs; d.xp += o.xp || 0;
  snapForecast(m, s);
  statsSave(s);
  return s;
}
async function statsSession(m, mode, n, ok, secs) {
  const s = await statsGet(m.id); s.sessions.push([Date.now(), mode, n, ok, Math.round(secs)]); if (s.sessions.length > 500) s.sessions.shift(); statsSave(s);
}
/* one forecast point per day, for the "forecast over time" chart */
async function snapForecast(m, s) {
  const p = await loadProgress(m.id), f = forecastShare(m, s.skills, p.exams || []); if (!f) return;
  const k = todayKey(), row = [k, roundTo(f.v, 3), roundTo(f.lo, 3), roundTo(f.hi, 3)];
  if (s.fc.length && s.fc[s.fc.length - 1][0] === k) s.fc[s.fc.length - 1] = row; else s.fc.push(row);
  if (s.fc.length > 365) s.fc.shift();
}

/* ---------- reading the stats ---------- */
function skillSummary(m, s) {
  /* points lost on the real exam: the skill's share of the exam × (1 − mastery) × the exam's points */
  const max = m.goalInfo.max;
  const list = m.skillList.map(k => { const st = s.skills[k.id] || { p: BKT.prior, n: 0, ok: 0, last: 0, hist: [], mis: {} }; return { k, st, status: skillStatus(st), lost: k.share * (1 - st.p) * max }; });
  const total = max, lost = sum(list.map(x => x.lost));
  return { list, total, lost, answered: sum(list.map(x => x.st.n)), diagnosed: list.length > 0 && list.every(x => x.st.n >= 1) };
}
/* the forecast on the module's goal scale: { text, value, lo, hi, share } */
function forecastResult(m, s, p) {
  const f = forecastShare(m, s.skills, p.exams || []); if (!f) return null;
  const g = m.goalInfo, sc = g.scale ? m.scales[g.scale] : null, at = v => applyScale(sc, v * g.max, g.max, m.lang);
  return { ...f, res: at(f.v), loRes: at(f.lo), hiRes: at(f.hi), scale: sc };
}
const rowsIn = (s, days) => { if (!days) return s.answers; const from = Date.now() - days * DAY_MS; return s.answers.filter(a => a[0] >= from); };
const sinceReset = s => (s.resets.length ? s.answers.filter(a => a[0] >= s.resets[s.resets.length - 1]) : s.answers);
function topMistakes(m, rows) {
  const c = {}; for (const a of rows) if (a[6] && a[3] < 1) c[a[6]] = (c[a[6]] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([code, n]) => ({ code, n, text: mistakeText(m, code), skill: (rows.find(a => a[6] === code) || [])[2] }));
}
const reviewDueCount = (s, now = Date.now()) => Object.values(s.review).filter(r => r.due <= now).length;
const studySecs = s => sum(Object.values(s.days).map(d => d.secs || 0));

/* ---------- choosing tasks (D8) ---------- */
const lessonTasks = m => m.lessonList.flatMap(l => (l.practice ? l.practice.tasks : [])).filter(t => t.type !== 'open');
const allTasks = m => { const seen = new Set(); return [...lessonTasks(m), ...m.exams.flatMap(x => x.parts.flatMap(p => p.tasks))].filter(t => t.type !== 'open' && !seen.has(t.id) && seen.add(t.id)); };
const lastSeen = (s, id) => { for (let i = s.answers.length - 1; i >= 0; i--) if (s.answers[i][1] === id) return s.answers[i]; return null; };
/* a task as it will be asked: twins get new numbers every time */
const asked = (t, m) => (t.vars ? makeTwin(t, uid(), m.lang) : t);
function pickFor(m, s, skillId, n, avoid) {
  const pool = allTasks(m).filter(t => t.skill === skillId && !avoid.has(t.id));
  const score = t => { const a = lastSeen(s, t.id); return (a ? (a[3] < 1 ? -2 : 1) + Math.min(3, (Date.now() - a[0]) / DAY_MS) * -0.3 : -1) + Math.random() * 0.8 - (t.vars ? 0.5 : 0); };
  return pool.sort((a, b) => score(a) - score(b)).slice(0, n);
}
/* Diagnostic: one task per skill, a middle one; a second one where the first was missed (asked later) */
function planDiagnostic(m, s) {
  return m.skillList.map(k => { const ts = allTasks(m).filter(t => t.skill === k.id).sort((a, b) => Math.abs(a.diff - 3) - Math.abs(b.diff - 3) || Math.random() - 0.5); return ts[0]; }).filter(Boolean).map(t => asked(t, m));
}
/* Training: 8 tasks from the 2–3 skills that cost the most points, mixed, plus one check of a strong skill */
function planTraining(m, s, size = 8) {
  const sum_ = skillSummary(m, s);
  const open = sum_.list.filter(x => x.status !== 'strong').map(x => ({ ...x, prio: x.lost * (x.st.n < 2 ? 1.3 : 1) })).sort((a, b) => b.prio - a.prio);
  const focus = open.slice(0, open.length > 3 ? 3 : open.length);
  const strong = sum_.list.filter(x => x.status === 'strong').sort((a, b) => a.st.last - b.st.last)[0];
  const avoid = new Set(), out = [];
  const per = focus.length ? Math.ceil((size - (strong ? 1 : 0)) / focus.length) : 0;
  for (const f of focus) for (const t of pickFor(m, s, f.k.id, per, avoid)) { avoid.add(t.id); out.push(t); }
  if (strong) out.push(...pickFor(m, s, strong.k.id, 1, avoid));
  return { tasks: shuffled(out).slice(0, size).map(t => asked(t, m)), focus: focus.map(f => f.k) };
}
/* Review: the mistakes notebook (due first) */
function planReview(m, s, size = 10) {
  const now = Date.now(), byId = Object.fromEntries(allTasks(m).map(t => [t.id, t]));
  return Object.entries(s.review).filter(([id, r]) => r.due <= now && byId[id]).sort((a, b) => a[1].due - b[1].due).slice(0, size).map(([id]) => asked(byId[id], m));
}
/* A drill on one skill or one mistake (from the Табло) */
function planSkill(m, s, skillId, size = 6) { return pickFor(m, s, skillId, size, new Set()).map(t => asked(t, m)); }
function planMistake(m, s, code, size = 6) {
  const ids = [...new Set(s.answers.filter(a => a[6] === code).map(a => a[1]))], byId = m.taskById;
  const direct = ids.map(id => byId[id]).filter(Boolean);
  const skill = (s.answers.find(a => a[6] === code) || [])[2];
  const more = skill ? pickFor(m, s, skill, size, new Set(ids)) : [];
  return [...direct, ...more].slice(0, size).map(t => asked(t, m));
}
/* Today's plan to the exam date (D8): how many minutes and what to do, from the weakest skills and the date */
function todayPlan(m, s, goalDate) {
  const sum_ = skillSummary(m, s), due = reviewDueCount(s);
  const days = goalDate ? daysBetween(todayKey(), goalDate) : null;
  const weak = sum_.list.filter(x => x.status !== 'strong').sort((a, b) => b.lost - a.lost);
  const minutes = days == null ? 15 : days <= 0 ? 10 : clamp(Math.round((sum_.lost / Math.max(1, sum_.total)) * 60 * (30 / Math.max(7, days)) + 10), 10, 60);
  const todaySecs = (s.days[todayKey()] || {}).secs || 0;
  const steps = [];
  if (!sum_.diagnosed && m.skillList.length) steps.push('diag');
  if (due) steps.push('review');
  if (weak.length) steps.push('train');
  return { steps, minutes, doneMin: Math.round(todaySecs / 60), due, days, focus: weak.slice(0, 3).map(x => x.k) };
}
