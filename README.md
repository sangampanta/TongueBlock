# TongueBlock — The Building-Block Method Multi-Language Platform

This workspace is a self-study platform for learning languages using **The Building-Block Method**: understand the pattern, pause, construct the sentence, and say it aloud — no memorizing isolated word lists, no drills on grammar rules in the abstract.

The app contains all 30 directed pairs among English, Finnish, Estonian, Nepali, Spanish and Azerbaijani. Each course joins a target-language spine to a learner-language overlay. Newly integrated routes show their preview status and exclude held stages.

## Languages

| Language | Course folder | Status |
|---|---|---|
| Estonian | [`Languages/Estonian/`](Languages/Estonian/) | Complete (Levels 1–7: Foundation Blocks, Sound & Numbers Toolkit, Structural Expansion, Conversational Flow, Word Architecture, Real-World Scenarios, Master Dialogues, Exam & Certification) |
| Finnish | [`Languages/Finnish/`](Languages/Finnish/) | Complete (Levels 1–7: Foundation Blocks, Sound & Numbers Toolkit, Structural Expansion, Conversational Flow, Word Architecture, Real-World Scenarios, Master Dialogues, Exam & Certification) |
| Spanish (Spain) | [`Languages/Spanish/`](Languages/Spanish/) | Complete (all 10 levels: Levels 1–7 plus Sound & Numbers, Grammar Inventory and the Peninsular Spoken & Written Register) — see [`Languages/Spanish/README.md`](Languages/Spanish/README.md) |
| Nepali | [`Languages/Nepali/`](Languages/Nepali/) | Complete (all 10 levels, Devanagari + Romanised tier + phonetics; Level 3.1 built from Nepali's own register system, Level 7 a self-assessed CEFR-aligned practice check plus a Living-in-Nepal situation bank) — see [`Languages/Nepali/README.md`](Languages/Nepali/README.md) |
| English (for speakers of Finnish, Estonian, Spanish, Nepali and Azerbaijani) | [`Languages/English/`](Languages/English/) | Complete (all 10 levels: one shared English spine with a source-language overlay per course) — see [`Languages/English/README.md`](Languages/English/README.md) |
| Azerbaijani | [`Languages/Azerbaijani/`](Languages/Azerbaijani/) | English → Azerbaijani and Azerbaijani → English / Estonian courses — see [`Languages/Azerbaijani/README.md`](Languages/Azerbaijani/README.md) |

More languages may be added in the future — see [Adding a new language](#adding-a-new-language--ai-orchestration).

## How the method works

1. Read the English prompt and pause.
2. Build the sentence in the target language **aloud** before looking at the answer.
3. Say the answer twice: slowly for structure, then naturally for rhythm.
4. Keep the English prompt visible, but do not memorize isolated word lists.

Chapters are written as recording scripts. A future audio version should leave a generous pause after every prompt, so each file can be handed to a TTS/NotebookLM prompt as-is.

## Common structure of every language

Each language folder follows the TongueBlock Construction System — the **ten level folders**: the nine shared
**Standard Core** levels plus the language-specific **Register** level:

| Level | Folder | Stages / Units | Focus |
|---|---|---|---|
| Level 1: Foundation Blocks | `01_Foundation_Blocks/` | 8 stages | Sentence building, present tense, cases, negation, questions, commands, future and past |
| Level 1.1: Sound & Numbers | `01B_Sound_and_Numbers/` | 8 stages | The Toolkit & Momentum Bridge: vowels, beats, geminates, spoken alphabet, counting law, teens & tens, money, ordinals, and an ordered recital/counting-ladder review |
| Level 1.2: Grammar Inventory | `01C_Grammar_Inventory/` | 4 stages | The Lookup Shelf: Level 1 pronoun and case table, present-tense person matrix, negative engine, and the question-and-location ladder |
| Level 2: Structural Expansion | `02_Structural_Expansion/` | 8 stages | Conditional, reported speech, participles, complex clauses and fluent repair |
| Level 3: Conversational Flow | `03_Conversational_Flow/` | 5 stages | Everyday expressions and conversational fluency |
| Level 3.1: Spoken & Written Registers | `03B_Register/` | 6 stages | Register control: informal writing (chat / SMS conventions, dropped endings) and colloquial speech (*puhekieli* / *kõnekeel*), taught as one system. **Finnish only so far** — a register system is never derived from another language's |
| Level 4: Word Architecture | `04_Word_Architecture/` | 9 stages | Word families, compounds, suffixes, case families and high-frequency vocabulary |
| Level 5: Real-World Scenarios | `05_Real_World_Scenarios/` | 6 stages | Applied translation drills for first contact, travel, requests, conversation and coverage gaps |
| Level 6: Master Dialogues | `06_Master_Dialogues/` | 4 stages | Conversational building blocks & dialogues |
| Level 7: Exam & Certification | `07_Exam_Certification/` | 7 stages | Full CEFR Examination continuum (A1 Beginner through C2 Mastery) |

Level folders also contain copy-ready audio prompt generation templates (`Level_*_Prompt.md`), and each language folder opens with a `README.md` describing that language's course map, key principles and folder structure.

## Adding a new language & AI Orchestration

To add a new language, expand lessons, or contribute new curriculum, see the comprehensive [AGENTS.md](AGENTS.md) orchestration guide.

Brief summary for adding e.g. *German*:
1. Create a folder `Languages/German/` mirroring the structure (`01_Foundation_Blocks/`, `01B_Sound_and_Numbers/` … `07_Exam_Certification/`).
2. Adapt the chapter structure and English prompts, ensuring native linguistic accuracy and phonetic guides.
3. Update `Webpage/build.py` with the language flag and name.
4. Run `python3 Webpage/build.py` to compile into the web app.

## Scope note

All courses here are original constructive adaptations designed for active self-study. Examples should be checked with a fluent speaker before recording; case choice and aspect can depend on context.

## Contributing

Corrections, better explanations and new languages are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md),
fork the repository and open a pull request. Sangam Panta reviews and merges every change, and only `main`
in this repository is deployed to [tongueblock.pages.dev](https://tongueblock.pages.dev).

## Neural voices

The hosted app speaks with Microsoft neural voices through the `/api/tts` Cloudflare function, using an
Azure AI Speech key that is stored only in the deployment's settings. The voices are a Microsoft service and
are not covered by this repository's licence. To use them in your own copy, set your own `TTS_KEY` and
`TTS_REGION`; without them the app uses the voices built into the device. See
[Edge, deployment and PWA](.agent/07-edge-deployment-and-pwa.md#speech-credentials).

## Licence

**© 2026 Sangam Panta — CC BY-NC-SA 4.0.** TongueBlock is licensed under the
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International Licence](https://creativecommons.org/licenses/by-nc-sa/4.0/).
The full legal code is in [LICENSE](LICENSE).

| | |
|---|---|
| ✅ **Share** | Copy and redistribute the app and its lessons in any medium or format — use it, download it, hand it to a friend |
| ✅ **Adapt** | Change it, fix it, improve it, add a language |
| ✅ **Attribution** | Give appropriate credit, link to the licence, and indicate if changes were made |
| ❌ **NonCommercial** | You may not use the material for commercial purposes |
| 🔁 **ShareAlike** | If you remix, transform, or build upon the material, distribute your version under this same licence |

In short: **free for everyone to use, download, share and improve; nobody may use it commercially.** The licence notice travels with the
app — it is embedded as a comment at the top of every generated HTML artifact and shown in Settings → About and the
site footer.
