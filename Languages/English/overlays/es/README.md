# Spanish → English Source Overlay (`es-en`)

Source overlay binding TongueBlock's reusable English Target Spine (`Languages/English/spine/`) to **standard (pan-Hispanic) Spanish** cues, Spanish-reader pronunciation guides, and dual-layer Spanish Teacher Insights (`📐 Regla gramatical` + `🧸 Explicación sencilla` + `✨ Ejemplos de contraste`).

- **Coverage:** all 43 stage files of the spine, same folders and filenames as `overlays/fi/` and `overlays/et/`; every one of the 3,048 spine IDs is bound exactly once to a non-empty Spanish cue.
- **Registered course:** `es-en` in `Webpage/build.py` (standalone `TongueBlock_Spanish_to_English.html`), with Spanish UI strings, a Spanish (Spain) neural cue voice (`es-ES-ElviraNeural` / `es-ES-AlvaroNeural`), a `JOURNEY_PLANS['es-en']` playlist and 18 bilingual Spanish → English coach insights (`05_coach.js`, keys `esen_*`).
- **Lookup shelves:** 8 tappable 4–5 column reference tables, one per stage in `01C_Grammar_Inventory` and `04_Word_Architecture`, mirroring `overlays/fi` and `overlays/et`.
- **Table shape:** `| ID | Spanish prompt | Pronunciation |`, one table per spine lesson, each preceded by its Spanish orientation prose and a dual-layer insight.
- **Cue wording:** neutral standard Spanish checked against RAE / ASALE references (see [`../../Sources.md`](../../Sources.md) §6). Where Peninsular and American usage differ, the cue picks a form understood everywhere or the Peninsular one (`coger el tren`, `móvil`, `piso`); English answers stay British, matching the spine.

## Cue conventions

| Situation | Convention | Example |
|---|---|---|
| Spanish drops the subject or uses ambiguous `su` / `le` | explicit `él` / `ella`, `(de él)` / `(de ella)`, `a él` / `a ella` whenever the answer contains `he/him/his` or `she/her/hers` | `Este asiento es suyo (de ella).` → `This seat is hers.` |
| Register pairs (levels 3B) | `(estándar)` / `(coloquial)` for full vs. reduced speech; `(contracción)` when only the short form is drilled; `(formal)` / `(informal)` / `(directo)` for writing register | `Voy a llamarte esta noche. (coloquial)` → `I'm gonna call you tonight.` |
| Full-form negation drills | `(forma completa)` marks `do not`, `did not`, `have not` rows | `No necesito billete. (forma completa)` → `I do not need a ticket.` |
| Plan vs. arrangement vs. decision | `voy a…` = `going to`; future tense / `ya te…` = `will`; `he quedado…`, `(ya está acordado)` = present continuous | `Hemos quedado el lunes.` → `We are meeting on Monday.` |
| `don't have to` vs. `must not` | `no hace falta que…` vs. `no debes… (está prohibido)` | `No hace falta que esperes aquí.` ↔ `No debes esperar aquí (está prohibido).` |

No two different English answers share a cue anywhere in the overlay.

## Pronunciation notation (for Spanish readers)

Derived row by row from the spine's guide and taught in `01B_Sound_and_Numbers/Stage_01_English_Sound_Lab.md`: stressed syllable in CAPITALS; `ë` = schwa; doubled vowels (`ii`, `uu`, `aa`, `oo`) = long; `th` = Peninsular *z*; `dh` = the soft *d* of *nada*; `j` = English *h* (soft breath); `dy` = English *j*; `sh`, `zh`, buzzing `z`; `v` kept distinct from `b`; `w` as in *huevo*; `gu` before *e/i*; `er` = the vowel of *bird*. No IPA.

## Key Spanish → English contrast priorities

1. **Dropped subject pronoun**: `Es posible` → `It is possible`; every English finite verb needs a subject.
2. **`do`-support**: questions and negatives need `do / does / did` (`Do you speak English?`, never *You speak English?*; `I don't…`, never *I no…*).
3. **`su` / `le` → `his` / `her` / `their` / `your`**, and object pronouns after the verb (`She knows me`).
4. **`ser` / `estar` → one verb `be`**; and `-ing` vs. `-ed` adjectives mapped onto *es* vs. *está* (`boring` / `bored`).
5. **Articles**: zero article for generalisations (`I like coffee` = *Me gusta el café*); `a / an` with professions.
6. **Present perfect with `since` / `for`** where Spanish uses the present (`I have lived here for six years` = *Vivo aquí desde hace seis años*).
7. **Modal trap**: `don't have to` (*no hace falta*) ≠ `must not` (*está prohibido*).
8. **One Spanish verb, two English ones**: `make` / `do`, `say` / `tell`, `borrow` / `lend`, `bring` / `take`.
9. **False friends**: `actually` (*en realidad*), `eventually` (*al final*), `ultimately`, `embarrassed` (≠ *embarazada*), `excited`, `constipated`, `parents`, `agenda`, `compromise`, `sensible`.
10. **Adjective position and order**: adjectives precede the noun, in the order opinion → size → age → colour → origin → material.
11. **Pronunciation**: `b` / `v`, `s` / `z`, `sh` / `ch` / `j`, `th` / `dh`, long vs. short vowels (`ship` / `sheep`), the schwa, silent letters, `-ed` endings, `-teen` vs. `-ty` stress, no epenthetic *e* before `s` + consonant (`scientist`, not *escientist*).
