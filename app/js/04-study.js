/* ================= What a module can tell about a real exam, and the study models (docs/DECISIONS.md D7, D8) =================
   No DOM here: the build's checks run this file in Node.

   New, optional module fields (format stays 1; old modules work unchanged):
     skills    [{ id, name, weight, unit }]   abilities the exam tests; weight = exam points that depend on it
     mistakes  { code: "why it is wrong" }    reasons for wrong answers, shared by the tasks
     goal      { scale, max, dates, target }  the real exam: its scale, its points, its dates, a default target
   On a task:
     skill       the skill it tests (without "skills", every unit is a skill on its own)
     difficulty  1–5 (3 if missing)          seconds  a time target for one answer
     mistakes    choice: one entry per option, a mistake code or text (null for the right one)
     wrong       text/number: [{ answer, mistake }] — typed answers that come from a known mistake
     vars        a twin template: { a: { min, max, step }, b: { pick: [...] }, c: "a*b" }; write {{a}} or {{a*b}}
                 in any text, and "=a*b" as a number task's answer. "if": "a != b" re-rolls until it is true.

   Models (from BingO's 51-skills.js and 57-review.js, BrainBurst's rating):
     Bayesian Knowledge Tracing per skill · points lost = weight × (1 − mastery) · Leitner review boxes ·
     an Elo rating per module with leagues · a forecast of the exam result with a likely range. */

/* ---------- checking the new fields ---------- */
function checkStudy(m, taskIds, unitIds, scales, E, W) {
  const skillIds = new Set();
  if (m.skills != null) {
    if (!Array.isArray(m.skills)) E('skills', 'must be a list of { "id", "name", "weight" }');
    else m.skills.forEach((k, i) => {
      const at = `skills[${i}]`;
      if (!isObj(k) || typeof k.id !== 'string' || !k.id || typeof k.name !== 'string') return E(at, 'needs "id" and "name"');
      if (skillIds.has(k.id)) E(at, `skill id "${k.id}" is used twice`); skillIds.add(k.id);
      if (k.weight != null && !(k.weight > 0)) E(at + '.weight', 'must be a positive number (exam points that depend on the skill)');
      if (k.unit != null && !unitIds.has(k.unit)) E(at + '.unit', `unit "${k.unit}" does not exist`);
    });
  }
  const mistakes = isObj(m.mistakes) ? m.mistakes : {};
  if (m.mistakes != null && (!isObj(m.mistakes) || !Object.values(m.mistakes).every(v => typeof v === 'string'))) E('mistakes', 'must be an object of { "code": "why it is wrong" }');
  const misOk = (at, v) => { if (v != null && typeof v !== 'string') E(at, 'must be a mistake code or a short text'); };
  if (m.goal != null) {
    const g = m.goal;
    if (!isObj(g)) E('goal', 'must be an object');
    else {
      if (g.scale != null && !scales[g.scale]) E('goal.scale', `scale "${g.scale}" is not defined in "scales"`);
      if (g.max != null && !(g.max > 0)) E('goal.max', 'must be a positive number (points of the real exam)');
      if (g.target != null && !Number.isFinite(g.target)) E('goal.target', 'must be a number on the goal scale');
      if (g.dates != null && !(Array.isArray(g.dates) && g.dates.every(d => /^\d{4}-\d{2}-\d{2}$/.test(d)))) E('goal.dates', 'must be a list of dates like "2027-05-19"');
    }
  }
  for (const [id, t] of taskIds) {
    const at = `task ${id}`;
    if (t.skill != null) {
      if (typeof t.skill !== 'string') E(at + '.skill', 'must be a skill id');
      else if (!skillIds.size) E(at + '.skill', 'the module has no "skills" list');
      else if (!skillIds.has(t.skill)) E(at + '.skill', `skill "${t.skill}" is not in "skills"`);
    }
    if (t.difficulty != null && !(Number.isInteger(t.difficulty) && t.difficulty >= 1 && t.difficulty <= 5)) E(at + '.difficulty', 'must be 1, 2, 3, 4 or 5');
    if (t.seconds != null && !(t.seconds > 0)) E(at + '.seconds', 'must be a positive number of seconds');
    if (t.mistakes != null) {
      if (t.type !== 'choice' || !Array.isArray(t.mistakes) || t.mistakes.length > arr(t.options).length) E(at + '.mistakes', 'is for choice tasks: a list with one entry per option');
      else t.mistakes.forEach((v, i) => misOk(`${at}.mistakes[${i}]`, v));
    }
    if (t.wrong != null) {
      if (!['text', 'number'].includes(t.type) || !Array.isArray(t.wrong) || !t.wrong.every(w => isObj(w) && w.answer != null && typeof w.mistake === 'string')) E(at + '.wrong', 'is for text and number tasks: a list of { "answer", "mistake" }');
    }
    for (const v of [...arr(t.mistakes), ...arr(t.wrong).map(w => w && w.mistake)]) if (typeof v === 'string' && /^[\w.-]+$/.test(v) && !mistakes[v] && v.length < 40 && !/\s/.test(v)) W(at, `mistake code "${v}" is not in "mistakes" (it will be shown as it is)`);
    if (t.vars != null) {
      if (!isObj(t.vars)) { E(at + '.vars', 'must be an object of variables'); continue; }
      try { const tw = makeTwin(t, 'check', 'en'); if (t.type === 'number' && !Number.isFinite(tw.answer)) E(at + '.answer', 'the formula does not give a number'); }
      catch (e) { E(at + '.vars', e.message); }
    }
  }
}

