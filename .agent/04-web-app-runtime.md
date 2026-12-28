# 04 — Web App Runtime

The runtime is one HTML document containing an inlined CSS bundle, an inlined JS bundle, and the compiled
`COURSE_DATA`. There is no framework, no module system, and no build step beyond inlining.

## Source layout

```
Webpage/src/
├── template.html      DOM skeleton, 9 modal definitions, inline CSS/JS markers
├── css/               01_theme · 02_layout · 03_sidebar · 04_player · 05_block
│                      06_coach · 07_modals · 08_test · 09_native · 10_match · 11_chrome · 12_responsive
└── js/                00_icons · 01_constants · 02_audio · 03_state · 04_journey · 04_navigation · 05_coach
                       06_player · 07_distractors · 08_block · 09_shortcuts · 10_assessment
                       11_match · 12_app · 13_sfx · 14_stats · 15_milestone
```

## JavaScript modules

Concatenated in filename order into a single inline `<script>`; each file is wrapped in an IIFE or declares
top-level `function`/`var`s on the page scope.

| # | File | Responsibility | Notable globals |
|---|---|---|---|
| 00 | `00_icons.js` | Brand icon library: 67 outlined 24×24 glyphs, self-sizing `ICONS.svg()/get()/el()` builders plus `ICONS.hydrate()`, which fills `[data-icon]` placeholders in `template.html` | `ICONS` |
| 01 | `01_constants.js` | Version constant, storage keys, legacy-key migration, DOM helpers, target-language helper, the shared answer normaliser `cleanTestString()`, the throttled typing cue `keySfx()`, Web Audio sound engine | `APP_VERSION`, `LS`, `THEME_LS`, `$()`, `el()`, `langOf()`, `cleanTestString()`, `keySfx()`, `Sound` |
| 02 | `02_audio.js` | TTS facade (native/remote routing, voice catalogues, bounded FIFO audio cache, iOS keep-alive) **and the speech-recognition facade** (`SpeechRec`, the only place a `SpeechRecognition` instance exists) | `TTS`, `NEURAL_VOICES`, `SpeechRec` |
| 03 | `03_state.js` | Global state, persistence, drill-state reset, daily activity/streak/Leitner helpers, storage health, screen-reader announcement + transcript-alignment helpers, haptic feedback, lesson restart/confirm dialogs | `state`, `P`, `blockState`, `matchState`, `autoPlay`, `resetDrillState()`, `triggerHaptic()`, `recordDailyActivity()`, `activitySummary()`, `computeActivityStreak()`, `storageHealth()`, `announceDrill()`, `renderTranscriptAlignment()`, `load()`, `save()`, `dk()`, `course()`, `level()`, `day()` |
| 04 | `04_navigation.js` | Backup/sync data, storage health, download modal, toasts, theme switching (four themes), header, landing view with the momentum strip / daily actions, sidebar render, off-canvas drawer a11y, mobile tab bar + Settings hub, local diagnostics, offline export | `toast()`, `applyTheme()`, `renderHeader()`, `showLanding()`, `showApp()`, `resumeTargetForLang()`, `renderResumeCard()`, `renderMomentumStrip()`, `renderDailyActions()`, `renderPracticeSettings()`, `renderAppearanceSettings()`, `renderStorageHealth()`, `renderDiagnostics()`, `applyDisplayPreferences()`, `renderSidebar()`, `openSettings()`, `closeSettings()`, `showSettingsTab()`, `syncTabbar()`, `syncSidebarA11y()`, `downloadOfflineHtml()` |
| 04 | `04_journey.js` | Per-language demo references, beginner/experienced/browse entry, four-example self-assessed starting-point check, topic choices, whole-lesson hands-free playlists and identity-based playlist resume | `JOURNEY_PLANS`, `journeyDemo()`, `journeyRoute()`, `startJourney()`, `advanceJourney()`, `renderJourneyEntry()`, `renderJourneyPlayback()` |
| 05 | `05_coach.js` | One-change diff renderer, grammar-insight engine, default teacher tips | `renderDiffedAnswer()`, `getSpecificGrammarInsight()`, `getTeacherInsight()` |
| 06 | `06_player.js` | Player + drill rendering, lesson celebration overlay, progressive player toolbar (modality switch, priority-ordered chips with automatic overflow), hands-free autoplay cadence, wake lock, Media Session | `renderPlayer()`, `renderInteractiveDrill()`, `showLessonCelebration()`, `startAutoPlay()`, `fitToolbarChips()`, `setChipContent()`, `buildChip()`, `acquireWakeLock()`, `updateMediaSession()` |
| 07 | `07_distractors.js` | Confusable-cluster database and distractor generation | `CONFUSABLE_CLUSTERS`, `getBlockDistractors()` |
| 08 | `08_block.js` | Blocks builder UI and tray state machine | `renderBlockBuilder()`, `revealAnswer()`, `togglePolishMode()`, `markHesitated()` |
| 09 | `09_shortcuts.js` | Lesson guide/review renderers, **global course search** (multi-scope index over levels, stages, lesson notes and prompts + the `#searchModal`), Audio & Voice panel renderer, keyboard shortcuts, swipe | `openSearch()`, `buildSearchIndex()`, `runSearch()`, `jumpToSearchHit()`, `renderSettingsAudioTab()`, `openVoiceModal()`, `setPresetSpeed()`, `renderLessonNotesPanel()`, `renderLessonGuide()` |
| 10 | `10_assessment.js` | Tests, prompt sampling, scoring, concept tags, written/spoken test zones, reports (both tabs), the Polish hub with its scope/concept filters and Leitner due queue, the Quick Sprint session, the combined re-study (`recap`) study-then-gate session, transcript alignment in spoken tests | `startTestSession()`, `startRecapSession()`, `finishTestSession()`, `showTestScorecard()`, `openTestLauncher()`, `openReportsModal()`, `closeReportsModal()`, `showReportsTab()`, `openPolishModal()`, `closePolishModal()`, `buildPolishHub()`, `recapBuildPlan()`, `polishItemsFromTest()`, `collectPolishItems()`, `getPromptConceptTag()` |
| 11 | `11_match.js` | Match Drill board engine | `shuffleArray()`, `getBoardChunkSize()`, `renderMatchBoard()`, `recordMatchResult()`, `advanceMatchBoard()` |
| 12 | `12_app.js` | Boot sequence, iOS modal/PWA fixes, service-worker registration and update banner | (IIFE; no exports) |
| 13 | `13_sfx.js` | **Interface sound engine** — one Web Audio graph plus every named voice, the `Sound.click/correct/error/bowl` aliases, and the `TTS` ducking wrapper | `Sfx` (`play`, `duck`, `has`, `names`, `debug`) |
| 14 | `14_stats.js` | **Community stats & telemetry engine** — 100% cookieless, IP-free anonymous aggregate pings, DNT/GPC respect, an event queue that batches a whole session into one request (the Workers KV write budget), a freshness window on the stats read, cache fallback, Settings stats panel rendering and the community-milestone progress bars | `Stats` (`track`, `modality`, `flush`, `visit`, `fetch`, `renderTab`) |
| 15 | `15_milestone.js` | **Locally generated milestone cards** — an off-screen 1200×630 canvas rendered at 2× (exported PNG 2400×1260), the licence notice on the image, a lazily built preview dialog, download + feature-detected Web Share | `MilestoneCards` (`open`, `supported`) |

**Load order is structural, not cosmetic.** `12_app.js` boots on execution and calls into the other modules,
so it must remain the highest-numbered file **of the boot chain**. `00_icons.js` must remain the lowest so
`ICONS` exists before any renderer builds markup, and `01_constants.js` must stay second because it defines
`$()`, `el()`, and `Sound` used everywhere else.

`13_sfx.js`, `14_stats.js` and `15_milestone.js` are post-boot addenda: `13_sfx.js` wraps `TTS` and reassigns
`Sound` methods once both exist; `14_stats.js` exposes non-blocking aggregate telemetry and the Community Stats
tab renderer; `15_milestone.js` defines the lazily opened achievement-card dialog (no boot-path work).

### Interface sound engine (`13_sfx.js`)

Interface sounds are **synthesised, never sampled** — no audio files anywhere in the build, so nothing to inline,
precache or decode, and identical behaviour on `https` and `file://`. Voice definitions and synthesis recipes
live in the `VOICES` table in `13_sfx.js`.

One lazy `AudioContext` is built on the first play, with a single shared graph:

```
voice → category gain (ui|drill|celebrate|sys) → master → compressor → duck ─┬→ dry ─┐
                                                                              └→ room → wet ─┴→ out → destination
```

- **Six primitives** build every voice: `mallet` (2-op FM), `wood` (band-passed noise), `clay` (unpitched knock),
  `bell` (additive glass), `bowl` (5 inharmonic partials, each doubled ±7 ¢ so it beats), `air` (noise sweep).
- **Call sites speak in names:** `Sfx.play('drill_hesitate')`, `Sfx.play('block_tile_snap', { step: n })`.
  `step` drives the climbing voices (Blocks ladder, match melody, streak ladder).
- **Adding or retuning a voice** is one entry in the `VOICES` table — never a new file and never a call-site change.
- **Every control that answers a tap is voiced**, and the voice follows the *kind* of control: `ui_tap_primary` for
  labelled buttons, chips, rows and tabs; `ui_tap_secondary` for small icon-only chrome (the header buttons, the
  breadcrumb crumbs); `ui_tap_nav` for navigation-shaped taps (level dropdown, stage pills, lesson rows);
  `ui_toggle_on`/`ui_toggle_off` for a two-state filter; `ui_tap_disabled` when nothing can happen (empty Polish
  list, empty written answer). **A panel is voiced by the panel, not by the button**: `ui_open_panel` /
  `ui_close_panel` are raised inside the open/close helpers, so one control that closes a sheet and opens another
  reads as close-then-open. A control that opens a confirm dialog raises only the panel voice, and the dialog's
  OK stays silent because the action it runs plays its own sound — nothing double-taps.
