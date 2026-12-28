# TongueBlock नेपाली — Nepali

Nepali (`ne` / `ne-NP`) is the third target language of TongueBlock. This folder holds its curriculum; the app
reads it through `build.py`, which discovers the course from `language.json` and `course.json` in this folder.

## Where Nepali stands

| Level | Status |
|---|---|
| Level 1: Foundation Blocks | **Authored** — the A1 spine (identity and existence, the `छ` family, politeness, the third-person gender dial on the verb, negation, possession, present tense, commands, past) |
| Level 1.1: Sound & Numbers | **Authored** — 8 stages, 43 lessons, 467 prompts: the eleven vowels and the beat rule, aspiration, dental vs retroflex, nasalisation, the alphabet and *matras*, digits `०`–`९`, the classifier law, teens and the fused twenties, hundreds to `लाख`, money, ordinals to 100, dates, fractions and clock time |
| Level 1.2: Grammar Inventory | **Authored** — 4 stages, 12 lessons, 283 prompts: the pronoun rack and the respect ladder, the third-person gender dial (`-छ`/`-छे`, `-छन्`/`-छिन्`, `-दैन`/`-दिने`, `-दिनन्`), the `छ`/`हो` matrix, the negative engine, the question ladder and the location trio |
| Level 2: Structural Expansion | **Authored** — 8 stages, 40 lessons, 422 prompts: review in longer sentences and reported speech, conditional/perfect/past perfect, the past-tense deep dive, wishes and the three `भने` clause types, Nepali's verb families (the `-नु` coat, transitive twins, causatives, compound verbs), the `-को/-का/-की` genitive series, infinitives and participles, plurals, quantity and aspect |
| Level 3: Conversational Flow | **Authored** — 5 stages, 26 lessons, 457 prompts: everyday expressions (desires, feelings, opinions, the request ladder, time and schedules), conversational fluency (openers and hinges, frequency and manner, recent past and duration, preferences, the repair set), the question bank with Nepali's own contrast pairs (`तर`/`तैपनि`, `वा`/`कि`, `पनि`/`मात्र`/`नै`, `अनि`/`त्यसपछि`), comparing and describing (`भन्दा`, `सबैभन्दा`, `जस्तै`, `जत्तिकै`, degree words) and the everyday vocabulary fields (hobbies, opinions, feelings, weather, family and home) |
| Level 4: Word Architecture | **Authored** — 9 stages, 38 lessons, 393 prompts: word families from one root, compound words, the postposition families (Nepali's own "case engine"), place and agent nouns (`-ने`, `-नी`, `-वाला`), state and quality derivations (`-ता`, `-आइ`, `-पन`), the four-layer negative story (`न-`, `बे-`, `अ-/अन-`, `गैर-`), everyday compounds, **verb rection and transitivity** (which postposition each verb actually governs), and relatives with the particles `पनि`, `नै`, `त`, `मात्र` |
| Level 5: Real-World Scenarios | **Authored** — 6 stages, 31 lessons, 702 prompts: first contact and daily needs, travel/reservations/information/payment, plans and polite requests at three rungs, opinions and the repair set, a six-lesson **gap-drill stage** that recombines the whole course (plus a 12-prompt finale — not the single-prompt defect the Finnish level shipped), and the location ladder (`-मा`, `-बाट`, `-सम्म`, the demonstratives and the `-को` postpositions) |
| Level 3.1: Spoken & Written Registers | **Authored (2026-12-04)** — 5 stages, 14 lessons, 158 prompts, built from Nepali's own register system: the respect ladder as a register choice (`तँ` / `तिमी` / `तपाईं` / `हजुर`, "Have you eaten?" up the ladder, `हजुर` as *yes / pardon? / you*, kinship address `दाइ` / `दिदी` / `भाइ` / `बहिनी`), the spoken shortening engine (`भयो → भो`, `गयो → गो`, `-नुभयो → -नुभो`, `भएको → भाको`, the verbless street questions), the discourse particles `रे`, `क्यारे`, `नि`, `त`, `ल`, `है`, `न`, the formal written face (notices, `-नेछ`, `गरिएको छ`, the `निवेदन` and the formal present `-दछु`) and chat Nepali (Roman `x` for `छ` as recognition only), closing with a three-rung practicum. Recognition first; production with register-appropriate choice. Listed for native-speaker review in [`Sources.md`](Sources.md#pending-native-speaker-review) |
| Level 6: Master Dialogues | **Authored** — 3 stages, 27 lessons, 673 prompts: the **conversational spine** (the respect ladder in real use, desires and abilities, the bazaar, the copulas in dialogue, the daily table, polite requests, third person and reported speech, postpositions), the **folklore stage** — nine tale lessons whose credits are part of the content (Newar / Kathmandu Valley tellings with their **Nepal Bhasa titles**, the Panchatantra-derived animal tradition labelled as such, the Kirati material credited to its six communities, and the Swasthani cycle named as Sanskritic material naturalised in Nepal) — and **Nepali culture and daily life** (the tea table, Dashain, Tihar, hospitality, the kinship ladder, the village day, the mountains, Kathmandu). The spoken-register stage Finnish and Estonian keep inside this level is deferred with Level 3.1 |
| Level 7: Proficiency & Living in Nepal | **Authored (2026-12-04)** — 4 stages, 13 lessons, 119 prompts. Nepali has no single official CEFR exam to mirror, so this slot is a **self-assessed, CEFR-aligned practice check** (A1–A2, B1, B2–C1) that awards nothing, plus a **Living in Nepal situation bank**: the ward office (`सिफारिस`), the Department of Immigration (visa extension), the bank, the clinic, the police post (`उजुरी`) and renting a room. The app shows it as *Level 7: Proficiency & Living in Nepal* rather than *Exam & Citizenship* |

The level list is global (`LEVELS` in `Webpage/build.py`). Since 2026-12-04 Nepali ships all ten level folders,
like every other course.

## The gated order, and what each level is *for Nepali*

Parity is enforced at the **topic** level, never by byte-equal lesson counts (AGENTS.md §5), and each level is
authored against **Nepali's own systems** — the Finnish stage "consonant gradation" has no Nepali counterpart,
so the *pedagogy* is mirrored while the *mechanics* are Nepali's. This is the order to author in:

| Level | Nepali's own content for that slot |
|---|---|
| **1.1 Sound & Numbers** | Devanagari letter inventory, pure vowels and the vowel signs (*matras*), aspirated vs unaspirated and dental vs retroflex stops, conjuncts, oral spelling, then counting: base digits, the classifier law (`euta kitaab` / `dui otaa kitaab`), teens and tens (`…हो`/`…तीस`), hundreds and thousands, money, ordinals, fractions, clock time |
| **1.2 Grammar Inventory** | The pronoun table with the **respect ladder**, the `छ`/`हो` present-tense matrix, the negative engine (`छैन` / `होइन` / the `न-` verb prefixes), the question ladder (`के, को, कहाँ, कहिले, किन, कुन, कसरी, कति`) and the location trio (`मा` / `मा छ` / `कहाँ`) |
| **2 Structural Expansion** | Reported speech (`भन्यो`, `भनेर`, `कि`); conditional and perfect (`भए`, `…ेको छ`); past-tense deep dive (simple past, `…न सकें`, `…नुपर्थ्यो`); wishes and the three `भने` if-clause types; **Nepali verb families** (the `-नु` stem classes, transitive/intransitive pairs, causatives, compound verbs like `गरिदिनु`); **noun types and possession** (plural formation, the `-को/-का/-की` genitive series, `आफ्नो`); **infinitives and the verbal noun** (`-नु` vs `-न`, `…न सक्नु/पर्नु`, `-ने`/`-एको` participles); **plurals, quantity and aspect** (classifiers, `थोरै`/`धेरै`, continuous `-दै` vs completed `-एको`) |
| **3 Conversational Flow** | Everyday connectors, turn-taking, softening, reactions, small talk — the conversation blocks of the CEFR spine |
| **3.1 Register** | **Authored 2026-12-04** from Nepali's own register system only (the respect ladder in real use, kinship address, contracted spoken forms, discourse particles, the formal written notice and application, chat Nepali) — never derived from another language's colloquial layer. The 2026-10-17 deferral is closed; the level is flagged for native-speaker review |
| **4 Word Architecture** | Nepali word building: `-वाला`/`-हारू`-style agentives, `-ता`/`-त्व` abstract nouns, the Sanskrit–tatsama layer vs native *tadbhav* vocabulary, compound and reduplicated forms |
| **5 Real-World Scenarios** | Travel, requests, shopping, health, bureaucracy, repair strategies |
| **6 Master Dialogues** | Authentic native folklore — Nepali folk tales and the Nepali *Pañcatantra*-derived tellings children grow up with, never Finnish or Estonian imports. **Verify each tale's name and version against a Nepali collection before authoring this stage** — do not carry over a title from another language's level. Around it: the everyday conversational spine and Nepali culture and daily life. The spoken-register stage that Finnish and Estonian keep inside this level is deferred with Level 3.1 (2026-10-17). |
| **7 Proficiency & Living in Nepal** | **Authored 2026-12-04** as a self-assessed CEFR-aligned practice check plus a Living-in-Nepal situation bank, because no official CEFR Nepali exam exists to mirror. It certifies nothing and says so on the level itself. |

## The three-tier answer convention

Devanagari is the primary script; a learner cannot be expected to read it, type it, or recognise word tiles in
it on day one. Every prompt therefore carries **three tiers**:

| Tier | Lives in | Example |
|---|---|---|
| 1 — Devanagari (native) | column 2, backticked | `म घर जान्छु।` |
| 2 — Romanisation | column 2, in square brackets after the native text | `[Ma ghar jaanchhu.]` |
| 3 — Syllable-stress phonetics | column 3, backticked | `ma GHAR JAAN-chhu.` |

The brackets are **load-bearing**: `build.split_answer()` in `Webpage/build.py` splits the answer cell into
`ans` (Devanagari, what TTS speaks and the microphone matches) and `trans` (the romanisation, what a learner
types in ✍️ Written mode, and the readable text of the 🧩 Blocks tiles — every tile then prints the Devanagari
word beneath it, so a learner sees what `baschhu` looks like written). Tables stay exactly **3 columns** —
invariant 2 in [`.agent/08-invariants-and-traps.md`](../../.agent/08-invariants-and-traps.md) — so never split a
tier into a fourth column.

## Rules that apply to every file here

1. **3-column prompt tables** with `english` in header 0, `pronunciation` in header 2 (invariant 2).
2. **Dual-layer Teacher Insights** — 📐 grammar rule + 🧸 child/foreigner analogy + ✨ paired contrast examples
   (AGENTS.md §2.6).
3. **Interleaved positive/negative paradigms** across grammatical persons (AGENTS.md §2.7).
4. **Gender-balanced English prompts** — ~50/50 *He*/*She*, and the Nepali answer must agree with the
   prompt's gender. Nepali's **pronouns** are gender-neutral (`ऊ` plain he/she, `उनी` respectful, `उहाँ` high
   respect), but the **verb** marks the referent's natural gender in the plain and respectful third person:
   `गर्छ` / `गर्छे`, respectful `गर्छन्` / `गर्छिन्`, past `गयो` / `गई` and `थियो` / `थी`, perfect
   `गरेको` / `गरेकी`; the plain copulas and the `-नुहुन्छ` series are neutral. **Usage tendency:** Nepali
   speakers often refer to a woman one rung higher (`उनी … गर्छिन्`), which is why *she* often surfaces as
   `उनी` — but `उनी` is equally *he (respected)*, and `ऊ … गर्छे` is used of women too. **Respect** (`उसको` vs
   `उनको`, the whole `-नुहुन्छ` ladder) is a separate axis (AGENTS.md §2.8, and
   [`Sources.md`](Sources.md#third-person-gender-agreement--the-heshe-rule)).
5. **Author from Nepali sources, never by translating another target language** (AGENTS.md §5) — see
   [`Sources.md`](Sources.md).
6. **Never split a table with prose.** Close it; if an insight belongs mid-sequence, restart the table with its
   own header row (AGENTS.md §4).
