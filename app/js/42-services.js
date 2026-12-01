/* ================= Services: your home server and Google (docs/DECISIONS.md D10, D15) =================
   Local first: the home server is a WebDAV folder on your server laptop (Docker, over Tailscale; docs/HOME-SERVER.md).
   Google (Drive backup, Calendar, Sheets export) is off until you switch it on and sign in with the phone's own
   Google account (Android, GoogleAuthBridge.java; docs/GOOGLE.md). Addresses, passwords and tokens stay on this
   phone and never go into a backup. */
const svc = () => { APP.services = isObj(APP.services) ? APP.services : {}; const s = APP.services; s.home = isObj(s.home) ? s.home : {}; s.google = isObj(s.google) ? s.google : {}; return s; };

/* ---------- home server: WebDAV ---------- */
function davURL(name = '') { const u = (svc().home.url || '').trim().replace(/\/+$/, ''); return u + '/' + encodeURIComponent(name).replace(/%2F/g, '/'); }
function davHeaders(extra = {}) { const h = svc().home, out = { ...extra }; if (h.user) out.Authorization = 'Basic ' + btoa(unescape(encodeURIComponent(h.user + ':' + (h.pass || '')))); return out; }
async function davTest() {
  const r = await Net.request('PROPFIND', davURL(), { headers: davHeaders({ Depth: '1' }), timeout: 15000 });
  if (r.status === 401) throw new Error(t('hs.badLogin'));
  if (!(r.ok || r.status === 207)) throw new Error('HTTP ' + r.status);
  return true;
}
async function davList() {
  const r = await Net.request('PROPFIND', davURL(), { headers: davHeaders({ Depth: '1' }), timeout: 20000 });
  if (!(r.ok || r.status === 207)) throw new Error('HTTP ' + r.status);
  const xml = await r.text();
  return [...xml.matchAll(/<(?:\w+:)?href>([^<]+)<\/(?:\w+:)?href>/g)].map(x => decodeURIComponent(x[1]).split('/').filter(Boolean).pop()).filter(n => /^shelly-backup-.*\.zip$/.test(n || '')).sort().reverse();
}
async function davBackup() {
  const { blob, name } = await makeBackup();
  const r = await Net.request('PUT', davURL(name), { headers: davHeaders({ 'Content-Type': 'application/zip' }), body: blob, timeout: 300000 });
  if (!(r.ok || r.status === 201 || r.status === 204)) throw new Error('HTTP ' + r.status);
  svc().home.last = Date.now(); saveApp();
  /* keep the newest 14 backups on the server */
  try { const all = await davList(); for (const old of all.slice(14)) await Net.request('DELETE', davURL(old), { headers: davHeaders() }); } catch (e) { }
  return name;
}
async function davRestore(name) {
  const r = await Net.request('GET', davURL(name), { headers: davHeaders(), timeout: 300000 });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return readBackup(await r.blob());
}
/* the daily backup: once a day when the app opens, if switched on (quietly; a toast only when it fails) */
async function autoBackup() {
  const h = svc().home;
  if (!h.auto || !h.url || (h.last && todayKey(new Date(h.last)) === todayKey())) return;
  try { await davBackup(); } catch (e) { toast(t('hs.autoFail', { e: e.message || e })); }
}

