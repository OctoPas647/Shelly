/* ================= Backup & restore (docs/DECISIONS.md D4, D6) =================
   Everything on this phone in one .zip, to move it to your own new phone: every module with its media,
   progress, the app's settings, profile, XP, gems and achievements, and the stats. This is the ONLY way
   stats leave the phone (D6). AI keys (Part 3) are never put in a backup.

   shelly-backup-YYYY-MM-DD.zip
   ├── backup.json            { format: "shelly-backup", version: 1, at, app, modules: [...], progress: [...], stats: [...] }
   └── media/<module id>/<path>   the modules' pictures, audio, video */
const BACKUP_FORMAT = 'shelly-backup';
const SECRET_KEYS = ['ai', 'services'];   /* settings that hold keys or addresses: never in a backup */

async function makeBackup() {
  const app = JSON.parse(JSON.stringify(APP));
  for (const k of SECRET_KEYS) delete app[k];
  const modules = await idb.all('modules'), progress = await idb.all('progress');
  const stats = typeof statsAll === 'function' ? await statsAll() : [];
  const list = [{ name: 'backup.json', compress: true, data: JSON.stringify({ format: BACKUP_FORMAT, version: 1, at: new Date().toISOString(), appVersion: APP_VERSION, app, modules, progress, stats }) }];
  for (const m of modules) for (const key of await idb.keysPrefix('media', m.id + '\n')) list.push({ name: `media/${encodeURIComponent(m.id)}/${key.slice(m.id.length + 1)}`, data: await idb.get('media', key) });
  return { blob: await writeZip(list), name: `shelly-backup-${todayKey()}.zip` };
}

/* Read a backup file; nothing is changed until restoreBackup() */
async function readBackup(file) {
  const entries = await readZip(file), bj = entries.find(e => e.name === 'backup.json');
  if (!bj) throw new Error(t('bk.notBackup'));
  const data = JSON.parse(new TextDecoder().decode(await bj.read()));
  if (!data || data.format !== BACKUP_FORMAT || !Array.isArray(data.modules)) throw new Error(t('bk.notBackup'));
  return { data, entries };
}
async function restoreBackup({ data, entries }) {
  const keep = {}; for (const k of SECRET_KEYS) if (APP[k]) keep[k] = APP[k];   /* this phone's keys stay */
  for (const store of ['modules', 'media', 'progress', 'kv']) await tx(store, 'readwrite', s => s.clear());
  if (typeof statsClearAll === 'function') await statsClearAll();
  for (const rec of data.modules) if (rec && rec.id && rec.json) await idb.put('modules', rec);
  for (const p of data.progress || []) if (p && p.module) await idb.put('progress', p);
  for (const e of entries) {
    const m = e.name.match(/^media\/([^/]+)\/(.+)$/); if (!m) continue;
    const id = decodeURIComponent(m[1]);
    await idb.put('media', new Blob([await e.read()], { type: mimeOf(m[2]) }), id + '\n' + m[2]);
  }
  if (typeof statsPutAll === 'function') await statsPutAll(data.stats || []);
  APP = mergeApp({ ...data.app, ...keep });
  await idb.put('kv', APP, 'app');
  modCache.clear();
}

async function backupFlow() {
  const wait = waitSheet(t('bk.packing'));
  try { const { blob, name } = await makeBackup(); wait.close(); await Native.saveFile(new Blob([blob], { type: 'application/zip' }), name, Native.canSend() ? await askSaveOrSend() : 'save'); }
  catch (e) { wait.close(); console.error(e); toast(t('bk.fail')); }
}
async function askSaveOrSend() {
  const v = await sheet({ title: t('bk.title'), body: `<p>${esc(t('bk.where'))}</p>`, actions: [{ id: 'save', label: t('share.save'), icon: 'download' }, { id: 'share', label: t('share.send'), icon: 'share', kind: 'primary' }] });
  return v === 'share' ? 'share' : 'save';
}
async function restoreFlow() {
  const f = await Native.pickFile(); if (!f) return;
  let b;
  try { b = await readBackup(f); } catch (e) { return sheet({ title: t('bk.cantTitle'), body: `<p>${esc(e.message || t('bk.notBackup'))}</p>`, actions: [{ id: 'ok', label: t('btn.ok'), kind: 'primary' }] }); }
  const when = new Date(b.data.at).toLocaleString(UI_LANG, { dateStyle: 'medium', timeStyle: 'short' });
  const ok = await confirmBox(t('bk.restoreTitle'), t('bk.restoreText', { when, n: b.data.modules.length }), t('bk.restoreOk'), true);
  if (!ok) return;
  const wait = waitSheet(t('bk.restoring'));
  try { await restoreBackup(b); wait.close(); toast(t('bk.restored'), 'good'); setTimeout(() => location.reload(), 700); }
  catch (e) { wait.close(); console.error(e); toast(t('bk.fail')); }
}
