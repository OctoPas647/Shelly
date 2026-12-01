/* ================= Табло: one module's dashboard (docs/DECISIONS.md D11) — replaced by the full version in 0.5 ================= */
SCREENS.mdash = async (el, { id }) => {
  const c = await moduleCtx(el, id); if (!c) return;
  const { m, p, st } = c;
  el.innerHTML = `${modBar(m, t('tab.dash'))}<div class="pad" lang="${UI_LANG}">
    <div class="kpis">${chStat(t('st.lessons'), st.done, { sub: t('st.ofN', { n: st.total }) })}${chStat('XP', p.xp || 0)}</div></div>`;
  moduleClicks(el, c);
};
