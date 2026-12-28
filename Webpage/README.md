# TongueBlock — Webpage

A **truly portable, single-file** language practice app built on The Building-Block
Method. Works fully offline on iPhone, iPad, macOS, Windows, and
Android — just open the file.

> **Licence:** © 2026 Sangam Panta — [CC BY-NC-ND 4.0](../LICENSE). Free to use, download
> and share with attribution; modification and commercial use are not permitted. The notice
> is embedded in every generated artifact (see `Webpage/src/template.html`) and shown in
> Settings → About and the site footer.

## Architecture & Files

| Path | Purpose |
|---|---|
| `TongueBlock.html` | **The complete app.** Self-contained: CSS, JS, and all courses embedded (~2.1 MB). |
| `index.html` | Cloudflare Pages & PWA production entry point with service worker. |
| `src/` | **Modular developer sources**: HTML skeleton (`template.html`), 11 CSS files (`css/`), 13 JS modules (`js/`). |
| `standalone/` | **Ultra-lightweight single-language builds** (`TongueBlock_Finnish.html`, `TongueBlock_Estonian.html`, `TongueBlock_Nepali.html`) for phone offline copying. The Nepali file carries the extra romanised tier, so it is larger in proportion to its prompt count. |
| `build.py` | Build compiler: inlines `src/` modular sources + curriculum data into single-file targets. |
| `next_version.py` | Version helper for the strict `vYYYY.MM.DDNN` scheme (system date + that date's build number): prints the next version, `--apply` writes it to all four locations, `--check` validates the current one. |
| `verify_prompts.py` | Prompt-parity audit: compares every authored Markdown prompt row against the prompts shipped in all five artifacts, per language/level/lesson (`--per-lesson`, `--json`). Exits non-zero on any loss. |
| `manifest.json` & `sw.js` | Progressive Web App manifest and offline service worker. |

## Using the app

- **macOS / Windows**: double-click `TongueBlock.html` (or `index.html`).
- **iPhone / iPad / Android**: save it to the Files app (or Google Drive /
  AirDrop / email) and open it. Consider adding it to your home screen /
  bookmarking it.
- Works with **no internet**. Progress (language, level, day, practiced
  checkboxes) is saved on-device via `localStorage`.

## Rebuilding after content changes

Course content lives in the markdown files under `../Languages/Finnish/` and
`../Languages/Estonian/`. After editing them, regenerate the app:

```bash
python3 build.py
python3 verify_prompts.py   # every authored prompt row must reach all five artifacts
```

The local build bumps the version once by default, in the strict `vYYYY.MM.DDNN`
format (system date + build number for that date, starting at `01` each day).
If you explicitly bumped it first, reassemble with `--no-bump` to avoid a second increment:

```bash
python3 next_version.py --apply
python3 build.py --no-bump
```

Adding a language = add a `Languages/<Language>/` folder with the same level structure, a
`language.json` profile and a `course.json`; `build.py` discovers courses from these files.

## Content mapping

| Level | Folder per language |
|---|---|
| Level 1: Foundation Blocks | `01_Foundation_Blocks` |
| Level 1.1: Sound & Numbers | `01B_Sound_and_Numbers` |
| Level 1.2: Grammar Inventory | `01C_Grammar_Inventory` |
| Level 2: Structural Expansion | `02_Structural_Expansion` |
| Level 3: Conversational Flow | `03_Conversational_Flow` |
| Level 4: Word Architecture | `04_Word_Architecture` |
| Level 5: Real-World Scenarios | `05_Real_World_Scenarios` |
| Level 6: Master Dialogues | `06_Master_Dialogues` |
| Level 7: Exam & Certification | `07_Exam_Certification` |

Each `## Track / ## Unit` section becomes a **lesson**; every
`| English | answer | Pronunciation |` table row becomes a **prompt**.
Other tables and bullet lists become study notes and pattern chips. Prompt,
answer, and pronunciation text is copied from the Markdown without generating
fictional learner attempts. Multi-stage levels expose interactive stage navigation pills in the sidebar.

Lesson presentation follows the same rhythm as the daily scheduled lessons:
a focused opening, reusable building blocks, pause-and-build drills,
one-change-at-a-time progression, and a calm end-of-lesson review.

The builder also retains every learner-facing Markdown element in source
order: module introductions, teacher-method callouts, prose, subheadings,
lists, reference tables, and all interactive prompt rows. Editing any course
Markdown file and rebuilding updates the corresponding HTML lessons.

## Interactive & Audio Features (The Building-Block Method Intact)

- **🎙️ Spoken Practice Mode**: Pure building-block flow—read the English cue, pause, think, and construct the sentence aloud before checking.
- **🧩 Blocks Mode**: Tactile sentence assembly using scrambled building-block tiles with distractor tokens.
- **🔊 Native Speech Synthesis (TTS)**: Crisp pronunciation for target languages with natural (1.0x) and slow articulation (0.75x) speeds. Defaults to **Microsoft Noora Online (Natural)** for Finnish when available, with Satu/Onni as native system fallbacks.
- **🎧 Hands-Free Flow (3-Phase Cadence)**: Automated call-and-response playback alternating English (Call) and Finnish (Response) 3 times:
  - *Pair 1 (1.0x Natural)*: English prompt → dynamically scaled thinking pause → natural native model answer.
  - *Pair 2 (0.78x Articulated)*: English call → shorter recall pause → slow crystalline pronunciation breakdown for vowel length & double consonants.
  - *Pair 3 (1.06x Fluency)*: English call → swift reaction pause → native conversational cadence to lock in subconscious rhythm.
- **⏱️ Dynamic Sentence-Length Pause Scaling**: Sentence length automatically calculates thinking time (e.g. 2-word phrases stay brisk; complex multi-clause sentences provide full breathing room).
- **💡 Spoken Teacher Pitfall Coach**: English teacher voice automatically speaks concise grammar intuition aloud after mastering key milestone sentences (partitives, negation stems, possession, question particles).
- **🌱 Smart Polish Mode**: One-click drill mode dedicated exclusively to your marked hesitated sentences until they feel effortless.
- **🔁 Continuous Lesson Loop**: Replay the current lesson indefinitely from Prompt 1 for hands-free background listening while doing chores or multi-tasking.
- **🎤 Voice Input Practice**: Browser speech recognition (`webkitSpeechRecognition`) to test your spoken delivery in the pause.
- **⚡ One-Change-at-a-Time Visual Diff**: Dynamically highlights what element or suffix shifted from the preceding prompt.
- **🔍 Universal Pattern Search (`⌘K` / `Ctrl+K`)**: Instant search across all languages, stages, English prompts, target answers, and phonetic guides.
- **🌱 Confidence & Polish Tracking**: Mark prompts as "Felt Natural" or "Hesitated"; filter any lesson to focus solely on hesitated items.
- **🔔 100% Offline Sound Design**: Soft acoustic clicks, chord resolutions, and Tibetan singing bowl completion chimes synthesized via the Web Audio API without external audio files.

## Keyboard & Touch Shortcuts

| Shortcut | Action |
|---|---|
| `Space` | Pause & Think → Reveal Answer → Next Prompt |
| `→` or `Enter` | Next prompt |
| `←` | Previous prompt |
| `R` | Pronounce answer aloud (TTS) |
| `S` | Toggle slow audio pronunciation (0.75x) |
| `V` | Open Voice & Accent settings |
| `L` | Cycle mode (Spoken ↔ Blocks ↔ Match) |
| `M` | Switch directly to Match Drill |
| `H` | Toggle Hands-Free Auto-Play flow |
| `O` | Toggle Loop Lesson (Continuous repeat) |
| `P` | Toggle Polish Mode (Drill hesitated prompts) |
| `T` | Toggle Spoken Teacher Tips (Audio Coach) |
| `1` | Mark prompt as "Felt Natural" ✨ |
| `2` | Mark prompt as "Hesitated / Revisit" 🌱 |
| `⌘K` or `/` | Open universal course search |
| `?` | Show keyboard shortcuts modal |
| `Esc` | Close modals / cancel hands-free playback |
| *Swipe Left/Right* | Mobile touch gestures for Next / Previous prompt |

## Notes

- **📱 Mobile-First Responsive Design**: Optimized for small mobile screens (iPhone SE, modern Android, iPad) with `viewport-fit=cover`, safe-area insets, horizontal thumb-scrollable action chip carousels, native-feeling bottom sheets with pull indicators, 44px+ touch targets, and automatic iOS Safari input zoom prevention (`16px` form control font sizes).
- Fonts load from Google Fonts when online and fall back to system serif/sans offline — the app never depends on the network.
- Audio and speech synthesis leverage the native Web Speech and Web Audio APIs with zero external mp3 files or network requests.
- All user progress, bookmarks, and polish lists are stored in `localStorage` (`tongueblock.v2`).

## Cloudflare Pages Deployment & Dual-Mode TTS

The app features a **Hybrid Dual-Mode TTS Engine**:
1. **Offline / Local Mode (`file://`)**: Uses the device's native browser speech synthesis. 100% offline, zero network requests, instant.
2. **Cloudflare Online Mode**: When accessed via your Cloudflare URL, it streams high-fidelity human-like Microsoft Neural voices (`fi-FI-NooraNeural`, `et-EE-AnuNeural`, `en-GB-RyanNeural`) through the serverless endpoint `/api/tts`.

### Connecting Private GitHub to Cloudflare Pages
1. Go to the [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Compute (Workers & Pages)** → **Create** → **Pages** → **Connect to Git**.
2. Select your GitHub repository `sangampanta/TongueBlock`.
3. In Build settings:
   - **Framework preset**: None
   - **Build command**: `python3 Webpage/build.py --no-bump`
   - **Build output directory**: `Webpage`
4. Click **Save and Deploy**.
5. Every push to a watched branch may trigger a Cloudflare build. Pages must preserve the committed version:
   `--no-bump` ensures the deployed app and locally generated HTML identify the same release.

### Making Cloudflare Access Private
To ensure only you can open your Cloudflare URL:
1. In Cloudflare Dashboard, navigate to **Zero Trust** → **Access** → **Applications**.
2. Click **Add an application** → **Self-hosted**.
3. Set Application Domain to your Pages domain (e.g., `tongueblock.pages.dev`).
4. Set an Access Policy:
   - Action: **Allow**
   - Rule type: **Include**
   - Selector: **Emails** → enter your email (e.g. `you@example.com`).
5. When opening the app on your iPhone, Cloudflare will send a 6-digit one-time code to your email. Once entered, iOS Safari stays logged in!

