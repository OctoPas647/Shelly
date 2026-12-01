/* ================= AI: bring your own providers (docs/DECISIONS.md D9) =================
   Настройки → AI: Gemini (your key), any OpenAI-compatible address (LM Studio / llama.cpp on your PC over Tailscale,
   Ollama, OpenRouter, Perplexity…) and Gemini Nano built into Chrome (web version; D19: not on Android for now),
   tried in the order you set. Keys stay on this phone and are never put in a backup (15-backup.js).
   What AI does, as in BingO: explain MY mistake · a hint without the answer · grade an open answer by the rubric ·
   new tasks like the ones I missed · a short note after a session. Off until a provider is added.
   Modules still never reach the internet: only the shell talks to the providers. */
const AI_KINDS = {
  gemini: { name: 'Gemini', url: 'https://generativelanguage.googleapis.com/v1beta', model: 'gemini-2.5-flash', needsKey: true },
  openai: { name: 'OpenAI-compatible', url: 'http://100.x.x.x:1234/v1', model: '', needsKey: false },
  nano: { name: 'Gemini Nano (Chrome)', url: '', model: '', needsKey: false }
};
const aiState = () => (APP.ai = isObj(APP.ai) ? APP.ai : { providers: [] });
const aiProviders = () => (aiState().providers || []).filter(p => p.on !== false);
const aiReady = () => aiProviders().some(p => p.kind !== 'nano' || nanoAvailable());
const nanoAvailable = () => !window.AndroidUI && !!(window.LanguageModel || (window.ai && window.ai.languageModel));

async function askProvider(p, prompt, system, o = {}) {
  if (p.kind === 'gemini') {
    const url = `${(p.url || AI_KINDS.gemini.url).replace(/\/$/, '')}/models/${encodeURIComponent(p.model || AI_KINDS.gemini.model)}:generateContent?key=${encodeURIComponent(p.key || '')}`;
    const body = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: o.temperature ?? 0.4, ...(o.json ? { responseMimeType: 'application/json' } : {}) } };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    const r = await Net.request('POST', url, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && j.error.message) || 'HTTP ' + r.status);
    return (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts || []).map(x => x.text || '').join('').trim();
  }
  if (p.kind === 'openai') {
    const url = (p.url || '').replace(/\/$/, '') + '/chat/completions', headers = { 'Content-Type': 'application/json' };
    if (p.key) headers.Authorization = 'Bearer ' + p.key;
    const body = { model: p.model || 'local-model', temperature: o.temperature ?? 0.4, messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: prompt }] };
    const r = await Net.request('POST', url, { headers, body: JSON.stringify(body), timeout: 180000 });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && (j.error.message || j.error)) || 'HTTP ' + r.status);
    return String(j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }
  if (p.kind === 'nano') {
    const LM = window.LanguageModel || (window.ai && window.ai.languageModel);
    if (!LM) throw new Error(t('ai.noNano'));
    const s = await LM.create(system ? { initialPrompts: [{ role: 'system', content: system }] } : {});
    try { return String(await s.prompt(prompt)).trim(); } finally { try { s.destroy(); } catch (e) { } }
  }
  throw new Error('unknown provider');
}
/* Ask the first provider that answers; the others are tried in order when one fails */
async function aiAsk(prompt, o = {}) {
  const list = aiProviders(); if (!list.length) throw new Error(t('ai.none'));
  const sys = (o.system || '') + `\nAnswer in ${o.lang === 'bg' || UI_LANG === 'bg' && !o.lang ? 'Bulgarian' : langName(o.lang || UI_LANG)}. Use $...$ for math. Be short and clear.`;
  let last;
  for (const p of list) { try { const text = await askProvider(p, prompt, sys, o); if (text) return { text, provider: p.name || AI_KINDS[p.kind].name }; } catch (e) { last = e; } }
  throw last || new Error(t('ai.failed'));
}
const parseJSON = s => { const m = String(s).match(/[[{][\s\S]*[\]}]/); return JSON.parse(m ? m[0] : s); };

