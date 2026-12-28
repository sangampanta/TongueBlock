# 05 — Drill Engines and Modalities

TongueBlock exposes five interaction modalities. Four are drills; `mix` is a rotation strategy.

| Modality | Brand icon (`00_icons.js`) | Engine | Available in |
|---|---|---|---|
| `spoken` | `spoken` (mic) | [`06_player.js`](../Webpage/src/js/06_player.js) | Learn Mode, Assessment, Polish |
| `block` | `block` (brick) | [`08_block.js`](../Webpage/src/js/08_block.js) | Learn Mode, Assessment (default), Polish |
| `written` | `written` (pencil) | [`10_assessment.js`](../Webpage/src/js/10_assessment.js) | Learn Mode, Assessment, Mix rotation |
| `match` | `match` (arrow pair) | [`11_match.js`](../Webpage/src/js/11_match.js) | Learn Mode, Assessment, Polish |
| `mix` | `shuffle` | `10_assessment.js` | Assessment only (rotates `block` → `spoken` → `written`) |

**Availability:** Learn Mode offers Spoken, Blocks, Written and Match. `mix` is a test/practice rotation
that excludes Match because its board spans several prompts. Course passes are labelled **checkpoints**, not
external certification. Spoken recall is explicitly self-assessed; mixed results identify the spoken component.


## Learn-mode drills

| Shortcut | Action |
|---|---|
| <kbd>Space</kbd> | Hands-free: Play/Pause (including resume); manual practice: reveal answer → next prompt |
| <kbd>→</kbd> / <kbd>Enter</kbd> | Next prompt · <kbd>←</kbd> previous |
| <kbd>R</kbd> | Pronounce the answer · <kbd>S</kbd> slow pronunciation |
| <kbd>L</kbd> | Cycle mode `Spoken → Blocks → Match → Written` · <kbd>M</kbd> jump straight to Match |
| <kbd>H</kbd> | Hands-free autoplay · <kbd>O</kbd> loop lesson · <kbd>P</kbd> Polish filter · <kbd>T</kbd> coach toggle |
| <kbd>1</kbd> / <kbd>2</kbd> | Rate "Felt Natural" / "Hesitated" |
| <kbd>V</kbd> | Voice & accent settings · <kbd>⌘K</kbd> / <kbd>/</kbd> search · <kbd>?</kbd> shortcuts · <kbd>Esc</kbd> close |

**Phones are a first-class input device.** No shortcut above is the *only* way to do something — each has an
on-screen control or chip — so a learner with no keyboard loses capability, never function:

| Gesture | Action |
|---|---|
| Swipe <kbd>←</kbd> | Reveal the answer (step 1), then Next prompt |
| Swipe <kbd>→</kbd> | Previous prompt |
| Pull down at the top of a **completed** lesson | Restart the lesson from Prompt 1 |
| Drag the blocks | Reorder the assembled tiles in Blocks mode (pointer events, distinct from the card swipes above) |

Gestures are targeted at `#drillCard`: a touch that starts outside the card, or inside `.player-toolbar`,
`.toolbar-actions`, `.header-actions`, `.table-wrap`, `.chips`, `.block-zone` or an
`input`/`select`/`textarea`, is ignored; a horizontal swipe needs `|Δx| > 60` and `|Δx| > 1.5·|Δy|`, the
pull-down needs `Δy > 85` with `scrollY ≤ 10`. Swipe navigation is switched off **entirely** in `match`
mode (Learn or Test) so a tile tap is never misread as paging (`09_shortcuts.js`).

Discoverability: the Settings → **Shortcuts** tab lists both tables, and the drill toolbar's ⋯ menu carries
a **Shortcuts & Gestures** entry (`#toolbarShortcutsBtn`, chip priority 9 → it rides the overflow menu
rather than the row) that opens that tab in one tap.

### Spoken

