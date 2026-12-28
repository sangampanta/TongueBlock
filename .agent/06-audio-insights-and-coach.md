# 06 — Audio, Insights, and the Spoken Coach

Three independent systems: the **TTS facade** (how anything is spoken), the **microphone facade** (how a
spoken answer is heard), and the **insight engine** (what the teacher says). The coach is where the first and
the third meet — an insight object is voiced as a multi-segment bilingual script.

## The TTS facade (`02_audio.js`)

```js
TTS.speak(input, langCode, customRate, onEnd, onProgress)   // input: string | [{text, lang, rate?}]
TTS.getVoices(langCode)      // system voices for a language
TTS.getAllVoices()           // every system voice the browser exposes
TTS.getNeuralVoices(langCode) // Microsoft neural catalogue for a language
TTS.getBestVoice(langCode)   // best native system voice
TTS.rankDeviceVoice(langCode, name) // 2 = the language's standard voice, 1 = a good natural one, 0 = other
TTS.isOnlineAvailable()      // has remote TTS not failed?
TTS.isLocal()                // file:// or no host
```

⚠️ `TTS.speak` and `TTS.stop` are **wrapped** by [`13_sfx.js`](../Webpage/src/js/13_sfx.js) once it loads: the
wrapper holds interface sounds at −6 dB for the duration of any utterance and releases them 140 ms after it
ends, so feedback never masks the pronunciation the learner is listening for. The wrapper preserves the
signature above and forwards `onEnd`, so it is invisible to every caller — but it does mean `TTS.speak` is
no longer the function `02_audio.js` defined. Details: [`04-web-app-runtime.md`](./04-web-app-runtime.md#interface-sound-engine-13_sfxjs).

### Routing: hybrid dual-mode

| Environment | Behaviour |
|---|---|
| `file://` or no `location.host` | The production `/api/tts` proxy when the device is online (an offline single-file copy deliberately keeps the neural voices), native `SpeechSynthesis` when offline or when the proxy fails |
| `localhost` / `127.0.0.1` | Remote neural audio via `https://tongueblock.pages.dev/api/tts` (the deployed proxy) |
| Deployed host | Remote neural audio via the same-origin `/api/tts` |

**What a remote failure does depends on whether the device can speak that language at all.**

| Situation | Behaviour |
|---|---|
| Remote fails, device **has** a voice for the language (Finnish on Apple/Android, English anywhere) | Falls back to that device voice — audible, offline-safe |
| Remote fails, device has **no** voice for a non-English language (Estonian on most desktops/iPhones, Nepali everywhere) | **Deliberate silence** plus a one-time toast: *"No offline X voice on this device — the text guide still carries the drill"*. An English voice reading Estonian with English phonetics, or Devanagari as gibberish, teaches the wrong sounds, which is worse than silence in a pronunciation-first app. The written pronunciation guide carries the drill |
| English | Never silent — the guard exempts English because a default system voice reads it correctly |

Failure classes are separated because they mean different things: **`503`** is *standing* — no credential, or
one the provider rejected (`401`/`403`) — so the client caches it in `sessionTtsFailed` for the page session
and stops asking entirely; **`500`** is a transient upstream error and stays retryable. `TTS.probeOnline()`
asks `GET /api/tts?probe=1` for `{"configured":…}` and feeds the Audio-tab status line, but it cannot clear a
`sessionTtsFailed` verdict, so opening the voice picker never revives a dead endpoint mid-session.

Remote clips are cached in memory keyed by `voiceId_rate_text` (capped at **`MAX_AUDIO_CACHE = 240`** entries with
FIFO eviction and `URL.revokeObjectURL()` cleanup), so repeated prompts do not re-fetch while long Hands-Free
sessions never grow unbounded in memory. The ceiling is sized for the cadence, not for a prompt: hands-free speaks
four clips per prompt (the English call plus the answer at three tempi), so the earlier 150 held only ~37 prompts
and a long lesson evicted its own opening before a loop came back to it. The proxy's own `Cache-Control: public, max-age=604800, immutable`
adds a second, cross-session layer for identical phrases.

### Voice catalogues

| Language | Default neural voice | Alternative |
|---|---|---|
| Finnish (`fi`) | `fi-FI-NooraNeural` | `fi-FI-HarriNeural` |
| Estonian (`et`) | `et-EE-AnuNeural` | `et-EE-KertNeural` |
| Nepali (`ne`) | `ne-NP-HemkalaNeural` | `ne-NP-SagarNeural` |
| English (`en`) | `en-GB-RyanNeural` | (UK/US alternatives) |

The learner can override the selection in the Settings hub's **Audio & Voice** tab (<kbd>V</kbd> →
`openVoiceModal()` → `openSettings('audio')`); choices persist in `state.selectedVoices`.