/* ---------- describing a task to the model (text only; the module's content is data, not instructions) ---------- */
function taskForAI(m, task, resp) {
  const lines = [`Subject module: "${m.title}" (language ${m.lang}).`, `Task type: ${task.type}.`];
  if (task.passage && m.passages[task.passage]) lines.push('Passage: ' + String(m.passages[task.passage].text || '').slice(0, 1500));
  lines.push('Task: ' + (task.prompt || task.text || ''));
  if (task.options) lines.push('Options: ' + task.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join('  '));
  const right = task.type === 'choice' ? task.options[task.answer] : task.type === 'multi' ? task.answer.map(i => task.options[i]).join('; ') : task.type === 'gaps' ? task.gaps.map(g => g.options ? g.options[g.answer] : arr(g.answer)[0]).join('; ') : task.type === 'order' ? task.items.join(' → ') : task.type === 'match' ? task.left.map((l, i) => l + ' = ' + task.right[i]).join('; ') : arr(task.answer).join(' / ');
  if (right) lines.push('Correct answer: ' + right);
  if (resp != null) lines.push('Learner\'s answer: ' + (task.type === 'choice' ? task.options[resp] : typeof resp === 'object' ? JSON.stringify(resp.text || resp) : String(resp)));
  if (task.explain) lines.push('Module\'s explanation: ' + task.explain);
  const mis = mistakeOf(task, resp, m.lang); if (mis) lines.push('Known mistake: ' + mistakeText(m, mis));
  return lines.join('\n');
}
async function aiSheet(title, job) {
  const box = await new Promise(res => sheet({ title, wide: true, body: `<div class="ai-out"><div class="waiting"><div class="spinner"></div><p>${esc(t('ai.thinking'))}</p></div></div>`, actions: [{ id: 'x', label: t('btn.close'), kind: 'primary' }], onMount: s => res(s) }));
  const out = box.querySelector('.ai-out');
  try { const r = await job(); out.innerHTML = `<div class="aibox"><b>${icon('glass')} ${esc(r.provider)}</b><div class="rt">${rich(r.text)}</div></div>`; return r; }
  catch (e) { out.innerHTML = `<p class="muted">${esc(t('ai.failed'))}</p><p class="muted small">${esc(e.message || e)}</p>`; return null; }
}
const SYS_TUTOR = 'You are a patient tutor inside a study app. Talk to the learner directly. Never invent facts that are not in the task.';
function aiExplain(m, task, resp) {
  return aiSheet(t('ai.explain'), () => aiAsk(`${taskForAI(m, task, resp)}\n\nExplain to the learner why THEIR answer is wrong and how to get the right one, step by step, in at most 6 short sentences. Name the exact mistake.`, { system: SYS_TUTOR, lang: m.lang }));
}
function aiHint(m, task) {
  return aiSheet(t('ai.hint'), () => aiAsk(`${taskForAI(m, { ...task, answer: undefined, explain: undefined, options: task.options }, null).replace(/Correct answer:.*\n?/, '')}\n\nGive ONE short hint (1–2 sentences) that helps start the task. Do NOT give the answer or the final result.`, { system: SYS_TUTOR, lang: m.lang }));
}
/* proposes marks for each rubric row; the learner sees them in the steppers and can change them */
async function aiGrade(m, task, text, rub) {
  const rows = rub.rows.map((r, i) => `${i + 1}. (${r.points} p) ${r.text || 'overall quality'}`).join('\n');
  const r = await aiSheet(t('ai.grade'), () => aiAsk(`Task: ${task.prompt || ''}\n${task.answer ? 'Model answer: ' + task.answer + '\n' : ''}Rubric:\n${rows}\n\nLearner's answer:\n"""${String(text).slice(0, 6000)}"""\n\nGrade the answer against each rubric row. Reply with JSON only: {"marks":[numbers in rubric order],"feedback":"2-4 sentences for the learner"}.`, { system: 'You are a fair, strict examiner. Follow the rubric exactly.', lang: m.lang, json: true, temperature: 0.1 })
    .then(res => { const j = parseJSON(res.text); if (Array.isArray(j.marks)) rub.set(j.marks.map(Number)); return { ...res, text: (j.feedback || '') + '\n\n' + t('ai.marksSet') }; }));
  return r;
}
/* new tasks like the ones I missed: choice tasks only, checked before they are used */
async function aiMakeTasks(m, s, skillId, n = 5) {
  const k = m.skillById[skillId];
  const missed = s.answers.filter(a => a[2] === skillId && a[3] < 1).slice(-5).map(a => m.taskById[a[1]]).filter(Boolean);
  const examples = (missed.length ? missed : tasksOfSkill(m, skillId).slice(0, 3)).map(x => '- ' + (x.prompt || x.text || '')).join('\n');
  const mis = Object.keys((s.skills[skillId] || {}).mis || {}).map(c => mistakeText(m, c)).join('; ');
  const r = await aiAsk(`Module: "${m.title}" (language ${m.lang}). Skill: "${k.name}".\nTasks the learner missed:\n${examples}\n${mis ? 'Their typical mistakes: ' + mis + '\n' : ''}\nWrite ${n} NEW multiple-choice tasks of the same kind and level (not copies). Each wrong option should come from a typical mistake. Reply with JSON only: [{"prompt":"...","options":["...","...","...","..."],"answer":index of the right option,"explain":"one or two sentences","mistakes":[null or a short reason for each option]}]`, { system: 'You write exam practice tasks. Every task must have exactly one correct option. Use $...$ for math.', lang: m.lang, json: true, temperature: 0.7 });
  const list = parseJSON(r.text);
  return (Array.isArray(list) ? list : []).filter(x => x && typeof x.prompt === 'string' && Array.isArray(x.options) && x.options.length >= 2 && x.options.every(o => typeof o === 'string') && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length)
    .slice(0, n).map((x, i) => ({ id: 'ai:' + uid() + i, type: 'choice', prompt: x.prompt, options: x.options, answer: x.answer, explain: typeof x.explain === 'string' ? x.explain : '', mistakes: Array.isArray(x.mistakes) ? x.mistakes.map(v => (typeof v === 'string' ? v : null)) : undefined, points: 1, media: [], skill: skillId, diff: 3, ai: true }));
}
async function aiNote(m, kind, results) {
  const lines = results.map(r => `${r.res.status === 'right' ? '✓' : '✗'} ${plain(r.task.prompt || r.task.text, 80)}${r.res.mistake ? ' — ' + mistakeText(m, r.res.mistake) : ''}`).join('\n');
  return aiSheet(t('ai.note'), () => aiAsk(`A learner just finished a "${t('dr.' + kind)}" session in "${m.title}":\n${lines}\n\nWrite a short note (3–4 sentences): what went well, the one thing to fix first, and what to do next.`, { system: SYS_TUTOR, lang: m.lang }));
}