- **Typed input is throttled, not per-keystroke.** `keySfx()` (`01_constants.js`) plays `ui_keypress` at most once
  per 60 ms for the ⌘K search box and the Written answer field, so a fast typist gets a texture rather than a
  machine-gun. The engine's own repeat floor is 35 ms, so the 60 ms gate lives at the call site.
- **One instance per name.** A retrigger inside the repeat floor (35 ms, longer for celebrations) is dropped
  rather than layered, so a rapid tapper cannot stack voices.
- **Ducking.** `TTS.speak`/`TTS.stop` are wrapped, dropping the bus to 0.5 (−6 dB) while a prompt is read.
- **Loudness calibration.** `CAT_LEVEL` trims the four families before the compressor and `SFX_MAKEUP` (1.6) is a fixed gain on the `out` node after it, which is also where the learner's interface-sound slider is applied — so the slider is a pure output gain and the dynamics never shift with it. The current values are defined in `13_sfx.js`.
- **Mute** is gated by `Sound.isEnabled()` and persisted as `state.sfxMuted`.
- **The four legacy methods are aliases,** which is why all pre-existing call sites kept working with no edits.
- **Haptics are the tactile counterpart** and are gated separately — see *Accessibility & platform contracts* below.

## Brand icon system

Every in-app element (header, tab bar, toolbar chips, modality switch, sidebar, banners, buttons, toasts,
dialog titles, launcher cards) draws from one in-code library instead of emoji:

```js
ICONS.svg('reset')          // → SVG string, for innerHTML composition
ICONS.get('reset', 'ic-sm') // → <svg> DOM node (cloned)
ICONS.el('reset', 'ic-sm')  // → <span class="ic ic-sm"> wrapper holding the SVG
ICONS.hydrate()             // → fills every [data-icon] placeholder with its glyph
```

`ICONS.hydrate()` is called once at boot and is what lets **static** chrome in `template.html` draw from the
library instead of pasting its own `<svg>`: the markup keeps a placeholder —
`<span class="ic" data-icon="info"></span>About` — and boot swaps in the real node, leaving the placeholder's
classes (and therefore its sizing rules) intact. The attribute is removed as it is consumed, so a second call
is harmless. Add a new glyph to `_defs` rather than a new inline `<svg>` (AGENTS.md §2.12).

All glyphs are stroke-based (`fill:none`, `stroke:currentColor`, 24×24 `viewBox`) so they inherit text colour
and weight automatically. Names cover navigation (`home`, `search`, `settings`, `more`), learning modes
(`spoken`, `block`, `match`, `written`), session controls (`handsfree`, `stop`, `loop`, `polish`, `coach`,
`speed`, `slow`, `fast`, `test`, `reset`, `reading`) and motion/status (`play`, `pause`, `arrow_left/right`,
`chevron_down/right`, `target`, `bolt`, `fire`, `sprout`, `hourglass`, `bulb`, `star`, `eye`, `eye_off`, `shuffle`,
`monitor`, `clipboard`, `warning`, `check`, `close`, `trophy`, `sparkle`, `book`, …).

**Sizing contract — the one rule that keeps icons sane.** Every generated icon carries `width="1em"
height="1em"` in `_attrs`, and `01_theme.css` holds a low-specificity baseline:

```css
svg { width: 1em; height: 1em; vertical-align: -0.125em; flex-shrink: 0 }
```

A `<svg>` with only a `viewBox` defaults to `width/height: 100%` and fills whatever box it lands in, so an
unsized icon balloons to container size; `flex-shrink: 0` stops a direct flex child being squashed (the Match
"Teacher Insight" strip did exactly that at 4px). `.tab-ico` (20px) and `.mode-ico` (16px) intentionally
override the baseline, and `.ic` / `.chip-ico` / `.mode-ico` share one wrapper rule (inline-flex, centred,
non-shrinking). See [`08-invariants-and-traps.md`](./08-invariants-and-traps.md) invariant 13.

Helper surfaces accept icons where a plain emoji used to sit: `toast(msg, iconName)` renders a brand icon
before its message, and `showConfirm({ title, icon, okText, okIcon, danger })` does the same for dialog titles
and the confirm button.

Emoji survive **only** where they are content rather than chrome: the mandated dual-layer insight markers
(`📐` grammar, `🧸` child analogy, `✨` contrast examples) in `06_player.js`, language flag emoji on the
language cards, `<kbd>` key glyphs (`⌘K`, `←`, `→`, `Enter`), and `<option>`/`<optgroup>` labels (a native
`<select>` cannot render SVG).

## Boot sequence

1. The inline `<head>` script (in `template.html`, before the CSS bundle) resolves `data-theme` from
   `localStorage`/`prefers-color-scheme` through a four-value whitelist (`light`, `dark`, `oled`, `sepia`) and
   sets the matching `theme-color` meta; an unknown/retired value falls back rather than leaving the app
   unstyled. It must run before first paint — without it dark-mode users see a light flash on every cold start.
   `window.__TB_BOOT_T0` is recorded here as the earliest timestamp for the local Diagnostics panel.
2. `01_constants.js` runs: migrates legacy `langdaily.*` storage keys into `tongueblock.*` keys.
3. Modules 02–11 define their functions and attach DOM listeners that do not require course data.
4. `12_app.js` runs:
   - `load()` — hydrate `state` from `localStorage`
   - `applyTheme()` — re-apply the already-resolved `data-theme` to `<html>` (idempotent with step 1)
   - `applyDisplayPreferences()` — put the persisted **Focus Mode** / **Comfortable Reading Spacing** classes on
     `<body>` before the first view renders
   - clamp `state.day` if the saved day exceeds the level's lesson count
   - restore the saved prompt index into `P` (`state.positions[dk()]`, clamped to the lesson length)
   - adopt the interface-sound preference with `Sound.restore(state.sfxMuted)` — **not** `Sound.setEnabled()`,
     which persists and would write back a half-restored state (invariant 14)
   - `showLanding(1)` — render the first-run / language-picker view
   - install a `MutationObserver` that locks background scroll while any modal is open
   - install the iOS standalone-PWA scroll-compositor workaround (on `visibilitychange`)
   - capture local boot timing, then publish the read-only `window.TB` diagnostics object (`activity`, `review`,
     `storage`, `cursor`, `perf`, `version`, `audioHealth`, `audioLog`, `audioLogText`) — see *Read-only
     diagnostics* below
   - register `./sw.js` **only** over `http(s):` — never from `file://`
   - wire the "New version available" banner to `SKIP_WAITING` + reload

## Views and surfaces

