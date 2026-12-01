/* ================= The module library: add, open, share, reset, remove ================= */
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac',
  mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf', json: 'application/json' };
const mimeOf = p => MIME[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
const modCache = new Map();

const emptyProgress = id => ({ format: 1, module: id, xp: 0, lessons: {}, tasks: {}, exams: [], started: new Date().toISOString() });
const hasProgress = p => !!p && (p.xp > 0 || Object.keys(p.lessons || {}).length > 0 || Object.keys(p.tasks || {}).length > 0 || (p.exams || []).length > 0);
function cleanProgress(p, id) {
  if (!isObj(p)) return null;
  return { format: 1, module: id, xp: +p.xp || 0, lessons: isObj(p.lessons) ? p.lessons : {}, tasks: isObj(p.tasks) ? p.tasks : {}, exams: Array.isArray(p.exams) ? p.exams.slice(-50) : [], started: p.started || new Date().toISOString() };
}

/* Read a .zip someone picked, before anything is installed */
async function inspectModuleFile(file) {
  let entries;
  try { entries = await readZip(file); } catch (e) { return { fatal: e.code === 'zip64' ? 'zipBig' : e.code === 'encrypted' ? 'zipLocked' : 'notZip' }; }
  let mj = entries.find(e => e.name === 'module.json'), prefix = '';
  if (!mj) { const c = entries.filter(e => /^[^/]+\/module\.json$/.test(e.name)); if (c.length === 1) { mj = c[0]; prefix = mj.name.slice(0, -11); } }
  if (!mj) return { fatal: 'noModule' };
  let json;
  try { json = JSON.parse(new TextDecoder().decode(await mj.read()).replace(/^﻿/, '')); } catch (e) { return { fatal: 'badJson', detail: e.message }; }
  const files = new Map(entries.filter(e => e.name.startsWith(prefix)).map(e => [e.name.slice(prefix.length), e]));
  const { errors, warnings } = checkModule(json, new Set(files.keys()));
  let progress = null;
  const pj = files.get('progress.json');
  if (pj && !errors.length) { try { const p = JSON.parse(new TextDecoder().decode(await pj.read())); if (p && p.module === json.id) progress = cleanProgress(p, json.id); } catch (e) { } }
  const existing = !errors.length ? await idb.get('modules', json.id) : null;
  const mine = existing ? await idb.get('progress', json.id) : null;
  return { json, files, errors, warnings, progress: hasProgress(progress) ? progress : null, existing, mine: hasProgress(mine) ? mine : null };
}

/* progressChoice: 'theirs' (keep the progress inside the file) | 'mine' (keep what is on this phone) | 'fresh' (start from zero) */
async function installModule(info, progressChoice, onStep) {
  const id = info.json.id, used = [...moduleMediaPaths(info.json)], now = Date.now();
  await idb.delPrefix('media', id + '\n');
  let bytes = 0, done = 0;
  for (const path of used) {
    const data = await info.files.get(path).read(); bytes += data.length;
    await idb.put('media', new Blob([data], { type: mimeOf(path) }), id + '\n' + path);
    onStep && onStep(++done / used.length);
  }
  await idb.put('modules', { id, json: info.json, installedAt: info.existing ? info.existing.installedAt : now, updatedAt: now, usedAt: now, bytes });
  if (progressChoice === 'theirs' && info.progress) await idb.put('progress', info.progress);
  else if (progressChoice === 'fresh' || !(await idb.get('progress', id))) await idb.put('progress', emptyProgress(id));
  forgetModule(id);
  if (!APP.order.includes(id)) { APP.order.unshift(id); saveApp(); }
  return id;
}

async function listModules() {
  const recs = await idb.all('modules'), progs = await idb.all('progress'), pm = new Map(progs.map(p => [p.module, p]));
  return recs.map(r => ({ rec: r, prog: pm.get(r.id) || emptyProgress(r.id) })).sort((a, b) => (b.rec.usedAt || 0) - (a.rec.usedAt || 0));
}
async function loadModule(id) {
  if (modCache.has(id)) return modCache.get(id);
  const rec = await idb.get('modules', id); if (!rec) return null;
  const m = prepareModule(rec.json); modCache.set(id, m);
  rec.usedAt = Date.now(); idb.put('modules', rec);
  return m;
}
const loadProgress = async id => (await idb.get('progress', id)) || emptyProgress(id);
const saveProgress = p => idb.put('progress', p);

async function exportModule(id, withProgress) {
  const rec = await idb.get('modules', id), list = [{ name: 'module.json', data: JSON.stringify(rec.json, null, 2), compress: true }];
  for (const key of await idb.keysPrefix('media', id + '\n')) list.push({ name: key.slice(id.length + 1), data: await idb.get('media', key) });
  if (withProgress) {
    const p = await loadProgress(id);
    list.push({ name: 'progress.json', data: JSON.stringify({ ...p, moduleVersion: rec.json.version, updated: new Date().toISOString() }, null, 1), compress: true });
  }
  return { blob: await writeZip(list), name: slug(rec.json.title) + (withProgress ? '-' + slug(t('file.withProgress')) : '') + '.zip' };
}
/* D6: stats are kept unless the learner asks to clear them too; kept stats get a reset marker (Part 2 stats store) */
async function resetModule(id, wipeStats) {
  await idb.put('progress', emptyProgress(id)); await idb.del('kv', 'exam:' + id);
  if (typeof statsReset === 'function') await statsReset(id, wipeStats);
}
/* D6: removing a module keeps its stats; they come back if the same module id is added again */
async function removeModule(id) {
  await idb.delPrefix('media', id + '\n'); await idb.del('modules', id); await idb.del('progress', id); await idb.del('kv', 'exam:' + id);
  forgetModule(id); APP.order = APP.order.filter(x => x !== id);
  for (const f of APP.folders) f.modules = f.modules.filter(x => x !== id);
  saveApp();
}

/* ---------- Library folders (docs/DECISIONS.md D17) ---------- */
const FOLDER_ICONS = ['📁', '📚', '🎓', '🧮', '🔬', '💻', '⚡', '🌍', '📝', '🧠', '🎨', '🎵', '🏆', '🚀', '📌', '⭐'];
const FOLDER_COLORS = ['#007AFF', '#0E9BDB', '#34C759', '#F5A800', '#FF9500', '#FF2D55', '#AF52DE', '#5856D6', '#1C1C1E', '#8E8E93'];
const folderById = id => (APP.folders || []).find(f => f.id === id) || null;
const folderOf = modId => (APP.folders || []).find(f => f.modules.includes(modId)) || null;

function assignFolderModules(folder, modIds) {
  const ids = [...new Set((modIds || []).filter(x => typeof x === 'string' && x))];
  const set = new Set(ids);
  for (const f of APP.folders) if (f !== folder) f.modules = f.modules.filter(x => !set.has(x));
  folder.modules = ids;
}
function createFolder({ name, icon = '📁', color = '#007AFF', modules = [] }) {
  const nm = String(name || '').trim().slice(0, 40);
  if (!nm) return null;
  const f = { id: uid(), name: nm, icon: icon || '📁', color: /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#007AFF', modules: [] };
  APP.folders.push(f);
  assignFolderModules(f, modules);
  saveApp();
  return f;
}
function updateFolder(id, patch) {
  const f = folderById(id); if (!f) return null;
  if (patch.name != null) { const nm = String(patch.name).trim().slice(0, 40); if (!nm) return null; f.name = nm; }
  if (patch.icon) f.icon = patch.icon;
  if (patch.color && /^#[0-9a-fA-F]{6}$/.test(patch.color)) f.color = patch.color;
  if (Array.isArray(patch.modules)) assignFolderModules(f, patch.modules);
  saveApp();
  return f;
}
function setModuleFolder(modId, folderId) {
  for (const f of APP.folders) f.modules = f.modules.filter(x => x !== modId);
  const target = folderId ? folderById(folderId) : null;
  if (target) target.modules.push(modId);
  saveApp();
  return target;
}
function moveFolder(id, dir) {
  const i = APP.folders.findIndex(f => f.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= APP.folders.length) return false;
  [APP.folders[i], APP.folders[j]] = [APP.folders[j], APP.folders[i]];
  saveApp();
  return true;
}
function deleteFolder(id) {
  const before = APP.folders.length;
  APP.folders = APP.folders.filter(f => f.id !== id);
  if (APP.folders.length !== before) saveApp();
  return APP.folders.length !== before;
}

/* Media: Blob URLs, made on demand and reused */
const mediaURLs = new Map();
function forgetModule(id) { modCache.delete(id); for (const [k, u] of mediaURLs) if (k.startsWith(id + '\n')) { URL.revokeObjectURL(u); mediaURLs.delete(k); } }
async function mediaURL(id, path) {
  const k = id + '\n' + path;
  if (!mediaURLs.has(k)) { const b = await idb.get('media', k); if (!b) return ''; mediaURLs.set(k, URL.createObjectURL(b)); }
  return mediaURLs.get(k);
}
/* Elements rendered with data-media="path" get their real source here */
function hydrateMedia(root, id) {
  root.querySelectorAll('[data-media]').forEach(async el => {
    const url = await mediaURL(id, el.dataset.media); el.removeAttribute('data-media');
    if (!url) { el.classList.add('missing'); return; }
    if (el.dataset.poster != null) { el.poster = await mediaURL(id, el.dataset.poster); }
    el.src = url;
  });
}