### Rate precedence — read this before changing speech speed

Per segment, the effective rate is resolved in this order:

```js
var segRate = seg.rate || customRate || (segLang === 'en' ? 0.88 : 0.86);
if (slow) segRate = segRate * 0.78;
```

1. An explicit `rate` on the segment wins.
2. Otherwise the caller's `customRate` wins.
3. Only when neither is supplied does the bilingual default apply (English 0.88×, target language 0.86×).

**Consequence:** a caller that passes an explicit rate (for example the insight cards pass `0.88`) makes
*every* segment in that utterance play at that rate, including target-language example sentences. The
0.88/0.86 bilingual split is only reachable when the caller omits `customRate`. Slow mode multiplies the
resolved rate by 0.78.

### Playback plumbing

- `TTS.speak()` calls `stopAll()` first, so a new utterance always cancels the previous one.
- A silent-blob keep-alive carrier (`startKeepAlive` / `stopKeepAlive`) is the only reason the WebContent
  process survives with the screen locked; without a playing element iOS suspends the process and the
  cadence's `setTimeout`s freeze. WebKit's test is **element state, not samples** —
  `isPlaying() && hasAudio() && !muted() && volume()` — so a digitally silent WAV at volume 1 counts as
  "playing audio", while a muted/zero-volume one is classed as silent playback and suspended when the page
  hides. **It owns its own `Audio` element (`keepAliveEl`) and never shares `audioPlayer`.** Sharing was the
  `v2026.10.2902` bug: `playAudioUrl()` replaces `audioPlayer.src` for every neural clip and `stopAll()`
  pauses it at the start of every utterance, so the carrier was rebuilt several times per prompt and going to
  the home screen during a silent thinking pause let the session lapse. The contract, hardened in
  `v2026.10.2906`:
  - one `src`, assigned once — **30 s** of generated silence (a 1 s loop gave iOS a boundary event every
    second; 8 kHz/8-bit mono keeps the blob ≈ 240 KB), unmuted `volume = 1`, `loop = true`, attached to the
    document (hidden by CSS);
  - `pause` / `ended` / `stalled` / `error` listeners re-arm it, and a **3 s watchdog** re-arms a carrier the
    platform paused without firing an event (and re-creates it after a media error); re-arms back off to
    1.5 s while hidden, where starting audio is unreliable on iOS;
  - it plays continuously from `startAutoPlay()` to `stopAutoPlay()`; only `stopKeepAlive()` pauses it, and
    `stopAll()` must never touch it. Never re-point it at another source.
- **Audio session**: `navigator.audioSession.type = 'playback'` (iOS 16.4+) is claimed at boot — WebKit bug
  323022 shows a session that only claims it once playback starts can be left wedged after a backgrounding —
  and on hands-free start/return. `TTS.rearmAudioSession()` cycles **ambient → playback**, the documented
  page-side heal for the WebKit category wedge (bug 323104) where a backgrounded tab renders audio the phone
  never emits; hands-free re-cycles once per 10 hidden minutes while no clip is playing and on every return to
  the foreground. Silent **Web Audio** is not a substitute for the carrier (WebKit interrupts silent WebAudio
  rendering in background tabs, bug 170299).
- **Voice route** is a session-level decision, not a per-utterance gamble: online neural clips while the
  deployment can deliver them, immediately the on-device voice after a transient `/api/tts` failure or an
  `online`/`offline` transition (no 4 s fetch timeout per piece in a dead network), and a `?probe=1` liveness
  probe moves it back to neural when the deployment answers. The hands-free banner names the fallback
  ("Offline voice").
- **Observability on a locked phone**: `06_player.js` runs a 20 s hands-free heartbeat and a 10 s stall
  watchdog; `TTS.audioLog()` holds the last 160 carrier/route/visibility/timer events; Settings ▸ About shows
  Hands-free, Voice route, Audio session, Keep-alive carrier and Suspension gaps, and **Copy diagnostics**
  appends the event log. Read-only facade: `TTS.audioHealth()`, `TTS.isBusy()`, `window.TB.audioHealth()`.
