# Learn Estonian — The Building-Block Method Course

An English → Estonian self-study course built around constructive building-block principles: understand the pattern, pause, construct the sentence, and say it aloud. Every learner-facing chapter in this project is Estonian-specific.

## Folder layout (target spine + source overlays)

Estonian is authored as a **target spine** plus one **overlay per learner language**:

```text
Languages/Estonian/
├── language.json             profile: names, flag, level names written in Estonian
├── Sources.md                Estonian authorities
├── spine/<Level>/Stage_*.md  | ID | Estonian answer | Pronunciation |   (et.01.01.001 …)
└── overlays/
    └── en/                   English → Estonian (course id `et`)
        ├── course.json
        └── <Level>/Stage_*.md   lesson text, Teacher Insights, | ID | English prompt | Pronunciation |
```

An Estonian answer or pronunciation is edited **once, in the spine**, and every course into Estonian uses it. The
lesson text, Teacher Insights and the cue for each ID belong to the overlay, because they are written for a
speaker of that source language. A new course into Estonian (for example Azerbaijani → Estonian) is a new
`overlays/<src>/` folder with the same file names; it does not copy or change the spine.

## Course map

| Level | Stages / Units | Focus |
|---|---:|---|
| Level 1: Foundation Blocks | 8 stages | Sentence building, present tense, cases, negation, questions, commands, future and past |
| Level 1.1: Sound & Numbers | 8 stages | The Toolkit & Momentum Bridge: vowels, beats, geminates, spoken alphabet, counting law, teens & tens, money, the full ordinal ladder, fractions, clock time and quantities, plus an ordered recital/counting-ladder review |
| Level 1.2: Grammar Inventory | 4 stages | The Lookup Shelf: the Level 1 pronoun and case table, the present-tense person matrix, the negative engine, and the question-and-location ladder |
| Level 2: Structural Expansion | 8 stages | Conditional, reported speech, participles, complex clauses, fluent repair, verb classes & grade shift, noun types, the *ma*/*da* infinitives and the `-mine` verbal noun, plural partitive and aspect |
| Level 3: Conversational Flow | 5 stages | Everyday expressions, conversational fluency, question words and contrasts (`kui`/`nagu`, `või`/`vaid`), comparing and describing, and the everyday vocabulary fields |
| Level 3.1: Spoken & Written Registers | 6 stages | The four register channels (*kirjakeel* ↔ *kõnekeel*), short vs. emphatic pronouns (`ma/sa/ta` vs. `see/need`), `olema` (`pole`, `polnud → polnd`, `oon`), verb shortenings (`lähme`, `-nud → -nd`, invariant `-ks`), clitics (`-gi/-ki` vs. `ka`, `sellest → sest`), `-kend` tens & digital clock time, discourse particles (`kuule`, `ju`, `ikka`, `küll`, `ega`), and informal chat vs. formal writing |
| Level 4: Word Architecture | 9 themed stages | Word families, compounds, suffixes, case families, high-frequency vocabulary, verb rection (*rektsioon*) and transitivity, relative pronouns and clitics |
| Level 5: Real-World Scenarios | 6 stages | Applied translation drills for first contact, travel, requests, conversation, gap drills, and the full local-case ladder |
| Level 6: Master Dialogues | 4 stages | Conversational building blocks, forest fables, Nordic culture and daily life, spoken registers and discourse |
| Level 7: Exam & Certification | 7 stages | Full CEFR Examination continuum (A1 Beginner to C2 Mastery) plus a situation bank |

## How to study

1. Read the English prompt and pause.
2. Build the Estonian sentence aloud before looking at the answer.
3. Say the answer twice: slowly for structure, then naturally for rhythm.
4. Keep the English prompt visible, but do not memorize isolated word lists.

The chapters are written as recording scripts. A future audio version should leave a generous pause after every prompt.

## Estonian principles used throughout

| English idea | Estonian tool | Example | Pronunciation |
|---|---|---|---|
| I am / you are | one verb: `olema` | `Ma olen valmis.` — I am ready. | `Mah OH-lehn VAHL-mees.` |
| I do not | `ei` + short present form | `Ma ei tea.` — I do not know. | `Mah ay teh-ah.` |
| there is/are | `on` / `ei ole` | `Siin on raamat.` — There is a book here. | `Seen ohn RAH-maht.` |
| to be able / can | `saama` + `-da` infinitive | `Ma saan tulla.` — I can come. | `Mah sahn TOOL-lah.` |
| will / going to | present + time word, or `hakkama` + `-ma` | `Ma tulen homme.` / `Ma hakkan õppima.` | `Mah TOO-lehn HOHM-meh.` / `Mah HAHK-kahn UH-pee-mah.` |
| possession | `mul on` | `Mul on aega.` — I have time. | `Mool ohn eye-gah.` |
| object | partitive or total object | `Ma loen raamatut.` / `Ma lugesin raamatu läbi.` | `Mah loh-ehn RAH-mah-toot.` / `Mah LOO-gheh-seen RAH-mah-too LAH-bee.` |

Estonian has no articles or grammatical gender. Word order is flexible, but the neutral spoken pattern is usually subject–verb–object. Stress is normally on the first syllable; long sounds and consonants must be held clearly.

## Folder structure

- `01_Foundation_Blocks/` — Level 1: Foundation Blocks (8 Stages: `Stage_01_Foundations.md` through `Stage_08_Past_Tense_and_Review.md`)
- `01B_Sound_and_Numbers/` — Level 1.1: Sound & Numbers (8 Stages: `Stage_01_The_Sound_Lab.md` through `Stage_08_Fractions_Clock_and_Quantities.md`)
- `01C_Grammar_Inventory/` — Level 1.2: Grammar Inventory (4 Stages: `Stage_01_The_Pronoun_Table.md` through `Stage_04_The_Question_Ladder_and_Location_Trio.md`) — the Level 1 lookup shelf, consolidation only
- `02_Structural_Expansion/` — Level 2: Structural Expansion (8 Stages: `Stage_01_Review_and_Subjunctive.md` through `Stage_08_Plural_Partitive_and_Aspect.md`)
- `03_Conversational_Flow/` — Level 3: Conversational Flow (5 Stages: `Stage_01_Everyday_Expressions.md` through `Stage_05_Everyday_Vocabulary_Fields.md`)
- `03B_Register/` — Level 3.1: Spoken & Written Registers (6 Stages: `Stage_01_The_Register_Map.md` through `Stage_06_Register_Practicum.md`)
- `04_Word_Architecture/` — Level 4: Word Architecture (9 Stages: `Stage_01_Word_Families.md` through `Stage_09_Relative_Pronouns_and_Clitics.md`)
- `05_Real_World_Scenarios/` — Level 5: Real-World Scenarios (6 Stages: `Stage_01_First_Contact.md` through `Stage_06_Local_Case_Ladder.md`)
- `06_Master_Dialogues/` — Level 6: Master Dialogues (4 Stages: `Stage_01_Conversational_Foundations.md` through `Stage_04_Spoken_Registers_and_Discourse.md`)
- `07_Exam_Certification/` — Level 7: Exam & Certification (7 Stages: `Stage_01_A1_Beginner_Exam.md` through `Stage_07_YKI_Situation_Bank.md`)
`Source/` is archival material only and is intentionally not presented as Estonian course content.

Copy-ready audio prompt generation templates:

- [Level_01_Prompt.md](01_Foundation_Blocks/Level_01_Prompt.md)
- [Level_01B_Prompt.md](01B_Sound_and_Numbers/Level_01B_Prompt.md)
- [Level_02_Prompt.md](02_Structural_Expansion/Level_02_Prompt.md)
- [Level_03_Prompt.md](03_Conversational_Flow/Level_03_Prompt.md)
- [Level_04_Prompt.md](04_Word_Architecture/Level_04_Prompt.md)
- [Level_05_Prompt.md](05_Real_World_Scenarios/Level_05_Prompt.md)

## Scope note

This is an original constructive Estonian adaptation designed for active self-study. Examples should be checked with a fluent speaker before recording; Estonian case choice can depend on context and aspect.
