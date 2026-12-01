# Shelly — rules for AI agents (and people)

1. **Read `docs/DECISIONS.md` before changing anything.** It records every decision about the look, navigation, data,
   stats, AI and services, with the reason. If a change would go against a decision, update the decision first (date + why),
   then change the code. Add a new `D<n>` entry for every new decision.
2. `CHANGELOG.md` says what shipped; `docs/MODULE-FORMAT.md` is the module format; `docs/ARCHITECTURE.md` maps the files.
3. Modules never reach the internet and never contain code. Stats never leave the phone (except the user's own backup).
4. Every interface text exists in Bulgarian and English (`app/js/10-i18n.js`, `app/js/10b-i18n-more.js`).
5. Before committing: `python tools/build.py check` (and `python tests/play.py` for UI changes).
6. Never commit `platforms/android/signing/`.
