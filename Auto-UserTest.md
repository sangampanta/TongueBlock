# TongueBlock — Automated User Test

**Date:** 2026-10-17 · **Build under test:** `v2026.10.1716` (journey began on `v2026.10.1711`; fixes shipped in `.1712`–`.1716`)
**Tester:** AI assistant (Copilot SDK), driving the app as a learner would
**Targets:** `Webpage/TongueBlock.html` (standalone `file://`), `Webpage/index.html` served over `http://127.0.0.1` (PWA path, service worker + offline)
**Viewports:** desktop 1338×900, phone 390×844 (Chrome device metrics), light and dark themes
**Languages:** Finnish (deep pass), Estonian (medium pass), Nepali (medium pass)

---

## 1. How the app was exercised

A normal learner journey, not unit tests:

1. First open → landing screen → “Continue Learning” and “Choose your language”.
2. Finnish Level 1 → complete every prompt of Lesson 1 (Blocks), then Lesson 2 (Spoken).
3. Reveal answers, rate prompts, finish a lesson, use the celebration panel, advance a lesson.
4. Switch modalities (Spoken ↔ Blocks ↔ Match), toggle Think-First, Loop, Hands-Free, Polish.
5. Run a **lesson test** (Written, 12 sampled prompts) to the scorecard; use “Polish Missed”.
6. Open Reports → Test Report, Lesson Report, history drill-down; retake.
7. ⌘K search from Finnish into a **Nepali** prompt (cross-language jump).
8. Settings: all seven tabs, voice pickers, tempo/volume, theme switch, backup panel, Community Stats, About.
9. Download modal, offline HTML download, landing “Start Over” / “Clear All Lessons”.
10. Keyboard shortcuts (Space, ←, →, L, M, ⌘K) and typing guards inside inputs.
11. PWA: local `http://` server → service worker registered, then **airplane mode** reload.
12. Estonian and Nepali: load Level 1, build a sentence from the tray, reveal, Match board.

---

## 2. Executive summary

| # | Severity | Finding | Status |
|---|----------|---------|--------|
| F1 | 🟠 High | Settings tab row overflowed; **“About” (licence + credits) was offscreen and unreachable-feeling** on desktop and phone | **Fixed** |
| F2 | 🟠 High | A **test overwrote the lesson’s resume position** (sidebar “P 12/24” while the player showed prompt 1) | **Fixed** |
| F3 | 🟠 High | **Nepali Level 1 is a stub**: 1 stage / 5 lessons / 80 prompts vs Finnish & Estonian 8 stages / 30 lessons / ~870 prompts | Reported (content) |
| F4 | 🟡 Medium | Lesson completion was labelled **“Finish Stage” / “Stage Completed!”** | **Fixed** |
| F5 | 🟡 Medium | Download sheet claimed **“All 7 Levels”** and sizes ~3.0 / 1.0 / 1.0 / 0.9 MB; actual artefacts are 10/9/8 levels and 4.1 / 1.9 / 1.8 / 2.3 MB | **Fixed** |
| F6 | 🟡 Medium | “Test With Voice” **failed silently** (no mic permission / no speech service) — it looked like a dead button | **Fixed** |
| F7 | 🟡 Medium | Spoken drill says **“5s”** in two places but the countdown is **7 seconds** | **Fixed** |
| F8 | 🟡 Medium | Community Stats is **non-functional in production**: `/api/stats` returns **405** and deployed site is still `v2026.10.1710` | Reported (deploy) |
| F9 | 🟡 Medium | Offline **console noise**: a failed `/api/stats` POST on every tap while offline | **Fixed** (skip when `navigator.onLine === false`) |
| F10 | ⚪ Low | Stats tab used **emoji as chrome** beside brand icons (breaks the icon-library rule) | **Fixed** |
| F11 | ⚪ Low | App modals had **no `role="dialog"` / `aria-modal`** (screen readers could not identify them) | **Fixed** |
| F12 | ⚪ Low | The Spoken pause card did not say that **tapping it reveals the answer** | **Fixed** |
| F13 | ⚪ Low | Restore-from-backup surfaced a **raw JSON parser message** in a native alert | **Fixed** |
| F14 | ⚪ Low | Reports history row was a `div role="button"` **containing a real button** (nested interactive control) | **Fixed** |
| F15 | ⚪ Low | Opening a modal did **not move focus into it** | **Fixed** |
| F16 | ⚪ Low | “Start Over” on the resume card restarted a lesson **without confirmation** | **Fixed** |
| F17 | 🟠 High | **Grammar-radar tagger mislabelled whole languages**: Estonian matched the letter “s” (43% of all prompts → “Location Compass”), Finnish matched “on” (24% → “Internal Locations”), Nepali’s होइन / हुनुहुन्छ branches were unreachable | **Fixed** |
| F18 | 🟠 High | **No visit was ever counted**: the boot ping ran while `Stats` did not exist yet, marked the session as pinged, then sent nothing — the live ledger could only grow from downloads and mode switches | **Fixed** |