/* ---------- preparing ---------- */
function prepareStudy(m) {
  const tasks = m.taskById;
  let list;
  if (Array.isArray(m.skills) && m.skills.length) {
    list = m.skills.map(k => ({ id: k.id, name: k.name, weight: k.weight || 1, unit: k.unit || null, description: k.description || '' }));
    /* a lesson task without a skill takes the skill tied to its unit */
    m.lessonList.forEach(l => { const k = list.find(x => x.unit === l.unit); if (k && l.practice) l.practice.tasks.forEach(t => { if (!t.skill) t.skill = k.id; }); });
  } else {
    /* no skills: every unit with tasks is a skill, weighted by its points */
    list = m.units.map(u => {
      const ts = u.lessons.flatMap(l => (l.practice ? l.practice.tasks : []));
      ts.forEach(t => { if (!t.skill) t.skill = 'u:' + u.id; });
      return { id: 'u:' + u.id, name: u.title, weight: sum(ts.map(t => t.points)) || 1, unit: u.id, implicit: true };
    }).filter(k => m.lessonList.some(l => l.unit === k.unit && l.practice && l.practice.tasks.length));
  }
  const total = sum(list.map(k => k.weight)) || 1;
  list.forEach(k => { k.share = k.weight / total; });
  Object.defineProperty(m, 'skillList', { value: list, enumerable: false });
  Object.defineProperty(m, 'skillById', { value: Object.fromEntries(list.map(k => [k.id, k])), enumerable: false });
  for (const t of Object.values(tasks)) t.diff = t.difficulty || 3;
  m.mistakes = isObj(m.mistakes) ? m.mistakes : {};
  const g = isObj(m.goal) ? m.goal : {}, ex = m.exams.find(x => !g.scale || x.scale === g.scale) || m.exams[0];
  Object.defineProperty(m, 'goalInfo', { value: { scale: g.scale || (ex && ex.scale) || null, max: g.max || (ex && ex.max) || 100, dates: arr(g.dates), target: Number.isFinite(g.target) ? g.target : null }, enumerable: false });
  return m;
}
const tasksOfSkill = (m, id) => Object.values(m.taskById).filter(t => t.skill === id);
const mistakeText = (m, v) => (v == null ? '' : m.mistakes[v] || v);

/* Why a wrong answer is wrong, when the module says so */
function mistakeOf(t, r, lang) {
  if (r == null) return null;
  if (t.type === 'choice' && Array.isArray(t.mistakes)) return t.mistakes[r] ?? null;
  if (Array.isArray(t.wrong)) {
    for (const w of t.wrong) {
      if (t.type === 'number') { const v = parseNumber(r), a = typeof w.answer === 'number' ? w.answer : parseNumber(w.answer); if (Number.isFinite(v) && Math.abs(v - a) <= (t.tolerance || 1e-9)) return w.mistake; }
      else if (textMatches(r, arr(w.answer), lang, t.strict)) return w.mistake;
    }
  }
  return null;
}

/* ---------- twin tasks: a small, safe formula language (numbers, + − × ÷ ^ %, comparisons, a few functions) ---------- */
const EXPR_FN = { sqrt: Math.sqrt, abs: Math.abs, round: (x, d = 0) => roundTo(x, d), floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max, pow: Math.pow,
  sin: x => Math.sin(x * Math.PI / 180), cos: x => Math.cos(x * Math.PI / 180), tan: x => Math.tan(x * Math.PI / 180), ln: Math.log, log: Math.log10, exp: Math.exp, gcd: (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; } };