/* ---------- Google: one access token for Drive (files Shelly made), Calendar events and Sheets ---------- */
const G_SCOPES = ['https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/spreadsheets', 'openid', 'email'];
let gToken = null, gTokenAt = 0, _gWait = null;
window.__googleAuthorized = (ok, v) => { const w = _gWait; _gWait = null; if (!w) return; ok ? w.resolve(v) : w.reject(new Error(v || t('gg.denied'))); };
async function gAuth(force) {
  if (!force && gToken && Date.now() - gTokenAt < 45 * 60e3) return gToken;
  if (window.AndroidAuth && AndroidAuth.authorize) gToken = await new Promise((resolve, reject) => { _gWait = { resolve, reject }; AndroidAuth.authorize(JSON.stringify(G_SCOPES)); });
  else gToken = await gisToken();
  gTokenAt = Date.now();
  if (!svc().google.email) { try { const r = await gApi('GET', 'https://www.googleapis.com/oauth2/v3/userinfo'); svc().google.email = r.email || ''; saveApp(); } catch (e) { } }
  return gToken;
}
/* the web version: Google Identity Services, with the web client id from tools/config.json ("googleClientId") */
function gisToken() {
  const id = typeof GOOGLE_CLIENT_ID === 'string' ? GOOGLE_CLIENT_ID : '';
  if (!id) return Promise.reject(new Error(t('gg.noClient')));
  return new Promise((resolve, reject) => {
    const go = () => { try { google.accounts.oauth2.initTokenClient({ client_id: id, scope: G_SCOPES.join(' '), callback: r => (r && r.access_token ? resolve(r.access_token) : reject(new Error(t('gg.denied')))) }).requestAccessToken(); } catch (e) { reject(e); } };
    if (window.google && google.accounts) return go();
    const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.onload = go; sc.onerror = () => reject(new Error(t('gg.denied'))); document.head.appendChild(sc);
  });
}
async function gApi(method, url, body, o = {}) {
  const tok = gToken || await gAuth();
  const headers = { Authorization: 'Bearer ' + tok, ...(o.headers || {}) };
  if (body != null && !o.raw) headers['Content-Type'] = 'application/json';
  let r = await Net.request(method, url, { headers, body: body == null ? null : o.raw ? body : JSON.stringify(body), timeout: o.timeout || 120000 });
  if (r.status === 401 && !o.retried) { await gAuth(true); return gApi(method, url, body, { ...o, retried: true }); }
  if (!r.ok) { let m = 'HTTP ' + r.status; try { const j = await r.json(); m = (j.error && (j.error.message || j.error)) || m; } catch (e) { } throw new Error(m); }
  return r.status === 204 ? null : (o.blob ? r.blob() : r.json());
}