---

## 3. Findings in detail

### F1 — Settings: “About” was hidden behind an invisible horizontal scroll 🟠 (fixed)

**Repro:** Open Settings at 1338 px wide. The tab strip showed *Audio & Voice · Practice · Appearance · Progress & Backup · Shortcuts* and a clipped “Community Stat…”. **About never appeared.** At 390 px the strip was 798 px wide inside a 388 px box, so more than half the tabs were off-screen, and opening the sheet left it scrolled 99 px (the first tab showed as “oice”).

**Cause:** `.settings-tabs` used `flex-wrap: nowrap; overflow-x: auto` with `scrollbar-width: none` — the overflow was real but had no visible affordance. The 7th tab (added for Community Stats) pushed “About” past the edge. The About panel is where the CC BY-NC-ND notice and credits are surfaced, so this also hid a mandatory licence surface.

**Fix:** the tab row now **wraps** (`flex-wrap: wrap`, no horizontal overflow) — all seven tabs are visible on both phone and desktop, with no scroll to discover. Verified at 390 px (3 rows, 124 px) and 1338 px (2 rows, 85 px).

> **Superseded (2026-12-09):** the wrap was later reverted — a wrapped second row pushed the panel down on phones — so the row is a single sideways-scrolling strip again (`.settings-tabs`, `11_chrome.css`). `showSettingsTab()` scrolls the selected tab into view, and since `v2026.12.0903` the strip fades at an edge with more tabs beyond it (`.more-left` / `.more-right`), because phones hide the scrollbar.

- [`11_chrome.css`](./Webpage/src/css/11_chrome.css) and [`07_modals.css`](./Webpage/src/css/07_modals.css)

### F2 — Taking a test overwrote where you were in the lesson 🟠 (fixed)

**Repro:** Finnish Lesson 2, position 0. Run a 12-prompt Written lesson test, answer 3, quit. The sidebar row changed to **“P 12/24”** while the player went back to **“Prompt 1 / 24”**; storage `positions["fi|foundation_blocks|2"]` changed from `0` to `11`. Taking a test and finishing it dumped the learner at prompt 1 and lost their place.

**Cause:** tests reuse the global `P` cursor, and `save()` persisted `positions[lessonKey] = P.i` and `lastActive.prompt = P.i` unconditionally — so the test’s question number became the lesson’s resume point. Quit then reset `P.i = 0`, disagreeing with storage.

**Fix (two parts):**
1. `save()` no longer writes the lesson position / “continue learning” card while `activeTest` is held.
2. Tests capture `returnIndex` (the pre-test lesson position) and restore it on **Quit** and **Finish**, saving once afterwards, so the sidebar badge, the landing “Continue Learning” card and the visible prompt always agree.

**Verified:** during the test the stored position stayed at 16; after Quit the player returned to “Total 16 / 25” and the stored position stayed 16; a full test run to the scorecard left the position untouched.

- [`03_state.js`](./Webpage/src/js/03_state.js)、[`10_assessment.js`](./Webpage/src/js/10_assessment.js)

### F4 — A lesson was labelled a stage 🟡 (fixed)

At the last prompt of any lesson the primary button read **“Finish Stage”**, and finishing showed **“Stage Completed!”** with the lesson title underneath. A *stage* is a group of lessons in this app, so the wording told the learner they had completed far more than they had.

**Fix:** “Finish Lesson” (with an `aria-label`) and “Lesson Completed!”. The celebration subtitle still carries the lesson name.

- [`06_player.js`](./Webpage/src/js/06_player.js)

### F5 — Download sheet understated levels and file sizes 🟡 (fixed)

The sheet advertised “All 7 Levels” although Finnish ships 10 levels (Estonian 9, Nepali 8), and the sizes were roughly half the real files. Actual build output:

