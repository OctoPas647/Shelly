# Shelly

A Duolingo-style learning app that is **an empty shell**. Everything you study comes from **modules**: single `.zip` files with lessons, tests and full practice exams that you add, remove, reset and share inside the app. Nothing about any subject is built into the app itself.

The first modules are small demos of the Bulgarian state matriculation exams (ДЗИ): **БЕЛ** and **математика**, and **Arduino Bench**, a full hands-on electronics course.

## Download

| What | File |
|---|---|
| Android app | [the latest release](https://github.com/OctoPas647/Shelly/releases/latest) (0.7.1 installs over 0.3.0+) |
| Demo module: ДЗИ по БЕЛ | [`downloads/modules/matura-bel.zip`](downloads/modules/matura-bel.zip) |
| Demo module: ДЗИ по математика | [`downloads/modules/matura-math.zip`](downloads/modules/matura-math.zip) |
| Module: Arduino Bench (electronics, English) | [`downloads/modules/arduino-bench.zip`](downloads/modules/arduino-bench.zip) |

Install the APK, download a module `.zip` on the phone, then in Shelly tap **Добави модул** (Add a module) and pick the file. You can also open a module `.zip` straight from a file manager or a chat app with **Open with → Shelly**.

## What the app does (version 0.7)

- **Custom folders and module progress**: organise modules into your own folders (name, emoji icon, colour) holding one or more modules, see combined progress per folder, and open a detailed progress breakdown (units, lessons, solved tasks, exams) for any module.

- **BingO's iOS look**: Liquid glass, spring motion, two floating tab bars — *Библиотека · Статистики · Профил · Настройки*, and inside a module *Учене · Изпити · Табло · Още* in the module's colour. Everything can be customised (colours, presets, fonts with Bulgarian letter shapes, size, roundness).
- **Lessons** with text, notes, tables, formulas (LaTeX), code, pictures, audio and video, each paired with its own test; **8 task types**; **practice exams** that copy the real exam and score on the module's own scale.
- **A dashboard (Табло) per module**: exam forecast with a likely range, points lost per skill, typical mistakes, pace, league, activity and history — from stats kept **only on your phone**.
- **A study engine** from BingO: diagnostic, *train the weakest*, spaced review of mistakes, twin tasks with new numbers, today's plan to the exam date.
- **Профил**: avatar, goals and exam dates, gems and streak freezes, achievements, backup & restore.
- **AI with your own providers** (Gemini key, your local model over Tailscale, any OpenAI-compatible address) and **services**: daily backups to your home server, Google Drive / Calendar / Sheets.
- **Progress travels with the module** (share blank or with progress); **stats never leave the phone** except in your own backup.
- **Modules stay offline**: a module can never reach the internet. Only the app talks to the services you set up.

**Before changing anything, read [`docs/DECISIONS.md`](docs/DECISIONS.md)** — every decision about the app and why.

## Making modules

A module is a folder with a `module.json` (and an optional `media/` folder), zipped. The full description is in [`docs/MODULE-FORMAT.md`](docs/MODULE-FORMAT.md); the two demos in [`modules/`](modules/) are working examples.

## Building

| Target | Command | Output |
|---|---|---|
| Web page (test on a PC) | `python tools/build.py web` | `dist/web/index.html` |
| Live preview | `python tools/build.py serve` | http://localhost:8000 |
| Pack the modules | `python tools/build.py modules` | `downloads/modules/*.zip` |
| Checks | `python tools/build.py check` | engine tests, module checks, text in both languages (needs Node.js 18+) |
| Android APK | `python tools/build.py android` | `dist/android/Shelly-<version>.apk` |
| Play-through | `python tests/play.py` | plays the app in a headless browser, screenshots in `build/shots/` (needs Playwright) |

Android needs a JDK 17+ and the Android SDK with `build-tools;35.0.0` and `platforms;android-36`; Gradle comes with `platforms/android/gradlew` (since 0.6, for Google sign-in).

**Signing:** the first Android build creates a key in `platforms/android/signing/` (never committed). Every update must be signed with the same key, or the phone refuses to install it over the old app. To let GitHub build signed releases, zip `shelly.keystore` + `signing.json` into `signing.zip`, and save its base64 text as a repository secret named `SHELLY_SIGNING` (Settings → Secrets and variables → Actions).

## Folder map

```
app/
  index.template.html    page shell (the build fills it in)
  js/                    the app, numbered in load order (see docs/ARCHITECTURE.md)
  css/                   styles
  vendor/                KaTeX (math)
assets/                  fonts (Sofia Sans, KaTeX) and launcher icons
modules/                 modules: one folder per module (NOT part of the app)
modules-src/             editable sources that generate a module (Arduino Bench: YAML, sketches, schematics)
downloads/               ready files: the APK and packed modules
platforms/android/       the Android wrapper, a Gradle project (WebView, files, Google sign-in, native requests)
tools/                   build.py, check.js, config.json
tests/                   play.py (browser play-through)
docs/                    DECISIONS.md (read first), MODULE-FORMAT.md, ARCHITECTURE.md, ROADMAP.md, HOME-SERVER.md, GOOGLE.md
```