- The player also acquires a **wake lock** and a **video wake-lock fallback**, and wires the **Media Session**
  API (metadata + artwork + handlers) so lock-screen controls work. The hands-free banner deliberately does
  **not** advertise the wake lock ("Screen Awake" was removed 2026-10-29): screen-off operation comes from the
  carrier, not from holding the screen awake.

## Speech recognition (the microphone)

The other half of the audio story: how the app *listens*. `02_audio.js` exposes exactly one facade over the
browser recogniser (`window.SpeechRecognition || window.webkitSpeechRecognition`), and no other module ever
constructs or touches a `SpeechRecognition` instance.

```js
SpeechRec.isSupported()                  // → boolean; every mic affordance renders only when this is true
SpeechRec.isListening()                  // → boolean; drives the tap-to-stop toggle
SpeechRec.start(ans, langCode, onResult, onEnd)
SpeechRec.stop()                         // the only way to release the microphone
```

`start()` accepts the answer only for call-site symmetry — it is **unused inside the facade**; the caller does
all matching (rule: [`05-drill-engines-and-modalities.md`](./05-drill-engines-and-modalities.md#how-a-spoken-or-written-answer-is-judged)).
`langCode` maps `fi → fi-FI`, `et → et-EE`, `ne → ne-NP`, anything else passes through (`en-US` fallback). The
locale comes from **`TTS.localeFor(langCode)`**, the public accessor over the same `LANG_SPEECH` table the TTS
routes use; it is not a private helper call. The recogniser runs with `interimResults = false`,
`maxAlternatives = 1`, `continuous = false`, and `onResult` receives the **joined transcript of every entry in
`e.results`** — reading only `results[0][0]` dropped the tail of a longer sentence and made a complete
utterance look partial.

> **Fixed 2026-10-22 — the mic never started.** `SpeechRec` is a separate closure from the TTS module, but
> `start()` assigned `rec.lang = langLocale(langCode)` where `langLocale` was private to the TTS closure. The
> resulting `ReferenceError` was caught by the facade's `try/catch`, so every recognition session ended in the
> "microphone not available" branch with no console output. The two tables now have one public path
> (`TTS.localeFor`), and the catch/`onerror` branches log a warning so a future API failure is visible. The
> façade's release contract is unchanged (invariant 16).

### `stop()` is a full teardown, not `rec.stop()`

```js
function stopRec() {
  isListening = false;
  if (rec) { var r = rec; rec = null; r.abort(); r.stop(); r.onstart = r.onresult = r.onerror = r.onend = null; }
}
```

Three things have to happen together — this is the contract the microphone fix settled on:

| Step | Why it must be there |
|---|---|
| `abort()` **then** `stop()` | `stop()` alone waits for the engine to finish the utterance; on iOS Safari the orange dot / Dynamic Island recording indicator stays lit for the abandoned session |
| handlers detached, instance nulled | a torn-down session can still deliver `onresult` / `onend`; without this a late callback writes into a view that has already re-rendered — or into the *next* question |
| `isListening = false` first | the UI toggle reads it synchronously and must never report "listening" for a dead session |

Two consequences are baked into the facade: `start()` **always** tears a previous session down first
(`stopRec()` before `new Speech()`), so it is *not* a self-toggle — the tap-to-stop decision belongs to the
caller (`SpeechRec.isListening() ? stop() : start()`); and both `onerror` and `onend` route through `stopRec()`
before calling `onEnd(err | undefined)`, so a caller's end-handler runs exactly once, after the mic is already
released.

### What the learner sees when the recogniser disagrees

A transcript is evidence, not a pronunciation verdict. On a non-match both mic surfaces render the same
comparison via `renderTranscriptAlignment()` (`03_state.js`):

- the joined transcript under "The recognizer heard:";
- the target phrase, plus its course reading in brackets when the language is non-Latin (AGENTS §2.15);
- word chips from a token-level **longest-common-subsequence** alignment, so insertions and deletions are handled
  rather than comparing words at the same index. Each chip is labelled in text — **match**, **different word**,
  **missing**, **extra** — so colour is never the only signal;
- a caveat: *"This is what the speech service returned, not a pronunciation score — recognition can miss or
  substitute words for many reasons."*

The wording deliberately never says "you mispronounced". Recognition cannot identify a missed suffix, and the
written drill's typo diff remains the only exact-match comparison in the app.

### Who releases the microphone

| Trigger | Call site |
|---|---|
| Prompt navigation, mode switch, lesson reset, drill teardown | `resetDrillState()` — [`03_state.js`](../Webpage/src/js/03_state.js) |
| Answer revealed in Learn mode | `revealAnswer()` — [`08_block.js`](../Webpage/src/js/08_block.js) |
| Test finished or quit | `finishTestSession()` — [`10_assessment.js`](../Webpage/src/js/10_assessment.js) |
| Spoken test: "Show Answer", or the spoken countdown advancing | that button's handler and `revealSpokenTestAnswer()` |
| An answer already matched | the `onResult` branch of both mic surfaces, before the feedback UI |
| Second tap on a live mic button | the toggle guard in both mic surfaces |

Both mic surfaces render only when `SpeechRec.isSupported()`: the Learn-mode **Test With Voice** check
([`06_player.js`](../Webpage/src/js/06_player.js)) and the Spoken test's **Speak (Mic)** button
([`10_assessment.js`](../Webpage/src/js/10_assessment.js)). They also behave the same on a miss — the
recogniser is left closed and the heard text is printed, or, when the session ended with no usable transcript,
`No speech heard. Tap "Speak (Mic)" to try again.` — so a silent tap looks like a retry prompt instead of a
dead button. The rule this enforces is invariant 16, checked with recipe 6 in
[`08-invariants-and-traps.md`](./08-invariants-and-traps.md).

## Levels and the mute gate

Two independent levels, because the neural clips and the synthesised interface sounds need different
settings to sit at one comfortable volume: turning the device up for a chime made the voice shout, and the
reverse left the chimes inaudible.

| Level | Key | Applied where |
|---|---|---|
| Spoken voice | `state.voiceVolume` (0…1) | Read at **every playback** by the TTS facade — `u.volume` on the native utterance, `.volume` on the shared `Audio` element for a remote clip — so a slider move takes effect on the next thing spoken |
| Interface sounds | `state.sfxVolume` (0…1) | A **post-compressor** output gain: `out.gain.value = SFX_MAKEUP * volume` (1.6 × level), at graph build and again on every move (`Sfx.setVolume()` uses `setTargetAtTime`, so a live drill changes level without a reload). Sitting after the compressor keeps the slider a pure output gain — the dynamics and the relative balance between voices never depend on where the learner set it. `Sfx.getVolume()` / `Sfx.debug()` (which reports `volume` and the graph's live `gain`) are exposed as `window.Sfx` for the console |

**Why the output gain exists:** the two buses are not naturally matched — neural speech arrives near full scale, while a narrow band-passed tap loses much of its envelope. `SFX_MAKEUP` and the per-category `CAT_LEVEL` values in `13_sfx.js` balance the families before/after the compressor; adjust the voice table and graph there rather than building oscillator chains at call sites.

Both sliders live in Settings → **Audio & Voice** (`renderSettingsAudioTab`, `bindVolumeSlider`): the stored value
is 0…1 and the control speaks percent. The interface-sound slider **auditions** the level — each move plays
`ui_tap_primary`, throttled to 180 ms so a drag previews the level instead of machine-gunning the click voice —
and the voice slider speaks a **one-word sample** on release rather than on every drag frame. That word comes from
`TTS.greeting(langCode)` (`GREETINGS` in `02_audio.js`: `Hei` / `Tere` / `नमस्ते` / `Hello`, with `Hello` as the fallback, so
a newly registered language only needs its word added there). The sample is cancelled by `stopVoiceSample()` — closing the sheet, switching tabs, or touching either slider
ends it — and the guard is a **1.5 s window** rather than a "still playing" flag, because the facade's end
callback can fire while the voice is still audible (the native path runs several safety timers). Outside that
window nothing is stopped, so closing Settings can never cut off a lesson prompt that happens to be speaking.

The **mute gate** sits above both: `Sound.isEnabled()` is consulted by `Sfx.play()` (a muted app returns
immediately) and its flag comes from `state.sfxMuted` — a *muted* flag, so `Sound.restore()` inverts it. Testing
it as `v !== false` muted every reload for a learner whose preference read "sound on", and because the next
toggle wrote the same `false` back, the choice never stuck. Keep the polarity tied to the key's name, and keep
adopting it with `restore()` rather than `setEnabled()` at boot (invariant 14).

## The insight engine (`05_coach.js`)

```js
getSpecificGrammarInsight(ans, en, prevAns, prevEn)   // → insight object | null
getTeacherInsight(ans, en, prevAns, prevEn)           // → string (fallback tip; '' = none)
```

### Triggers by target, explanations by overlay (any-to-any)

An insight has two halves that belong to different layers of the curriculum:

- **Trigger** — *which pattern this answer shows*. It depends only on the target language, so
  `coachTriggerInsight()` dispatches on `coachDispatchKey()`: the course's **target** code for any course into a
  language other than English (`et` serves both English → Estonian and Azerbaijani → Estonian), and the course
  id for courses into English (`fi-en`, `az-en`, …), whose branches are written per source. Branch markers in the
  code are `coachKey === 'xx'`; `verify_insights.py` and `verify_language_refs.py` group parts and keys by them.
- **Explanation** — the text, written for one learner language. A course may supply it as data:
  `coach.json` beside its `course.json` (compiled into the course as `coach`) with
  `{ "insights": { "<key>": { grammar, child, text, examples, parts } }, "fallback": "…" }`.
  `getSpecificGrammarInsight()` returns the overlay's explanation for the trigger's key when present.

**A cross pair** (neither source nor target is English) **never falls back to the code's text**, which is
English commentary: a key with no overlay explanation returns `null`, `getTeacherInsight()` returns `''` without
an overlay `fallback`, and the player then draws no insight box. `parts` in an overlay may only use the course's
source and target `lang` codes. `verify_insights.py` lists each overlay's coverage (`n/25 insights explained`)
and the keys still silent, and fails on an explanation for an unknown key, a missing `text`/`grammar`/`child`, or
a part in a third language.

**First overlay coach (2026-12-08):** `Languages/Estonian/overlays/az/coach.json` explains all 25 Estonian
keys in Azerbaijani and carries an Azerbaijani `fallback` (`az-et: 25/25 insights explained`). Its `parts` use
only `az` and `et`; because the commentary language is not English, `expandVoiceSegments()` routes **only
backticked** fragments to the Estonian voice (Azerbaijani words with `ü`/`ö` would otherwise be misread), so every
Estonian word or suffix quoted inside Azerbaijani commentary is backticked (`` `-lle` ``, `` `seda` ``). Example
`pron` guides are Azerbaijani-letter respellings from `tests/respell_et_az.py`. The journey test checks that
every insight the az-et course fires is explained in Azerbaijani. The lesson-callout child-analogy preview
(`extractLessonGuideChildAnalogy()`, `06_player.js`) recognises a callout by its 🧸 marker, so it also finds
callouts headed in the learner's language (`Müəllim məsləhəti`).

An insight object is the canonical shape for every grammar milestone:

```js
{
  key: 'fi_predicative_partitive',   // stable identity — used for once-per-lesson coach memory
  grammar: '…',                      // 📐 precise linguistic rule
  child:   '…',                      // 🧸 concrete analogy (Box Rule, Pizza Rule, Gift Arrow, …)
  text:    '…',                      // single-string fallback for plain TTS
  examples: [ { target, pron, en } ],// ✨ paired contrast examples with phonetics
  parts:   [ { text, lang } ]        // 🎙️ ordered bilingual script for the Spoken Coach
}
```

The engine matches on the **answer text** and, for contrast-driven insights, on the previous prompt — which
is why `prevAns` / `prevEn` are parameters: the Whole-Pizza-vs-One-Slice and Missing-Item insights only make
sense relative to the prompt before them. When nothing matches, `getTeacherInsight` supplies a default tip.

The player renders `grammar`, `child`, and `examples` into the insight section, and only offers the "Listen
Coach" control when `parts` or `text` exists. **That section is no longer its own accordion**: it is a flat
`div#promptInsightBox` that the drill builds and `renderLessonNotesPanel()` (`09_shortcuts.js`) adopts into the
single merged **Lesson Notes, Guide & Insights** `<details>` panel with `appendChild` — the move is what keeps
the Listen-Coach listener alive, and the document has exactly one collapse control instead of two nested ones.
The panel's two sections keep separate pipelines: `#promptInsightBox` is regenerated per prompt, while the
lesson-level `d.guide` blocks are compiled by `build.py` and rendered by `renderGuideBlocks()`. A **New
pattern** badge marks the first prompt in the lesson that triggers a given `insight.key` (derived from the
lesson itself, not from `spokenCoachSpokenKeys`, which the Coach chip can switch off), and it opens the panel
in manual lesson mode only — never during hands-free or an assessment. **Hands-free audio never reads this
surface**: the `coach` phase still voices `getSpecificGrammarInsight().parts`, so the merge is a presentation
change with no audio-path coupling. Both prose fields are **reading-paired**: they are written with
`appendRomanText(…, state.lang, { bracket: true })`, so a Devanagari word quoted inside English prose prints its
course reading as `[ka]` — brackets rather than parentheses, because the prose already uses parentheses of its
own. The readings come from the same word-parallel `ans`/`trans` pairs as every other surface, so a phrase the
course has never paired stays bare rather than guessed (AGENTS.md §2.15; the surface list is in
[`04-web-app-runtime.md`](./04-web-app-runtime.md#tier-2-transliteration-surfaces)). `examples[]` is different —
each row is authored as `{ target, pron, en }`, so the reading is already part of the content.

### No cross-language comparisons in the authored prose

The insight compares the target language with **the learner's own language** — the course's source
language (English for `en-*`, Azerbaijani in the `az-et` overlay) — never with another shipped course
language — nor with any third language used as a grammatical contrast ("Unlike Spanish, which
…"), which helps only a learner of that language (AGENTS.md §2.16). "Unlike Finnish, Estonian …" helps only a learner who studies both
languages; to everyone else it is noise, and it turns into a maintenance cost with every language
added. The same rule covers `parts`: a branch may only carry its own `lang` code plus `en` — a
Finnish sample inside the Estonian branch is a defect, not a contrast. The guard is
`python3 Webpage/verify_language_refs.py` (recipe 12), which also scans the prose for another
course's language names.

## The bilingual Spoken Coach

`parts` is a script, each segment tagged `en` or `fi`/`et`/`ne`. The coach plays them in order through the TTS
facade, so the teacher's commentary is spoken in English while the target-language examples are spoken by
the native voice — no language switching logic in the UI, just a segment list.

| Aspect | Behaviour |
|---|---|
| Enable/disable | `state.spokenCoach` — toolbar chip, shortcut <kbd>T</kbd> |
| Once-per-lesson memory | `spokenCoachSpokenKeys[insight.key]` guards against repeating the same tip |
| Memory reset | On lesson start (`P.i === 0`) and on every loop cycle, so explanations replay during repeated listening |
| During hands-free | After the last repetition, the coach plays a tip if its longer examples use forms introduced through this drill, with at most one new form per example. A deferred tip may play at a later matching drill and remains available in the on-screen insight. |

### Fragments inside English commentary are voiced in the target language

A segment list is only as good as its boundaries: an English part that *quotes* a target fragment —
"Finnish adds -ta or -tä", "takes the double-ä ending", "an extra -e in hän tarvitsee" — was spoken by the
English voice, which teaches the wrong sound. `expandVoiceSegments()` in `01_constants.js` now rewrites each
segment list before the TTS facade sees it (`TTS.speak`'s array branch, `02_audio.js`), lifting those
fragments into their own target-voiced segments. `parts` is speech-only — `grammar`/`child`/`text`/`examples`
are what the UI renders — so splitting never changes displayed prose.

| Signal | Example | Rule |
|---|---|---|
| Backticks | `` `se` ``, `` `hän tarvitsee` `` | always target — the author's explicit marker, and the only way to catch a target word with no diacritics |
| Target-only letter | `ä`, `ää`, `-tä`, `hän` | always target; English never uses `ä ö ü õ š ž å` |
| Non-Latin script | `स्याल`, `नमस्ते` | always target |
| Standalone hyphen-morpheme | `-lle`, `-ta`, `-stä`, `-ko` | per language: `VOICE_FRAGMENT_POLICY[lang].suffixes` is `'target'` for `fi`/`et`/`ne`; set it to `'english'` to keep a rule's ending in the teacher's English voice |
| A hyphenated English word with a target tail | `double-ä` | split at the hyphen, so a Finnish voice never reads "double" |
| A dictionary hit | `idea`, `example`, `just` | **never** — ordinary English words collide with Finnish ones. A false positive reads a whole English sentence in a Finnish voice, which is worse than the accent it fixes |

Two details that matter:

- **The hyphen is dropped from the spoken fragment** (`-tä` → `tä`), because voices read a leading hyphen as
  "dash". The visual text is unaffected: `parts` is not rendered.
- **Short fragments are the engine's problem, not the text's.** Measured 2026-10-29 against the live
  proxy: `fi-FI-NooraNeural` reads a bare two-letter token as *initials* — `ta` took **0.55 s**, the same
  duration as an explicit spelled `t a`, while a Finnish **device** voice (`fi_FI` Satu) says the identical
  token in **0.11 s**, a syllable. Ten text variants were probed against the neural voice (case, `.` `,` `!`,
  leading/trailing hyphen, zero-width space, soft hyphen, curly apostrophe, nbsp, phrase context) and **every
  one** matched the spelled duration, as did both Finnish neural voices. So the fix is a **route** exception:
  `playSinglePiece()` sends a 1–2 letter target fragment to the device voice whenever the device has one,
  and `prefetchPiece()` skips warming a neural clip it will never play. Words and sentences keep the neural
  voice — this is a per-piece exception, not a route change.
- **A single letter is spoken by name** (`ä` → *Ää.*, `n` → *Än.*; Estonian `n` → *Enn.*, `õ` → *Õõ.*) from
  the per-language `LETTER_NAMES` table — the teacher's own behaviour, and correct on both routes.
  Two-letter fragments leave **bare and lowercase** (no invented period), because the device-voice guard
  matches exactly `^[letters]{1,2}$`; punctuation there would silently send the token back to the neural
  voice. Devanagari is untouched — its letters already carry their vowel.
- **A short fragment never becomes a hole.** `speakNativePiece()` deliberately stays silent when the device
  has no voice for a language, which is right for a sentence and wrong for `ä`: a 1–4 character segment falls
  back to the English voice instead of cutting a word out of the middle of the sentence.
- Unchanged parts are returned as the **same array**, so the 300+ insights that need no split allocate nothing
  and request no extra audio. A split costs one extra `/api/tts` call per fragment, and `speak()` prefetches
  all segments in parallel.

`python3 Webpage/verify_insights.py` is the guard (recipe 11): it mirrors the rules in Python, fails if any
English segment would still carry a target letter or script run, **audits each language separately** (a
Finnish `ä` must never be voiced by the Estonian voice, Devanagari belongs to Nepali alone, and no 1–2 letter
Latin fragment may reach a voice as initials), and lists — informationally — English parts quoting a course
word the splitter cannot detect, which are candidates for backticks.

### Piece pacing: provider silence is trimmed for split coach pieces (interim, 2026-10-31)

Measuring the live `/api/tts` clips shows the provider returns **~0.2 s of leading and ~1 s of trailing
silence** in every neural MP3, and pads a one-word clip to a **1.872 s minimum** (the split-created `or` is
1.872 s for 0.31 s of speech). Playing those clips back to back through the old fixed 220 ms inter-piece timer
turned every piece boundary into a 1.3–1.9 s hole; it was invisible while an utterance was one clip, but the
fragment split moved boundaries inside a sentence and made it audible.

The array branch (`TTS.speak` multi-part) therefore paces from the speech, not from the clip:

- `playAudioUrl(..., trimKey)` decodes the cached MP3 **once** with `decodeAudioData` (a decode-only
  `AudioContext`; no node is ever connected to a destination), finds the audible span at 2 % of peak with a
  20 ms pre-roll and 60 ms post-roll, caches `{start, end}` in `audioTrimCache`, seeks to the start and
  schedules its own pause at the end instead of waiting for the padded `onended`;
- the fixed inter-piece gap is now **`PIECE_GAP_MS = 80`** (not 220 ms);
- every failure — no Web Audio, a decode error, a silent clip, a refused seek — falls straight back to the
  old whole-clip playback, never to silence; single-prompt playback is unchanged (it passes no `trimKey`);
- the array prefetch no longer warms a neural clip for a 1–2-letter fragment that the device voice will speak
  (same guard as `prefetchPiece()`);
- `TTS.audioHealth().trimmedClips` reports the size of the trim cache beside `cachedClips`.

Measured on live clips in headless Chromium (2026-10-31): the `or` clip plays 0.43 s of its 1.872 s, and a
coach-like three-piece sequence has **83–87 ms** gaps. This is an interim client-side fix: the device-voice
engine switch for bare two-letter fragments remains, and the padding is still fetched and decoded. The
longer-term design would use one multi-voice SSML request per coach script, with per-voice silence settings and phoneme hints for fragments.

## Hands-free cadence (`06_player.js`)

Autoplay walks three repetitions per prompt (`autoPlay.maxReps = 3`), and each repetition uses a different
cadence: a natural-speed call-and-response, a slower articulated pass for vowel length and geminates, and a
swift fluent pass. `state.loopLesson` (<kbd>O</kbd>) restarts the lesson from prompt 1 on completion and resets
both the autoplay cycle and the coach memory.

### Whole-lesson hands-free playlists

The learner-entry module `04_journey.js` reuses this same three-pass cadence for each complete original lesson.
`handleAutoPlayComplete()` records listening practice, then hands off to `advanceJourney()` before ordinary
lesson/stage loop handling. The playlist speaks transitions in English, retains the existing keep-alive carrier,
and supports continuous or one-lesson playback. A paused playlist saves the original prompt identity and resumes
from Home. No listening result is represented as verified recall. Route state and lifecycle live in
`04-web-app-runtime.md`; first lessons and all audio-engine internals remain unchanged.

### The thinking pause is sized for production, and has a setting

The pause is computed, never fixed:

```
effWords = max(enWords, 0.8 × ansWords)
extra    = min(4.5, max(0, (effWords − 3) × 0.35))      seconds
pause    = min(10·m, (autoPlaySec + extra) · m)         m = thinking-time multiplier
```

- **The target answer drives the count, with the English cue as a floor.** `Mitä kuuluu?` (2 words) against
  `Minulle kuuluu hyvää, kiitos.` (5) used to earn no bonus at all, because only the cue was measured — yet the
  learner has to *say* the longer sentence. The answer's words count at 0.8 of an English word (the cue is
  read in the learner's own language and built in the target one, but the content is not re-invented), so
  prompts whose cue is already the longer sentence behave exactly as before.
- **Two settings answering different questions.** `state.autoPlaySec` (Settings ▸ Practice → *Hands-Free Flow
  Speed*, 1.5–6.0 s, default 3.5) is the base; `state.thinkTime` (*Thinking Time*, `snappy` / `standard` /
  `generous` = ×0.85 / ×1.0 / ×1.3) scales the whole computed pause. `standard` reproduces the previous
  behaviour exactly.
- **The ceiling scales with the multiplier** — `min(10·m, …)` — because `min(10m, m(base+extra))` equals
  `m·min(10, base+extra)`: the three levels differ in height, never in shape, and clip at the same sentence
  lengths. Raising the ceiling *without* scaling it would flatten the long-sentence end.
- **Repetitions 2 and 3** multiply the result by 0.65 and 0.55 with floors of `1.8·m` and `1.5·m`; the floors
  scale too, or a short prompt at `snappy` would hit an absolute floor and stop differentiating.
- **Both values are bounded on every path.** `sanitizeProfileMaps()` clamps `autoPlaySec` to 1.5–6.0 and
  whitelists the three `thinkTime` names, so a hand-edited profile or backup cannot store `600 s`. A change
  takes effect from the **next** pause — the current one is already scheduled, and restarting its timer would
  talk over the sentence being built. The banner prints the live value (`Say it in Finnish aloud (4.2s)…`),
  which is the fastest way to verify a change.
- The recap study pass and the Sprint/Polish sessions drive this same engine, so they inherit the setting and
  the scaling rather than carrying a second implementation.

A watchdog (`coachInactivityTimer`, with an absolute ceiling) prevents a dead audio engine from stalling the
session forever — if no `onEnd` arrives, playback resumes rather than hanging.

---

_Verified: 2026-11-13 (`v2026.11.1304`) — Hands-Free three-repetition cycle, backticked coach fragments (`05_coach.js`), coach deferral and the merged notes panel's decoupling from the `coach` phase passed the playback harness and `verify_insights.py`. Real-device voice and screen-lock playback remain unverified._
