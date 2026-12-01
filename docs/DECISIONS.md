# Shelly — decisions and changes

**Read this before changing anything in Shelly.** Every decision about how the app looks, behaves or stores
data is written here, with the reason. If a change would go against a decision, update the decision first
(with the date and why), then change the code. `CHANGELOG.md` says *what* shipped in each version; this file
says *why it is the way it is*.

## Words we use

| Word | Meaning |
|---|---|
| **Module** | One `.zip` with a `module.json`: a subject, its lessons, tasks, exams and scoring. The app knows nothing about any subject. |
| **Shell** | The app itself: the library, the screens, the task views, the scoring engine. |
| **Progress** | What is *done* in a module: lessons passed, best scores, exam results. Lives in `progress.json` and can travel with a shared module. |
| **Stats** | The full history of *how* you study: every answer with its time, skill, mistake and hints; mastery and ratings over time. Never leaves the phone (D6). |
| **Skill** | One ability a module tests (e.g. „Квадратни уравнения“). Has a weight = exam points that depend on it. |
| **Mastery** | The chance (0–1) that you have a skill, from Bayesian Knowledge Tracing over your answers. |
| **Points lost** | weight × (1 − mastery): what a skill probably costs you on the exam. Decides what to train. |
| **Mistake reason** | Why a wrong answer is wrong (a misconception), written by the module on that answer. |
| **Табло** | A module's own dashboard (D11). |
| **Статистики** | The app-wide stats tab across all modules (D11). |

## Decisions

### D1 — The look comes from BingO (2026-12-01)
Shelly takes BingO's iOS look: iOS system colours, Liquid glass bars and sheets, a floating glass tab bar,
large titles, spring motion. Shelly's old warm paper look (beige, violet) is retired.
Each module's own `color` is the accent while you are inside that module, so every module feels like its own app.
*Why:* BingO is the newest and most polished of the apps; keeping one look means one set of styles to maintain.

