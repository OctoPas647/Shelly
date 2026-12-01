/* ================= Start ================= */
(async function boot() {
  root = document.getElementById('app');
  try { await loadApp(); } catch (e) { console.error(e); }
  useFreezes();
  applySettings();
  history.replaceState({ root: 1 }, '');
  NAV.push({ screen: 'library', params: {} });
  render();
  setTimeout(checkAchievements, 1500);
  setTimeout(autoBackup, 5000);   /* the daily home-server backup, if switched on (D10) */
  if (window.AndroidFiles && window.AndroidFiles.ready) window.AndroidFiles.ready();
})();