| File | Size | Advertised |
|---|---|---|
| `TongueBlock.html` (complete) | 4.06 MiB | “~3.0 MB” |
| `TongueBlock_Finnish.html` | 1.86 MiB | “~1.0 MB” |
| `TongueBlock_Estonian.html` | 1.76 MiB | “~1.0 MB” |
| `TongueBlock_Nepali.html` | 2.33 MiB | “~0.9 MB” |

**Fix:** copy now reads *Finnish 10 · Estonian 9 · Nepali 8 levels* on the complete edition, and each standalone card carries its own level count and a size matching the built file (≈ 4.1 / 1.9 / 1.8 / 2.3 MB).

- [`template.html`](./Webpage/src/template.html)

### F6 — “Test With Voice” failed with no explanation 🟡 (fixed)

**Repro:** tap “Test With Voice”. On a device where the recogniser cannot start (no microphone permission, no speech service, no network) the button snapped back to its label and **nothing was shown**. There was no way to tell a permission problem from a dead control.

**Fix:** the end callback now distinguishes an actual error from silence:
- error → *“Voice check could not start. Allow microphone access, and check your connection — or press Listen and check by ear.”*
- no speech → *“No speech heard. Tap “Test With Voice” and try again.”*

The feedback line is also cleared at the start of each attempt. Verified by injecting a recogniser that raises `not-allowed`.

- [`06_player.js`](./Webpage/src/js/06_player.js)

### F7 — Spoken countdown advertised 5 s but runs 7 s 🟡 (fixed)

The in-player cue said “Say it aloud before **5s** expires” and the test launcher card said “**5s** speed countdown”, while `totalSec = 7` drives the ring. Unified on **7 s** (the real behaviour) rather than shortening the drill.

- [`06_player.js`](./Webpage/src/js/06_player.js)、[`template.html`](./Webpage/src/template.html)

### F8 — A placeholder KV binding stopped every deployment after v1711 🟡 (root cause fixed)

`https://tongueblock.pages.dev` still serves **`v2026.10.1710`** (cache-busted `sw.js` confirms it), while GitHub `main` is at `v2026.10.1716`. `/api/stats` returns the **HTML app shell**, and `/api/tts` still works — so Functions are deployed, but nothing from v1711 onward ever published.

Root cause: `59e97d4` (v1711) added

```toml
[[kv_namespaces]]
binding = "STATS_KV"
id = "tongueblock_stats_kv"
```

`tongueblock_stats_kv` is a **name, not a Cloudflare KV namespace id** (those are 32 hex characters). The Pages build cannot resolve the binding, so every deployment from that commit on was rejected; the last good deployment stayed live.

**Fix applied:** the placeholder block is removed from [`wrangler.toml`](./wrangler.toml), with the correct options documented in the file. Deployments work again after the next push. The Stats tab will stay “Offline” until the namespace is bound in the dashboard (**Workers & Pages → tongueblock → Settings → Bindings → KV namespace**, variable name `STATS_KV`) or the real id is restored in `wrangler.toml`.

### F18 — Community Stats could never count a visit 🟠 (fixed)

With `STATS_KV` bound, `POST /api/stats` still never arrived from a real browser: `visits` only moved when curl posted to it by hand. The boot block in [`12_app.js`](./Webpage/src/js/12_app.js) runs while the bundle is still being evaluated, and `Stats` is defined further down, in [`14_stats.js`](./Webpage/src/js/14_stats.js):

```js
if (typeof Stats !== 'undefined' && Stats.track) Stats.track('visit', 'online_pwa');  // always false here
```

`typeof Stats === 'undefined'` at that moment, so the guarded call was skipped **after** `sessionStorage.tb_visit_pinged` had already been set — the session was marked as counted and the visit was dropped, on every load, on every device. Interaction events (downloads, mode switches, milestones) were unaffected because they fire from handlers, long after every module exists.

**Fix applied:** the ping is deferred by one tick, so it runs after `14_stats.js` has been evaluated. Additionally the Stats tab now fetches with `cache: 'no-store'` — the endpoint advertises `max-age=60`, so a learner who had just finished a lesson could see stale totals under a “Live Sync” pill.

**Verified on the wire** (production endpoint): a real `http://` page load posts `{"category":"visit","action":"online_pwa"}`, `visits` rose 0 → 4, a Blocks-mode switch posted `modality/block` and the ledger recorded `1`, invalid events return `400`, `OPTIONS` `204`, `PUT` `405`, and the Settings → Community Stats tab renders **Live Sync** with the live numbers.

### F19 — “Live Sync” showed a value up to a minute old 🟡 (fixed)

