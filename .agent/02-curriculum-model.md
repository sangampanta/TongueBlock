# 02 — Curriculum Model

How authored Markdown becomes interactive lessons, and what the content tree actually contains.

## Directory structure

```
Languages/<Target>/spine/<LevelFolder>/*.md            # answers + pronunciation, by prompt ID
Languages/<Target>/overlays/<src>/<LevelFolder>/*.md   # cues, prose, insights for one learner language
```

Eleven courses ship today, and **every one** uses the **Target Spine + Source Overlay** architecture (any-to-any phase 4, 2026-12-08): a target language keeps one `spine/` and one overlay per learner language — English (`English/spine/` + `English/overlays/fi|et|es|ne|az/` → `fi-en`, `et-en`, `es-en`, `ne-en`, `az-en`), Estonian (`Estonian/spine/` + `overlays/en/` → `en-et`, `overlays/az/` → `az-et`), and Finnish, Nepali, Spanish and Azerbaijani (`<Target>/spine/` + `overlays/en/` → `en-fi`, `en-ne`, `en-es`, `en-az`). **Every course id names the pair `<source>-<target>`** (phase 5, 2026-12-08: the five English-taught courses were `fi`, `et`, `ne`, `es`, `az`; saved profiles and backups are migrated by `migrateCourseIds()`, see invariant 9). Course ids are never language codes: code that needs the language asks `targetLang()` / `sourceLang()`. A spine row is `| ID | <Target> answer | Pronunciation |` with IDs `<code>.<level>.<stage>.<seq>` (`et.01B.03.007`); the overlay row is `| ID | <Source> prompt | Pronunciation |`, where `—` inherits the spine pronunciation. `tests/extract_spine.py <Folder> <code>` performs the split for a single-folder course, and `tests/golden_courses.py` proves the course compiles to the same data.
Adding a language means mirroring the folder tree (or adding a new overlay under `Languages/<Target>/overlays/<src>/`), adding a `language.json` profile and a `course.json` beside the course's lessons (`build.py` discovers courses from these; there is no hand-kept list), and completing the
**five-point registration checklist** recorded once in
[`08-invariants-and-traps.md`](./08-invariants-and-traps.md#new-language-registration-checklist) (voice
catalogues, distractor clusters, TTS defaults). The binding parity rule is
[`../AGENTS.md`](../AGENTS.md) §5.

