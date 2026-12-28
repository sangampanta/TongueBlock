# Azerbaijani → English Source Overlay (`az-en`)

This directory contains the **Azerbaijani speaker overlay** (standard North Azerbaijani, official 32-letter Latin script of the Republic of Azerbaijan) for TongueBlock's reusable **English Target Spine** (`Languages/English/spine/`).

## Structure

- Mirrors all **10 levels** (`01_Foundation_Blocks` through `07_Exam_Certification`) and all **43 stage files** of `Languages/English/spine/`.
- Every prompt row binds 1:1 to its canonical Spine ID (`en.<level>.<stage>.<seq>`), supplying:
  - Idiomatic standard North Azerbaijani prompts (with explicit `(kişi)` / `(qadın)` gender disambiguation whenever Azerbaijani `o`/`onun` maps to English `he`/`she`/`him`/`her`/`his`/`hers`),
  - Azerbaijani-friendly phonetic pronunciation guides (`dh`, `th`, `sh`, `ch`, `dzh`/`j`, `w`, stressed syllables capitalized),
  - Dual-layer Teacher Insights (`📐 Qrammatika qaydası` + `🧸 Sadə izah` + `✨ Müqayisəli nümunələr`) tailored specifically to Azerbaijani ↔ English contrasts,
  - Tappable 4–5 column reference lookup tables across `01C_Grammar_Inventory` and `04_Word_Architecture`.

## Key Azerbaijani → English Contrast Priorities

1. **Articles (`a / an / the / Ø`)** where Azerbaijani uses bare nouns, `bir`, or accusative `-ı/-i/-u/-ü`.
2. **Word order shift (SOV → SVO)**: moving the verb from the end of the sentence directly after the subject.
3. **Gender split (`o / onun` → `he / she`, `him / her`, `his / hers`)**.
4. **Question & negation engine (`-mı` / intonation → `do / does / did`-support and `be`-inversion)**.
5. **Prepositions (`in / on / at / to / from`)** replacing Azerbaijani case suffixes (`-da/-də`, `-dan/-dən`, `-a/-ə`).
6. **Sounds absent in Azerbaijani**: `/θ/`, `/ð/`, `/w/`, and `/ŋ/`.
7. **Modal & tense traps**: `don't have to` (*məcbur deyilsən*) ≠ `must not` (*olmaz*); `if` + past simple → `would` (never `if I would`); Present Continuous vs. Present Simple; Present Perfect vs. Past Simple.
8. **Uncountable nouns** (`information`, `advice`, `feedback`, `news`, `luggage`, `furniture`).