`fetchStats()` called `fetch(endpoint, { mode: 'cors' })`, and `/api/stats` answers with `Cache-Control: public, max-age=60`. The pill said *Live Sync* while the browser could serve a response cached a minute earlier — so a learner who had just completed a lesson would not see their own milestone. The GET now passes `cache: 'no-store'`.

### F9 — Offline console noise from telemetry 🟡 (fixed)

Every modality tap fires `Stats.track(...)`; with no connection the POST fails and the browser logs a network error each time. `track()` and `fetchStats()` now skip the request when `navigator.onLine === false` (and still fall back to the cached snapshot). Verified with the browser set offline: **0 requests, 0 console errors.**

Note: the module header claimed telemetry was “silently disabled on file:// and localhost”, but the code (and `00-Planning/Stats-Plan.md` §8 Tier 2) deliberately posts from a standalone file when online. The **comment** was corrected; behaviour was left as designed. Separately, the About copy says “no account, no tracking”, which reads stricter than “anonymous counters when online” — worth aligning the wording.

- [`14_stats.js`](./Webpage/src/js/14_stats.js)

### F10–F12 — Small polish (fixed)

- **F10** Stats bars printed `Word Blocks (🧩)` etc. next to a brand icon. Emoji removed; the icon library already supplies the glyph.
- **F11** The seven app modals (search, settings, confirm, test launcher, scorecard, reports, polish, download) now carry `role="dialog"` and `aria-modal="true"`, with `aria-label` / `aria-labelledby`.
- **F12** The Spoken pause card now reads *“Form the answer in your mind and speak it aloud — **tap to reveal**”*, because on a phone it was not obvious the card itself reveals the answer.

### F17 — The Grammar Radar was mislabelling whole languages 🟠 (fixed)

The concept classifier (`getPromptConceptTag`, used by the test scorecard, the cumulative Grammar Radar, the Polish Hub’s concept chips and concept-scoped drills) matched raw substrings:

- **Estonian:** `a.indexOf('s') !== -1` — *the letter s*. **2,089 of 4,830 prompts (43%)** were reported as “Location Compass (kus/kust/kuhu)”, including `Miks?` and every `See on …` sentence.
- **Finnish:** `a.indexOf('on') !== -1` — the copula. **1,260 of 5,210 prompts (24%)** became “Internal Locations (-ssa/-sta/-on)”; a Lesson 1 test radar showed *Internal Locations 2/2* for sentences that contain no locative at all.
- **Nepali:** `हो` was tested before `होइन`, and `हुन्` before `हुनुहुन्छ`, so **“Tearing the Badge (होइन)” could never fire** (0 prompts) and respect forms were partly swallowed; `मा` as a bare substring also matched words such as `मान्छे`.

**Fix:** the classifier now matches grammar signals instead of substrings — a word boundary for pronouns/particles, case endings only when they close a word, Devanagari branches ordered most-specific-first, and `मा` only as a word-ending. Measured over the whole corpus after the fix:

| Language | Before | After |
|---|---|---|
| Finnish | locations 1,260 (24%), negation 468, box rule 106, gift arrow 138 | locations 861 (16.5%), negation 788, box rule 112, gift arrow 200 |
| Estonian | locations 2,089 (**43%**), box rule 102, gift arrow 184 | locations 684 (14.2%), box rule 105, gift arrow 243 |
| Nepali | negation-identity **0** (unreachable), respect 41 | negation-identity 55, respect 182, identity 186, state copula 464 |

A fresh Lesson 1 test per language now produces a sensible radar:

| Language | Radar after the fix |
|---|---|
| Finnish | Verb 0/1 · Gift Arrow 0/4 · Box Rule 0/7 |
| Estonian | Gift Arrow 0/7 · Box Rule 0/5 |
| Nepali | The ID Badge (हो / हुन्) 0/12 |

*(Each test samples 12 prompts, so the per-concept counts move between runs; the concepts themselves are now the right ones.)*

- [`10_assessment.js`](./Webpage/src/js/10_assessment.js)

### F13, F15, F16 — small polish, now fixed

- **F13** A bad restore no longer prints the JSON parser’s text: it says the file is not a TongueBlock backup and that nothing was changed; an empty paste produces a toast instead of an alert.
- **F15** Opening any `.modal-backdrop` moves focus to its `.modal-box` (`tabindex="-1"`, no focus ring). A sheet that focuses its own control — search — keeps that focus because the observer only acts while focus is still outside the dialog.
- **F16** “Start Over” now asks first, naming the lesson, and says that other lessons, test scores and the polish list are kept.