⚠️ The "identical tree" property holds for the **Standard Core** layers across Finnish and Estonian; Spanish (`es`, Peninsular Castilian) is complete at all ten levels with its own register research; Azerbaijani (`az`, official North Azerbaijani, Latin script) is complete across all nine Standard Core levels (`03B_Register` held pending native-speaker verification — see [`../Languages/Azerbaijani/README.md`](../Languages/Azerbaijani/README.md)); Nepali is complete at all ten levels since 2026-12-04 (its Level 3.1 is built from Nepali's own register system and its Level 7 is a self-assessed CEFR-aligned practice check plus a Living-in-Nepal situation bank, shown as *Level 7: Proficiency & Living in Nepal* — see [`../Languages/Nepali/README.md`](../Languages/Nepali/README.md)); Finnish → English (`fi-en`), Estonian → English (`et-en`), Spanish → English (`es-en`), Nepali → English (`ne-en`), and Azerbaijani → English (`az-en`) are all complete across all ten levels using the shared reusable `Languages/English/spine/` paired with `Languages/English/overlays/fi|et|es|ne|az/` (see [`../Languages/English/README.md`](../Languages/English/README.md)). A **Register** layer is
language-specific by design, so its level folder (`03B_Register`) exists in one language before another —
see §Content layers below.

| Level id (app) | Folder | App display name | Lessons (FI / ET / NE / FI→EN / ET→EN / ES→EN) | Prompts (FI / ET / NE / FI→EN / ET→EN / ES→EN) |
|---|---|---|---|---|
| `foundation_blocks` | `01_Foundation_Blocks` | Level 1: Foundation Blocks | 36 / 36 / 31 / 19 / 19 / 19 | 1,003 / 999 / 540 / 496 / 496 / 496 |
| `sound_and_numbers` | `01B_Sound_and_Numbers` | Level 1.1: Sound & Numbers | 38 / 38 / 43 / 11 / 11 / 11 | 506 / 513 / 605 / 258 / 258 / 258 |
| `grammar_inventory` | `01C_Grammar_Inventory` | Level 1.2: Grammar Inventory | 9 / 9 / 12 / 9 / 9 / 9 | 196 / 196 / 315 / 239 / 239 / 239 |
| `structural_expansion` | `02_Structural_Expansion` | Level 2: Structural Expansion | 34 / 34 / 40 / 16 / 16 / 16 | 825 / 790 / 545 / 362 / 362 / 362 |
| `conversational_flow` | `03_Conversational_Flow` | Level 3: Conversational Flow | 25 / 25 / 26 / 13 / 13 / 13 | 551 / 551 / 528 / 279 / 279 / 279 |
| `register` | `03B_Register` | Level 3.1: Spoken & Written Registers | 25 / 20 / 18 / 12 / 12 / 12 | 437 / 360 / 158 / 264 / 264 / 264 |
| `word_architecture` | `04_Word_Architecture` | Level 4: Word Architecture | 16 / 16 / 38 / 13 / 13 / 13 | 369 / 369 / 536 / 306 / 306 / 306 |
| `real_world_scenarios` | `05_Real_World_Scenarios` | Level 5: Real-World Scenarios | 29 / 29 / 31 / 13 / 13 / 13 | 783 / 783 / 757 / 300 / 300 / 300 |
| `master_dialogues` | `06_Master_Dialogues` | Level 6: Master Dialogues | 32 / 32 / 27 / 13 / 13 / 13 | 637 / 633 / 736 / 278 / 278 / 278 |
| `exam_certification` | `07_Exam_Certification` | Level 7: Exam & Citizenship (NE: Proficiency & Living in Nepal) | 31 / 31 / 14 / 13 / 13 / 13 | 734 / 734 / 119 / 266 / 266 / 266 |
| | | **Total** | **275 / 270 / 280 / 132 / 132 / 132 (1,221)** | **6,041 / 5,928 / 4,839 / 3,048 / 3,048 / 3,048 (25,952)** |

`register` is a **language-specific** level (the Register layer below): it ships for Finnish, Estonian, Spanish and (since 2026-12-04) Nepali, each from its own register research; Azerbaijani's is held pending native-speaker verification. A level folder that does not exist for a language is silently skipped by
`build.py`, which is how one course can carry a level the other does not.

The app stores `id`, `name`, `desc`, `days`, `promptCount`, and `moduleCount` per level (defined in `LEVELS` in
[`../Webpage/build.py`](../Webpage/build.py)). CEFR bands, grammatical scope, and pedagogical models are detailed in the hierarchy below.

## Content layers: Standard Core vs Register

Curriculum content belongs to one of **two layers**, authored on different cadences. The binding rule lives
in AGENTS.md §5; this section records how the layers map onto the tree.

| | **Standard Core** | **Register layer** |
|---|---|---|
| What it covers | The CEFR grammar spine: cases, tenses, numbers, description, exam situations | Formality in **both media** — written standard ↔ informal written (chat / SMS conventions, dropped endings) and standard speech ↔ colloquial speech (*puhekieli* / *kõnekeel*) |
| Direction of learning | Produce and recognise | Recognise first; produce with register-appropriate choice |
| Scope | Universal — the same topic scope applies to every language | **Language-specific** |
| Folder | The shared level folders (`01_Foundation_Blocks` … `07_Exam_Certification`, `01B_Sound_and_Numbers`, `01C_Grammar_Inventory`) | A **language-specific** level folder — today only `03B_Register` |
| English prompts + lesson skeleton | Shared across languages | Same shape, language-specific content |
| Target-language text | Authored per language from that language's own standard references (Kotus/VISK; EKK/Sõnaveeb/ÕS) | Authored per language from that language's own register research |
| Authoring cadence | Every language, **in the same batch** | **One language at a time** |
| Today | Built for Finnish, Estonian, Spanish and Nepali (all levels) | **Built for Finnish** (`Languages/Finnish/overlays/en/03B_Register/` + `spine/03B_Register/`, 6 stages, 25 lessons), **Estonian** (`Languages/Estonian/overlays/en/03B_Register/` + `spine/03B_Register/`, 6 stages, 20 lessons) and **Spanish** (`Languages/Spanish/overlays/en/03B_Register/` + `spine/`, 6 stages, 19 lessons: *español coloquial peninsular* and WhatsApp writing). **Nepali** (`Languages/Nepali/overlays/en/03B_Register/` + `spine/`, 5 stages, 14 lessons, 2026-12-04): the respect ladder as register, spoken contractions, discourse particles, notices and the `निवेदन`, chat Nepali. |

Two consequences for anything that reads the tree:

- **The compiler does not distinguish the layers.** A register level is an ordinary level: a folder of
  `Stage_*.md` files plus one `LEVELS` entry in `build.py`. No runtime, schema, service-worker or icon
  change is involved (see [`03-build-pipeline.md`](./03-build-pipeline.md)).
- **Parity is enforced at topic level, never by file equality.** Every language covers every Standard Core
  topic, while language-specific mechanics (Finnish consonant gradation, Finnish possessive suffixes,
  Estonian impersonal voice) reach the learner as per-language **appendix lessons** inside that language's
  copy of the level. A register level may therefore exist in one language before another, and two languages
  may hold the same topic with different lesson counts.

⚠️ Because a register level is language-specific, `moduleCount` and the lesson/prompt totals above can
legitimately differ between languages. The level table above therefore reports the register row separately
(FI 25 lessons / ET 20 / ES 19 / NE 14), and the same rule covers any level a future language adds on its own.

## Curriculum hierarchy & pedagogical scope

When authoring or updating content, categorize it strictly by its linguistic scope:

| Folder / Level ID | CEFR Level | Core Grammar & Pedagogical Scope | Key Teacher Insights & Mental Models |
|---|---|---|---|
| `01_Foundation_Blocks` | **A1** (Beginner) | Fundamental verbs of being & possession (`olla`, `olema`), basic location cases (inessive, adessive, allative), present tense, person-marked negation, question particles (`-ko`/`-kö`, `kas`), core pronouns, basic wants and needs. | • The Box Rule (`mahdollista`, `välttämätöntä`)<br>• The Whole Pizza vs. One Slice / Saying NO (`sen`/`sitä`, `pitsa ära`/`seda`)<br>• Missing Item Rule (`Minulla ei ole sitä` / `Mul ei ole seda`)<br>• Gift Arrow (`-lle`) & Lap Rule (`Minulla on` / `Mul on`)<br>• Counting Rule (`kaksi kirjaa` / `kaks raamatut`) |
| `01B_Sound_and_Numbers` | **A1** (Beginner Toolkit) | The Momentum Bridge placed directly after Foundation Blocks: pure vowels & vowel harmony, the beat rule (short vs. long), consonant geminates, the spoken alphabet & oral spelling, base digits 0–10, the counting noun law (1 vs. 2+), the teen (`-toista`/`-teist`) and tens (`-kymmentä`/`kümmend`) engines, hundreds, thousands, money & shopping, and the ordinal ladder. | • The Beat Rule (`tuli` vs `tuuli`) & Trampoline Stop (`kuppi`, `kass`)<br>• The Counting Noun Law (`yksi kirja` ↔ `kaksi kirjaa` / `üks raamat` ↔ `kaks raamatut`)<br>• The Second Shelf (`-toista` / `-teist`)<br>• The Sticker on Ten (`-kymmentä` / `kümmend`)<br>• The Ordinal Ladder (`ensimmäinen`→`viides` / `esimene`→`viies`) |
| `01C_Grammar_Inventory` | **A1** (Beginner Toolkit) | The Lookup Shelf, placed directly after Sound & Numbers: the Level 1 pronoun × case table, the present-tense person-ending matrix, the negative engine (person-inflected `en … eivät` vs. invariable `ei`), and the question-and-location ladder (`-ko`/`-kö` / `kas`, `missä`/`kus`, the three location rooms). **Consolidation only — no new grammar and no vocabulary ahead of Level 1.** | • The Hat Rack Rule (`minä` / `minulle` / `minulla` / `minua` ↔ `ma` / `mulle` / `mul` / `mind`)<br>• Six Hats on One Coat Rack (`-n, -t, -V, -mme, -tte, -vat` ↔ `-n, -d, -b, -me, -te, -vad`)<br>• The Living NO vs. the Single `ei`<br>• The Question Hat on the First Word vs. `kas` in Front<br>• The Three Rooms of One Place (`kotona`/`kotoa`/`kotiin` ↔ `kodus`/`kodust`/`koju`) |
| `02_Structural_Expansion` | **A2–B1** (Intermediate) | Past tense (imperfect, perfect), conditional mood (*would*), subordinate clauses (*that*, *because*, *if*), object cases (partitive vs. total/accusative), complex modal verbs. | • Would-You-Buy-It Pizza Rule (`Ostaisin sen` vs `En ostaisi sitä` / `selle` vs `seda`)<br>• Aspect Story vs Finished Result (`kirjaa` vs `kirjan` / `raamatut` vs `raamatu läbi`)<br>• "Whether" Question Marker (`-ko`/`-kö`, `kas`)<br>• Subordinate Clause Wishes (`että haluan`, `et tahaksin`) |
| `03_Conversational_Flow` | **B1** (Conversational) | Expressive connectors, conversational flow, idiomatic expressions, rapid sentence transitions, nuanced adjectives. | • Liking / Stepping Out Of (`pitää` + `-stä`, `mulle meeldib`)<br>• Obligation & Word Order (`täytyy`, `pean`) |
| `04_Word_Architecture` | **B1–B2** (Vocabulary) | Derivational morphology (building words via suffixes/prefixes: action nouns, agent nouns, location suffixes, caritive opposites, life compounds). | • Where Actions Happen (`-la/-lä` & `-mo`/`-ik`)<br>• Opposites & Caritive Suffixes (`-ton`/`-tu`)<br>• Reversal Prefixes & Adverbs (`epä-` + `-sti` / `eba-` + `-lt`)<br>• Compounding Real-World Words |
| `05_Real_World_Scenarios` | **A1–B1** (Applied) | Real-world practical scenarios: first contact, travel, transport, ordering food, asking for help, conversational repair. | • Three-Room Compass (In / Out / Into: `-ssa, -sta, -in` / `Kus, Kust, Kuhu`)<br>• Likes vs. Emotional Distance (`pitää` vs `kiinnostaa` / `meeldima` vs `huvitama`)<br>• Present for Future & Total Objects |
| `06_Master_Dialogues` | **B1–B2** (Immersion) | Immersive narrative dialogue built from authentic country-specific folklore and cultural fables, spoken registers, discourse particles and daily-life conversation blocks. Finnish and Estonian carry four stage files (`Stage_01_Conversational_Foundations.md`, `Stage_02_Forest_Fables_and_Animal_Tales.md`, `Stage_03_Nordic_Culture_and_Daily_Life.md`, `Stage_04_Spoken_Registers_and_Discourse.md`); Nepali carries three (`Stage_01_Conversational_Foundations.md`, `Stage_02_Nepali_Folk_Tales_and_Animal_Fables.md`, `Stage_03_Nepali_Culture_and_Daily_Life.md`); Spanish carries four (`Stage_01_Conversational_Foundations.md`, `Stage_02_Spanish_Folk_Tales.md`, `Stage_03_Spanish_Culture_and_Daily_Life.md`, `Stage_04_Storytelling_and_Narrative_Connectors.md`). | • *Otso Karhu & Viekas Kettu* (Finnish) / *Reinuvader Rebane & Hunt Kriimsilm* (Estonian) / *स्याल र बाघ* with the Valley tellings *Chakhunchā*, *Dhon Cholechā* and *Golmā* (Nepali) / *la zorra y el lobo*, *Medio Pollito*, *Juan sin Miedo*, *Pedro Urdemalas* (Spanish)<br>• Language shift (`suomea`, `eesti keelt`)<br>• Spoken vs. written register contrasts<br>• Nordic and Nepali daily-life discourse |
| `07_Exam_Certification` | **A1–C2** (Accreditation) | Full CEFR examination continuum (A1 Breakthrough → C2 Mastery) aligned with official Finnish YKI (Perustaso, Keskitaso, Ylintaso) and Estonian Harno (A2, B1, B2, C1) trends. | • Question Magnet (A1)<br>• Time-Travel Snap (A2)<br>• Community Umbrella & Ghost Worker (`-taan/-tiin`, `-takse/-ti`) (B1)<br>• Three-Gear Motor & Trampoline (`-maan/-massa/-masta`, `-ma/-da`) (B1)<br>• Probability Wave & Quotative (`-nee-`, `-vat`) (B2)<br>• Sentence Shortcut & Gerund Flow (`lauseenvastikkeet`, `-des`) (C1–C2) |

Each level is subdivided into **modules** — one per `Stage_*.md` file that produced content. Compiled
`moduleCount` today: Foundation Blocks 8, Sound & Numbers 8, Grammar Inventory 4, Structural Expansion 8,
Conversational Flow 5, Register 6 (FI/ET only), Word Architecture 9, Real-World Scenarios 6, Master Dialogues
4 (FI/ET) or 3 (NE), Exam & Certification 7 (FI/ET only) — 65 modules in Finnish, 65 in Estonian and 51 in
Nepali. `moduleCount` drives the stage-test pills in the sidebar.

## File conventions

| Pattern | Treated as | Notes |
|---|---|---|
| `Stage_*.md` | **Course content** | Parsed into lessons and prompts |
| `Level_XX_Prompt.md` | Ignored | Authoring brief for the level, not learner-facing |
| `README.md` | Ignored | Language-level documentation |
| `Sources.md` | Ignored | Source attribution |

⚠️ **Everything in a `Stage_*.md` is learner-facing**, including its guide blocks, notes, chips and
prompt rows: it may compare the target language with **English**, never with another shipped course
language or with a third language used as a grammar contrast, and a prompt's English place must be
the place its target answer names (AGENTS.md §2.16,
`python3 Webpage/verify_language_refs.py`, recipe 12). The files this section lists as ignored are
internal documentation and may compare languages freely.

Every `Stage_*.md` starts with a single `# ` heading (the module title) followed by `## ` sections, where
**each `## ` section becomes exactly one lesson** in the app. The first lesson of a file also receives the
file's intro blocks; later lessons start with an empty guide.

## Markdown → app data model

```jsonc
// Compiled shape (window.COURSE_DATA)
{
  "version": 1,
  "built": "YYYY-MM-DD",
  "languages": [{
    "id": "fi", "name": "Finnish", "flag": "🇫🇮",
    "title": "TongueBlock Suomi — Finnish",
    "pause": "TAUKO / PAUSE — Rakenna ääneen",
    "micro": "Relax. Do not memorize. Just build aloud.",
    "levels": [{
      "id": "foundation_blocks", "name": "Level 1: Foundation Blocks", "desc": "...",
      "promptCount": 960, "moduleCount": 8,
      "days": [{
        "source": "01_Foundation_Blocks/Stage_01_Foundations.md",
        "id": "<source>::<compiled lesson title>", // independent of array position
        "title": "Lesson 1 — …",    // from the `## ` heading, after renaming
        "module": "Stage 1 — …",    // from the file's first `# ` heading, after renaming
        "prompts": [ { "en": "...", "ans": "...", "pron": "...", "trans": "..." } ],
        "notes":   [ "..." ],       // list-item text (mirrored from guide blocks)
        "guide":   [ { "type": "...", "...": "..." } ],
        "chips":   [ "kirja" ]      // backticked target-language tokens
      }]
    }]
  }]
}
```

**Playlist references (2026-11-05).** `source` is relative to the language folder; `id` combines that path
and the compiled heading. Whole-lesson playlists resolve these references at runtime; their resume prompt is
identified by its original English/answer pair, so inserted/reordered lessons and prompts do not shift the
playlist cursor. Renaming a file/heading or changing a saved prompt's text requires an explicit identity migration;
otherwise the playlist safely restarts that lesson. Existing positional lesson/test progress is unchanged, and
these additive fields are not a migration of the legacy profile. No curriculum content was changed for this feature.

The base drill fields are `{ en, ans, pron }`, plus `trans` for non-Latin scripts. Empty notes and readings are omitted.

**Vocabulary sequencing (`2026-11-13`).** Every preparatory vocabulary or building-block model is authored directly as an ordinary row inside the lesson's `English prompt | <language> answer | Pronunciation` table right before the composite drill it prepares, so every model goes through the full three-repetition teacher–student cycle (`0.88x` → `0.78x` → `0.95x`). Separate `English warm-up` tables and the `warmup` / `modelFirst` listen-once side channels are retired; both `build.py` and `verify_prompts.py` reject them.

**`prompts[].trans` — the romanisation tier (non-Latin scripts).** A language not written in the Latin alphabet
(Nepali) keeps its romanised transliteration inside the answer cell, in square brackets after the native text —
`` `म घर जान्छु।` [Ma ghar jaanchhu.] `` — so the table stays exactly 3 columns (invariant 2).
`build.split_answer()` splits that cell into `ans` (the native text: what the neural voice speaks and what the
microphone is matched against) and `trans` (what a learner types in ✍️ Written mode, and the readable text of the
🧩 Blocks tiles). `trans` is omitted (`""` at runtime via `p.trans || ''`) for every Latin-script language, so Finnish and Estonian are untouched.
`ans` and `trans` must be **word-parallel**: `promptRomanWords()` in `01_constants.js` pairs them word by word, and every consumer returns nothing when the counts disagree rather than printing a wrong label. The 🧩 Blocks tray is the strictest consumer — it prints the native word under **every** tile, so it refuses a distractor it cannot pair; the engine rule and its measurements are in [`05-drill-engines-and-modalities.md`](./05-drill-engines-and-modalities.md). The bracket
convention is safe on the existing content — no shipped prompt row has a `[` in its answer cell.

**A non-Roman answer is never allowed to appear in the app without that reading** (AGENTS.md §2.15). `trans` is
therefore mandatory — and enforced — for any prompt whose `ans` contains non-Latin text: `verify_prompts.py`
reports it as malformed when the bracket is missing or the word counts disagree, and the render-time helpers
`translitOf()` / `promptTranslit()` return `''` rather than print a guess. The surfaces that must carry the
reading, and the CSS class each uses, are listed in
[`04-web-app-runtime.md`](./04-web-app-runtime.md#tier-2-transliteration-surfaces).

**Every learner-facing content field above is searchable.** Internal `source`/`id` references are not learner-facing search fields. The global course search (⌘K) indexes this exact shape — language and
level names, `module` (stage), `title`, `guide` + `notes`, `chips`, and each prompt's `en` / `ans` / `trans` /
`pron` — so renaming a lesson, adding guide prose, or adding a new content field is only fully useful once that
field is added to `buildSearchIndex()` too. Coverage table, ranking and jump rules:
[`04-web-app-runtime.md`](./04-web-app-runtime.md#course-search-k).

### Guide block types

Any content that is **not** a prompt table is preserved in source order as a guide block:

| `type` | Source syntax | Rendered as |
|---|---|---|
| `paragraph` | Plain prose lines (joined, blank line ends the block) | Body paragraph |
| `heading` | `### Subheading` | In-lesson subheading |
| `callout` | `> Note text` | Teacher/method callout box |
| `list` | `- item`, `* item`, `1. item` | Bullet list (also copied into `notes`) |
| `table` | Any table that is not a 3-column prompt table | Reference table |

## The prompt table contract

A table becomes **interactive prompts** only when all of these hold:

1. It has **exactly 3 columns**.
2. The lowercased header of column 0 contains `english`.
3. The lowercased header of column 2 contains `pronunciation`.

Column order is positional: `[0] = en`, `[1] = ans`, `[2] = pron`. Rows are skipped when the cell count is
not 3, the row is a `---` separator, or either `en` or `ans` is empty after cleaning. **A malformed table
degrades silently into a reference table** — it will render, but no drills will be generated from it. This
is the most common content-authoring failure, so keep the 3-column shape exact.

```markdown
| English prompt | Finnish answer | Pronunciation |
|---|---|---|
| possible | `mahdollinen` | `MAHD-dohl-lee-nehn` |
| It is possible. | `Se on mahdollista.` | `Seh ohn MAHD-dohl-lees-tah.` |
```

### Pattern chips

While parsing, every backticked token is considered as a chip when it has at least one lowercase letter,
contains a Finnish/Estonian diacritic (`äöüõÄÖÜÕåéè`), is 2–28 characters, and spans ≤3 words. Chips feed
the confusable-distractor generator. Plain ASCII backticked tokens (e.g. `olla`) are deliberately skipped.

## Build-time renaming

Learner-facing labels never expose raw source-media vocabulary. `build.py` rewrites titles on the way in:

| Source text | Shown in app |
|---|---|
| `CD 3` | `Stage 3` |
| `Track 5` / `Track 3B` (legacy) | `Lesson 5` / `Lesson 3B` |
| `Tracks 1–4` (legacy) | `Lessons 1–4` |
| `Advanced CD 2 — …` | `Stage 2 — …` |
| `Pedagogical Orientation …` | `Introduction …` |
| `Final Foundation Challenge` | `Foundation Review` |

Consequence for authors: **`Lesson` is the canonical source label** — every `##` section heading in every
language reads `## Lesson N[A|B] — …`, so the app and the sources say the same thing. The `Track` rule is a
legacy net only: it still runs at build time (suffixes included) so an older file can never leak the
retired wording, but new and edited content is authored as `Lesson`.

---

**Current curriculum inventory:** 11 courses, 109 level entries, 351 spine `Stage_*.md` files (6 targets) and 588 overlay files. Per course (levels / overlay files / sections / prompts): English → Finnish (`en-fi`) 10 / 65 / 275 / 6,041; English → Estonian (`en-et`) 10 / 65 / 270 / 5,928; Azerbaijani → Estonian (`az-et`) 10 / 65 / 270 / 5,928 (plus `coach.json`); English → Nepali (`en-ne`) 10 / 60 / 280 / 4,839; English → Spanish (`en-es`) 10 / 63 / 246 / 3,878; English → Azerbaijani (`en-az`) 9 / 55 / 164 / 2,850; Finnish, Estonian, Spanish, Nepali and Azerbaijani → English (`fi-en`, `et-en`, `es-en`, `ne-en`, `az-en`) each 10 / 43 / 132 / 3,048. Total: **44,704 prompts**. Prompt audit: zero missing, extra or malformed across all thirteen artifacts.

_Verified: 2026-12-09 (`v2026.12.0903`) — inventory recounted for 11 pair courses (`az-et` added, 44,704 prompts). Earlier: 2026-12-08 (`v2026.12.0801`) — Inventory recounted from the shipped `COURSE_DATA` after 8 duplicate Nepali Level 6 rows were removed (`38,776` prompts: FI 6,041 / ET 5,928 / NE 4,839 / ES 3,878 / AZ 2,850 / FI→EN, ET→EN, ES→EN, NE→EN, AZ→EN 3,048 each); `verify_prompts.py` reports zero missing, extra or malformed across all twelve artifacts._
