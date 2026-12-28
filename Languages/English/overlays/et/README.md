# Estonian → English Source Overlay (`et-en`)

This directory contains the **Estonian speaker overlay** for TongueBlock's reusable **English Target Spine** (`Languages/English/spine/`).

## Structure

- Mirrors all **10 levels** (`01_Foundation_Blocks` through `07_Exam_Certification`) and all **43 stage files** of `Languages/English/spine/`.
- Every prompt row binds 1:1 to its canonical Spine ID (`en.<level>.<stage>.<seq>`), supplying:
  - Idiomatic standard Estonian prompts (with explicit `(mees)` / `(naine)` gender disambiguation whenever Estonian `ta`/`tema` maps to English `he`/`she`/`him`/`her`/`his`/`hers`),
  - Estonian-friendly phonetic pronunciation guides (`dh`, `th`, `sh`, `tsh`, `dzh`, stressed syllables capitalized),
  - Dual-layer Teacher Insights (`📐 Grammatikareegel` + `🧸 Lihtne seletus` + `✨ Võrdlusnäited`) tailored specifically to Estonian ↔ English contrasts,
  - Tappable 4–5 column reference lookup tables across `01C_Grammar_Inventory` and `04_Word_Architecture`.

## Key Estonian → English Contrast Priorities

1. **Articles (`a / an / the / Ø`)** where Estonian uses word order and context.
2. **Gender split (`tema / ta` → `he / she`, `him / her`, `his / hers`)**.
3. **Question & negation engine (`kas` → `do / does / did`-support and `be`-inversion)**.
4. **Prepositions (`in / on / at / to / from`)** replacing Estonian local cases (`-s`, `-st`, `-sse`, `-l`, `-lt`, `-le`).
5. **Modal & tense traps**: `don't have to` (*ei pea*) ≠ `must not` (*ei tohi*); `if` + past simple → `would` (never `if I would`); Present Continuous vs. Present Simple; Present Perfect vs. Past Simple.
6. **Uncountable nouns** (`information`, `advice`, `feedback`, `news`, `luggage`, `furniture`).