const EXPR_CONST = { pi: Math.PI, e: Math.E };
function evalExpr(src, scope = {}) {
  const toks = String(src).match(/\d+(?:\.\d+)?(?:e[+-]?\d+)?|[A-Za-z_]\w*|<=|>=|==|!=|&&|\|\||[-+*/^%(),<>!]|\S/g) || [];
  let i = 0;
  const peek = () => toks[i], take = x => { if (x && toks[i] !== x) throw new Error(`expected "${x}" in "${src}"`); return toks[i++]; };
  const or = () => { let v = and(); while (peek() === '||') { take(); const r = and(); v = v || r ? 1 : 0; } return v; };
  const and = () => { let v = cmp(); while (peek() === '&&') { take(); const r = cmp(); v = v && r ? 1 : 0; } return v; };
  const cmp = () => { let v = add(); while (['<', '>', '<=', '>=', '==', '!='].includes(peek())) { const o = take(), r = add(); v = { '<': v < r, '>': v > r, '<=': v <= r, '>=': v >= r, '==': Math.abs(v - r) < 1e-9, '!=': Math.abs(v - r) >= 1e-9 }[o] ? 1 : 0; } return v; };
  const add = () => { let v = mul(); while (peek() === '+' || peek() === '-') { const o = take(), r = mul(); v = o === '+' ? v + r : v - r; } return v; };
  const mul = () => { let v = un(); while (['*', '/', '%'].includes(peek())) { const o = take(), r = un(); v = o === '*' ? v * r : o === '/' ? v / r : v % r; } return v; };
  const un = () => { if (peek() === '-') { take(); return -un(); } if (peek() === '+') { take(); return un(); } if (peek() === '!') { take(); return un() ? 0 : 1; } return pw(); };
  const pw = () => { const b = atom(); if (peek() === '^') { take(); return Math.pow(b, un()); } return b; };
  const atom = () => {
    const x = take();
    if (x == null) throw new Error(`"${src}" ends too early`);
    if (x === '(') { const v = or(); take(')'); return v; }
    if (/^\d/.test(x)) return parseFloat(x);
    if (/^[A-Za-z_]/.test(x)) {
      if (peek() === '(') {
        const f = EXPR_FN[x]; if (!f) throw new Error(`unknown function "${x}"`);
        take('('); const args = []; if (peek() !== ')') { args.push(or()); while (peek() === ',') { take(); args.push(or()); } } take(')');
        return f(...args);
      }
      if (x in scope) return typeof scope[x] === 'number' ? scope[x] : parseFloat(scope[x]);
      if (x in EXPR_CONST) return EXPR_CONST[x];
      throw new Error(`unknown name "${x}" in "${src}"`);
    }
    throw new Error(`unexpected "${x}" in "${src}"`);
  };
  const v = or(); if (i < toks.length) throw new Error(`unexpected "${toks[i]}" in "${src}"`);
  return v;
}
function rollVars(vars, r, cond) {
  for (let tries = 0; tries < 80; tries++) {
    const sc = {};
    for (const [k, d] of Object.entries(vars)) {
      if (typeof d === 'string') sc[k] = evalExpr(d, sc);
      else if (isObj(d) && Array.isArray(d.pick) && d.pick.length) sc[k] = d.pick[Math.floor(r() * d.pick.length)];
      else if (isObj(d) && Number.isFinite(d.min) && Number.isFinite(d.max) && d.max >= d.min) {
        const step = d.step > 0 ? d.step : 1, n = Math.floor((d.max - d.min) / step + 1e-9);
        sc[k] = roundTo(d.min + Math.floor(r() * (n + 1)) * step, 6);
        if (d.not != null && arr(d.not).includes(sc[k])) sc[k] = roundTo(sc[k] === d.max ? d.min : sc[k] + step, 6);
      } else if (typeof d === 'number') sc[k] = d;
      else throw new Error(`variable "${k}" must be { "min", "max" }, { "pick": [...] } or a formula`);
    }
    if (!cond || evalExpr(cond, sc)) return sc;
  }
  throw new Error(`"if": "${cond}" is never true`);
}
/* A copy of the task with new numbers. Its id keeps the original (stats count it as the same task). */
function makeTwin(t, seed, lang) {
  if (!isObj(t.vars)) return t;
  const sc = rollVars(t.vars, rng(t.id + ':' + seed), t.if);
  const show = v => (typeof v === 'number' ? fmtSig(roundTo(v, 8), lang, 6) : String(v));
  const fill = s => (typeof s === 'string' ? s.replace(/\{\{([^}]+)\}\}/g, (_, e) => show(evalExpr(e.trim(), sc))) : s);
  const deep = v => (typeof v === 'string' ? fill(v) : Array.isArray(v) ? v.map(deep) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x)])) : v);
  const out = { ...deep({ ...t, vars: undefined, if: undefined }), id: t.id, twin: seed, vars: undefined };
  if (t.type === 'number' && typeof t.answer === 'string') out.answer = roundTo(evalExpr(t.answer.replace(/^=/, ''), sc), 9);
  if (Array.isArray(t.wrong)) out.wrong = t.wrong.map(w => ({ ...w, answer: typeof w.answer === 'string' && w.answer.startsWith('=') ? roundTo(evalExpr(w.answer.slice(1), sc), 9) : deep(w.answer) }));
  return out;
}