| Surface | Element | Notes |
|---|---|---|
| Landing | `#viewLanding` | Step-driven onboarding / language chooser. Step 1 renders **one** Continue card (`.resume-cards.resume-hero`) for the most recently studied course in `state.lastActiveByLang` — level, lesson, percentage, timestamp and *Continue Lesson* (full width) above *Hands-Free Loop* / *Start Over* (which restarts that one lesson after a confirm; course progress is never touched). Below the momentum strip and daily actions sits the **course picker** (`.course-picker`, `07_modals.css`, since `v2026.12.0403`): an *I speak* toggle (`.speaker-toggle`, collapsed `#speakerPills`, `ui_open_panel`/`ui_close_panel`), a filter field `#courseFilterInput` (shown above 3 rows; accent-folded match on English name, native name, title, speaker language and the annotated sub-name; hides the Continue card while a query is typed; `keySfx()` per keystroke), then compact `.course-row` buttons in **Your courses** (every other course with a saved position, from any speaker language — a tap resumes it exactly where it was left) and **More courses** (the speaker language's unstarted courses — a tap opens the journey entry). Rows are one column on phones and two at ≥ 900 px. A Devanagari sub-name carries its course-paired reading via `romanAnnotatedText()` (§2.15). The card header keeps the badge label and the timestamp on **one line each** (`white-space: nowrap`, badge label deliberately short — "Continue Learning", 165px rather than the 236px "Continue Where You Left Off"); a two-column card is only ~350px wide and the pair needs ~300px of it, so when they cannot share a row the timestamp drops to its own right-aligned line instead of both texts breaking mid-phrase. Card actions use the responsive grid from `12_responsive.css`; labels may wrap naturally without being squeezed into narrow columns |
| Home momentum strip | `#viewLanding .momentum-strip` | One row under the resume cards: a streak button (opens Reports), prompts completed today, and — when a daily goal is set — an SVG goal ring. Rendered by `renderMomentumStrip()` from `activitySummary()`; hidden on a brand-new profile with no activity and no goal, and a **Share streak** card appears at 30+ days. The label is *prompts completed*, never "sentences spoken". |
| Home daily actions | `#viewLanding .daily-actions` | Two cards: **Daily Smart Review** (appears while the review list is non-empty; drills exactly the Leitner-due prompts via `startPolishDrillSession()`, or opens the hub with a "next review" line when nothing is due) and **Quick 3-Min Sprint** (opens the Sprint Launcher; its sub-label names the default course and the reached-prompt count, and below four reached prompts the card stays visible but locked with the rule explained — it never samples unlearned material). |
| Sprint Launcher | `#sprintLauncherModal` | `openSprintLauncher()` / `renderSprintLauncher()` (`10_assessment.js`): language chips (courses with reached prompts only), scope chips (*All my progress · This stage · This lesson*) with live counts, mode chips (*Mix · Spoken · Blocks · Written*; Match excluded because a board spans several prompts), an availability line, and a Start button labelled with the exact session size. A shorter session is offered instead of padding with unlearned prompts, below four reached prompts Start is disabled, and Escape/backdrop/X close it. |
| Milestone card dialog | `#milestoneModal` | Lazily created by `15_milestone.js` when a lesson celebration, a passed level assessment or a 30-day streak offers a card. Preview canvas, Download PNG and (feature-detected) Share; Escape/backdrop/X close with focus restored. The exported image carries the CC BY-NC-ND notice and the site URL. |
| App shell | `#viewApp` | Contains the sidebar and the player |
| Sidebar | `#appSidebar` | Level → module/stage pills → lesson list; opens as a drawer on mobile. Course switching is **not** in the sidebar: the old Language pill card was removed because it labelled courses by `l.name` alone (the two "Learn English" courses rendered as two identical 🇬🇧 English pills), never updated `state.nativeLang`, and duplicated the Home chooser — the header title names the active course and the player's language crumb returns to it. The Plan card also carries the level-wide test banner (`Level N Mastery` + `Take Test` / `Retake`; wording from `shortLevelLabel()`) and, at the end of every stage, the `Take Stage N Test` button (`shortStageLabel()`). The old sidebar footer — a duplicate "Review Hesitated" toggle plus a second developer credit — was removed; Polish Mode is entered from the toolbar chip or <kbd>P</kbd> |
| Header | `#headTitle`, `#headSub`, `#headMicro` | Language title, subtitle, micro-instruction. Control pills live in `nav.header-actions`, split into a navigation group and a tool group by `.hdr-divider`. `renderHeader()` keys `#headSub` off `#viewLanding` visibility: the brand line ("The Building-Block Method") belongs to the home screen, while the landing view keeps the tagline there. `renderPlayer()` toggles `body.drill-active` on `(viewApp visible && prompts.length)`, and **inside `@media (max-width: 920px)` that state hides the whole brand block** — a lesson or a test hands its text back to the sticky progress row (which already names it) and to the drawer that owns the level name. The scoping is deliberate: the ≤920px band is exactly where the header tools yield to the tab bar and the breadcrumb rail disappears, while a desktop browser keeps title, level and tagline — there the rail has dropped its level crumb *because* the header carries it, so hiding it would leave the level unnamed. Wide standalone/PWA windows retain desktop branding and context; compact chrome is chosen by width, not installation mode. Below 921px the header stands down further **while the lesson toolbar is on screen** (`renderPlayer()` also toggles `body.drill-toolbar`): the band collapses to `min-height: env(safe-area-inset-top)` — the notch spacer it was already carrying — so the toolbar (modes + tools) takes the top of the screen, and its search entry point rides the toolbar beside the `⋯` trigger via `openSearch()`. Only one search control is ever visible: the chip is `display: none` everywhere the header shows. A reading lesson has no prompts and keeps the header, as does the landing. `.brand` stays in the row as the flex item that holds the space above the controls: remove it outright and the search entry point, the only header control on phones, would slide to the left under `header.site`'s `justify-content: space-between` |
| Footer | `#siteFooter` | Desktop/tablet band: brand, version pill, tagline, **Download App**, developer credit and website link. `display: none` below 921px and in any installed/PWA window (`11_chrome.css`, `09_native.css`) — every line in it already has a home on the home screen and in Settings → About, and on a phone it cost ~280px of scroll under the lesson |
| Mobile tab bar | `#appTabbar` | Fixed bottom navigation (`Home · Roadmap · Reports · Settings`), shown below 920px; header pills other than search carry `.hdr-desktop` and hide at that breakpoint. During a lesson drill the search entry point is not in the header either — it rides the toolbar (see Header) |
| Settings hub | `#settingsModal` | Single tabbed modal: Audio & Voice, Practice, Appearance, Progress & Backup, Shortcuts, Community Stats, About. **Audio & Voice** carries the voice pickers, Speech Tempo and the two independent level sliders (`#voiceVolumeRange`, `#sfxVolumeRange` — see [`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md#levels-and-the-mute-gate)); **Practice** carries the hands-free pacing pair — *Hands-Free Flow Speed* (`#autoPlaySpeedRange`, 1.5–6.0 s) and *Thinking Time* (`#thinkTimeSnappy` / `#thinkTimeStandard` / `#thinkTimeGenerous`), the sentence-length multiplier documented in [`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md#the-thinking-pause-is-sized-for-production-and-has-a-setting); **About** is the phone's home for the version, the developer credit, the website pill and a **Download App** button (`#aboutDownloadBtn` → `openDownloadModal()`, the same entry point as the footer's pill) — replaced the old voice/sync/shortcuts modals. Below 641px the backdrop pins sheets to the bottom edge, so a content-sized sheet grows **upward** as the tab changes and carries its header and tab row with it; this one modal therefore gets a **fixed `height: 88vh`/`88dvh`** in `07_modals.css` so the tabs never move, with the scrolling pushed into `.modal-body`. Only `#settingsModal` — the confirm, scorecard and download sheets stay sized to their own content. Its **seven**-tab strip needs ~869px, wider than the shared 640px `.modal-box`, so `#settingsModal .modal-box` sets `max-width: 760px` in `07_modals.css`; the strip never wraps — it is a single row that scrolls sideways (`flex-wrap: nowrap`, `overflow-x: auto`, `overflow-y: hidden`, thin themed scrollbar, `overscroll-behavior-x: contain`) and `revealSettingsTab()` scrolls the active tab into view whenever the sheet opens or a tab is chosen, so opening Settings straight onto *Community Stats* or *About* never looks like a blank row. A wrapped two-line strip was tried in `v2026.10.1712` and reverted in `v2026.10.1722`: it pushed the panel down by 44px on a phone. **Progress & Backup** opens with *Languages in this profile* — one row per course that holds saved progress, each with the only control that can drop that whole language (see [Removing one language](#removing-one-language)). **Shortcuts** documents both input models side by side — a *Touch gestures* table (phones and tablets: swipe ← reveal/next, swipe → previous, pull-down restart) and a *Keyboard shortcuts* table (desktop, or a keyboard paired to a phone) — each under its own `.shortcut-section-head` with an explanatory note; the drill toolbar's ⋯ menu opens this tab directly through `#toolbarShortcutsBtn`. The About tab is the only place the `modal-dev-footer` block appears, and it is preceded by the `.about-scope` **scope note** — *"What this app is for."*: the app is built to get the learner speaking, it is a rehearsal room rather than the conversation, and fluency is made with real speakers outside it — and then by the `.about-license` note (CC BY-NC-ND 4.0 — *use online, download for offline use, share with friends; no modification, no commercial use*), which links to the deed; the canonical text is the root [`LICENSE`](../LICENSE). That credit is centred, and below 641px it splits into four deliberate lines (`TongueBlock v…` / `Developed by …` / the affiliation / the link) through the `dev-sep` / `dev-affil` split in `11_chrome.css`, instead of one two-part line wrapping mid-phrase |
| Player | inside `#viewApp` | Renders the active drill or test per modality. Two content rules live here: the merged **Lesson Notes, Guide & Insights** panel is a lesson affordance only (`!activeTest` (during an assessment it competes with the question and every line in it is a spoiler), and **Key patterns today** falls back to the lesson's own prompts when a lesson has no authored chips (`lessonPatternFallback()`: the shortest distinct answers, ≤3 words / ≤28 chars, capped at six, deterministic so the row never reshuffles mid-lesson) |
| Breadcrumb rail | `.player-breadcrumbs` at the top of `#player` | `language › stage › lesson`, each crumb a shortcut (language → landing, stage → the Course Roadmap drawer). It is the tab bar's duplicate above the fold, so **`11_chrome.css` hides it at ≤920px** — exactly where the tab bar takes over — and every crumb has a home elsewhere there: stage → Roadmap tab, lesson title → the sticky progress row (`#drillProgressSticky`) or the lesson card for a reading lesson, level → the header subtitle, language → Home. Above 921px it stays, forced to **one line** (`04_player.css`) reading `language › stage › lesson`: the **level crumb is dropped at every width** because the header subtitle already prints it verbatim, the **stage name never truncates** (it is the syllabus label), and only the lesson title ellipsizes in the cramped 921–1023px band — its full text is the page's own `<h2 class="day-title">` a few pixels below. Measured: 1 line at every width, never wrapping, no horizontal overflow |
| Player toolbar | `.player-toolbar` in `#player` | One row at every width. The modality switch hugs its content and the chip row takes the slack, then a **progressive overflow** pass (`fitToolbarChips()`) moves any chip that does not fit into the `⋯` menu — so the row shows as many controls as the screen allows and the `⋯` holds exactly the remainder (it hides itself when nothing overflows). Chip priority is declared per chip via `data-chip`: 1 Hands-Free, 2 Loop, 3 Polish, 4 Test Lesson, 5 Flow speed, 6 audio speed, 7 Coach, 8 Reset Lesson, with the destructive action last. A chip **without** `data-chip` is never overflowed but is also not re-positioned by the pass, so `fitToolbarChips()` re-appends it to the end of the cluster and reserves its width in `fits()` — that is how the phone's search chip (`.toolbar-search`) stays beside the `⋯` without overflowing the row. Below 921px the chips are icon-only 44px buttons and the modality words drop at ≤440px; a count badge carries the Polish list size since the word is hidden. See `11_chrome.css` |
| Player nav | `.player-nav` in `#drillCard` | "Previous" / "Next" prompt actions (the last prompt's Next becomes "Finish Stage" with the check icon). Carries a word plus the keyboard-shortcut badge; below 641px the word is dropped and a brand arrow icon is shown instead, with the `aria-label` keeping the accessible name. Below 921px it is `position: fixed` and stacked directly on top of the mobile tab bar (`z-index: 850` vs the bar's 800, offset by the `--tabbar-h` custom property); above 921px it is `position: sticky` at the viewport bottom. Both forms exist so the primary action is never buried under the tab bar or stranded below the fold — see `11_chrome.css` |
| Update banner | `#updateBanner` | Hidden until a new service worker is waiting |

Nine modals are declared in the template and toggled with the `hidden` class:
`#searchModal`, `#settingsModal`, `#confirmModal`, `#testLauncherModal`,
`#scorecardModal`, `#reportsModal`, `#polishModal`, `#downloadModal`, plus
`#sprintLauncherModal` — nine in all. (`#feedbackModal` and its Telegram relay were removed on 2026-12-09.) Additional sheets (`#journeyModal`, the lesson celebration and `#milestoneModal`) are created dynamically; `15_milestone.js` builds the milestone sheet lazily. It has no markup in the skeleton.

`#reportsModal` ("Reports & Diagnostics") carries the same two-tab pattern as the Settings hub, so test
results and lesson problems each have a home instead of the polish list hiding behind a second modal:

- **Test Report** — overview metrics, 30-day activity heatmap, cumulative grammar radar, chronological test
  history, and the danger-zone actions. This is the original content, unchanged.
- **Lesson Report** — the polish view, rendered by `buildPolishHub()` into `#lessonReportHub`. Same builder
  feeds `#polishHubMount` in `#polishModal`, so the two homes cannot drift. Its *Re-study a past test* section
  opens with the combined **Study all misses / Study `<Language>`** action: every unresolved miss across the
  section's rows, de-duplicated, studied hands-free and then cleared through one gate test, one course at a
  time. Per-row **Re-study (N)** buttons stay. Mechanics:
  [`05-drill-engines-and-modalities.md`](./05-drill-engines-and-modalities.md#combined-re-study-session-recap).

Both panels are marked `data-reports-panel` and switched by `showReportsTab()`; the strip reuses
`.settings-tabs` / `.settings-tab-btn`, so it inherits the horizontal-scroll fix (no vertical overflow).

**Tapping a history row drills into `#scorecardModal`.** A row is a real control (`role="button"`,
`tabIndex`, Enter/Space, chevron) and opens that test's card through
`showTestScorecard(h, { fromReports: true })`. Every `.modal-backdrop` shares `z-index: 900` and DOM
order breaks the tie, so `#reportsModal` (declared after `#scorecardModal`) used to paint over the
card: the tap looked like a no-op until the reports sheet was closed. The card is therefore a
**drill-down of the reports sheet, not a layer above it** — opening it hides `#reportsModal`, and
`hideScorecard()` / `closeScorecard()` are the only dismissals:

- **Back** (`#scorecardBackBtn`, visible only when `fromReports` was set) and **Escape** call
  `closeScorecard()`, which puts the reports sheet back on its current tab.
- The **X** calls `hideScorecard()` and closes outright — same as a card shown straight after a test,
  where no parent sheet exists.
- `Polish Missed` / `Retake Test` also call `hideScorecard()`, so starting a drill never leaves the
  card or the reports sheet behind.

Both dismissal paths call `syncTabbar()`, so the mobile tab bar follows the sheet that now owns the
screen. Escape previously called a `closeScorecard()` that was never defined — a `ReferenceError` on
every Escape with the card open.

The card's headline and primary action follow the stored row's type rather than one fixed template: a sprint
gets **Sprint Complete** framing and **Another Sprint**, a combined re-study gate test gets **Re-study
Complete** (recap badge, cleared count, next unresolved course or **Back to Lesson Report**), and only a passed
graded assessment earns the certification language. Both practice framings are session-type facts documented
in [`05-drill-engines-and-modalities.md`](./05-drill-engines-and-modalities.md#combined-re-study-session-recap)
(Sprint in [`Quick Sprint`](./05-drill-engines-and-modalities.md#quick-sprint-home--sprint-launcher)).

### Drill card composition (learn mode)

`renderInteractiveDrill()` builds the correction bubble (`div.bubble.correction > .body`) in one fixed
order, and **every** mode except Match shares that one function — Spoken, Blocks, Written and Mix:

| # | Child | Built by |
|---|---|---|
| 1 | `.bubble-head` — speaker + Repetition badge + Listen / Voice | inline |
| 2 | `.ans-wrap` — `.ans` (diffed against the previous answer) + `.ans-roman` | `renderDiffedAnswer()`, `promptTranslit()` |
| 3 | `.pron` — `Pronounce: …` | prompt data |
| 4 | `.natural-cue` — "say it once slowly, then once naturally" | inline |
| 5 | `.ear-tuner-box` — Minimal Pair Ear-Tuner | `renderEarTunerWidget()` |
| 6 | `.insight-box` — Teacher Insight & Mental Model | `getSpecificGrammarInsight()` / `getTeacherInsight()` |
| 7 | `.register-lens-box` — Register Lens flip-cards | `renderRegisterLensWidget()` |
| 8 | `.confidence-bar` (learn) / the modality's test footer | inline, `10_assessment.js` hooks |

Items 5–7 sit inside a single `if (!activeTest)` guard, so a **test** renders none of them; within it each
widget can still opt out — the Ear-Tuner returns early under `activeTest || autoPlay.active` (a hands-free
loop must never wait on a tap) and draws nothing when `findEarTunerPair()` finds no confusable pair for
that prompt, and the Register Lens draws nothing when `detectRegisterPair()` finds no formal/spoken pair.
The order is deliberate: the Ear-Tuner asks the learner to **hear** a distinction before the Teacher
Insight **explains** it, so swapping those two is a pedagogical change, not a cosmetic one. Match mode
never reaches this function — `renderMatchBoard()` (`11_match.js`) owns its own board and its own compact
insight strip.

## Tier-2 transliteration surfaces

A language written in a non-Roman script (Nepali, Devanagari) carries a second, readable tier: `prompts[].trans`
— the practical romanisation that `build.py` splits out of the answer cell (see
[`02-curriculum-model.md`](./02-curriculum-model.md#markdown--app-data-model)).
**No surface may print a target phrase in that script without also printing the reading** — a learner who cannot
read Devanagari yet must be able to say the sentence without hunting through the lesson (AGENTS.md §2.15).

**What counts as non-Latin is by script block, never "anything outside the Latin range".** `hasNonLatinText()`
in `01_constants.js` tests a `NON_LATIN_SCRIPT` block list (Greek, Cyrillic, Arabic, the Indic scripts, CJK,
Hangul …); punctuation and emoji are deliberately outside it. The loose version — anything above `\u024f` — made
an em dash in a Finnish answer look like a foreign script, which would have had the no-native-voice guard refuse to
speak that sentence. The same block list is written once in Python, as `build.NON_LATIN_SCRIPT`, and `verify_prompts.py` reuses it (the compiler that splits an answer and the audit that judges it cannot drift apart); the JS runtime writes it down in `01_constants.js` because neither side can import the other. A language in a script that is not listed needs the block added on **both** sides.

**The pairing rule.** The reading is never *derived*: `translitOf(native, roman)` and `promptTranslit(prompt)` in
`01_constants.js` return `''` for a Latin answer, a missing `trans`, or an `ans`/`trans` pair whose word counts
disagree (`promptRomanWords()`), so an empty return draws nothing rather than a wrong reading. Every call site
guards with that empty string — so editing a table into a non-word-parallel state degrades to *no reading*, never
to a misleading one, and `verify_prompts.py` reports the table as malformed.

| Surface | Where | Class |
|---|---|---|
| Prompt reveal, under the answer | `06_player.js` (`.ans` + `.ans-roman`) | `ans-roman` |
| Written-drill target and typo diff | `10_assessment.js` (`writtenTarget()`, `evaluatePromptMatch()`) | `ans-roman` |
| Word-tray tiles (Roman tiles, every tile carrying its native word as a sub-label) | `08_block.js` (`decorateTile`, `nativeForRoman`) | `tile-roman` |
| Match Drill target tiles | `11_match.js` (`.match-tile-roman`) | `match-tile-roman` |
| ⌘K search result | `09_shortcuts.js` (under `.ans`, highlight preserved) | `ans-roman` |
| *Today's building blocks* | `06_player.js` (between the native phrase and its English) | `translit` |
| *Key patterns today* chips | `06_player.js` — `patternChipsFor()` returns `{ t, r }` pairs | `translit` inside `.chip-body` |
| Calm Review list + *Today's Reusable Frame* | `09_shortcuts.js` (`renderLessonReview`) | `translit` |
| Scorecard missed answers | `10_assessment.js` (`missed[].trans`) | `translit missed-roman` |
| Polish list | `10_assessment.js` | `translit polish-item-roman` |
| **English teacher prompt** ("the vowel अ") | `06_player.js` — `appendRomanText(tb.appendChild(el('div','en')), p.en)` | `roman-inline` inside `.en` |
| Match Drill left tiles (the English cue) | `11_match.js` — `appendRomanText(el('div','match-tile-text'), item.text)` | `roman-inline` |
| Calm Review prompt column (`review-en`) | `09_shortcuts.js` (`renderLessonReview`) | `roman-inline` |
| Scorecard missed prompts (`missed-en`) and Polish list prompts (`polish-item-en`) | `10_assessment.js` | `roman-inline` |
| ⌘K prompt result, English column | `09_shortcuts.js` — `romanAnnotatedText(m.en)` before `highlightMatch` | `roman-inline` (plain string) |
| Lesson-guide prose, callouts, lists and tables | `09_shortcuts.js` (`renderLessonGuide` → `appendRomanText`, `nativeTextSegments`) | `roman-inline` |
| Spoken-mode pause strip | `06_player.js` + `build.py` (`pause_roman`) — UI microcopy, so the reading is authored per language rather than derived | `pause-roman` |
| Speech-recognition transcript comparison | `03_state.js` (`renderTranscriptAlignment`) — prints the target phrase, and for a non-Latin script its course reading in brackets, above the word chips | `ta-target` / `translit` |
| **Stage celebration bricks** | `06_player.js` — `showLessonCelebration()` | `.celebration-brick-r` |
| **New Brick Unlocked pill** | `06_player.js` — `detectNewBrickForPrompt()` | `.new-brick-roman` |
| **Cold-Trap Pre-Prompt Bridge Hint** | `06_player.js` — `detectColdTrapInsight()` | `appendRomanText(..., { bracket: true })` |
| **Mid-Lesson Echo Check banner** | `06_player.js` — `renderEchoCheckBanner()` | `.echo-check-rom` + `appendRomanText()` |
| **Minimal Pair Ear-Tuner** | `06_player.js` — `renderEarTunerWidget()` | `.ear-roman` (`[r]`) |
| **Register Lens flip-cards** | `06_player.js` — `renderRegisterLensWidget()` | `.register-card-rom` |
| **Dialogue Theater & Folklore Persona turns** | `06_player.js` — `renderInteractiveDrill()` | `.dialogue-turn-rom` + `appendRomanText()` |
| **Landing 3-Brick Hook** | `04_navigation.js` — `renderFirstSentenceHook()` | `.hook-ans-rom` + `appendRomanText()` |
| **Mental-Model Gallery** | `10_assessment.js` — `buildMentalModelsGallery()` | `appendRomanText(..., { bracket: true })` |
| **Hands-free transport title** | `06_player.js` — `renderHandsFreeTransport()` | `appendRomanText()` from the current lesson title; title already receives boot-time course readings |
| **Lesson titles and stage names** | `12_app.js` — `annotateCourseTitles()` rewrites each `days[].title` / `days[].module` once at boot from the language's own pairs, before any render, so the roadmap, stage headers/pills, breadcrumbs, player title, celebration, Reports history rows and ⌘K lesson/stage results all carry the reading with no per-surface edit; the ⌘K index also becomes searchable by the reading | plain `[reading]` in the string |

**Guide prose carries the reading from the course's own pairs.** A guide quotes target-language words
and whole sentences inline, and a learned script cannot be assumed: `nativeTextSegments()` in `01_constants.js`
splits each string into plain and reading segments, and `appendRomanText()` (in `01_constants.js`, used by the
guide *and* every prompt surface above) renders the reading in a muted `.roman-inline` span right after the
phrase. Readings are never invented — they
come from the same word-parallel `ans`/`trans` pairs the tray uses: a whole Devanagari run that matches a paired
sentence gets one reading after it; otherwise every word is annotated in place, but only when the run is fully
known. A phrase the course has never paired is left bare (`''`), which is the honest failure mode. A reading the
author already wrote beside the phrase ("आशा छ aashaa chha", "… छ। (GEET-maa SAM-jha-naa CHHA.)") is detected by
`squashReading()` and not duplicated. Devanagari letters, independent vowels and vowel signs — which the Sound
Lab quotes while explaining a sound but no prompt answers with — come from the small `NEPALI_SCRIPT_READINGS`
table in `01_constants.js`, applied only when the prompt index has no entry — which now also covers the
Devanagari digits `०`–`९` that appear in lesson and stage titles. The helper family takes an optional language
(`nativeTextSegments(text, lang, opt)`, `appendRomanText(parent, text, lang, opt)`, `romanAnnotatedText(text, lang, opt)`)
so a surface can ask for a reading in a language other than the active one (the boot-time title annotation does),
and `opt={bracket:true}` draws `[ka]` instead of `(ka)` for prose whose own text already uses parentheses.
For Finnish and Estonian the whole path is skipped (`hasNonLatinText()` is false), so the cost is one string test. Measured 2026-10-19, when the Nepali course held 223 lessons: 11,469 of
11,698 Devanagari runs across all its guides carried a reading (98.0%); the remaining 229 are grammar
morphemes such as `-लाई`, `-दैनन्` and undrilled infinitive forms, which are a content task, not a renderer gap.

**Chips carry the reading without a second authored field.** *Key patterns today* is fed by `patternChipsFor(d)`:
authored chips (`days[].chips`, plain strings lifted from the lesson notes) keep their shape, and the reading is
looked up in the lesson's own prompt table by answer text (`chipReading()`); a lesson with no authored chips uses
`lessonPatternFallback()`, whose chips come straight from the prompts and already carry `trans`. A chip written as
`` `native [reading]` `` carries it inline instead. The base `.translit` style lives in `01_theme.css` — Latin text,
so it takes the interface font, never the target-language stack; `.chip .chip-body` stacks the two lines so the
pill grows taller instead of running the scripts together. For Finnish and Estonian `r` is `''` and nothing extra
is drawn.

## Accessibility & platform contracts

- **Solid-accent contrast** — `01_theme.css` exposes `--accent-solid` / `--accent-solid-hover` next to
  `--accent`. Any rule painting **light text on a solid accent fill** must use the `-solid` pair: dark-theme
  `--accent` (`#3B82F6`) only reaches 3.68:1 against `#fff`, and dark-theme `--accent-ink` (`#93C5FD`) drops to
  1.80:1 (invisible on hover). Both themes resolve the pair to `#2563EB` / `#1D4ED8` (5.17:1 / 6.70:1).
  `--accent` stays in use for progress fills, pulse dots, borders and `--accent-soft` text pairs.
- **Touch targets** — every drill and chrome control is held at the 44×44px minimum below 921px. `11_chrome.css`
  owns the toolbar sizes (chips and modality switch are 44px); section 8 of `09_native.css` floors breadcrumbs,
  key-pattern chips, pills, drawer close, level dropdown, footer pills and icon buttons. Roadmap `.day-row` rows
  are 44px tall with 22px checkboxes. Change the size in `11_chrome.css` rather than adding a later override —
  an equal-specificity rule in a later stylesheet wins, and `.toolbar-actions .action-chip` / `.mode-btn` set
  explicit widths there.
- **Language tagging** — `langOf()` (`01_constants.js`) returns the active target-language code. Target text on
  learner-facing surfaces carries `lang="fi"`/`lang="et"`/`lang="ne"` (answer bubble, key-pattern chips, Block tiles, Match
  tiles) so screen readers switch voice; the document itself stays `lang="en"`. Add `langOf()` to any new surface
  that renders target text.
- **Off-canvas drawer** — `syncSidebarA11y()` marks the closed drawer `inert` + `aria-hidden="true"` below 921px
  (its ~57 controls would otherwise be in the tab order and the accessibility tree) and clears both at desktop
  widths where the sidebar is inline. Called on open, close, resize and boot.
- **Haptics are capability-gated, not just preference-gated.** `triggerHaptic()` (`03_state.js`) fires only when
  `hapticsSupported()` is true **and** `state.haptics !== false`. `hapticsSupported()` is a `typeof
  navigator.vibrate === 'function'` test, and that is **false on every iOS browser — Safari, Chrome-on-iOS and an
  installed PWA alike** (they are all WebKit, which does not implement the Vibration API; its standards position
  is *oppose*). Silence on an iPhone is therefore **correct behaviour, never a bug to chase**; Chromium on
  Android is where it fires. Settings → Practice (`#hapticsCheck`, wired in `09_shortcuts.js`) renders a working
  persisted toggle where the API exists, and on iOS a **disabled row with an explanation in `#hapticsHint`**, so
  the limitation is stated rather than left to look broken. Four haptic types are in use — `click` / `tile`
  (12 ms), `correct` / `natural` (18 ms), `milestone` (`[15,30,20]`), `celebrate` (`[25,40,25,40,30]`).
  **Do not "fix" this with an invisible `<input type="checkbox" switch>` overlay**: it is undocumented, an
  accessibility hazard (a hidden native control over your button), and since iOS 26.5 (WebKit PR #65327) it fires
  only on a genuine trusted tap, so timers and async confirmations are impossible and it has already broken twice.
- **Live drill announcements** — `#drillLive` (`.sr-only`, `role="status"`, `aria-live="polite"`,
  `aria-atomic="true"`) is fed by `announceDrill()` (`03_state.js`). Blocks announce *word added / word removed /
  tray cleared* with a word count, a completed sentence and a mismatch; Match announces the matched pair, the
  remaining count, a mismatch and the cleared board — all without moving focus, debounced (60 ms) so a fast
  tapper hears the resulting state. Any target phrase inside an announcement is paired with its course reading
  via `announceTargetText()`, and the region is visually hidden with the standard clip pattern (never
  `display:none`, which would remove it from the accessibility tree).
- **Display preferences** — Settings ▸ Appearance offers **Comfortable Reading Spacing** (small letter/word
  spacing and line-height increases on read surfaces; kept small so Devanagari clusters stay intact) and
  **Focus Mode** (hides decorative badges/shadows/motivational panels; instructions, controls, statuses and the
  licence surfaces stay). Both are body classes applied by `applyDisplayPreferences()` before first render,
  persisted in the profile and carried through backup/restore. They are preferences, not medical claims, and
  they never change contrast or focus visibility.
- **Four themes, one accessibility contract** — Light, Dark, OLED Pure Black and Warm Paper/Sepia share the
  semantic token set in `01_theme.css`. The OLED palette is hosted by `[data-theme="oled"]` with the dark-only
  component rules doubled to match; Sepia redefines the light tokens plus the warm palette. `color-scheme` is set
  per palette so native controls and scrollbars follow. Sampled AA contrast (body text, prompts, answers,
  pronunciation, chips, buttons, muted labels and the new Home/Settings surfaces) is verified in all four.

## Course search (⌘K)

`#searchModal` is the single global search surface for the whole curriculum. The index is built lazily,
**once per page load**, straight from `window.COURSE_DATA` by `buildSearchIndex()` in `09_shortcuts.js`.
Nothing is persisted — there is no index file, no `localStorage` copy, and no cache to invalidate — so a
rebuild/redeploy re-indexes new content automatically.

**Coverage contract** — every entry kind below is searchable, across **all** languages, not just the selected
one:

| Entry kind | Indexed text | Jump target |
|---|---|---|
| `level` | language name + language title + level name + level description | that level's first lesson |
| `stage` | the module/stage name (`days[].module`) | that stage's first lesson |
| `lesson` | lesson title, stage name, key-pattern chips, **and the entire lesson notes / scenario guide** (`days[].guide`, including reference tables) | that lesson, prompt 1 |
| `route` | playlist title, description, language name and hands-free playlist label | playlist preview |
| `prompt` | `en`, `ans`, `trans` (the romanised tier, non-Latin scripts only) and `pron` | that exact prompt |

Teacher Insights are **not** indexed directly: they are generated at render time by `05_coach.js` from its
grammar-rule table rather than stored per prompt. They stay reachable through their prompt and through the
guide prose that names the same grammar (e.g. searching `partitive` returns the lessons whose notes explain it).

**Ranking and caps.** Every entry is scanned (no early exit). Hits are ranked in three tiers — the hit's own
name first, then lesson notes / stage context, then remaining content — with whole-word matches winning inside a
tier and curriculum order breaking ties. At most `SEARCH_RENDER_CAP` (25) hits are rendered; when more match, a
`Showing 25 of N matches` counter appears so a common query can never silently hide the later levels. Hits display
`<mark class="search-mark">` highlighting around matching substrings. Recent searches are persisted in
`localStorage` under `TB_RECENT_SEARCHES` (up to 5 recent queries), recorded when a hit is jumped to, and shown as
quick-filter pills when search opens with an empty input. That row carries the **Clear recent** control
(`.recent-clear`), the only thing in the app that forgets them (`clearRecentSearches()`); it re-runs
`runSearch('')`, which is what removes the row it lives in. The input's placeholder is **"Search in any
language"** — never a list of language names, which has to be edited every time a language is added.

**Jump semantics** (`jumpToSearchHit()`): sets `state.lang` / `state.level` / `state.day` and `P.i`, clears the
Polish-review filter (a hit index is a position in the *full* prompt list), calls `resetDrillState()` per
AGENTS.md Cardinal Rule 10, saves, then opens the app on the target.

### Learner entry and playlist lifecycle (`04_journey.js`)

After choosing a language, Home step 2 offers **Start as a beginner** (the Stage 1 Introduction first, read rather than played, whose *Start Lesson* opens Lesson 1; once that Introduction is read, the button opens the first interactive lesson hands-free — `v2026.11.2001`),
**I know some already** (optional four-example audio/self-rating check or topic choices), and **Browse the course**
(step 3, the complete level library). The first-sentence demo uses authored English references and finishes a full
sentence in every language; its handoff targets the sampled lesson, never the introduction. Demo actions use short labels and a compact four/two/one-column responsive grid with single-line text and a 44px minimum height (`v2026.11.0502`). No lesson is shortened.

`JOURNEY_PLANS` holds language-specific demo/check references and the prerequisite-ordered first three foundation
stage files. `journeyRoute()` resolves whole original lessons, without copies. `activeJourney` is transient;
`journeyProgress[lang|everyday_foundations]` persists `{lesson, promptKey, complete, continuous}`. Its identity contract
is in `02-curriculum-model.md`. On playback completion, `advanceJourney()` runs before ordinary loop handling:
continuous play speaks an English transition and starts the next original lesson; one-lesson play saves the next
lesson and stops; route completion stops even when an ordinary loop preference was previously enabled.
Pause retains the current prompt. Home offers playlist resume/replay. Navigation stops old audio and leaves the
transient playlist; restoring progress also stops old playback. Legacy progress stays in its existing coordinate maps.

`practiceRatings[lang|level|day|prompt]` stores only explicit `natural` / `hesitated` self-ratings. Missing means
unrated. The current attempt is guarded by `P.rated`, reset through `resetDrillState()`. Repeated rating taps cannot
grow the streak or repeat a schedule update. Restarting a lesson clears its explicit ratings. Both new maps participate
in save, load, sanitization, backup, restore, reset-all and language removal.

Custom dialogs share `manageDialogs()`: initial focus, top-dialog Tab containment, background inertness, stacking,
and opener/fallback focus restoration. Dynamic journey, milestone and celebration sheets are included; the body
scroll lock also observes dynamic overlays. Buttons retain native Enter/Space behavior before lesson shortcuts run.
The roadmap exposes an accessible **Play lesson hands-free** control for each interactive lesson.

Search defaults to the selected course, with **All languages** available. The global index still covers every course.
Playlist names/descriptions are indexed as `route` hits, opening their preview. New target-text surfaces (demo/check
answers, topic/playlist lesson titles and resume descriptions) use existing course transliteration pairing helpers.

## State and persistence

```js
state = {
  lang, level, day,
  done,             // done["lang|level|day"] = { p: bool, last: int }
  hesitated,        // hesitated[key] = [promptIndex, ...] — the polish list; membership only
  polishMeta,       // polishMeta["lang|level|day|promptIdx"] = { misses, lastMissed, modality, flagged, box(1-5), due }
  journeyProgress,  // lang|route -> lesson identity + prompt pair + completion/continuous preference
  practiceRatings,  // lang|level|day|prompt -> explicit natural/hesitated; missing is unrated
  positions,        // positions[key] = current prompt index
  lastActive,       // { lang, level, day, prompt, time } — DERIVED: newest entry of lastActiveByLang
  lastActiveByLang, // lastActiveByLang["<lang>"] = { level, day, prompt, time } — one resume pointer per language
  mode,             // 'spoken' | 'block' | 'written' | 'match'
  filterHesitated,  // Polish-mode filter
  selectedVoices, speechRate, loopLesson, autoPlaySec, spokenCoach, haptics, blockThinkFirst,
  testMode, testConfig, certifiedLevels,
  testHistory,      // testHistory[] = history rows; a missed[] entry may carry { resolved: true, resolvedAt: ms }
                    // written by a combined re-study gate success — the row itself is never re-scored;
                    // only a literal true counts and sanitizeRestoredHistory() keeps both fields on boot
                    // AND restore (legacy entries have neither and stay unresolved)
  activityLog,      // activityLog["YYYY-MM-DD"] = daily prompt completions count (capped at 400 days)
  dailyGoal,        // optional daily target in completed prompts: 0 = off, else 15 | 30 | 60
  graceDays,        // streak shield: bridge ONE missed day inside a streak (display policy only)
  focusMode,        // optional Focus Mode body class (decorative chrome quieted)
  readingComfort,   // optional Comfortable Reading Spacing body class
  sfxMuted,         // interface-sound mute (see 13_sfx.js); default false
  sfxVolume,        // interface-sound volume (0…1); default 0.85
  voiceVolume       // spoken-voice volume (0…1); default 1
}
P = { i, s, reviewing, streak }   // prompt cursor, step, review-screen flag, consecutive correct streak
blockState  = { tray, pool, trayRevealed, key }
matchState = { boardPrompts, leftCards, rightCards, selectedLeftId, selectedRightId,
               matchedPairIds, attempts, mistakes, perPromptMistakes, startTime,
               boardCompleted, batchRecorded, key }
autoPlay   = { active, timer, coachTimer, coachInactivityTimer, sec, phase, currentRep, maxReps }
```

| Key | Purpose |
|---|---|
| `tongueblock.v2` | All learner progress (see field list above) |
| `tongueblock.theme` | Theme preference — `light` \| `dark` \| `oled` \| `sepia` |
| `tongueblock.recent_searches` | Up to 5 recent course search queries |
| `langdaily.v2`, `langdaily.theme` | Legacy keys, migrated on first boot |

`save()` is called after any state mutation that should persist; it refreshes `positions[dk()]`, records the
active language's resume pointer through `setLastActive()`, writes the whitelist above to `localStorage`, and
**returns `true`/`false`** while recording the outcome in the storage-health state (next section). It never
throws: a failed write must not abort the drill the learner is in the middle of.

### Progress export / import

The Progress & Backup tab in the Settings hub moves progress between devices two ways, and both read the
**same payload**, built once by `buildBackupPayload()` in `04_navigation.js` — so a file saved on one device can
always be pasted back on another and vice versa:

- **Copy JSON** copies the box to the clipboard.
- **Download File** saves the identical JSON as **`TongueBlock-Progress.json`** (`application/json`) through an
  object-URL anchor, the same technique as `downloadOfflineHtml()`.
- **Choose Progress File (.json)** is a hidden `<input type="file" accept=".json,application/json">` behind a
  styled button. It **fills the restore box rather than applying on the spot**: a wrong pick would otherwise
  erase all progress with no way back, so the learner sees what is about to be restored and presses the existing
  **Restore & Overwrite Progress** button. That keeps exactly one restore path (`applyRestore()`), which validates
  the shape and refuses a file that is not a backup without touching the box. The input's `value` is cleared after
  each pick so the same file can be chosen twice in a row.

Only `savedAt` differs between a downloaded file and the on-screen box — the `state` block is byte-identical.

`applyRestore()` replaces the profile wholesale, so it does what the boot path and reset-all do: sync `P` from the restored `positions[dk()]` **before** `save()`, so the write cannot overwrite the position it just restored (invariant 14), and drop the previous lesson's tray/board through `resetDrillState()`.

### Removing one language

A learner who is finished with a course must be able to drop it without wiping the others — the Settings ▸
Progress & Backup list does exactly that. **The list is derived, never stored**: `langTouched(langId)`
(`03_state.js`) answers "does this language hold any saved fact?" from the resume pointer, the saved voice, the
language-scoped maps and the test history, and the row vanishes in the same tick the last fact does.

- **One footprint sweep.** Everything language-scoped is either a `lang|level|day…` key in
  `done` / `hesitated` / `polishMeta` / `positions` / `certifiedLevels` / `journeyProgress` / `practiceRatings` (`LANG_SCOPED_MAPS`) or a `lang` field on a
  `testHistory` row, plus `lastActiveByLang[langId]` and `selectedVoices[langId]`. `forgetLanguage(langId)`
  deletes precisely those and returns a count; nothing else in the profile is touched.
- **The derived pointer is recomputed, never patched.** `syncLastActive()` is the single writer of
  `state.lastActive`, shared by `setLastActive()` and the removal path — so dropping the newest language promotes
  the next-newest instead of leaving a pointer at a course that no longer exists.
- **Leaving the course you just deleted.** When the removed language is the active one, the cursor
  (`state.lang/level/day`, `P`) and the half-built tray/board are cleared through `resetDrillState()` and the app
  lands on the Home chooser. Removing an *inactive* language leaves the learner where they are: Settings stays
  open, and Home is rebuilt only when it is the screen behind it — the level grid (step 3) is left alone, because
  rebuilding it would bounce them a step back.
- **Everything downstream follows for free**, because it all reads the same state: the Home resume cards (one per
  `lastActiveByLang` entry), the `.json` box and the downloaded file (`buildBackupPayload()`), the Reports history,
  and the sidebar counts.
- **Destructive, so it asks first**: `showConfirm()` with the danger styling, naming the language twice (title and
  OK button), stating how many lessons it holds and which languages stay untouched, and telling the learner to
  download a progress file first. The confirm's OK stays silent — the removal plays its own `Sound.bowl()`.

### Resume pointer (one per language)

A learner may follow several courses at once, so the pointer behind "Continue Where You Left Off" is kept
**per language**, never globally:

- `state.lastActiveByLang[langId]` holds `{ level, day, prompt, time }` — one entry per language whose lesson
  the learner has opened or advanced.
- `state.lastActive` is **derived**: always the newest entry of that map, recomputed by `setLastActive()` on
  every write. It survives so readers written before multi-language resume keep working unchanged — the reports
  history date in `10_assessment.js`, and the restore validation — and so legacy profiles and backup files stay
  loadable. **Never assign `lastActive` directly**, or it contradicts the map immediately.
- `setLastActive(langId, entry)` is the only writer. `adoptLastActive(la)` seeds the map from a profile or
  backup file that carries only a single `lastActive`, for whichever language is missing from it.
- Exact prompt position still lives in `positions[lang|level|day]`, which `04_navigation.js` prefers over the
  pointer's stored `prompt` when resolving a target.
- The Home screen resolves every map entry through `resumeTargetForLang()` (newest first): the newest becomes the
  Continue card (`renderResumeCard()`), every other one a started `.course-row` under *Your courses* with that
  course's lesson and overall completion (`v2026.12.0403`), so a learner following a single language sees exactly
  the card they saw before.
- **Up next** (`v2026.11.2001`): finishing a lesson rewinds its cursor to prompt 1 for review, so when the
  pointed-at lesson is ticked done *and* its position is 0, `resumeTargetForLang()` returns the next lesson of the
  level instead (`upNext: true`, a stage Introduction included). The card then reads *Up Next* with *Start Next
  Lesson* / *Read Introduction* and no *Start Over*.
- **Polish mode never writes lesson progress** (`v2026.11.2001`): while `state.filterHesitated` is on, `P.i` indexes
  the filtered list, so `save()` skips `positions`, `noteLessonReach()` (03_state.js) skips `done[].last`, and the end
  of a polish pass — manual, Hands-Free or Match — calls `finishPolishReview()` (08_block.js), which switches Polish off
  and returns to the saved full-lesson position without ticking the lesson complete.

The active language/level is never written to `localStorage` as a "resume" flag — resume is driven by
`lastActiveByLang` plus `positions`. Daily completions are recorded via `recordDailyActivity()`.

**Reset contract:** transient drill state (`blockState`, `matchState`) may only be cleared via
`resetDrillState()`. Raw `blockState.key = null` assignments leave match boards half-alive and cause state
bleed between prompts. See [`../AGENTS.md`](../AGENTS.md) §2.10.

### Daily activity, streak and optional goals

`activityLog` is the durable record (`recordDailyActivity()` adds one entry per local calendar day; lesson
advances and finished assessments feed it, and the log is pruned to 400 days). Everything else is a derived
view, built once by `activityEvidence()` / `computeActivityStreak()` / `activitySummary()` in `03_state.js`:

- **Evidence** — the log itself, plus (for profiles saved before per-prompt logging) a test-history date and the
  resume-pointer date. The Home strip, Settings and Reports all read the same summary, so they cannot disagree.
  A test-history `date` is a UTC ISO timestamp, so it is mapped to a day with `historyLocalDay()` (local time),
  never by slicing its first ten characters — that put tests taken after local midnight east of UTC on the
  previous day (fixed `v2026.12.0801`; the Reports heatmap uses the same helper).
- **Streak** — consecutive active days walking back from today; *today with no activity yet does not break the
  streak*. With **Streak Shield** on, a single missing day is bridged; two consecutive missed days still end it.
  The shield never alters the log, so turning it off restores the true count.
- **Interpretation** — the metric is *prompts completed*, never "sentences spoken": a prompt may be finished in
  any modality and the app has no microphone-use proof for each one. The goal is optional and non-punitive
  (nothing locks, nothing is lost, no negative copy).

### Spaced review (Leitner)

The Polish list is also the review queue. `polishMeta` carries `box` (1–5) and `due` (ms):

| Event | Schedule |
|---|---|
| Missed in a test / review, or flagged by hand | box 1, due tomorrow (a miss resets the box; history is kept) |
| Correct recall in a review drill or explicitly self-rated recall (`advancePolishReview()`) | next box, due `1 · 3 · 7 · 14 · 30` days after the current box |
| Correct recall at box 5 | leaves the review list (a later miss can re-enter it) |

Explicitly self-rated successful material also enters box 1 for recall tomorrow. Ordinary “Felt Natural” keeps scheduled items in the same Leitner pipeline rather than deleting them. Advancement is limited to once per local calendar day through `lastReviewed`; listening alone never schedules successful recall. Legacy entries with no schedule are **due immediately** rather than hidden. `collectPolishItems()` returns
`box`, `due`, `dueNow`, `dueLabel` and sorts due-first, then by date, then by struggle; `polishDueItems()` is
the Daily Smart Review queue, `polishScheduleSummary()` feeds the Home card and the hub header. Every review
write names the prompt's own `_langId` / `_levelId`, because a review drill can span lessons of another level.
The Home card and the hub's **Review Due (N)** button both launch the same session through
`startPolishDrillSession()`, so entry and exit use the standard test lifecycle and `resetDrillState()`.

### Persistence health

`save()` records `{ ok, failures, lastError, lastAttempt, lastSuccess, bytes }`; a transition into failure shows
a one-time warning toast and marks Settings ▸ Progress & Backup, which displays the last outcome, the serialized
profile size, an optional `navigator.storage.estimate()` line (the whole origin, labelled as an estimate) and a
voiced **Try saving again** retry. A successful save clears the warning. This is the first safe step from
Update-Ideas §1.2 — failure is now observable — without an IndexedDB migration: boot/restore are still
synchronous and no new dependency was introduced.

### Read-only diagnostics

`12_app.js` publishes `window.TB` after boot: `version`, `activity()`, `review()`, `storage()`, `cursor()`,
`perf()`, `audioHealth()`, `audioLog()` and `audioLogText()`. `perf()` reports this device's local boot timing
(`__TB_BOOT_T0` → Home screen), navigation timings, the embedded course size and the profile size;
`transferKb` is `null` outside `http(s)` because a `file://` navigation's `transferSize` is not a network
figure. `audioHealth()` projects the TTS facade (`02_audio.js`) plus the hands-free state:
`{ tts: { carrier, route, networkTrouble, online, audioSession, cachedClips }, handsFree: { active, phase,
rep, promptIdx, loop, hidden }, online }`; `audioLog()` is the bounded event ring described in
[`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md#playback-plumbing). Settings ▸ About
renders the same numbers, plus the Hands-free / Voice route / Audio session / Keep-alive carrier / Suspension
gaps rows, and its **Copy diagnostics** button appends the audio/hands-free log. It is a support/diagnostic
surface, not a claim of measured performance, and nothing is uploaded.

### Speech-recognition transcript alignment

Both mic surfaces (Learn-mode **Test With Voice** in `06_player.js` and the Spoken test's **Speak (Mic)** in
`10_assessment.js`) show the same comparison on a non-match: the joined transcript, the target phrase (with its
course reading for non-Latin scripts), then word chips labelled **match / different word / missing / extra**
computed by a token-level longest-common-subsequence alignment in `renderTranscriptAlignment()`. The framing is
always *"The recognizer heard…"* plus a caveat that recognition is not a pronunciation score — the app cannot
diagnose phonetic accuracy from a transcript, and the labels are text, not colour alone.

## Shared visual and viewport contract (`12_responsive.css`)

The twelfth stylesheet loads last and owns shared reading sizes, spacing, component states, themed chrome and
responsive overrides. It preserves the four theme token sets and icon system. Target sentences are strongest;
pronunciation/readings and explanatory prose are readable at 1rem; supporting labels use .875rem. Learning text
can be selected/copied while drill tiles keep their interaction rules. A shared focus-visible outline excludes
programmatically focused dialog boxes. Reduced-motion and optional reading/focus preferences still apply.

Width determines navigation: at ≤920px the hands-free transport is fixed above the safe-area-aware tab bar;
above that it is a sticky player within the lesson panel, including installed desktop PWAs. Height determines
density: ≤500px gets compact sheets and transport, with header and scrollable body retained. Dialogs use the
current viewport height, not an unbounded fixed page height. Sepia/OLED use the same semantic card surfaces as
the other themes rather than hard-coded white/blue-black chrome.

**Mobile-first skeleton (since `v2026.11.1701`).** The navigation skeleton is written phone-first: the *base* rules
describe the phone and `@media (min-width: 921px)` adds the desktop layer. Skeleton = the `.shell` single column,
the fixed bottom `.tabbar` (`11_chrome.css`), the off-canvas `aside#appSidebar` drawer + `.sidebar-backdrop`
(`07_modals.css`), the header's desktop-only pills (`.hdr-desktop`, `#searchBtn .hdr-label`), the breadcrumb rail
and the footer, and the `--tabbar-h` token (`12_responsive.css`: a 64px phone default, `0px` at ≥921px). Every
`min-width: 921px` block next to a skeleton rule is the exact set of values the element had on desktop before the
flip (sticky `aside` at `top: 16px`, `.shell` as a 280px + 1fr grid, `.plan-list` `max-height: 54vh`, …), and two
rules are deliberately *not* plain `min-width`: the footer is restored with
`(min-width: 921px) and (not (display-mode: standalone))` so an installed window keeps the footer hidden
(`09_native.css`). **Add a desktop-only style to a skeleton element in its `min-width: 921px` block — never as a new
`max-width: 920px` override.** Still `max-width`-based (phone-only refinements that depend on JS-driven variables
or installed-app overrides, so they were left alone): the compact toolbar, the fixed Next/Previous bar and its
clearance, the sticky progress row, toast/update-banner offsets, the hands-free sheet and the 44px touch floor in
`09_native.css`; the ≤640/420/380px phone tiers are unchanged. Phones in landscape (`max-width: 920px` and
`max-height: 500px`) get a 48px icon-beside-label tab bar via `--tabbar-h`, so every dependent offset follows.

**Touch targets.** `.cb-hit` (a `<label>` wrapping the roadmap's 22px "mark practised" checkbox,
`04_navigation.js`) grows the tap area to 44×44 under `(pointer: coarse)` with padding cancelled by an equal negative
margin, and stops its click bubbling so a tick never opens the lesson. Written mode's `.accent-key` is 40×44 under
coarse pointers (a 44px width wrapped the third key at 390px). Small labels (`.plan-toggle-all-btn`,
`.stage-badge-progress`, `.day-row .count`, `.notes-summary-badge`, `.notes-section-label`, `.resume-badge`,
`.brand .sub` on phones) are floored at 12px.

`renderHandsFreeTransport()` reuses `startAutoPlay()` / `stopAutoPlay()` / `skipAutoPlayPrompt()` and exposes
Previous, Pause/Resume, Replay and Next plus Return to manual practice. Its transient `handsFreeContext` follows
lesson, Stage Radio and playlist transitions, and is never persisted separately. User/media-session pause retains
it; completion/navigation/explicit exit clears it. Paused navigation moves the cursor without starting audio.
Replay restarts the current prompt and continues. Space toggles Play/Pause while the hands-free context is active or paused; held-key repeats are ignored. Modal, text-entry and native-control guards take precedence, and Right Arrow keeps its existing navigation behavior. Returning to manual practice puts focus on the prompt card.
During transport playback/paused state, `body.handsfree-visible` hides the duplicate manual navigation, autoplay
banner and toolbar audio chip. Wide screens also avoid a second sticky progress header over the transport.

`measurePlayerChrome()` records the actual bottom action height in `--actionbar-h` and observes its resize when
available. `--tabbar-h`, `--actionbar-h` and body-scoped `--bottom-chrome` coordinate page clearance, toasts and
update notices. The transport counts as bottom chrome only on compact screens. Home clears its clearance.

`syncResponsiveViewport()` in `12_app.js` uses `visualViewport` when available, with window-height fallback.
It tracks editable-field focus and a significant visual-height reduction, distinguishes overlay and native-resize
keyboards, and ignores pinch zoom as a keyboard signal. Transient `--viewport-height`, `--viewport-offset-top`,
`--keyboard-inset` and `body.keyboard-open` bound sheets and move fixed actions above an overlapping keyboard;
the tab bar steps aside while it is open. No preference, microphone permission, audio carrier or profile schema is
changed. These source rules still require platform confirmation; do not claim `dvh` alone handles all keyboards.

Validation: `node tests/journey.test.cjs` exercises transport, viewport, journey, polish-pass and resume behaviour in a DOM model (48 scenarios).
Optional `python3 tests/responsive_css.py` uses locally available tinycss2/cssselect2 for 56 source-cascade cases
across width/height, themes and browser/standalone conditions, plus keyboard selectors. These are QA dependencies
only, never runtime/build dependencies. Neither suite renders layout or establishes real-device audio behavior.
Browser/device acceptance still includes 320–430px phones, 844×390 landscape, tablet/split-screen, 1024–1920px
windows, narrow/wide installed PWAs, enlarged text and long native-script content; verify no clipped actions,
covered fields, duplicate bottom bars or lost safe areas.

## Player scroll contract

`renderPlayer()` is where scroll behaviour is decided, and it has exactly two modes:

- **Prompt-to-prompt navigation keeps the learner's position** (the "native app feel" — the restore at the end of the
  render, deferred one frame to survive layout settle).
- **Fresh content opens at the top**: a new Match board, a restarted or completed lesson, a test start, a sidebar
  lesson click. Request that with `requestScrollReset()` **immediately before** the `renderPlayer()` it applies to —
  that render consumes the flag and skips the restore.

**Never pair `renderPlayer()` with a `window.scrollTo({ top: 0 })` afterwards.** The restore branch already runs one
frame later, so the explicit scroll is silently undone — the learner lands at the bottom of the new board with the
tiles off-screen. That was the Match "Next Board" bug, and 11 call sites shared it. There is now exactly one
`window.scrollTo` for the top inside `renderPlayer()`, honouring `prefers-reduced-motion`.


## UI localisation (`Webpage/src/i18n/`)

Chrome text is looked up with `uiT(key, vars, lang)` from six locale dictionaries (`en`, `fi`, `et`, `es`, `ne`,
`az`; **1,015 keys** each, key and placeholder parity enforced by `verify_i18n.py`). `uiLang()` is the learner's speaker language on
Home and the course's instruction language (`sourceLang()`) inside a course. Three rules:

- **`applyUiLocale()` sets `<html lang>`** to the UI language — CSS `text-transform: uppercase` is
  locale-aware, and under `lang="en"` Azerbaijani lost its dotted `İ`.
- **`uiIsNative()`** is the single test for showing a course under its `nativeName`; never hand-list languages.
- **Spoken announcements are i18n keys** (`*Speech`), voiced through `spokenUiLang()`, which returns any source
  language that has a dictionary — so text and voice always agree. Nepali `uiT` output prints numeric
  variables as Devanagari digits.

- **Static markup is tagged, never translated in place.** `applyUiLocale()` reads three attributes:
  `data-i18n="key"` (textContent), `data-i18n-html="key"` (innerHTML, for strings that carry `<strong>`/`<code>`)
  and `data-i18n-attr="title:key;aria-label:key2;placeholder:key3"`. `tests/i18n_tag_template.py` adds the
  tags to `template.html` (keys `t_*`); it skips the licence/credit regions (AGENTS Cardinal Rule 6) and every
  element whose text JS rewrites — those are localised at the JS call site instead (e.g. the Sound/Mute
  toggle swaps its label span's key).
- **Course names go through `langName(id)`**, never `course.name`: in a localised interface it names every
  course's target language in that language, so a course list never mixes two languages.
- **Diagnostics stay English on purpose**: their labels are localised (`dg_*`), the values and the copied
  report are not, so a bug report reads the same for the developer.

Localised: the whole interface — Home, onboarding, roadmap/sidebar, player, Lesson Notes, Settings (all tabs),
Reports, Polish Hub, sprint/re-study/test screens, scorecards, Block/Match/Written microcopy, toasts,
`title`/`aria-label`/`placeholder` text and the footer. The licence notice and credit stay English (Cardinal
Rule 6). A new string gets a key in **all six** dictionaries in the same change — `verify_i18n.py` fails otherwise.

---

_Verified: 2026-12-09 (`v2026.12.0904`) — nine static modals (`#feedbackModal` removed), 989 locale keys. Earlier: 2026-12-09 — i18n sweep 2 (whole interface keyed, 1,015 keys; tagging attributes; `langName()` for every course). Earlier: 2026-12-08 (`v2026.12.0801`) — test-history days read in local time (`historyLocalDay()`). Earlier: 2026-12-04 (`v2026.12.0410`) — UI localisation section added; earlier: 2026-11-20 (`v2026.11.2001`) — Runtime modules, the Polish-pass progress guard (`inPolishReview()` / `noteLessonReach()` / `finishPolishReview()`), the Home *Up Next* resume target and the beginner Introduction entry checked against the source and 48 DOM-model regression scenarios; the 17 JS modules, 12 stylesheets, 67 brand icons and 10 static modals are unchanged._
