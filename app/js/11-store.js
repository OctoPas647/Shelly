/* ================= Storage on the device (IndexedDB) =================
   modules:  one record per installed module { id, json, installedAt, usedAt, bytes }
   media:    the module's pictures/audio/video as Blobs, key "<module id>\n<path>"
   progress: one record per module (the same shape as progress.json in a shared module)
   kv:       app-wide things: settings, streak, XP, an exam in progress
   stats:    one record per module id: every answer, skills, rating, review (16-stats.js; never leaves the phone, D6) */
const DB_NAME = 'shell', DB_VERSION = 2;   /* 2: the "stats" store (16-stats.js, D6) */
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const rq = indexedDB.open(DB_NAME, DB_VERSION);
    rq.onupgradeneeded = () => {
      const d = rq.result;
      if (!d.objectStoreNames.contains('modules')) d.createObjectStore('modules', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('media')) d.createObjectStore('media');
      if (!d.objectStoreNames.contains('progress')) d.createObjectStore('progress', { keyPath: 'module' });
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      if (!d.objectStoreNames.contains('stats')) d.createObjectStore('stats', { keyPath: 'module' });
    };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
  });
  return dbp;
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store); let out;
    const r = fn(s); if (r && 'onsuccess' in r) r.onsuccess = () => { out = r.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('aborted'));
  });
}
const idb = {
  get: (store, key) => tx(store, 'readonly', s => s.get(key)),
  put: (store, val, key) => tx(store, 'readwrite', s => (key === undefined ? s.put(val) : s.put(val, key))),
  del: (store, key) => tx(store, 'readwrite', s => s.delete(key)),
  all: store => tx(store, 'readonly', s => s.getAll()),
  delPrefix: (store, prefix) => tx(store, 'readwrite', s => s.delete(IDBKeyRange.bound(prefix, prefix + '￿'))),
  keysPrefix: (store, prefix) => tx(store, 'readonly', s => s.getAllKeys(IDBKeyRange.bound(prefix, prefix + '￿')))
};
/* Ask the browser not to clear our data when space runs low */
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }

/* App-wide state, kept in memory and saved on change.
   settings: the look (D1, D12) and behaviour · profile + goals (D4) · gems, freezes, achievements (D4, D5) */
const APP_DEFAULT = {
  settings: { lang: 'auto', theme: 'auto', sound: true, motion: true, shuffle: false, haptics: true,
    glass: true, smooth: 'auto', textSize: 1, radius: 1, depth: 0, font: 'sofia', palette: null, preset: null, moduleColors: true },
  xp: 0, days: {}, streak: { n: 0, last: null, best: 0 }, order: [],
  profile: { name: '', avatar: '🎓', color: '#007AFF', joined: null },
  goals: { daily: 30, modules: {} },          /* daily XP goal; per module { date: 'YYYY-MM-DD', target: number } */
  gems: 0, freezes: 0, frozen: [],            /* streak freezes held, and the days they covered */
  ach: {}, counts: { tasks: 0, right: 0, lessons: 0, perfect: 0, exams: 0, goals: 0 }
};
let APP = JSON.parse(JSON.stringify(APP_DEFAULT));
function mergeApp(v) {
  const d = JSON.parse(JSON.stringify(APP_DEFAULT));
  if (!isObj(v)) return d;
  const out = { ...d, ...v };
  for (const k of ['settings', 'streak', 'profile', 'goals', 'counts']) out[k] = { ...d[k], ...(isObj(v[k]) ? v[k] : {}) };
  if (!isObj(out.goals.modules)) out.goals.modules = {};
  for (const k of ['days', 'ach']) if (!isObj(out[k])) out[k] = {};
  for (const k of ['order', 'frozen']) if (!Array.isArray(out[k])) out[k] = [];
  if (!out.profile.joined) out.profile.joined = Date.now();
  return out;
}
async function loadApp() { APP = mergeApp(await idb.get('kv', 'app')); }
let appSaveTimer = 0;
function saveApp() { clearTimeout(appSaveTimer); appSaveTimer = setTimeout(() => idb.put('kv', APP, 'app'), 150); }