/* ---------- Bayesian Knowledge Tracing (BingO's 51-skills.js) ----------
   p = chance the skill is mastered. Each answer updates it with Bayes' rule, allowing for lucky guesses and
   careless slips; then a little learning happens. Few answers move it only a little. */
const BKT = { prior: 0.3, learn: 0.1, slip: 0.12, strong: 0.9, weak: 0.6 };
const guessOf = t => (t.type === 'choice' ? 1 / t.options.length : t.type === 'gaps' && t.gaps.every(g => g.options) ? Math.min(0.2, Math.pow(0.5, t.gaps.length)) : t.type === 'multi' ? 0.1 : 0.05);
function bktUpdate(p, correct, guess, learn = BKT.learn, maxJump = 1) {
  const s = BKT.slip, g = clamp(guess, 0.01, 0.5);
  const post = correct ? p * (1 - s) / (p * (1 - s) + (1 - p) * g) : p * s / (p * s + (1 - p) * (1 - g));
  const next = correct ? clamp(post + (1 - post) * learn, 0.01, 0.995) : post;
  return clamp(correct ? next : Math.min(p, next), p - maxJump, p + maxJump);
}
function bktStep(st, correct, guess) {
  const learn = BKT.learn * (st.n < 3 ? 0.25 : st.n < 6 ? 0.65 : 1);
  const maxJump = st.n < 2 ? 0.05 : st.n < 4 ? 0.10 : st.n < 7 ? 0.16 : 0.22;
  return bktUpdate(st.p, correct, guess, learn, maxJump);
}
/* 'new' (not enough answers) · 'weak' · 'mid' · 'strong' */
function skillStatus(st) { if (!st || st.n < 2) return 'new'; if (st.p >= BKT.strong && st.n >= 3) return 'strong'; if (st.p < BKT.weak) return 'weak'; return 'mid'; }

/* ---------- spaced review: Leitner boxes (BingO's 57-review.js) ---------- */
const BOX_DAYS = [0, 1, 3, 7, 14, 30], DAY_MS = 864e5;
function boxNext(r, correct, now = Date.now()) { const box = correct ? Math.min((r ? r.box : 0) + 1, BOX_DAYS.length - 1) : 0; return { box, due: now + BOX_DAYS[box] * DAY_MS }; }

/* ---------- rating and leagues (Elo, from BrainBurst) ---------- */
const itemRating = diff => 700 + clamp(diff || 3, 1, 5) * 180;
function eloStep(r, games, diff, score) { const e = 1 / (1 + Math.pow(10, (itemRating(diff) - r) / 400)); const k = games < 25 ? 32 : 18; return Math.round(r + k * (score - e)); }
const LEAGUES = [[0, 'bronze'], [950, 'silver'], [1050, 'gold'], [1150, 'sapphire'], [1250, 'ruby'], [1350, 'emerald'], [1450, 'amethyst'], [1550, 'pearl'], [1650, 'obsidian'], [1750, 'diamond']];
function leagueOf(r) { let i = 0; for (let k = 0; k < LEAGUES.length; k++) if (r >= LEAGUES[k][0]) i = k; return { i, id: LEAGUES[i][1], from: LEAGUES[i][0], next: LEAGUES[i + 1] || null }; }

/* ---------- the exam forecast ----------
   From mastery (each skill's weight × mastery) blended with the latest practice exams. The range narrows as
   answers add up. Returns shares (0..1) of the exam's points: { v, lo, hi, n } or null without evidence. */
function forecastShare(m, skills, exams) {
  const parts = [];
  const seen = m.skillList.filter(k => skills[k.id] && skills[k.id].n > 0);
  const nAns = sum(seen.map(k => skills[k.id].n));
  if (seen.length) {
    const v = sum(m.skillList.map(k => k.share * (skills[k.id] ? skills[k.id].p : BKT.prior)));
    parts.push([v, clamp(seen.length / m.skillList.length, 0.15, 1) * Math.min(1, nAns / 30)]);
  }
  for (const e of exams.slice(-3)) parts.push([e.points / e.max, 1.5]);
  if (!parts.length) return null;
  const w = sum(parts.map(p => p[1])), v = sum(parts.map(p => p[0] * p[1])) / w;
  const spread = clamp(0.28 / Math.sqrt(1 + nAns / 12 + exams.length * 2), 0.04, 0.3);
  return { v, lo: clamp(v - spread, 0, 1), hi: clamp(v + spread, 0, 1), n: nAns + exams.length };
}