/* Drive: backups in a "Shelly" folder the app made (drive.file: Shelly sees only its own files) */
async function driveFolder() {
  const g = svc().google;
  if (g.folder) { try { const f = await gApi('GET', `https://www.googleapis.com/drive/v3/files/${g.folder}?fields=id,trashed`); if (!f.trashed) return g.folder; } catch (e) { } }
  const f = await gApi('POST', 'https://www.googleapis.com/drive/v3/files', { name: 'Shelly', mimeType: 'application/vnd.google-apps.folder' });
  g.folder = f.id; saveApp(); return f.id;
}
async function driveBackup() {
  const { blob, name } = await makeBackup(), folder = await driveFolder(), bnd = 'shelly' + uid();
  const head = `--${bnd}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [folder] })}\r\n--${bnd}\r\nContent-Type: application/zip\r\n\r\n`;
  const body = new Blob([head, blob, `\r\n--${bnd}--`]);
  await gApi('POST', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', new Uint8Array(await body.arrayBuffer()), { raw: true, headers: { 'Content-Type': 'multipart/related; boundary=' + bnd }, timeout: 300000 });
  svc().google.lastBackup = Date.now(); saveApp(); return name;
}
async function driveList() {
  const folder = await driveFolder();
  const r = await gApi('GET', `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${folder}' in parents and trashed=false and name contains 'shelly-backup'`)}&orderBy=createdTime desc&fields=files(id,name,size,createdTime)`);
  return r.files || [];
}
async function driveRestore(id) { return readBackup(await gApi('GET', `https://www.googleapis.com/drive/v3/files/${id}?alt=media`, null, { blob: true, timeout: 300000 })); }

/* Calendar: the exam day and a daily study block until it, per module (kept up to date, never duplicated) */
async function calendarSync(m) {
  const goal = goalOf(m); if (!goal.date) throw new Error(t('gg.noDate'));
  const g = svc().google, ev = (g.events = g.events || {})[m.id] = g.events[m.id] || {};
  const s = await statsGet(m.id), plan = todayPlan(m, s, goal.date), at = g.studyAt || '18:00';
  const next = d => dayShift(d, 1), tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const exam = { summary: t('gg.examEvent', { title: m.title }), description: t('gg.examDesc'), start: { date: goal.date }, end: { date: next(goal.date) }, reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 24 * 60 }, { method: 'popup', minutes: 7 * 24 * 60 }] } };
  const [hh, mm] = at.split(':').map(Number), end = new Date(2000, 0, 1, hh, mm + plan.minutes), endAt = String(end.getHours()).padStart(2, '0') + ':' + String(end.getMinutes()).padStart(2, '0');
  const study = { summary: t('gg.studyEvent', { title: m.title }), description: t('gg.studyDesc', { n: plan.minutes }), start: { dateTime: `${dayShift(todayKey(), 1)}T${at}:00`, timeZone: tz }, end: { dateTime: `${dayShift(todayKey(), 1)}T${endAt}:00`, timeZone: tz }, recurrence: [`RRULE:FREQ=DAILY;UNTIL=${dayShift(goal.date, -1).replace(/-/g, '')}T235959Z`] };
  const put = async (key, body) => {
    if (ev[key]) { try { await gApi('PUT', `https://www.googleapis.com/calendar/v3/calendars/primary/events/${ev[key]}`, body); return; } catch (e) { } }
    ev[key] = (await gApi('POST', 'https://www.googleapis.com/calendar/v3/calendars/primary/events', body)).id;
  };
  await put('exam', exam);
  if (daysBetween(todayKey(), goal.date) > 1) await put('study', study);
  saveApp();
}

/* Sheets: every answer becomes a row in "Shelly — answers" (only rows not sent yet), for Looker Studio like BingO */
const SHEET_COLS = ['time', 'module', 'task', 'skill', 'score', 'seconds', 'hints', 'mistake', 'mode'];
async function sheetsExport() {
  const g = svc().google;
  if (!g.sheet) {
    const sh = await gApi('POST', 'https://sheets.googleapis.com/v4/spreadsheets', { properties: { title: t('gg.sheetTitle') }, sheets: [{ properties: { title: 'answers' } }] });
    g.sheet = sh.spreadsheetId; g.sent = {}; saveApp();
    await gApi('POST', `https://sheets.googleapis.com/v4/spreadsheets/${g.sheet}/values/answers!A1:append?valueInputOption=RAW`, { values: [SHEET_COLS] });
  }
  g.sent = isObj(g.sent) ? g.sent : {};
  const mods = await listModules(); let rows = [];
  const marks = {};
  for (const { rec } of mods) {
    const s = await statsGet(rec.id), from = g.sent[rec.id] || 0, mm = prepareModule(rec.json);
    const fresh = s.answers.filter(a => a[0] > from);
    rows = rows.concat(fresh.map(a => [new Date(a[0]).toISOString(), rec.json.title, a[1], a[2] && mm.skillById[a[2]] ? mm.skillById[a[2]].name : '', a[3], a[4] ?? '', a[5], a[6] ? mistakeText(mm, a[6]) : '', a[7]]));
    if (fresh.length) marks[rec.id] = fresh[fresh.length - 1][0];
  }
  for (let i = 0; i < rows.length; i += 2000) await gApi('POST', `https://sheets.googleapis.com/v4/spreadsheets/${g.sheet}/values/answers!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, { values: rows.slice(i, i + 2000) });
  Object.assign(g.sent, marks); g.lastSheet = Date.now(); saveApp();
  return { n: rows.length, url: `https://docs.google.com/spreadsheets/d/${g.sheet}` };
}