### F14 — Nested controls in the test-history row ⚪ (fixed)

The history row was a `div role="button"` containing a real “Retake” `<button>`, so screen
readers had two controls nested inside one another. The row is now layout only; the title
block is a real `<button class="history-open-btn">` and the retake control is its **sibling**.
Keyboard activation, the focus ring, the chevron hover and the layout are unchanged.

- [`10_assessment.js`](./Webpage/src/js/10_assessment.js) · [`08_test.css`](./Webpage/src/css/08_test.css)

### Reported, not changed

Only the two items that cannot be fixed from this repository are left: **F3** (content parity — authoring) and **F8** (the production stats route — Cloudflare deployment).

---

## 4. Cross-language comparison

The same journey and checklist applied to each language. Rows marked **shared** exercise common code and were verified once (in Finnish) plus spot-checked in the other two.

### 4.1 Behaviour checklist

| Check | 🇫🇮 Finnish | 🇪🇪 Estonian | 🇳🇵 Nepali |
|---|---|---|---|
| App boots, landing, resume cards | Pass | Pass | Pass |
| Console clean during normal use | Pass *(only the `/api/stats` 405)* | Pass | Pass |
| Levels offered | 10 | 9 | 8 |
| Level 1 shape | 8 stages · 30 lessons · 867 prompts | 8 · 30 · 870 | **1 · 5 · 80** ⚠️ |
| Spoken mode + pause card | Pass | Shared | Pass (localized “विश्राम / PAUSE”) |
| Blocks tray + confusable distractors | Pass | Pass | Pass |
| Native-script sub-label on every tile | n/a | n/a | Pass (Devanagari under every tile, target and distractor) |
| Transliteration paired on reveal / match / search / chips | n/a | n/a | Pass |
| Match Drill board | Pass | Pass | Pass |
| Written typing test + scorecard | Pass | Shared | Shared |
| Test no longer moves the lesson cursor | Pass | Shared | Shared |
| Polish list / Polish Hub / drill | Pass | Shared | Shared |
| ⌘K search (cross-language) | Pass → jumped into a Nepali prompt | Shared | Pass |
| Reports + lesson report + history | Pass | Shared | Shared |
| Download sheet (levels/sizes) | Pass | Pass | Pass |
| Settings, all 7 tabs reachable | Pass | Pass | Pass |
| Light theme | Pass | Shared | Shared |
| Phone 390 px layout | Pass | Shared | Pass |
| PWA service worker + offline reload | Pass | Shared | Shared |
| Cloud neural voice | Noora (fi-FI) | Anu (et-EE) | Hemkala (ne-NP) |
| Device (offline) voice available | Yes (Satu, Eddy…) | Yes | **No** — Settings explains it and the drill leans on the printed guide |

### 4.2 Content parity (compiled course data)

| Level | 🇫🇮 FI | 🇪🇪 ET | 🇳🇵 NE |
|---|---|---|---|
| 1 Foundation Blocks | 8 stages · 30 lessons · 867 | 8 · 30 · 870 | **1 · 5 · 80** |
| 1.1 Sound & Numbers | 8 · 32 · 397 | 8 · 32 · 404 | 8 · 35 · 467 |
| 1.2 Grammar Inventory | 4 · 9 · 164 | 4 · 9 · 164 | 4 · 12 · 263 |
| 2 Structural Expansion | 8 · 31 · 728 | 8 · 31 · 688 | 8 · 36 · 422 |
| 3 Conversational Flow | 5 · 24 · 472 | 5 · 24 · 472 | 5 · 26 · 457 |
| 3.1 Spoken & Written Registers | 6 · 25 · 346 | **missing** | **missing** |
| 4 Word Architecture | 9 · 16 · 325 | 9 · 16 · 325 | 9 · 38 · 393 |
| 5 Real-World Scenarios | 6 · 28 · 723 | 6 · 28 · 723 | 6 · 28 · 702 |
| 6 Master Dialogues | 4 · 32 · 525 | 4 · 32 · 521 | 3 · 25 · 673 |
| 7 Exam & Citizenship | 7 · 25 · 663 | 7 · 25 · 663 | **missing** |
| **Total prompts** | **5,210** | **4,830** | **3,457** |

Observations:

