# 08 — Invariants and Traps

The failure modes that cost real debugging time. Each invariant is written as *rule → what breaks → how to check*.

## Hard invariants

| # | Invariant | If violated | Check |
|---|---|---|---|
| 1 | Clear drill state **only** through `resetDrillState()` | Raw `blockState.key = null` leaves `matchState` populated → tiles and tray bleed between prompts and across modes | `grep -rn "blockState.key = null" Webpage/src` should return nothing |
| 2 | Prompt tables must be exactly 3 columns, with `english` in header 0 and `pronunciation` in header 2 | The table **silently** becomes a reference table: it still renders, but generates zero drills. No error is raised. | See the recipe below |
| 3 | `00_icons.js` stays first and `12_app.js` stays last **of the boot chain** in `src/js/`, with `01_constants.js` second | `ICONS` is referenced by every renderer, so it must exist first; boot runs before helper/player definitions otherwise → blank app. `13_sfx.js`, `14_stats.js` and `15_milestone.js` are post-boot addenda; they must not be called during synchronous boot | `ls Webpage/src/js` |
| 4 | Numeric prefixes define CSS/JS load and concatenation order | Renaming a module changes execution order, not just its label | same as above |
| 5 | Bump `APP_VERSION` in all four places together, in the strict `vYYYY.MM.DDNN` format (system date + that date's build number); Cloudflare Pages must reassemble with `--no-bump` | Service worker keeps a stale `CACHE_NAME` and serves the old app indefinitely; an off-scheme version breaks release history; a Pages-side bump makes deployed and local artifacts disagree | `python3 Webpage/next_version.py --check`; verify all generated targets and test `CF_PAGES=1 python3 Webpage/build.py --no-bump` |
| 6 | `Sound` must keep `click`, `correct`, `error`, `bowl` as **callable** members | `Sound.error()` is called inside test recording; a missing method throws mid-transaction and stalls the test session. The four are declared as silent stubs in `01_constants.js` and reassigned to named voices in `13_sfx.js` — the *sound* may live in either file, but the **method** must exist even when `13_sfx.js` never runs | `grep -c "click:\|correct:\|error:\|bowl:" Webpage/src/js/01_constants.js` (expect 4) and `grep -c "Sound\\.\(click\|correct\|error\|bowl\) =" Webpage/src/js/13_sfx.js` (expect 4) |
| 7 | Never hand-edit the five generated HTML artifacts | The edit vanishes on the next build and the source of truth diverges | generated files appear in `git diff` only after a build |
| 8 | `src/template.html` must keep `__COURSE_DATA__`, `/* __INLINE_CSS__ */`, `/* __INLINE_JS__ */`, `__ICON_{32,180,256}__`, `<!-- __DOWNLOAD_CARDS__ -->` | `build.py` asserts on the data and download-cards markers and throws; the others fail silently, producing an app with no styling or no logic | `grep -c "__COURSE_DATA__\|__INLINE_CSS__\|__INLINE_JS__" Webpage/src/template.html` |
| 9 | Renaming a `localStorage` **key**, or a field/value stored inside the profile, needs a migration shim — and the shim must cover **both** the boot load and the backup-restore path | Every existing learner silently loses that progress, or the retired name reappears in the UI: `polishMeta[*].modality` and `testHistory[*].modality` are rendered uppercased in Reports, so a stale value shows the old word in the product | `grep -n "langdaily" Webpage/src/js/01_constants.js` (key rename) and `grep -n "migrateLegacyDrillNames" Webpage/src/js/03_state.js Webpage/src/js/04_navigation.js` (field/value rename — `03_state.js` translates on load, `04_navigation.js` translates a restored backup); `grep -n "migrateCourseIds" Webpage/src/js/03_state.js Webpage/src/js/04_navigation.js` (course-ID rename `fi`→`en-fi` …, 2026-12-08: every `lang|…` key, `lang`, resume pointers and test history; `nativeLang` and `selectedVoices` are language codes and stay — regression scenario *Course-ID rename* in `tests/journey.test.cjs`) |
| 10 | Never `git push` without explicit user instruction | A push auto-deploys to Cloudflare Pages | AGENTS.md Cardinal Rule 1 |
| 11 | Every change gets a [`../log.md`](../log.md) entry | Release history becomes unreconstructable | AGENTS.md Cardinal Rule 3 |
| 12 | A new language needs **five** registrations | Partially supported language: content loads but speech, distractors, or the TTS fallback misbehave | Checklist below |
| 13 | Every brand icon must carry an explicit size — `width="1em" height="1em"` on the SVG (baked into `ICONS` `_attrs`) plus the baseline `svg { width: 1em; height: 1em; vertical-align: -0.125em; flex-shrink: 0 }` rule in `01_theme.css` | A `viewBox`-only `<svg>` defaults to `width/height: 100%` and stretches to fill its container (giant icons); as a direct flex child it can instead be squashed to a few pixels | recipe 5 below |
| 14 | Boot **and restore** must not persist state before the saved prompt index reaches `P` | `save()` writes `positions[dk()] = P.i`, so a save that runs while `P` is still holding the *previous* cursor **overwrites the active lesson's stored position** — the learner is returned to prompt 1 on every launch, and "Continue Where You Left Off" can never advance. Two places were bitten: (a) the sound boot-up, where `Sound.setEnabled(!state.sfxMuted, true)` hydrated the mute preference by calling `save()` before `12_app.js` restored `P`; boot now uses `Sound.restore(state.sfxMuted)`, which adopts the preference without persisting, and only a real user toggle may call `setEnabled()`. (b) `applyRestore()`, which wrote the freshly restored profile and then saved with the pre-restore cursor, so the active language came back at prompt 1 while every other language kept its restored position; it now syncs `P` from the restored `positions[dk()]` (clamped) and calls `resetDrillState()` before persisting, mirroring the reset-all path. Any helper that replaces `state` wholesale must do the same | `grep -n "setEnabled(" Webpage/src/js/12_app.js` should return nothing — the only legitimate caller is the user-facing `Sound.toggle()` |
| 15 | Every prompt sampler stamps `_dayIdx` + `_promptIdx`, and "outstanding problems" counts read the polish list (under the active scope), never `testHistory[].missed` | A missing stamp makes the miss recorder skip **silently** — the test scores the miss but the prompt never reaches the polish list, so the hub stays empty while a button promises a count. Summing historical `missed` entries instead of the list keeps the number inflated forever, because mastering a prompt in a drill clears the list but cannot clear the past | `grep -c "_dayIdx" Webpage/src/js/10_assessment.js` (every sampler) and `grep -n "h.missed" Webpage/src/js/10_assessment.js` should show no counting use. The sidebar `N to polish` badge follows the same rule — it previously totalled the whole level while the hub showed 2, and now mirrors the scoped list |
| 16 | The microphone is released **only** through `SpeechRec.stop()`, and only while the session is live (`start()` is not a self-toggle — callers guard on `isListening()`) | `stop()` alone leaves iOS Safari's recording indicator lit and a torn-down session can still fire `onresult`/`onend` into a view that has already re-rendered, writing a previous answer into the current question. `stopRec()` in `02_audio.js` does the three steps together: `abort()` **then** `stop()`, detach all four handlers, null the instance | recipe 6 |
| 17 | **A new profile preference is six edits, not one.** Add it to the `state` defaults, `load()`, `sanitizeProfileMaps()`, the `save()` whitelist, `buildBackupPayload()` and `applyRestore()` — and to the mutable `LANG_SCOPED_MAPS`/`forgetLanguage()` sweep if it is language-scoped | A field present in only some paths is silently lost: it resets on reload, vanishes from an exported backup, or — worse — a forged backup value reaches the UI unvalidated. `dailyGoal`, `graceDays`, `focusMode`, `readingComfort`, `loopScope`, `autoPlaySec` and `thinkTime` each walk all six paths; `sanitizeProfileMaps()` bounds the numeric/enum/boolean types on **both** boot and restore (and clamps `autoPlaySec` to the slider's 1.5–6.0 s range — it was type-checked only, so a hand-edited profile could store any number) | `grep -n "dailyGoal\|graceDays\|focusMode\|readingComfort\|loopScope\|thinkTime" Webpage/src/js/03_state.js Webpage/src/js/04_navigation.js` — each field must appear in save, load, sanitize, backup and restore |
| 18 | **Combined re-study keeps two ledgers.** A gate-test success resolves the historical miss (`missed[].resolved = true` + `resolvedAt` ms) **and** advances the existing Leitner box; the history row keeps its score, date and missed list — it is never re-scored. Only a literal `true` resolves: a legacy entry has no field and stays unresolved. Both markers must survive `sanitizeRestoredHistory()` on **boot AND restore** | Rewriting/re-scoring the audit row destroys the test record, while dropping `resolved` in the sanitizer re-opens every cleared prompt on the next reload or restore; a looser truth test (`m.resolved` truthy, a string) would silently hide prompts the learner has not yet recalled | `grep -n "resolved" Webpage/src/js/10_assessment.js Webpage/src/js/04_navigation.js` — the writer is `recordAndAdvanceTestPrompt()`'s recap branch → `resolveRecapMisses()`; the only `=== true` test is `polishItemsFromTest()`'s filter, and `recapSectionRows()` consumes that already-filtered list rather than re-testing the field; `sanitizeRestoredHistory()` preserves both fields with no default. Round-trip a seeded profile (cleared prompts stay cleared after reload **and** backup restore) in the E2E harness |
| 19 | **Discovery metadata names every shipped course.** `SITE_TITLE` (`build.py`) and the `src/template.html` `<head>` — title, description, Open Graph / Twitter, JSON-LD `alternateName` + `inLanguage`, and the `<noscript>` fallback — plus `Webpage/manifest.json` must all describe the same course set. `inLanguage` lists every language the app **speaks**, i.e. the union of `LANGUAGES[].from` and `LANGUAGES[].to` (`az-en` contributes `az` even though no course teaches *into* Azerbaijani) | The app is correct and the site lies: search results, share cards and the install prompt advertise a course that no longer exists, or omit one that does — and nothing catches it, because the metadata is neither compiled nor counted by the prompt or insight audits. The `<noscript>` block is the only course text a non-JS crawler ever sees, so a stale one is invisible to every learner who runs JavaScript | recipe 13 |

### New-language registration checklist

`Languages/<Name>/language.json` + the course's `course.json` (discovered by `build.py`; this also generates its download card and its `verify_prompts.py` target) · `build.py` → `LEVELS` (only if the level set differs — a **Register** level such as `03B_Register` is language-specific, so it *is* a level-set difference) · `src/js/02_audio.js` →
`NEURAL_VOICES` **and `GREETINGS`** (the one-word voice sample the Settings controls play) · `src/js/07_distractors.js` → `CONFUSABLE_CLUSTERS` · `functions/api/tts.js` →
`DEFAULT_VOICES` (and optionally `VOICE_ALIASES`).

**Beyond those five** — the surfaces Nepali's implementation surfaced, each a *silent* wrong default when skipped:

| Surface | What it needs | What breaks without it |
|---|---|---|
| `src/js/02_audio.js` → `LANG_SPEECH` | a row with the locale and the name fragments a system voice may carry | `rec.lang` and the native fallback get `en-US`; a non-Latin script is then read aloud by an English voice |
| `src/js/02_audio.js` → `VOICE_HINTS` | a row naming the language's best device voices (`top` / `natural` name fragments) | the voice pickers sort and badge by **another** language's names, or none at all: the settings panel falls back to name order and the "recommended" voice is never marked |
| `src/js/07_distractors.js` → `SEMANTIC_CROSS_PAIRS` | the second table, and a `langKey` that resolves | the language silently inherits **Finnish** distractor tiles |
| `src/js/05_coach.js` | a **target** language needs an insight branch (`coachKey === '<code>'` in `coachTriggerInsight()`); a new **pair into an existing target** needs no code — its explanations go in the overlay's `coach.json` ([`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md#triggers-by-target-explanations-by-overlay-any-to-any)) | a course into English or from English shows the generic English line; a cross pair (e.g. `az-et`) shows no insight at all |
| `src/js/10_assessment.js` | a `getPromptConceptTag()` branch (+ `ACCENT_KEYS` when the language has characters a learner cannot type) | every prompt is tagged `verb_persons` in Reports; the written ribbon offers the wrong characters |
| `src/template.html` + `src/js/04_navigation.js` | search placeholder and About copy (the standalone download card and its handler are generated from `course.json` `download`) | the copy contradicts the app |
| `src/template.html` `<head>` + `<noscript>`, `Webpage/manifest.json` | the new course named in `description`, `og:description`, `twitter:description`, the JSON-LD `description` and the `<noscript>` prose, and its code added to JSON-LD `inLanguage` | the app ships a course the site never mentions: search results, share cards and the install prompt still advertise the old set (invariant 19, After-Work Step 3) |
| `verify_language_refs.py` → `LANG_ALIASES` / `PLACES` / `_THIRD_LANG` | the language-name aliases it is authored with (English and native), a realia row when its prompts name that country's own cities, and its English name in `_THIRD_LANG` if it is also used as a third-language grammar comparison elsewhere | the cross-language scan silently skips the language and the prompt/answer realia check cannot fire, so cross-references and copied prompts ship unguarded (recipe 12) |
| Non-Latin scripts only | the `[romanisation]` answer convention ([`02-curriculum-model.md`](./02-curriculum-model.md)), `promptRomanWords()` pairing, and the Tier-2 renders **on every surface that prints a target phrase** — player reveal, tray tiles, match tiles, written target and diff, search result, *Today's building blocks*, *Key patterns today* chips, Calm Review + reusable frame, scorecard misses, Polish list (the table is in [`04-web-app-runtime.md`](./04-web-app-runtime.md#tier-2-transliteration-surfaces), the rule is AGENTS.md §2.15) | the language loads but no learner can read, type or assemble it — and any surface missed shows an unreadable script alone |

Only the first five are *registration*; the rest are the parity work Cardinal Rule 4 requires. `01_constants.js`
is deliberately absent from the per-language list: `langOf()` and `langName()` read `state.lang` and
`COURSE.languages`, so a Latin-script language needs no edit there at all.

## Traps

| Trap | Why it bites |
|---|---|
| **Cross-language content transfer** | TongueBlock's two layers invite copying between languages, and copying the wrong thing is silent: a shared lesson skeleton and shared **English prompts** are correct, but target-language text, grammar mapping and phonetics must be authored per language. Finnish consonant gradation is Estonian grade shift; Finnish possessive suffixes have no Estonian counterpart; a spoken register (*puhekieli*) never transfers to another language's (*kõnekeel*). Register topics also hide inside standard modules — e.g. spoken numerals (`yks`, `kaks`, `kakskyt`) belong to the register layer, not the numbers lesson. Rule: AGENTS.md §5; layer mapping: [`02-curriculum-model.md`](./02-curriculum-model.md#content-layers-standard-core-vs-register). |
| **Documentation drift** | Prose that names a file, path, or constant rots the moment code moves. The Oct 2026 audit found `03_insights.js` (a module that never existed), `CONFUSABLE_CLUSTERS` attributed to the wrong file, and an entire curriculum level missing from the hierarchy table — all while the code was correct. Mitigation: one home per fact (see [`README.md`](./README.md)). |
| **`.agent/` vs `.agents/`** | `.agent/` is this documentation folder and nothing reads it automatically. `.agents/` (plural) is a real **skills** discovery path; do not nest `skills/` inside `.agent/` and expect it to load. Discovery happens because `AGENTS.md` links here, nothing more. |
| **Silent prompt-table fallback** | Invariant 2 produces no warning. A lesson can look complete and be undrilled. Always confirm the build's `prompts` count moved — or better, run `python3 Webpage/verify_prompts.py` (recipe 3), which compares every authored row against every shipped artifact. |
| **Removing a local that later code still reads** | Generalising a per-language boolean is the classic way to break a surface silently: the Nepali pass replaced `var isEt = (langCode === 'et')` in `renderSettingsAudioTab()` with data-driven calls, but six later lines still read `isEt`. Every open of **Settings → Audio & Voice** threw `ReferenceError` *before* `openSettings()` could unhide the sheet, so the whole Settings hub was dead — with no build error, no audit failure, and nothing in the console unless a human opened it. The same pass renamed the local `langName` to `langLabel` and left one `'No native ' + langName + …`, which stringified the **function** (a silent wrong label, no throw). Rules: after deleting or renaming a local, grep the same function for its old name; treat any bare use of a name that is also a global helper as suspect (`grep -n "langName" src/js \| grep -v "langName("`); and when a modal or handler looks dead, check the console for a `ReferenceError` thrown by its *renderer* rather than its opener — `openSettings`, `showSettingsTab` and `renderSettingsAudioTab` run in that order, so a throw in the last one leaves the first looking broken. |
| **A non-Roman script rendered alone** | The devanagari tier is the *answer*, so it is the obvious thing to print and the reading is the easy thing to forget: the first Nepali pass shipped *Today's building blocks* and *Key patterns today* as script-only, which is unreadable to anyone who has not yet learned the script. Every surface that prints a target phrase must print `prompts[].trans` with it (AGENTS.md §2.15), and the pairing must go through `translitOf()` / `promptTranslit()` rather than a raw `p.trans` test — a non-word-parallel pair then draws nothing instead of a wrong reading. Adding a surface means adding it to the table in [`04-web-app-runtime.md`](./04-web-app-runtime.md#tier-2-transliteration-surfaces) in the same change. |
| **A native sub-label that marks the answer** | The 🧩 Blocks tray plays a non-Latin language in its Roman tier, and pairing the two tiers on the tiles looked harmless — the Roman tile carried the Devanagari word underneath so the script was still met. But only the *target* words could be labelled at first (a distractor had no authored native form, and inventing one would teach a wrong pairing), and that asymmetry is a tell: 3 of 7 tiles had two lines, so a learner solved the tray by picking the two-line tiles. **Before labelling a subset of competing choices, ask whether the label itself distinguishes the right answer.** The fix is *neither* extreme — not "label nothing" and not "guess a spelling": every tile is labelled, and `addCandidate()` refuses a distractor the course cannot pair, so the pool can never contain the one unlabelled tile. The pairing comes from a course-wide index over the same `ans`/`trans` pairs (`nativeForRoman()`), which resolves 11,080 of 11,080 Nepali distractor tiles today at a measured cost of 0.01 tiles per pool. A related half-fix to avoid: keying that index on the exact Roman spelling only — the hand-written cluster tables say `kathmaadaun` where the course says `kaatmaadaun`, so the index is keyed twice, exact and `romanNorm()`. |
| **A derived value patched instead of recomputed** | `state.lastActive` is a summary of `state.lastActiveByLang` (the newest entry), so any code that *deletes* a map entry leaves it lying unless the summary is rebuilt — and a stale summary is not inert: it drives the restore validation, the reports date and (via `resumeTargetForLang()`) the Home cards, so a still-`lastActive` course can keep offering a card for a language whose progress has just been deleted. The rule: **the derived field has exactly one writer**, `syncLastActive()`, shared by `setLastActive()` and by `forgetLanguage()` (the Settings ▸ Progress & Backup removal). Never assign `state.lastActive` directly, and when you add a new language-scoped store, add it to `LANG_SCOPED_MAPS` — `forgetLanguage()` and the settings list's membership test (`langTouched()`) both read that one list, which is what keeps a row from outliving the data it describes. |
| **Finder/Drive junk inside `.git`** | Finder writes `.DS_Store` inside `.git/`, including under `refs/`; Git reads a file there as a ref and `git fsck` reports `badRefName`. Remove only `.DS_Store` files under `.git` before maintenance. **On this Drive-mounted workspace they come back within seconds, not minutes** — a single session deleted `.git/.DS_Store`, `.git/objects/.DS_Store`, `.git/logs/.DS_Store`, `.git/logs/refs/.DS_Store`, `.git/refs/.DS_Store` and `.git/refs/remotes/.DS_Store` three times, each set reappearing while the next command ran, so delete them as the **last** step (after `gc`, immediately before measuring or pushing) and expect to repeat it. `git gc --prune=now` repacks/prunes the local object store without rewriting branches. The measured sizes, the promisor-pack floor (a blobless partial clone makes Git exclude that pack from repacking, so `gc` and `repack -a -d` alike leave its unreachable objects in place) and the reflog-expiry trade-off live once in [`03-build-pipeline.md`](./03-build-pipeline.md#keeping-the-local-repo-small) — do not restate numbers here. Preserve `refs/agents/**` checkpoint refs when compacting; only the partial-clone `.git` swap in [`agent_instructions/GitPushMD.md`](./agent_instructions/GitPushMD.md) §4 drops them. |
| **Stale service-worker cache** | Learners see the old app after a deploy until the version bump invalidates `CACHE_NAME`. This is the most common "my fix didn't ship" report. |
| **iOS suspension quirks** | The audio keep-alive loop, the modal scroll-lock observer, and the standalone-PWA scroll-compositor workaround in `12_app.js` / `02_audio.js` look like dead code. Removing them reintroduces silent audio and frozen scrolling on iOS. **The carrier owns its own `Audio` element and is the only thing that keeps the WebContent process alive while the screen is locked**: WebKit keeps the process running only while an element is *playing audio* (element state `isPlaying() && hasAudio() && !muted() && volume()`, not samples), and audio restart while hidden is unreliable on iOS. Contract hardened in `v2026.10.2906`: one src assigned once (30 s silent WAV), attached to the document, unmuted at volume 1, `stopAll()` never touches it, `pause`/`ended`/`stalled`/`error` listeners plus a 3 s watchdog re-arm it, and only `stopKeepAlive()` pauses it. Claim `navigator.audioSession.type='playback'` at boot (bug 323022) and cycle ambient→playback via `TTS.rearmAudioSession()` to heal the WebKit wedge where a background tab renders audio nobody hears (bug 323104); silent WebAudio is **not** a substitute (WebKit interrupts it in background, bug 170299). The 2026-10-29 field report (iOS 26 installed PWA, playback dead mid-lesson, lock screen + Dynamic Island paused, instant resume on foreground) matches a session lapse/suspension while hidden — confirm with the hands-free diagnostics (recipe 10) before changing the mechanism again. See [`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md#playback-plumbing). |
| **Public TTS proxy** | The auth gate bypasses all of `/api/`, so `/api/tts` is open. The 500-character cap and voice-name regex are the only limits — do not remove them as "unnecessary validation". |
| **Empty level folder** | A level with no parseable content is omitted from `COURSE_DATA` entirely, so its sidebar entry disappears without any error. |
| **`mix` excludes `match`** | By design: `match` is a board, not a per-prompt step. "Fixing" the Mix rotation to include it breaks scoring, because one board covers many prompts. |
| **A new settings tab needs registering in `SETTINGS_TABS`** | `showSettingsTab()` validates its argument against the `SETTINGS_TABS` array in `04_navigation.js` and **silently rewrites an unknown name to `'audio'`**. Markup alone is not enough: add the `data-settings-tab` button *and* the `data-settings-panel` block *and* the array entry, or clicking the new tab opens the Audio panel with no error anywhere. |
| **An inline style on a modal box beats every stylesheet rule** | `#settingsModal .modal-box` carried `style="max-width: 620px"` in `template.html`, so a `max-width` written in `07_modals.css` did nothing until the inline value was removed. When a width/height rule "doesn't take", check the element's own `style=` attribute before suspecting specificity — an inline declaration outranks any selector short of `!important`. |
| **A prompt that travels into a test must carry its lesson coordinates** | The miss recorder in `recordAndAdvanceTestPrompt()` (and the Match equivalent) only marks a prompt when both `_dayIdx` and `_promptIdx` are present, and it fails **silently** when they are not — the score is still counted, only the polish entry is skipped. `sampleLessonTestPrompts()` set only `_lessonIdx`, so lesson-test misses never reached the polish list, and the Reports button (which counted test-history misses instead) promised *"Drill All Problem Bricks (7)"* while the hub it opened was empty. **Invariant 15**: every sampler must stamp `_dayIdx` + `_promptIdx`, and any count of outstanding problems must derive from the polish list itself, never from summing `testHistory[].missed` — a historical miss is permanent, an outstanding one is cleared by mastering it. Verify with `grep -n "_dayIdx" Webpage/src/js/10_assessment.js Webpage/src/js/11_match.js` should show a stamp in every sampler |
| **A deferred `focus()` cannot raise the phone keyboard** | Mobile browsers, iOS in particular, raise the on-screen keyboard only when `focus()` runs **in the same task as the user gesture** that caused it. A `setTimeout`/`requestAnimationFrame`/`await` between the tap and the focus silently loses that, so the field looks ready but nothing happens until the learner taps it. The written answer field was focused from a 100 ms `setTimeout` for exactly this reason and never opened the keyboard. Two rules: focus synchronously inside the gesture, and remember that a renderer may run **before** its card is attached, so the focus belongs at the end of `renderPlayer()` (`flushWrittenAutofocus()`), not inside the zone renderer. Gate it on `recentUserGesture()` so an automatic advance (hands-free, a spoken countdown) never steals focus. |
| **Writing `state.lastActive` directly** | It is a *derived* mirror of `state.lastActiveByLang`, recomputed by `setLastActive()` on every write. Assigning it by hand leaves the map stale, so the Home screen keeps offering the lesson the learner already left and the newest card never rises to the top. Always call `setLastActive(langId, entry)`; `adoptLastActive(la)` is the only other writer, and only for migration. |
| **`overflow-x: auto` silently enables vertical scrolling** | CSS will not let `overflow-y` stay `visible` beside a non-`visible` `overflow-x`, so it computes to `auto`. Any stray **1px** of vertical overflow then turns a horizontal scroller into a real vertical scroll container, which captures vertical swipes on a phone instead of letting the sheet scroll — visible as a jittering row. This bit `.settings-tabs`, where the active tab needed `margin-bottom: -1px` to reach the container's `border-bottom` with its 2px underline. Rule: set `overflow-y: hidden` (plus `flex-wrap: nowrap`) on every horizontal scroller, and keep the overlap *inside* the padding box — the settings strip now draws its rule as a `background-image` strip at `0 100%` instead of a `border-bottom`, so the underline still lands on it with no negative margin. Check a suspect with `scrollHeight - clientHeight` on the element. A horizontal strip must **also** keep its active item visible: `revealSettingsTab()` does this for the Settings tabs after the sheet is shown (a hidden element has no geometry, so measuring before `classList.remove('hidden')` measures zero and silently does nothing). |
| **A modal opened from the phone drawer lands underneath it** | The drawer is `position: fixed` at `z-index: 1000` with its `.sidebar-backdrop` at `999`, while `.modal-backdrop` sits at `900` — so a sheet opened while the Roadmap drawer is open is painted *below* it and its buttons are unclickable (tap "Begin Test" and the click lands on the drawer behind it). Every opener therefore calls `closeSidebar()` first: `openSearch()`, `openSettings()`, `openReportsModal()`. `openTestLauncher()` and `openPolishModal()` were the two that did not, since their entry points are the drawer's own `Take Test` rows and the Polish chip. Any new modal opener must close the drawer before it opens. The **mirror case** is the drill toolbar's ⋯ overflow menu: below 921px it is `position: fixed` at **`z-index: 1100`**, i.e. *above* every `900` backdrop, so a menu item that opens a sheet left the menu painted over the dialog — visible, and swallowing taps aimed at the dialog behind it. Every such item therefore calls `closeMoreMenu()` first: `Test Lesson`, `Reset Lesson` (a confirm dialog) and `Shortcuts & Gestures`. Rule of thumb for both rows: **an opener that is itself a fixed overlay must be dismissed before the modal it opens is shown.** |
| **A toolbar chip without `data-chip` gets displaced** | `fitToolbarChips()` re-sorts the row by re-appending every `[data-chip]` element into `.toolbar-actions`, so any child that has no priority (the phone's `.toolbar-search` chip, which must never be pushed into the `⋯` menu) silently ends up **before** the priority chips instead of beside the trigger — and, being invisible to the fit calculation, it also costs 44px of overflow on a narrow phone. Any always-visible toolbar control needs a re-append plus a width reservation inside `fits()`, which is what `fitToolbarChips()` now does for `.toolbar-search`. |
| **A single-language artifact lives one directory deeper** | The download sheet's URLs were written for the multi-language root page (`TongueBlock.html`, `standalone/<lang>.html`). Inside `standalone/TongueBlock_<Lang>.html` those same strings resolve to `standalone/TongueBlock.html` / `standalone/standalone/…` — one directory too deep — so every download from a phone offline copy either 404'd or (for the complete edition) fell back to exporting the one-language DOM under the complete-edition name. Resolve download targets from the artifact layout (`offlineDownloadUrl()` keys on `COURSE.languages.length`), never from a fixed relative string; a fallback must not relabel a single-language file as the complete edition. |
| **A test owns its controls** | An Active Assessment reuses the global cursor, but the keyboard chain and the touchend swipe handler only excluded *match* tests, so during any other test `H` started Hands-Free (speaking target answers and advancing without recording), `ArrowLeft` rewound a question without undoing its result, and swipe-left ran the lesson's `revealAnswer()`/`advancePrompt()` — a 12-question spoken test could finish as “11 of 11 correct”. Gate the whole lesson-only input half (navigation, modes, rating, polish, hands-free) on `activeTest` in **both** the keydown chain and the touch handler; only check/rate/next may act. |
| **One dialog language** | `quitTestSession()` used a native `confirm()`, the only OS-chrome prompt in the product; it also blocks the renderer while a sheet is on screen (a CDP client hangs until the dialog is handled). Use `showConfirm()` for every in-app question — it carries the theme, the focus trap and the sound contract, and keeps the dialog testable. |
| **A blank player after a restore is a catch that lies** | `applyRestore()` ran parse, apply, render and save inside one `try`, and the player indexed `prompts[P.i]` unguarded. A backup with a negative/out-of-range position crashed the render, the catch then alerted “not a backup, nothing was changed” — after the profile had already been replaced and saved. Clamp every restored index, split parse/validation from apply, and keep the “nothing was changed” promise literally true (a render failure after a successful apply must fall back Home, not claim the file was rejected). |
| **A partial utterance scored as a match** | The spoken rule was bidirectional: `cleanAns.indexOf(cleanSpoken) !== -1` accepted a *prefix* of the target, so "Se on mahdollista." was marked correct after only "Se on" — and because the recogniser read just `e.results[0][0]`, a long sentence often arrived as exactly such a prefix. Both halves are gone: the transcript now joins every `e.results` entry and only `cleanSpoken.indexOf(cleanAns) !== -1` may match (`05-drill-engines-and-modalities.md`). |
| **A boolean preference read with the wrong polarity** | `state.sfxMuted` is a *muted* flag, but `Sound.restore(state.sfxMuted)` was written as `enabled = (v !== false)` — the exact inverse — so every reload started muted for a learner whose preference said "sound on", and the next toggle wrote the same `false` back, which is why the choice never stuck. The label and `aria-pressed` followed the wrong flag too. When a stored key is negative (`…Muted`, `…Disabled`, `…Hidden`), invert it at the boundary and say so in the comment, or the truth table reads backwards twice. |

| **A helper in another closure is not in scope** | All modules share one app IIFE, but a helper declared *inside* a module's own IIFE is invisible outside it. `SpeechRec` called `langLocale()`, which lives inside the TTS closure, so every recognition session threw a `ReferenceError` that the facade's `catch` turned into the generic "microphone not available" text — the mic feature was effectively dead with no console trace. Rule: expose the fact through the module's public object (`TTS.localeFor()`), and log the caught error in the catch branch so a future API failure is visible. |
| **A review drill spans lessons, so `state.day` is not its coordinates** | A Polish/Sprint prompt carries `_dayIdx`, but `state.level`/`state.day` describe only the first sampled lesson. Keying a schedule write (or a hesitation removal) with the active cursor wrote a Leitner box onto the wrong lesson. Every sampler stamps `_langId`/`_levelId` and every polish write (`notePolishStruggle`, `markHesitatedInLesson`, `advancePolishReview`) accepts them. |
| **A live announcement is UI, and it must be debounced and paired** | Announcing every intermediate tray state queues a wall of text; `announceDrill()` debounces 60 ms and speaks counts, not trays. Any target phrase in an announcement must use `announceTargetText()` so a non-Latin script is never spoken alone (AGENTS §2.15), and the region must be `.sr-only` with `clip`, never `display:none`. |
| **A practice sprint must never sample the future** | A sprint is warm-up, not exposure: its pool may only contain prompts the learner has reached (completed lessons in full, partially studied lessons up to `max(done[].last, positions)`, plus prompts already in the spaced-review queue). The original fill-to-ten scanned **the entire course**, so a learner who had done Lesson 1 was asked `What time is it?` from an unstarted Level 1.1/Sound & Numbers lesson. The sampler now fills only from the reached pool and runs a shorter session instead of padding; `SPRINT_MIN_PROMPTS` gates the Home card. Any future "sprint-like" sampler must derive its pool the same way (`sprintSeenEntries()`), not from `COURSE_DATA` in bulk. |
| **A sprint is not a test (and `scope` is not a type)** | Sprint and Polish sessions reuse the assessment lifecycle but are practice: they must not say “Certified Mastery”, must not write certifications or the community `test_certified` counter, must be labelled **Sprint** / **Polish drill** in history (the renderer used to print every non-`full` row as “Short Test”), and must be excluded from Reports' *Tests Completed* / *Avg. Accuracy* (only `lesson`/`stage`/`level` rows count). Use one helper (`historyTypeLabel()` / `historyModalityLabel()`) for every history surface rather than re-deriving the label per call site. |
| **A sprint moves the cursor before it should** | `startSprintFromConfig()` samples prompts from many lessons and sets `state.level/day` to the first one. `restoreCursor` must be captured **before** that assignment, or Finish/Quit returns the learner to a random sprint lesson instead of the lesson they were in. |
| **A `file://` navigation's `transferSize` is not a network measurement** | Chromium reports the file's own size as `transferSize`; `window.TB.perf()` only reports `transferKb` over `http(s)`, so the Diagnostics panel never presents a local file as a transfer. |
| **A study pass must not write lesson progress** | The combined re-study study pass drives the hands-free engine over a custom `activeTest.prompts` list, but `runAutoPlayStep()`'s reveal and `handleAutoPlayComplete()` also serve ordinary lessons — without a guard, finishing the pass would mark the **first** lesson's prompts complete in `state.done` (and could count a `lesson_complete`), falsifying progress in a lesson the learner was not in. Both are gated on `activeTest.type === 'recap' && activeTest.recapPhase === 'study'`: the reveal skips the lesson-progress write (the `state.done` update and its `save()`) and completion hands off to `recapOnStudyComplete()`, while the normal cadence still credits daily practice activity. Any future change to that reveal or completion path must keep the guard. |

## Known open issues

This table separates resolved historical defects from outstanding curriculum tasks and deliberately deferred
product/refactor work. Its counts are dated snapshots; re-run the listed checks before relying on them for a
release decision.

| Issue | Impact | Status |
|---|---|---|
| ~~Quick Sprint sampled unstarted lessons and always used one modality~~ — the fill-to-ten pool was the whole course, so a learner who had only finished Lesson 1 was shown prompts from Level 1.1/Level 3/Level 7; it also had no language choice, and its “mixed prompts” copy was false. | Sprint exposed vocabulary and grammar the learner had never met, defeating its purpose as retrieval practice. | **Fixed 2026-10-23 (`v2026.10.2303`).** Progress-scoped pool (completed + reached prefix + due review), Sprint Launcher with language/scope/mode (Mix default), shorter sessions instead of padding, disabled-until-4 Home card, sprint-specific scorecard/history labels, and Reports test metrics restricted to graded tests. |
| ~~`save()` swallowed every write error, so a full/blocked localStorage silently stopped persisting progress~~ | A learner could lose a session's progress with no sign, and Settings claimed progress was saved. | **Fixed 2026-10-22 (`v2026.10.2217`).** `save()` records its outcome and returns a boolean; the first failure raises a warning toast and Settings ▸ Progress & Backup shows the failure reason, the serialized profile size, an optional quota estimate and a **Try saving again** retry. IndexedDB migration remains deferred until a measured need (Update-Ideas §1.2 first safe step). |
| ~~The speech-recognition facade could never start a session (`langLocale` out of scope)~~ | "Test With Voice" and the Spoken test's mic always fell into the unavailable/permission branch, undiagnosed. | **Fixed 2026-10-22 (`v2026.10.2217`).** The locale is exposed as `TTS.localeFor()`; the recovery branches now log a warning. Confirmed with a mocked recogniser: alignment feedback renders for a mismatched transcript. |
| ~~Three §2.15 surfaces still print Devanagari without a reading~~ — teacher-insight prose, lesson titles/stage names, ⌘K guide snippets. | A learner who cannot read the script hit an unreadable fragment inside English prose. | **Fixed 2026-10-19 (`v2026.10.1916`).** Lesson titles and stage names are annotated once at boot in `12_app.js` (`annotateCourseTitles()`), so the roadmap, stage pills, breadcrumbs, player title, celebration, Reports history and ⌘K results all carry them and the search index becomes searchable by the reading. Teacher-Insight `.grammar`/`.child` prose goes through `appendRomanText(…, state.lang, { bracket: true })`, and ⌘K guide snippets are annotated from the hit's own language. Words the course has never paired stay bare — the documented honest failure mode and a content task, not a renderer gap. |
| ~~**Nepali Level 1 is materially thinner than Finnish and Estonian Level 1** — one stage / 6 lessons / 90 prompts vs eight stages / 34 lessons / 867–871 prompts.~~ | A Nepali learner gets a shorter A1 runway than “8 levels complete” may imply. | **Fixed 2026-10-27 (`v2026.10.2702`).** Authored `Stage_02_Building_Blocks.md` through `Stage_08_Past_Tense_and_Review.md` in `Languages/Nepali/01_Foundation_Blocks/` from `Languages/Nepali/Sources.md` (8 stages, 31 lessons, 531 prompts), plus authored Estonian `03B_Register` (6 stages, 20 lessons, 358 prompts). |
| ~~**Interactive lessons below the 8-prompt minimum and oversized review/finale lessons** — current source audit found Finnish and Estonian ordinal lessons at 3 prompts each; Nepali sound/ordinal lessons at 7 and 6 prompts; four Nepali Level 2 introduction lessons at 6 prompts each.~~ | These authored lesson sizes conflict with AGENTS.md §4 and make some practice units too short or reviews too large. | **Fixed 2026-10-27 (`v2026.10.2702`).** Expanded all 9 thin lessons (`< 8` prompts) in `fi`, `et`, and `ne` to `>= 11` prompts, split all 4 mega-outlier lesson pairs (`> 50` prompts) in `fi` and `et` into balanced Part A / Part B lessons, and added 4-turn Q&A mini-conversation finales across all interactive lessons — at that build, 0 interactive lessons `< 8` prompts and 0 lessons `> 50` prompts across all 737 interactive lessons (the course has grown since; re-run recipe 8 rather than quoting that count). |
| **Finnish/Estonian prompt-pair parity residuals** — a same-index comparison across shared levels found 73 lesson pairs with different English-prompt multisets (389 Finnish-only and 356 Estonian-only rows); 15 of 53 same-named module pairs have different prompt totals. | Parallel lessons do not always present identical English cues, despite the parity rule. | **Open content audit, measured 2026-10-22** using compiled course data; classify language-specific appendix content separately before changing rows. |
| **Other curriculum review items** — a systemic phonetic-convention drift (Finnish `y` as `EW` vs `UH`/`EE`; `tänään` final `n`; long-vowel doubling; Estonian `õ`/`ö`) needs an owner decision before a corpus-wide edit; Nepali has four native-review items (possession-copula with counted plurals, `उनी` honorific, negative-stem nasal marks, phonetic stress position). | These affect linguistic accuracy and consistency rather than runtime correctness. | **Open content tasks**; verify against language-specific references and native-speaker review before editing. |
| **Update-Ideas roadmap items deliberately deferred (2026-10-22)** — lazy course-data hydration / persistent player shell / DOM-reuse (§1.1, §1.3), IndexedDB storage (§1.2 beyond failure visibility), grammatical colour cues and the morphology inspector (§2.2, §3.6, need authored word-level annotations), voice recording/shadowing (§3.3.1, needs one central mic facade and device testing), the constellation roadmap view (§2.4), and broader thumb-zone validation (§5.1). A dedicated responsive hands-free transport and keyboard/safe-area layout shipped in `v2026.11.0503`; real-device confirmation remains outstanding. **Pocket/screen-off Hands-Free (§3.4.3) has since shipped** — 2026-10-29 gave the carrier its own continuously-playing element and removed the "Screen Awake" banner indicator (`v2026.10.2902`), then hardened it with the 30 s attached carrier, re-arm watchdog, audio-session claim/re-cycle, voice-route fallback and phone-side diagnostics (`v2026.10.2906`) — so what remains is device confirmation on real iOS/Android hardware, not an implementation decision. | Each was judged to need device measurement, new authored content, or a product decision before it can be done safely; shipping a partial or guessed version would violate the no-hallucinated-data rules. | **Deferred on purpose, with the shipped first safe steps:** local boot/storage diagnostics (`window.TB.perf`, Settings ▸ About) make the hydration/perf decision measurable; persistence failures are observable; transcript alignment ships instead of recording; four themes and display preferences ship on the existing token contract. |
| `template.html` pastes **78 inline `<svg>` copies** of library glyphs instead of `data-icon` hydration, while 34 siblings already use the placeholder form (re-counted 2026-11-05; every copy now carries an explicit size, so the old “11 unsized” note no longer applies). | AGENTS §2.12 drift trap: the copies can diverge from `_defs` and the sizing safety net hides missing attributes. No visible break today (the runtime sweep finds no ballooned/squashed icon). | **Open refactor, flagged 2026-10-19.** Deferred as a dedicated mechanical pass with per-site size mapping. |
| **Concept-tag precision** in `10_assessment.js` `getPromptConceptTag()`: Estonian matches any word ending `-s`/`-st` (449/684 “Location Compass” prompts are suffix-only, e.g. *ostis*, *valmis*) and Finnish broad locative endings catch infinitives/adverbs (527/861 suffix-only). | Reports' Grammar Radar labels some prompts by suffix rather than meaning. | **Open follow-up, quantified 2026-10-19.** Needs a content-aware rule, not a wider regex. |
| `07_distractors.js` falls back to `langKey = 'fi'` for a language with no cluster/cross-pair table. | A future fourth language would silently offer Finnish distractor tiles. | **Latent — not reachable today** (the registration checklist in the next section already requires the tables). |
| Restoring a **partial** backup retains older merge behavior for legacy fields; absent `journeyProgress` and `practiceRatings` explicitly become empty maps. | App-exported backups always carry every field, so this is only reachable with a hand-made file. | **Documented behaviour, unchanged 2026-10-19** (the round-trip contract was verified, not redefined). |
| `Languages/{Finnish,Estonian}/03_Conversational_Flow/Stage_01_Everyday_Expressions.md` held a 51-row prompt block with **no header row and no `\|---\|` separator** (a Teacher Insight callout had been inserted inside the table, and the table resumed afterwards without its header). | **51 prompts per language (102 total) were never drilled** — they rendered as a static table inside the lesson guide only. | **Fixed 2026-10-14 in `v2026.10.1408`.** The standard 3-column header + separator were restored at the resume point: that lesson went from 5 → 56 prompts, the course total from 7,072 → 7,174, and no prompt row is now left uncompiled. Recipe 3 asserts the equality, so a recurrence fails loudly. |

## Learner journey registration and regression gate (2026-11-05)

In addition to the five engine/content registrations, a new language authors its own `JOURNEY_PLANS` entry in
`04_journey.js`: a complete-sentence demo, four real course examples for starting-point guidance, and an ordered
whole-lesson playlist with prerequisites preserved. Never inherit another language's examples. Route identity
changes follow the migration contract in `02-curriculum-model.md`. Run `node tests/journey.test.cjs` as the optional
local regression gate for entry, playlist completion/resume, profile round trips, review ratings, search and dialog
behavior. It is a DOM model, not a replacement for browser layout, screen-reader or real-device audio testing.

## Verification recipes

```bash
cd <repo root>

# 1. Compile and read the per-level health line (also the fastest syntax check)
python3 Webpage/build.py

# 2. Prove the rebuild changed nothing (run right after a doc-only edit)
git status --short

# 3. Prompt parity: every authored prompt row must reach all five shipped artifacts,
#    in its own lesson. Structural checks (missing |---| separator, prompt-like blocks
#    demoted to reference tables, 4+-column tables that can never drill) come with it.
python3 Webpage/verify_prompts.py                 # add --per-lesson / --json report.json
#    Expect zero missing, extra, malformed or mispaired prompts, and zero retired
#    `warmup`/`modelFirst` fields across the five targets. The reference-chart
#    inventory is informational. Current prompt totals live in 02-curriculum-model.md.

# 4. Dead documentation references (paths named in docs that no longer exist)
grep -rEno "Webpage/src/js/[0-9]{2}_[a-z_]+\.js|Webpage/src/css/[0-9]{2}_[a-z_]+\.css" .agent AGENTS.md | sort -u
```

Recipe 3 is the mechanical version of the AGENTS.md quality checklist and exits non-zero on any loss, so
it can gate a release. Recipe 4 is the check that the Oct 2026 audit was performed by hand.

```bash
# 5. Icon sizing contract (invariant 13): the attributes and the baseline CSS must both be present
grep -n 'width="1em" height="1em"' Webpage/src/js/00_icons.js
grep -n -A 4 '^    svg {' Webpage/src/css/01_theme.css
#    then, in the browser console, every icon should measure ≤ ~30px:
#    [...document.querySelectorAll('svg')].filter(s => { const r = s.getBoundingClientRect();
#      return s.offsetParent !== null && (r.width > 30 || (r.width > 0 && r.width < 6)); }).length === 0

# 6. Microphone contract (invariant 16): one facade, one release path, no direct recogniser use
grep -rn "new Speech()" Webpage/src/js                    # only 02_audio.js
grep -rn "SpeechRec\." Webpage/src/js                     # only start / isListening / isSupported / stop
grep -rn "SpeechRec.stop()" Webpage/src/js                # must cover resetDrillState (03_state),
                                                          # revealAnswer (08_block), finishTestSession and
                                                          # the spoken-test paths (10_assessment)

# 7. Licence notice (AGENTS.md Cardinal Rule 6): the notice has to survive into all thirteen artifacts,
#    and the header comment is the only copy that travels inside a file a learner downloads.
grep -c 'CC BY-NC-ND 4.0' Webpage/TongueBlock.html Webpage/index.html \
  Webpage/standalone/TongueBlock_*.html                                        # eleven files, each >= 4
head -12 Webpage/TongueBlock.html                        # the copyright / licence header comment
head -1 LICENSE && grep -c 'creativecommons.org' LICENSE # the verbatim code, unmodified
```

Recipe 7 is the mechanical half of Cardinal Rule 6 — removing the notice is a silent change, so it is
asserted rather than eyeballed.

```bash
# 8. No lesson too thin to drill (AGENTS.md §4). A lesson with a single prompt — or none — looks
#    perfectly healthy in the build and in recipe 3: the row compiles, it ships, it is simply
#    undrillable. That is why this is counted rather than eyeballed.
python3 - <<'EOF'
import importlib.util
spec = importlib.util.spec_from_file_location('b', 'Webpage/build.py')
b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
for lang in b.build()['languages']:
    for lv in lang['levels']:
        for d in lv['days']:
            n = len(d['prompts'])
            if n <= 1:
                print(f"{n} prompts  {lang['id']}  {lv['name']}  {d['title']}")
EOF
#    0-prompt lessons must be prose-only reading orientations (Introduction / Coverage Map);
#    interactive lessons need at least 8 prompts, except review/finale/challenge lessons (5–10).
#    Current below-threshold content is listed under Known open issues; this command reports it but
#    does not classify or automatically waive any lesson.
```

Recipe 8 is narrow on purpose. The defect it catches — **a lesson that drills once and ends** — was
reported by the owner twice in one session: first Stage 8's `Foundation Review`, then the two finale
lessons in Finnish and Estonian, which were single mega-prompts in both languages, plus Nepali's
`Foundation Review`, which had **no** prompts at all. Nothing in the build flags any of them, so the
count is the detector.

```bash
# 9. Local diagnostics + review schedule (the 2026-10-22 surfaces). Open the app, then in the console:
#    window.TB.version            → the running vYYYY.MM.DDNN
#    window.TB.perf()             → boot timing, course size, profile size (transferKb is null on file://)
#    window.TB.activity()         → { today, streak, goal, goalPct, totalPrompts, activeDays }
#    window.TB.review()           → review summary + one row per prompt { box, due, dueNow }
#    window.TB.storage()          → { ok, failures, lastError, bytes, attempted }
#    Settings ▸ About must print the same numbers and a Copy diagnostics button; Settings ▸ Practice
#    must show the daily goal + Streak Shield and Settings ▸ Progress & Backup the Storage Status row.
#    Then simulate a blocked write:  localStorage.setItem = () => { throw new DOMException('x','QuotaExceededError') };
#    change the daily goal → the warning toast and the failed-save row must appear; restore setItem and
#    press Try saving again → the row must return to "saving".
```
Recipe 9 is a support surface, not a performance claim: it exists so the deferred lazy-hydration/DOM-reuse
work (Update-Ideas §1.1/§1.3) can start from a real device measurement instead of an estimate.

```bash
# 10. Hands-free background-audio health (the one flow that cannot be eyeballed on the phone that shows
#     the bug). Start Hands-Free, lock the screen / send the app to the background, wait as long as the
#     symptom needs, then open the app again and read:
#     window.TB.audioHealth()   → carrier { armed, exists, paused, ended, loop, volume, readyState,
#                                  currentTime, rearmAttempts }, route ('idle'|'neural'|'device'),
#                                  networkTrouble, online, audioSession, cachedClips, plus
#                                  handsFree { active, phase, promptIdx, loop, hidden }.
#                                  (`window.TB` is the public console surface; there is no `window.TTS`.)
#     window.TB.audioLog()      → last 160 events: hf-heartbeat (20 s), hf-start/stop/complete/loop,
#                                  hf-suspend-gap, hf-stall-recover, carrier-start/rearmed/pause/
#                                  rearm-failed/watchdog, voice-route (reason: preference | fragment |
#                                  offline | network-fallback | online), voice-network-lost/restored,
#                                  page-hidden/page-visible, audio-session-rearm
#     window.TB.audioHealth().handsFree / `Settings ▸ About` show Hands-free / Voice route / Audio session /
#     Keep-alive carrier / Suspension gaps, and Copy diagnostics must append the audio/hands-free log.
#   Reading it: a large `hf-suspend-gap` `gapMs` = the page was suspended (the audio session lapsed);
#   a heartbeat with carrier "paused" = the element stopped; `"session":"ambient"` = the WebKit
#   category wedge (bug 323104); `voice-network-lost` = offline fallback, not a freeze.
```
Recipe 10 is the device-side observational half of the screen-off guarantee: every report of this failure
has come from a locked phone where no console exists, so the app records its own evidence and exposes it as
a copyable log instead of asking the learner to describe silence.

```bash
# 11. Teacher-Insight voicing: no English segment may carry a target fragment
python3 Webpage/verify_insights.py
#    Expected: "✓ no English-voiced segment retains a target-only letter or script run" plus
#    "✓ every fragment is voiced by the language it belongs to, and none is left as initials".
#    It mirrors expandVoiceSegments() + spokenFragment() (01_constants.js) in Python, so a drift
#    between the two fails here instead of shipping: an English part quoting "-ta", "ä" or
#    Devanagari would otherwise be read aloud with English phonetics — the defect reported on
#    2026-10-29. It also prints a PER-LANGUAGE table, because a fragment is only valid in its own
#    course: a Finnish "ä" voiced by the Estonian voice, Devanagari outside Nepali, or a 1–2 letter
#    fragment carrying invented punctuation (which would defeat playSinglePiece()'s device-voice
#    guard, whose exact shape is ^[letters]{1,2}$) are each a failure. It finally asserts that guard
#    still exists in 02_audio.js — without it the neural Finnish voice reads "ta" as the initials
#    "t, a" (measured 0.55 s against 0.11 s on a device voice). The ℹ block lists
#    English parts quoting a course word the splitter cannot detect (a word with no diacritic);
#    those need explicit backticks in 05_coach.js. Do not "fix" them by adding a dictionary
#    test: plain English words collide with Finnish ones (idea, example, just, see, last, need).
```
Recipe 11 exists because this class of defect is inaudible in review — the insight reads correctly on
screen and only the audio is wrong, and only for learners whose device actually has the target voice.

```bash
# 12. Cross-language reference audit (AGENTS.md §2.16): learner-facing content compares the
#     target language only with the learner's own (source) language, and a prompt's English place is the place its answer
#     names. Scans every compiled Stage_*.md (also catching a grammar contrast with a third
#     language, e.g. "Unlike Spanish, which …"), every coachKey insight branch in 05_coach.js
#     (including the lang: codes of its parts) and every prompt row whose English cell names a
#     known place against the place its answer names.
python3 Webpage/verify_language_refs.py     # add --json report.json
#    expected today: "✓ no cross-language references, third-language contrasts, foreign coach
#    samples or prompt/answer place mismatches", 181 Stage_*.md scanned, 3 coach branches,
#    253 place-bearing prompt rows.
```

Recipe 12 exists because this defect is invisible in review and makes no warning anywhere in the
product: an insight that contrasts the target language with another course language ("Unlike
Finnish, Estonian …") reads fluently and looks like extra value, while to a learner who studies
only that language it is noise at best — and a copied prompt can pair one country's city with
another's ("I live in Helsinki. → `Ma elan Tallinnas.`"). Its fourth check catches the same
mistake one level out: a grammatical contrast with a language that is not even a course
("Unlike Spanish, which …"), which is equally useless to most learners. The rule and its
allowed exceptions (Nepali's Sanskrit/Persian layers, foreign letters, loanwords) live in
AGENTS.md §2.16.

```bash
# 13. SEO / discovery metadata audit (invariant 19). The <head>, manifest and sitemap reach
#     crawlers and share cards verbatim; build.py only substitutes __CANONICAL_URL__ and the
#     sitemap <lastmod>, so everything else is hand-maintained and drifts silently.
python3 - <<'EOF'
import glob, importlib.util, json, re
spec = importlib.util.spec_from_file_location('b', 'Webpage/build.py')
b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
spoken = sorted({l['to'] for l in b.LANGUAGES} | {l['from'] for l in b.LANGUAGES})
html = open('Webpage/index.html', encoding='utf-8').read()
ld = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S).group(1))
man = json.load(open('Webpage/manifest.json', encoding='utf-8'))
print('languages the app speaks:', spoken)
print('JSON-LD inLanguage:     ', sorted(ld['inLanguage']))
assert spoken == sorted(ld['inLanguage']), 'inLanguage does not match LANGUAGES[].from | to'
assert man['name'] == b.SITE_TITLE, 'manifest name drifted from SITE_TITLE'
assert '<title>' + b.SITE_TITLE + '</title>' in html, 'index.html <title> is not SITE_TITLE'
for p in ['Webpage/TongueBlock.html', 'Webpage/index.html'] + sorted(glob.glob('Webpage/standalone/*.html')):
    assert '__CANONICAL_URL__' not in open(p, encoding='utf-8').read(), p + ' kept the canonical token'
    assert '__SITE_URL__' not in open(p, encoding='utf-8').read(), p + ' kept the site-URL token'
for p in sorted(glob.glob('Webpage/standalone/*.html')):
    t = open(p, encoding='utf-8').read()
    assert b.SITE_TITLE not in t, p + ' still advertises every course instead of its own title'
print('✓ SEO metadata matches the shipped course set')
EOF
```

Recipe 13 is the mechanical half of invariant 19. Run it **after** the build, because it reads
the compiled artifacts — an edit to `src/template.html` that nobody rebuilt leaves the deployed
`index.html` carrying the previous metadata, which is the failure mode it is meant to catch. It
asserts agreement rather than eyeballing a `grep`, because the two halves of the rule fail
differently: a forgotten `inLanguage` code understates what the app teaches, while a forgotten
`description` mentions the old set — and both look fine on screen. Note the `az` case: Azerbaijani
is a *source* language of the `az-en` course, so a target-only set (`LANGUAGES[].to`) would wrongly
report a mismatch and, worse, invite "fixing" the JSON-LD down to five codes.

---

_Verified: 2026-12-04 (`v2026.12.0410`) — recipe 13 also asserts no `__SITE_URL__` token. Earlier: 2026-11-20 (`v2026.11.2001`) — Checked current build, prompt parity (`16,539`), voice and language-reference audits, and 48 headless regression scenarios._