### D2 — Sofia Sans stays the font (2026-12-01)
All text is Sofia Sans. Inter (BingO's font) is used **only for digits in charts and stat tiles** (tabular numbers line up).
*Why:* Inter has no Bulgarian letter forms (checked: its GSUB has no `locl` for Cyrillic), so д, л, ж, к come out
Russian-style. Sofia Sans draws Bulgarian shapes by default and Russian ones for `lang: "ru"` modules.
Do not switch the body font to Inter or to the system font.

### D3 — Two levels of tab bar (2026-12-01)
- **App level** (outside modules): **Библиотека · Статистики · Профил · Настройки**.
- **Module level** (inside a module): **Учене · Изпити · Табло · Още**, tinted with the module's colour.
  You leave a module with the back button at the top left (iOS style); the app tab bar comes back.
Both are the same floating Liquid glass bar with the sliding "lens" from BingO (`64-nav.js`), one element outside the pages.

### D4 — Профил is Duolingo-style (2026-12-01)
Name + emoji avatar on a colour (from BandUp), joined date, a stats grid (streak, XP, lessons done, accuracy…),
this week's XP, **goals** (daily goal; exam date and target result per module, which drive countdowns),
**achievements/badges**, and **backup & restore** of everything (all modules + stats) as one file.
Taken from BandUp's / BrainBurst's `34-profile.js`.

### D5 — Gems and leagues, no hearts (2026-12-01)
Gems are earned by studying and spent on streak freezes. Leagues come from an Elo-style rating (per module and overall).
**No hearts**: nothing ever stops you mid-study, and exams must behave like the real exam.

### D6 — Stats stay on the phone (2026-12-01)
Stats (every answer, time, skill mastery, ratings, exam history) are stored by the shell on this device only.
- No cloud. Sharing a module "with progress" sends lesson/exam completion (`progress.json`) but **never the stats**.
- The only way stats leave the phone is **Backup & restore** in Профил (your data to your own new phone).
- **Reset** a module asks „Изчисти и статистиките?“ — default *keep*; kept stats get a marker on the charts where you restarted.
- **Remove** a module keeps its stats; they come back if the same module id is added again.

### D7 — Modules can describe a real exam (2026-12-01)
New optional fields, all copied from what BingO knows and extended ("treat it like a serious study platform"):
skills with exam-point weights (each task names its skill), reasons for wrong answers (misconceptions),
difficulty and a time target per task, and exam info (dates, default target result, pass mark).
They stay **optional**: `format` stays `1`, old modules work unchanged, and every Табло card hides when its data is missing.

### D8 — The study engine from BingO (2026-12-01)
For any module with skills: a **diagnostic**, **train-the-weakest** sessions (skills ranked by points lost =
weight × (1 − mastery), Bayesian Knowledge Tracing as in BingO's `51-skills.js`), **spaced review**
(mistakes notebook + strong skills rechecked later), **twin tasks** from number templates the module defines
as data (safe formulas, never code), and an offline **study plan** to the exam date.

### D9 — AI: bring your own providers; modules stay offline (2026-12-01)
The **shell** may call AI services the user sets up in Настройки → AI: Gemini (user's key), any OpenAI-compatible
address (LM Studio / llama.cpp over Tailscale, Ollama, OpenRouter, Perplexity…), and Gemini Nano on the phone,
tried in the user's order. Keys never leave the phone and are never put in backups' shared parts or modules.
AI does what it does in BingO: explain *my* mistake, a hint without the answer, grade open answers by the rubric,
new tasks like the ones I missed, a note after a session. AI is off until a provider is added.
**Modules still can never reach the internet** — that rule is what keeps shared modules safe.

### D10 — Other services, local first (2026-12-01)
- **Home server**: a WebDAV container on the server laptop's Docker (DESKTOP-GSTS12T, over Tailscale) that saves into
  `E:\Samba\Shelly`. Shelly uses plain HTTP requests (no extra libraries in the APK) for backups. Setup: `docs/HOME-SERVER.md`.
- **Google**: Sheets export of answers (BingO's `55-sync.js`), Calendar (study plan + exam dates), Drive (backup).
  All Google services are **off until switched on** — local is preferred.

### D11 — Табло per module (2026-12-01)
Segments **Преглед · Умения · Изпити · История**, a **7 д / 30 д / всичко** range switch, and every skill or mistake
can be tapped to start a drill on it. Cards: forecast vs target with range + countdown, points lost per skill,
skill mastery map, typical mistakes, accuracy and XP over time, activity rings + calendar, pacing vs time targets,
rating/league, exam history on the module's scale, lessons done, review due, today's plan. A card with no data hides.
App-wide **Статистики** shows only what crosses modules (streak, XP, goal ring, calendar, total time) and one card per
module with its headline number that opens that module's Табло.

### D12 — Full customiser (2026-12-01)
BingO's settings (theme system/light/dark/AMOLED, Liquid glass, Smoothness Auto/Full/Balanced/Light, animations, sound)
**plus everything from BandUp's customiser**: presets, edit every colour, text size, corner roundness, button depth,
shareable theme codes, and haptics. A custom palette sets the base colours; a module's colour is still the accent
inside that module unless **„Цветове на модулите“** is switched off.

### D13 — Scope and delivery of the BingO round (2026-12-01)
- The modules in `modules/` are **not touched** in this round; their owner updates them. Tests use a fixture module in `tests/`.
- Three parts, delivered as **one PR at the end**: ① 0.4.0 look, motion, tab bars, Профил, gems/leagues, customiser
  ② 0.5.0 module fields, stats store, Табло, Статистики, study engine ③ 0.6.0 AI providers, home server, Google services.
- Every new text exists in Bulgarian and English.

### D14 — How the study data works in practice (2026-12-01, while building 0.5)
- **No skills list → every unit is a skill.** So the three existing modules already get a skill map, points lost and a
  forecast, without being edited (D13).
- **Points lost** are in the real exam's points: skill share × (1 − mastery) × `goal.max`.
- **Twins** are used in lesson tests and study sessions, not in practice exams (an exam must stay exactly as written
  so its review shows the same tasks).
- Study sessions are a new screen (`drill`): Диагностика · Тренирай слабото · Преговор, plus a drill on one skill or
  one mistake from the Табло. Учене shows today's plan at the top.
- Format details: `docs/MODULE-FORMAT.md`, section "Study data".

### D15 — Real Google sign-in, so the Android build moves to Gradle (2026-12-01)
Asked: Calendar and Drive via real Google sign-in (not add-event links or the share sheet). A real sign-in needs Google
Play services, which only come in as Gradle libraries, so the APK is now built with Gradle (as BingO's).
- Same signing key and package (`app.shelly`): 0.6 installs over 0.3.0 and later.
- Sign-in uses the phone's own account and consent screen (`GoogleAuthBridge.java`, from BingO): only an access token for
  `drive.file`, `calendar.events`, `spreadsheets`, `email`. Setup: `docs/GOOGLE.md`.
- The app makes requests to your services natively (`NetBridge.java`): no CORS, and `http://` to Tailscale works.
- CI also builds every pull request (a test APK to try before merging); only `main` publishes a release.

### D16 — No Gemini Nano on Android for now (2026-12-01)
Nano works in the web version through Chrome's built-in AI. On the phone, AI goes through your Gemini key or your local
model. (Gradle is there now, so adding BingO's `NanoBridge` later is a small step — but that is a separate decision.)

### D17 — Library folders and module progress view (2026-12-01)
Learners can organise installed modules into their own folders right in **Библиотека** (each folder has a name, emoji
icon, colour and holds any number of modules).
- Folders live in `APP.folders` (IndexedDB `kv['app']`), so they travel in full Backup & restore (D4/D6) and never
  leak into shared module `.zip` files.
- Each module belongs to at most one folder (or stays at the top level of the Library). Deleting a folder **never**
  deletes its modules — they return to the Library root.
- A folder opens as a pushed screen (`folder`, back button to the Library) showing combined progress across its modules
  and the modules inside it; opening a module from a folder returns to that folder on back.
- **Module progress** is visible at a glance and in detail: every module card shows its completion `%`, progress bar,
  lessons/exams/XP summary, and a tappable `%` badge opening a **Прогрес** breakdown (overall ring, lessons/units/tasks/exams
  counters, expandable unit-by-unit and lesson-by-lesson status, exam best scores). The same breakdown is reachable from
  the module hero ring, module menu, **Още**, and a **Прогрес по модула** card in **Табло**.

### D18 — Show right-answer count on multiple-answer questions (2026-12-01)
On `multi` tasks, the hint above the options now tells the learner how many answers are right (e.g. „Изберете 3 верни отговора.“ / “Choose 3 correct answers.”) instead of a generic “choose all” line, everywhere `taskView` is used (lesson tests, study drills, practice exams and review).
- Controlled by `APP.settings.multiCount` (default `true`, toggled in **Настройки → Брой верни отговори** / **Show number of right answers**). Turning it off restores the generic „Изберете всички верни отговори.“ / “Choose all correct answers.” hint.
- Stored in `APP.settings`, so it travels in Backup & restore and never changes the module format (`format` stays `1`).