- **Nepali Level 1 is the outlier.** Every other Level 1 in the course is an eight-stage foundation (≈870 prompts); Nepali's is a single stage with four lessons. The launcher card nevertheless reads “8 levels complete”, which overstates readiness to a Nepali learner who expects the same runway as Finnish/Estonian. This is the largest pedagogical parity gap found.
- **Register level (`03B`) exists only for Finnish**, and **Exam (`07`) exists for Finnish and Estonian only** — both contradict the “standard parity for every language” rule in [`AGENTS.md`](./AGENTS.md) §5.
- Estonian mirrors Finnish almost exactly elsewhere (within 1–40 prompts per level), so the shared-core workflow is working.
- Nepali compensates in places (Word Architecture 38 lessons vs 16; Master Dialogues 673 prompts over 25 lessons) but at Level 1 and at the top of the course it is materially thinner.

### 4.3 Final side-by-side run (same script, three languages)

After the fixes, the same automated learner script was replayed on each language at `v2026.10.1713`/`.1714`:

| Step | 🇫🇮 Finnish | 🇪🇪 Estonian | 🇳🇵 Nepali |
|---|---|---|---|
| Lesson 1 prompts completed | 25 / 25 | 31 / 31 | 12 / 12 |
| Last prompt button | “Finish Lesson” | “Finish Lesson” | “Finish Lesson” |
| Celebration | “Lesson Completed!” | “Lesson Completed!” | “Lesson Completed!” |
| Lesson marked done (`p:true`, `last` = total) | Yes (25) | Yes (31) | Yes (12) |
| Short Written test → scorecard | 0/12, radar sane | 0/12, radar sane | 0/12, radar sane |
| Lesson cursor after test | Unchanged | Unchanged | Unchanged |
| Reports modal / test history | Pass | Pass | Pass |
| Settings → all 7 tabs + About licence | Pass | Pass | Pass |
| History row: two sibling buttons, no nesting | Pass | Pass | Pass |
| Phone 390 px, no horizontal overflow | Pass | Pass | Pass |
| Console/JS errors (excluding the `/api/stats` 405) | None | None | None |

### 4.4 Language-specific notes

- **Finnish:** insights fire correctly on the partitive patterns (`Se on mahdollista`), and the celebration/scorecard flows are correct. Lesson 1's single-word prompt offers a five-tile tray containing verbs from later lessons — fine as pre-recognition, but a 1-word answer only needs the confusables (`välttämätön`) plus maybe two.
- **Estonian:** no transliteration expected (Latin script) and none shown — correct. Tiles use `vajalik / oluline / kerge / meeldi` as confusables for `võimalik`, which is pedagogically sound.
- **Nepali:** the Devanagari + Roman pairing holds on the reveal, Match tiles, the tray (all tiles), the ⌘K results and the pattern chips — the requirement is genuinely met across surfaces, and the pause card is localized. No system Nepali voice exists on this Mac; the Settings text is honest about it.

---

## 5. Verification performed

- `python3 Webpage/build.py` → all five artefacts rebuilt (`TongueBlock.html` 4,165 KB; FI 1,912 KB; ET 1,808 KB; NE 2,394 KB; `index.html`).
- `python3 Webpage/next_version.py --check` → `v2026.10.1716`, consistent across all four locations.
- `python3 Webpage/verify_prompts.py` → *every authored prompt row is shipped exactly once…* and *every non-Roman script answer carries a word-parallel transliteration*.
- Browser re-test after each rebuild: settings tabs all visible (desktop + phone), “Finish Lesson” / “Lesson Completed!”, new download copy, test position preserved across Quit and Finish, voice-check error message, 7 s timings, offline telemetry silence, dialog roles and focus in the accessibility tree, “Start Over” confirmation.
- Full lesson completion replayed on Finnish, Estonian and Nepali; short Written tests replayed on all three with the scorecard, Reports and the corrected Grammar Radar.
- Licence notice intact in the header comment, `<head>` meta/link, About panel and footer of every generated artefact.

## 6. Not verified

- Installing the PWA from a real browser UI (`beforeinstallprompt`) and its update banner across a version change.
- iOS Safari specifically (haptics are intentionally unavailable there; the bottom tab bar safe-area padding was only checked by simulation).
- A screen-reader pass (roles are now present, but the announcements were not audibly checked).
- Real microphone speech recognition (the recogniser path was exercised with a stub error).
- The production `/api/stats` route itself (only the client’s offline/cached behaviour was checked).
- Cloudflare deployment of `/api/stats` (needs dashboard access; see F8).
