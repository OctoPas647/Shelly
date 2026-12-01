# Changelog

## 0.7.1
Multiple-answer question hint count (`docs/DECISIONS.md` D18).

- **Right-answer count on multiple-answer questions**: `multi` tasks now tell you how many correct answers there are (e.g. *Изберете 3 верни отговора.* / *Choose 3 correct answers.*) across lesson tests, study drills, practice exams and review
- **Setting in Настройки**: new **Брой верни отговори** (*Show number of right answers*) switch (on by default) so you can hide the count and go back to the generic hint whenever you want

## 0.7.0
Library folders and detailed module progress (`docs/DECISIONS.md` D17).

- **Folders in Библиотека**: create your own folders with a name, emoji icon and colour, and put one or more modules inside each folder; reorder, edit, add/remove modules in bulk, or move a module into a folder from its menu or **Още**; import a module directly into a folder. Deleting a folder never deletes the modules inside — they return to the Library. Folders are included in full Backup & restore
- **Module progress**: every module card now shows its completion `%` alongside its progress bar and lessons/exams/XP summary; folder cards and folder pages show combined progress across all modules inside
- **Module progress breakdown**: tap a module card's `%` badge, the module hero ring, the module menu, **Още → Прогрес по модула**, or the new **Прогрес по модула** card in **Табло** to view lessons, units, tasks solved, accuracy, XP, practice exam best scores, and expandable unit-by-unit lesson progress

## 0.6.0
The BingO round, in three parts. Every decision and the reason for it: `docs/DECISIONS.md`.

**Look and feel (from BingO)**
- BingO's iOS look: system colours, Liquid glass bars and sheets, large titles, spring page transitions, buttons that give under the finger, rings and charts that draw themselves
- Two floating glass tab bars: **Библиотека · Статистики · Профил · Настройки**, and inside a module **Учене · Изпити · Табло · Още** in the module's colour
- Smoothness (Авто · Пълно · Балансирано · Леко) and an AMOLED theme from BingO; portrait on phones, any orientation on tablets and foldables
- **Персонализиране** (from BandUp): theme presets, every colour, five fonts with Bulgarian letter shapes, text size, roundness, button depth, theme codes to share; vibration
- Text follows Android's font size setting

**Профил and the game layer**
- Duolingo-style profile: name and emoji avatar, stats, this week's XP, daily goal, exam date and target per module, achievements, **backup & restore** of everything in one file
- Gems (daily goal, lessons, exams, achievements) and streak freezes to buy with them; no hearts

**Stats, Табло and the study engine**
- Stats stay on the phone: every answer with its time, hints and mistake, mastery per skill, rating, review boxes. Sharing a module never includes them
- **Табло** per module: Преглед · Умения · Изпити · История with a 7 / 30 days / all switch: exam forecast with a likely range and countdown, points lost per skill, typical mistakes, pace, league, activity, sessions
- **Статистики**: streak, XP, goal rings, active days, time, one card per module with its forecast
- Study sessions: **Диагностика**, **Тренирай слабото**, **Преговор** (mistakes notebook), a drill on any skill or mistake; after a mistake on a twin task the same task comes back with new numbers
- Modules can now describe the real exam: skills with weights, reasons for wrong answers, difficulty, time targets, exam dates and target, twin templates (`docs/MODULE-FORMAT.md`). Modules without skills get one skill per unit

**AI and services**
- AI with your own providers: Gemini (your key), your local model over Tailscale (LM Studio, llama.cpp, Ollama…), any OpenAI-compatible address, Gemini Nano in Chrome. It explains your mistake, hints without the answer, grades open answers by the rubric, writes new tasks like the ones you missed, and leaves a note after a session
- Home server: daily backups to a WebDAV folder on your server (`docs/HOME-SERVER.md`)
- Google (off until switched on): backups in Drive, exam dates and study time in Calendar, answers in a Sheet (`docs/GOOGLE.md`)
- The Android app is now built with Gradle (needed for Google sign-in); same signing key, installs over 0.3.0

## 0.3.0
- Android: the system navigation bar is hidden while you are in the app (swipe up from the bottom edge to show it briefly)
- New setting **Shuffle questions**: tasks in lesson tests come in random order on every attempt, no matter how the module lays them out. Practice exams keep their original order
- **Install note:** 0.3.0 is signed with a new key, so Android won't install it over 0.2.0. Before uninstalling 0.2.0, share each module **with progress** to keep it, then install 0.3.0 and open those files. Later updates install over 0.3.0 normally

## 0.2.0
- New module: **Arduino Bench** (English) — electrical engineering with an Arduino Uno and a breadboard: 13 units, 2 capstone builds, 40 lessons, 243 tasks, 22 Arduino sketches, 20 schematics, and a final exam on its own scale
- Lessons can show **tables** and **code blocks** in any text
- New lesson block **`code`**: a program with a **Copy** button and an optional **Save as a file** button
- Number tasks can show a **unit** next to the answer box (`"unit": "mA"`), and the correct answer now shows its tolerance (for example *10 µF (± 2.5)*)
- Numbers in answers keep their significant digits (0.155 instead of 0.16)

## 0.1.0
First version: the empty shell.
- Modules as `.zip` files: add, update, share blank or with progress, reset, remove
- Lessons with text, math, pictures, audio and video, each with its own test
- Eight task types, word bank, hint ladder
- Practice exams with timing, navigator, flags, self-grading and the module's own scoring scale
- Bulgarian and English interface; Sofia Sans with Bulgarian Cyrillic letter shapes; light and dark themes
- Android: open module files from other apps, save or send shared modules
- Demo modules: ДЗИ по БЕЛ, ДЗИ по математика