The pure building-block loop: read the English cue → think during the pause → construct aloud → reveal →
hear native pronunciation → self-rate. Ratings feed the hesitation list that Polish Mode and the confidence
stats consume. Hands-free autoplay (see [`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md))
automates the same cycle in three cadences.

### Blocks

Learners assemble the target sentence from shuffled word blocks. State lives in
`blockState = { tray, pool, trayRevealed, key }`; `blockState.key` is the cache key for the current prompt's
shuffle, so the pool only regenerates when the prompt changes. `state.blockThinkFirst` controls whether the
learner must attempt the build before the answer can be revealed.

Tiles animate into the tray with a spring snap (`tileSnapIn`). Each tile also draws a hard bottom bevel
(`--tile-bevel`, themed per palette) so it reads as a physical block above its shadow, and an empty tray shows
faint dashed "mortar slot" guides (`aria-hidden`) where the next word docks. Incorrect assemblies trigger a
horizontal tray error shake (`tray-mismatch`) with its own voice, `Sfx.play('block_shake')`, rather than the
generic miss tone; a snap, a lift and a return each have their own voice, and the snap climbs with the tray
length. Every tray change is also announced to screen readers through `announceDrill()` ("Word added. N of M
words in the sentence.", "Word removed…", "Tray cleared.", "Sentence complete.", and a retry prompt on a
mismatch) — concise counts, never the whole tray.
Learners can reorder assembled tiles directly within
the tray via desktop HTML5 drag & drop or horizontal touch swipe gestures on mobile (`checkBlockAssembly()`).

**Tile words keep their spelling.** Tray and distractor words go through `tileWord()` in `01_constants.js`, which
strips punctuation only at a word's edges (`?`, `¿`, `…`, quotes, the danda), so a tile never telegraphs a sentence
position, while in-word apostrophes and hyphens stay: `don't`, `I'm`, `linja-auto`, `1918-ci`. Before
`v2026.12.0801` the cleaner removed them anywhere, printing `dont` / `Im` / `linjaauto` tiles in every English course.

Distractors are not random noise — they come from [`07_distractors.js`](../Webpage/src/js/07_distractors.js):

```js
var CONFUSABLE_CLUSTERS = { fi: [ … ], et: [ … ], ne: [ … ], es: [ … ], en: [ … ] };   // keyed by language id
getBlockDistractors(targetWords, currentDayIdx)                  // prefers confusable siblings, avoids same-day leakage
```

Clusters hold verb-person conjugations, case endings, pronouns, and confusable opposite pairs, so a wrong
tile is a *plausible* wrong tile. This is what makes Blocks genuinely diagnostic rather than a spelling game.

**A tray in a non-Latin script allows no unpaired tile.** Such a language plays the tray in its Romanised
tier, and every tile — target and distractor alike — prints the native word as a sub-label so the learner
sees what `baschhu` looks like written. Because the label is a *native* spelling, a distractor can only carry
one if the course has paired it: `addCandidate()` therefore skips any candidate `nativeForRoman()` cannot
resolve when the language has a Roman tier, since a single unlabelled tile in the pool would mark itself as
the odd one out. The target words are unaffected — their pairing comes from the prompt's own `ans`/`trans`
(see `.agent/02-curriculum-model.md`). Resolution is content-driven — a cluster word becomes usable the moment
the course pairs it, so the share rises with authoring, never with a code change. When the rule shipped
(2026-10-23) **119 of the 136** hand-written Nepali cluster words resolved; the other 17 (`bechnu`, `jaannu`,
the teens `baraa`/`pandraa`/`soraa` …) were skipped rather than labelled, which is invisible by design.
Measured effect on pool size at that date: **3.99** tiles average against Finnish's 4.00 — re-count with
`nativeForRoman()` before quoting a fresher figure.

### Match

Adaptive board-based pairing of English thoughts with target-language building blocks.

| Behaviour | Detail |
|---|---|
| Board sizing | `getBoardChunkSize(total, idx)`: 5 pairs, or 6 when exactly 6 remain (never a trailing singleton), or the remainder if fewer than 5 |
| Shuffling | Independent Fisher-Yates per side (`shuffleArray`), so left/right orders are uncorrelated |
| Selection | Tap-to-select state machine over `selectedLeftId` / `selectedRightId` |
| Correct pair | Green state + `.match-connected` glowing feedback delay (320ms) + success tone + native pronunciation, and the Teacher Insight strip updates |
| Wrong pair | Red horizontal shake (`matchShake`) + error tone; retry allowed |
| Twin cards | Two board prompts can share an answer (`He is here.` / `She is here.` → `ऊ यहाँ छ।`) or a cue. `resolveTwinCards()` swaps the identities of cards whose cleaned text is identical, so pairing with either twin is correct; only a genuinely different card counts as a mis-click (`v2026.12.0801`) |
| Board clear | The completion card (stats + "Next Board") renders **above** the Teacher Insight strip inside the board zone, then `scrollIntoView({block:'center'})` fires after the 320ms render if the card would otherwise sit below the fold — on a phone the cleared 5–8 pair grid always pushes the action off-screen. Controlled by `prefers-reduced-motion`. Then the board advances by its size |
| Scoring | First-attempt accuracy (`perPromptMistakes[idx] === 0`) and clearance speed tracking (`statTime`) |
| Screen readers | On a pair the live region announces the matched target (with its reading) and how many pairs are left, or "Board cleared."; a wrong pair announces "Not a match. Try again." Focus never moves off the tile the learner selected |

In Assessment, the whole board is scored **once** on clearance via `recordMatchResult()` and guarded by
`matchState.batchRecorded` so a partially completed board can also be flushed without double-recording.
Mis-clicked prompts are auto-tagged into the learner's Polish list through `markHesitatedInLesson()`.

## Assessment engine

`10_assessment.js` owns tests, scoring, reports, and Polish Mode.

| Test type | Sampling function | Scope |
|---|---|---|
| `lesson` | `sampleLessonTestPrompts(d, scope, hesitatedIndices, dayIdx)` | one lesson (or its hesitated prompts) |
| `stage` | `sampleStageTestPrompts(lv, stageModule, scope)` | one module of the current level |
| `level` | `sampleLevelTestPrompts(lv, scope)` | the whole level |
| `polish` | `startPolishDrillSession(items)` | the polish list (optionally one concept) |
| `recap` | `startRecapSession(langId)` over `recapBuildPlan()` | the union of every unresolved miss in *Re-study a past test*, one course at a time (≤ 40 prompts); a two-phase study-pass → gate-test session |

`scope` is `short` or `full`. The launcher offers five modalities: **`block` (default)**, `spoken`, `written`,
`match`, `mix`. `assignModalities()` stamps `_assignedModality` per prompt — fixed for a single-modality test,
round-robin for `mix` — and attaches a concept tag via `getPromptConceptTag(ans, en, lang)`.

### English contraction equivalence (written + spoken check)

For an **English-target** prompt, `evaluatePromptMatch()` and the Spoken "Test With Voice" check accept a
contracted and a full form as the same answer (`doesn't` ≡ `does not`, `I'm` ≡ `I am`, `you'd asked` ≡
`you had asked`), via `englishContractionEquivalent()` in `01_constants.js`. Expansion happens **before**
`cleanTestString()` strips apostrophes (otherwise `we're` → `were`, `we'll` → `well`); ambiguous `'s` / `'d`
expand to every reading. `promptAllowsContractionTolerance(p)` switches it **off** in the `register` level
and for any register-tagged cue (`(puhekieli)`, `(kirjakeel)`, `(spoken)` …), where contracted-vs-full *is*
the answer. Non-English targets are untouched. Guarded by a `tests/journey.test.cjs` scenario.

### The written answer field focuses itself (mobile keyboard)

`renderWrittenZone()` in [`10_assessment.js`](../Webpage/src/js/10_assessment.js) is the app's only typing
surface, shared by Assessment and the Learn-mode `written` step. Phone browsers raise the on-screen keyboard
only when `focus()` runs **in the same task as the user gesture** that caused the render, so the field is
focused **synchronously** rather than from a timer:

- The renderer only *records* the intent (`requestWrittenAutofocus`), because it runs **before**
  [`06_player.js`](../Webpage/src/js/06_player.js) attaches its card to `#player` — focusing a detached node
  does nothing. `renderPlayer()` ends with `flushWrittenAutofocus()`, still inside the click that caused the
  render, by which point the field is connected.
- A document-level `pointerdown`/`touchstart`/`mousedown`/`keydown` listener timestamps the last gesture;
  `recentUserGesture()` (700 ms) gates the focus so a prompt that appears **on its own** — hands-free
  playback, a spoken countdown advancing a `mix` test — never pulls focus or a keyboard over the lesson.
- `preventScroll: true` keeps the focus from fighting the saved-scroll restore, and the answered state keeps
  its existing deferred focus on the advance button (no keyboard is involved there, and that button does not
  exist yet when the renderer returns).

### How a spoken or written answer is judged

Typed and spoken answers go through **one normaliser**, `cleanTestString()`, declared in
[`01_constants.js`](../Webpage/src/js/01_constants.js) so every module shares it — it moved out of
`10_assessment.js`, which is why the written check and both mic surfaces cannot drift. It lowercases, strips
punctuation — `. , ! ? : ; « » curly and straight quotes, brackets, dashes, underscores, slashes, backslashes
the backtick, the ellipsis `…` and Spanish `¿` / `¡` (so they are as optional as `?`) — collapses whitespace runs and trims.

| Input | Rule |
|---|---|
| Written | `evaluateWrittenMatch()`: equality of the cleaned strings, against the whole cell **or any ` / ` alternative of it** (`answerAlternatives()`: `vettä` passes for `vesi / vettä`); an empty answer never matches. A near miss is not accepted — the correction card highlights the offending words instead, via `renderTypoDiff()` |
| Spoken (Learn-mode voice check **and** Spoken test) | `spokenMatchesAnswer()`: `cleanSpoken === cleanAlt \|\| cleanSpoken.indexOf(cleanAlt) !== -1` for the cell or any ` / ` alternative — the target must appear **inside** what was heard. Both surfaces also apply the English contraction equivalence |

⚠️ Containment is **one-way on purpose**. The earlier `cleanAns.indexOf(cleanSpoken) !== -1` (target
*contains* what was heard) marked a learner correct for half a sentence — "Se on mahdollista." accepted after
only "Se on" — and, paired with reading just `e.results[0][0]`, treated a truncated transcript as a complete
utterance. Both were removed in the microphone fix; keep the containment one-way and let the recogniser
deliver the whole transcript (facade contract:
[`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md#speech-recognition-the-microphone)).

A spoken match also **releases the microphone immediately** — `SpeechRec.stop()` runs before the feedback UI is
written, so the iOS recording indicator goes out when the answer is accepted rather than whenever the engine
happens to end the session. On the Spoken test the same rule feeds `activeTest._lastSpoken`, which the end
handler uses to tell "heard something, no match" from "heard nothing at all" (`Sound.error()` fires on the
countdown expiry, not on the miss).

### The Polish list is one list, fed by five paths

`state.hesitated[lang|level|day]` holds **prompt indices** and stays the membership list every existing reader
uses; `state.polishMeta["lang|level|day|promptIdx"]` is a sidecar holding `{ misses, lastMissed, modality,
flagged, box, due, lastReviewed }`. A record exists only while its prompt is in the list. The shared
Leitner schedule, successful-recall entry, same-day advancement guard and legacy due behavior are specified in
[`04-web-app-runtime.md`](./04-web-app-runtime.md#spaced-review-leitner).

Five paths write membership. Assessment samplers stamp `_dayIdx` + `_promptIdx`; manual practice uses its
current lesson/prompt coordinates directly. Cross-level reviews also carry the source language/level.

| Path | Where | Records |
|---|---|---|
| Lesson test miss | `recordAndAdvanceTestPrompt()` | `missed` + modality |
| Stage / level test miss | same | `missed` + modality |
| Match drill miss | `11_match.js` board completion | `missed`, modality `match` |
| Manual hesitation | <kbd>2</kbd> / `ratePracticePrompt()` in `08_block.js` | explicit hesitation, flag and box-1 reschedule |
| Explicit successful recall | <kbd>1</kbd> / `ratePracticePrompt()` | first schedule, or shared Leitner advancement; no inferred confidence |

**Polish Mode has exactly one entry point and three exits** since the duplicate sidebar toggle was removed:
enter with the toolbar **Polish** chip or <kbd>P</kbd> (`togglePolishMode()` in `08_block.js`, which refuses an
empty list with a toast), and leave from the Polish banner's **Exit Review** / **Clear All**, by toggling the chip
again, or by reaching the end of the pass (`finishPolishReview()`), which never ticks the lesson complete — the
progress guard is described once in [`04-web-app-runtime.md`](./04-web-app-runtime.md#resume-pointer-one-per-language). The Plan header's `N to polish` badge opens the separate **Polish Hub** modal
(`openPolishModal()`) — it is not another toggle.

### The Polish Hub

One builder, `buildPolishHub(host)`, renders the whole view into either of two homes: the **Lesson Report
tab** in the Reports modal (`#lessonReportHub`) and the standalone **Polish Hub modal** (`#polishHubMount`,
opened from the sidebar `N to polish` badge). Two homes, one implementation, so they cannot drift.

The hub shows four things:

1. **A scope selector** (`polishScope`) with a count on every chip, so narrowing never silently hides work:
   - `all` — every course the learner is studying;
   - `stage` — the open language + level, lessons **up to and including the current one**, so the list grows
     as the learner advances: lesson 1 → lessons 1+2 → the whole stage at its last lesson;
   - `lesson` — only the lesson open right now.
2. **Concept filter chips** with counts, most-struggled concept first, driving what "Practice All" drills.
3. **Rows grouped by course · level** — grouped *before* rendering, because "most-struggled first" interleaves
   courses and emitting a header on each key change printed the same course twice. Each row carries a concept
   chip, a reason chip and a **schedule chip** (`Due today`, `Due in N days`, box number), plus **Go to Lesson**,
   **Remove**, and (for a test row) **Re-drill**.
4. **Two drills** — **Practice All (N)** keeps the whole-list drill, while **Review Due (N)** appears only when
   something is due and drills exactly the due set (`polishDueItems()`). Both play the UI tap voice and launch
   through `startPolishDrillSession()`; the count line above them reads "N due for review now · next review …"
   instead of implying everything should be mastered at once. Home shows the same due set in **Daily Smart
   Review**.

`polishTestMissesSection()` adds **"Re-study a past test"**: every finished test that recorded misses gets its
own row with date, modality, score and a **Re-study (N)** button that drills exactly that test's prompts. This
is what makes a lesson test and a stage test each re-studiable on its own, and it is backed by
`missed[].dayIdx` / `missed[].promptIdx`, stored in `testHistory` for precisely this purpose. Entries written
before those fields existed are resolved by matching the recorded answer text against the level, and a test
whose entries cannot be resolved is skipped rather than offered as a dead button. A miss cleared by a combined
re-study gate test keeps its place in the audit row but carries `resolved: true` + `resolvedAt`, which
`polishItemsFromTest()` filters out — so the row keeps its score, date and missed list while its Re-study button
disappears once nothing unresolved is left. The loop that clears them is
[Combined re-study session (`recap`)](#combined-re-study-session-recap).

The scorecard's **Polish Missed (N)** button uses the same builder (`polishItemsFromTest(summary)`), so it
drills the rows printed above it rather than the global list.

Every count of outstanding work is derived from the polish list under the current scope — including the
sidebar `N to polish` badge, which is recomputed on a scope change so the badge and the list always agree
(invariant 15).

### Combined re-study session (`recap`)

The **Study all misses** action at the top of *Re-study a past test* turns the whole list into one
study-then-verify loop. A single course's misses are offered as one button — **Study all misses (N)** when only
one course holds misses, otherwise **Study `<Language>` (N)** per course — each labelled with its unresolved
prompt count. Only the newest 12 unresolved rows are the source window (`RECAP_SECTION_ROWS`); the running
unresolved-miss total behind the buttons is derived from `polishItemsFromTest()`, never from summing historical
`missed` lengths.

- **One plan, de-duplicated.** `recapBuildPlan()` collects `polishItemsFromTest()` for every row and keys by
  `langId|levelId|dayIdx|promptIdx`, so a prompt missed in five tests is one study item and the button's count is
  prompts rather than the sum of row counts. Items are ordered by course order, then level, lesson and prompt.
- **One course per session.** A drill session is bound to a single course (the same language/voice constraint
  that makes `startPolishDrillSession()` collapse to `dominantCourseOf()`), so the plan is grouped by course and
  one group starts at a time; nothing is silently dropped, and the wrap-up hands off to what remains.
- **Study pass — the normal player cadence, unscored.** `startRecapSession()` stamps each collected prompt with
  `_langId`/`_levelId`/`_dayIdx`/`_promptIdx`, moves the cursor to the first prompt's own coordinates (restoring
  the pre-session cursor on exit), and drives the existing hands-free engine with `maxReps = 1` over
  `activeTest.prompts`. The reveal bubble and pause strip are the ordinary ones; `renderRecapStudyZone()` adds
  **Pause / Resume study flow**, **Skip to gate test** and **End session**, and after the reveal
  `renderRecapStudyFooter()` adds **Previous** / **Next prompt**. Nothing is scored, and **nothing is marked
  done**: `runAutoPlayStep()` skips the lesson-progress write while `activeTest.type === 'recap'` and
  `recapPhase === 'study'`. Each studied prompt still credits the daily practice counter like any hands-free
  advance, and `recapEnterComplete()` saves that credit for the final prompt when the pass ends.
- **Study complete → spoken offer with an explicit Skip.** At the end of the pass `recapOnStudyComplete()` calls
  `recapEnterComplete()`, which plays the bowl, speaks *"Study pass complete. Test these N prompts now, or
  skip."*, calls `resetDrillState()` (invariant 1, so a stale Block tray or Match board can never survive into
  the gate test), and renders **Start gate test (N)**, **Study again** and **Skip — back to Lesson Report**. Skip
  exits to the Lesson Report with nothing scored or cleared.
- **Gate test — the standard spoken assessment.** `recapStartGate()` reuses the ordinary spoken assessment over
  the same prompts and order (`recapPhase = 'gate'`, title *Re-study Gate Test (N prompts)*). A prompt is cleared
  **only when answered correctly here**: `recordAndAdvanceTestPrompt()` calls `resolveRecapMisses()`, which sets
  `resolved: true` + `resolvedAt` on every matching historical `missed[]` entry — by coordinates first,
  answer-text fallback for pre-coordinate rows — and increments the session's cleared count.
- **Two ledgers, one truth each.** The `resolved` marker is the history ledger: the row keeps its score, date
  and missed list untouched (an audit record), and `polishItemsFromTest()` filters resolved entries so the prompt
  leaves *Re-study a past test*. The polish list is the scheduling ledger: a gate success also advances the
  existing Leitner box through `advancePolishReview()`, but only when that prompt is still in the queue, and it
  leaves the queue at box 5 exactly as in any review drill. Studying alone never clears or reschedules anything,
  and quit tells the truth per phase — leaving the study pass clears nothing, while quitting a gate test keeps
  the prompts already answered correctly.
- **Bounded sessions.** `RECAP_MAX_PROMPTS` (40) caps one session, and the remainder is stated rather than
  truncated silently: the combined block prints *One session studies up to 40 prompts; anything beyond that
  follows after the gate test.*, and the `activeTest.recapNote` line *Studying N of M — X to follow* is shown as
  the study-pass hint, on the study-complete card and in the scorecard's sub-line.
- **Presentation and exclusion.** The test banner names the phase — **Re-study Session** during the study pass,
  **Re-study Test** in the gate test, with **End Session** / **Quit Test** — the scorecard reads **Re-study
  Complete** with the blue→green `recap` badge, accuracy and *N cleared from your Re-study list*, and its
  primary action starts the next unresolved course (or **Back to Lesson Report**). `historyTypeLabel()` labels
  the stored row **Re-study test**, and a stored scorecard's audit missed list tags a cleared entry **Cleared in
  re-study** — the *Open Polish List* fallback hides once no unresolved entry is left, so an all-cleared test
  offers no dead list. Gate-test rows are practice, not assessment: they are visible in Reports
  history and feed the activity heatmap and grammar radar, but they are excluded from *Tests Completed* / *Avg.
  Accuracy* (only `lesson`/`stage`/`level` count), never write certification, never fire the community
  `test_certified` counter, and are excluded from *Re-study a past test* itself — their misses are already
  carried by the original assessment rows. `recapExitToReports()` is the single **quit/skip** exit: it stops the
  cadence, restores the pre-session cursor, persists it and lands on the Lesson Report; a gate test that runs to
  the end exits through `finishTestSession()` and its scorecard instead.

## Quick Sprint (Home → Sprint Launcher)

A sprint is a **~3-minute warm-up, not a test**, and it deliberately draws only on material the
learner has already reached. The pool is derived from real progress in `sprintSeenEntries()` /
`sprintLessonSeenEnd()` (`10_assessment.js`):

| Lesson state | Prompts offered to a sprint |
|---|---|
| Completed (`done[].p`) | every prompt of the lesson |
| Partially studied | prompts 0…furthest reached — `max(done[].last, positions[])` |
| Spaced-review item | included even if its lesson is only partially reached (it was encountered) |
| Never opened | **nothing** |

A learner who has only finished Level 1 · Lesson 1 can therefore never be asked
`What time is it?` from an unstarted Level 1.1 / Sound & Numbers lesson. The old sampler filled the
last six of ten slots from the entire course, which is exactly what produced that prompt; the fill
is now capped by the reached pool and the session simply gets shorter rather than padded with
unlearned material. `SPRINT_MIN_PROMPTS` (4) is the floor: below it the Home card stays visible but
locked and explains the rule instead of opening the launcher.

**Entry point — the Sprint Launcher** (`#sprintLauncherModal`, opened by the Home card):

1. **Language** — only courses that hold reached prompts; defaults to the most recently studied one.
2. **Scope** — *All my progress* (default), *This stage*, *This lesson*, each with a live count for
   the selected language. The anchor is the learner's own resume lesson (`sprintAnchorFor()`).
3. **Mode** — *Mix* (default; rotates Spoken → Blocks → Written), or a single modality. Match is not
   offered because one board covers several prompts at once (the same reason assessment `mix`
   excludes it).
4. **Availability** — states the exact session size (`10 prompts you have already reached · about
   3 min`) before the Start button commits.

`buildSprintItems()` fills the session in this order, deduplicated and fresh-first (prompts used by
the previous sprint in the same page session are avoided when the pool allows):

| Share | Bucket |
|---|---|
| up to 3 | spaced-review prompts (highest-value retrieval) |
| up to 4 | the anchor lesson's reached prompts |
| up to 3 | other reached prompts in the anchor stage |
| up to 3 | earlier reached stages/levels (whole-progress scope only) |
| fill | any remaining reached prompts, to the 10-prompt cap |

**Sprint ≠ Test.** The assessment lifecycle is reused for scoring, history, miss recording and
activity logging, but the presentation is sprint-specific: no pass badge or “Certified Mastery”,
no certification write, and the community `test_certified` counter ignores sprint/polish sessions.
The scorecard says **Sprint Complete** (accuracy · duration · mode · source breakdown), the primary
action is **Another Sprint** (same configuration, fresh draw), and the history row is labelled
**Sprint · MODE**, not “Short Test”. Reports' *Tests Completed* and *Avg. Accuracy* count graded
tests only (`lesson`/`stage`/`level`); sprint and Polish rows remain visible in history and still
feed the activity heatmap and grammar radar as practice.

`activeTest.restoreCursor` restores the pre-sprint lesson on Finish **and** Quit. `lastSprintPromptKeys`
and `sprintLauncherConfig` are session-only on purpose — no profile schema change, nothing to migrate.

## Runtime error signals

The four legacy `Sound` methods are part of the engine contract, not decoration: `Sound.error()` is invoked
on wrong answers, failed written checks, and spoken countdown expiry, and a missing `Sound.error` previously
aborted `recordAndAdvanceTestPrompt` mid-flight, silently stalling test sessions. Any refactor of the sound
engine must therefore preserve the full `click` / `correct` / `error` / `bowl` surface.

They are no longer where the sound is made. `01_constants.js` declares the four as **silent stubs** and
`13_sfx.js` reassigns them to named voices (`ui_tap_primary`, `drill_correct`, `drill_incorrect`,
`drill_milestone`), which is why every pre-existing call site kept working untouched. Engine internals, the
named-voice table and the rules for adding a voice live in
[`04-web-app-runtime.md`](./04-web-app-runtime.md#interface-sound-engine-13_sfxjs) — do not restate them here.

---

_Verified: 2026-12-08 (`v2026.12.0801`) — `tileWord()` edge-only tile cleaning, Match twin-card resolution, ` / ` answer alternatives and `…`/`¿`/`¡` normalisation; `journey.test.cjs` 122/122. Earlier: 2026-11-13 (`v2026.11.1302`) — Unified test/review outcome helper (`applyTestPromptOutcome`) and clamped exit cursor (`restoreTestExitCursor`) verified across all modalities._
