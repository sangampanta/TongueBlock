# Nepali → English Source Overlay (`ne-en`)

Source overlay binding TongueBlock's reusable English Target Spine (`Languages/English/spine/`) to **standard Nepali** cues in Devanagari, the spine's own Romanised pronunciation guide (explained in Nepali in the Sound Lab), and dual-layer Nepali Teacher Insights (`📐 व्याकरण नियम` + `🧸 सरल व्याख्या` + `✨ तुलनात्मक उदाहरण`).

- **Coverage:** all 43 stage files of the spine, same folders and filenames as `overlays/fi/`, `overlays/et/` and `overlays/es/`; every one of the 3,048 spine IDs is bound exactly once to a non-empty Nepali cue.
- **Registered course:** `ne-en` in `Webpage/build.py` (standalone `TongueBlock_Nepali_to_English.html`).
- **Lookup shelves:** 8 tappable 4–5 column reference tables, one per stage in `01C_Grammar_Inventory` and `04_Word_Architecture`, mirroring the other overlays.
- **Table shape:** `| ID | Nepali prompt | Pronunciation |`, one table per spine lesson, each preceded by its Nepali orientation prose and a dual-layer insight. The pronunciation column inherits the spine guide (`—`), because the English answer is what the learner says.
- **Cue wording:** standard written Nepali (Nepal Academy *नेपाली बृहत् शब्दकोश* spelling). English answers stay British, matching the spine.

## Cue conventions

| Situation | Convention | Example |
|---|---|---|
| Nepali verb does not mark the English gender (`उसले`, `उसलाई`, `ऊ` with a gender-neutral verb, perfect participles in the plural) | `(पुरुष)` / `(महिला)` after the pronoun whenever the answer contains `he/him/his` or `she/her/hers`; a gendered verb (`गयो` / `गई`, `छ` / `छे`) is kept as well | `ऊ (महिला) हिजो बिहान हिँडी।` → `She walked yesterday morning.` |
| Respect level | `तिमी` by default; `तपाईं` + `-नुहुन्छ` in service, workplace and first-contact scenes; `उहाँ` for respected third persons | `तपाईं के काम गर्नुहुन्छ?` → `What do you do for a living?` |
| Register pairs (level 3.1) | `(मानक)` / `(बोलचाल)` for full vs. reduced speech; `(छोटो रूप)` when only the short form is drilled; `(औपचारिक)` / `(अनौपचारिक)` / `(सीधा)` for writing register | `म आज राति तिमीलाई फोन गर्नेछु। (बोलचाल)` → `I'm gonna call you tonight.` |
| Full-form negation drills | `(पूरा रूप)` marks `do not`, `did not`, `have not` rows | `म घर गइनँ। (पूरा रूप)` → `I did not go home.` |
| Plan vs. arrangement vs. decision | `… गर्ने विचारमा छु` = `going to`; `-नेछु` = `will`; `-दैछु` + time = present continuous | `हामी सोमबार भेट्दैछौँ।` → `We are meeting on Monday.` |
| `don't have to` vs. `must not` | `-नुपर्दैन` vs. `-नै हुँदैन` | `तिमीले अहिले तिर्नुपर्दैन।` ↔ `तिमीले अहिले तिर्नै हुँदैन।` |
| `wake up` vs. `get up`, `look for` vs. `look up`, `borrow` vs. `lend` | distinct Nepali verbs (`ब्युँझनु` / `ओछ्यानबाट उठ्नु`, `खोज्नु` / `(अनलाइनमा) हेर्नु`, `सापट लिनु` / `सापट दिनु`) | `म सात बजे ब्युँझन्छु।` → `I wake up at seven.` |

No two different English answers share a cue anywhere in the overlay.

## Pronunciation notation

The spine's Romanised respelling, explained once in Nepali in `01B_Sound_and_Numbers/Stage_01_English_Sound_Lab.md`: stressed syllable in CAPITALS; `uh` = schwa; `ee` / `oo` = long vowels; `th` = tongue between the teeth, breath only (not *थ*); `dh` = the voiced partner (not *द*); `v` / `w` / `f` / `z` / `sh` / `ur` each with a Nepali articulatory note. No IPA.

## Key Nepali → English contrast priorities

1. **Word order**: Nepali SOV → English SVO; connectors and postpositions become clause-initial conjunctions and prepositions (`because it was raining`, `on the table`).
2. **`be` with articles**: `a` / `an` / `the` have no Nepali counterpart; `There is / There are` for existence.
3. **One verb form for all persons**: English past `went` serves every person and gender, where Nepali has `गएँ / गयो / गई / गए`.
4. **`do`-support** for questions and negatives (`Do you…?`, `I don't…`), where Nepali uses `के` and a negative verb suffix.
5. **Gender lives in the pronoun**: `he` / `she` must be chosen even where the Nepali verb is neutral.
6. **Respect is not grammatical**: `you` covers `तँ / तिमी / तपाईं / हजुर`; politeness moves into `could`, `would`, `please`.
7. **Present perfect + `for` / `since`** where Nepali uses the present (`I have lived here for six years` = *म छ वर्षदेखि यहाँ बस्छु*).
8. **Modal trap**: `don't have to` (*-नुपर्दैन*) ≠ `must not` (*-नै हुँदैन*).
9. **One Nepali verb, two English ones**: `गर्नु` → `make` / `do`; `भन्नु` → `say` / `tell`; `सापट` → `borrow` / `lend`; `ल्याउनु / लैजानु` → `bring` / `take`.
10. **Pronunciation**: `th` / `dh` (not *थ / द*), `v` / `w`, `f` (not *फ*), `z` (not *ज*), long vs. short vowels (`ship` / `sheep`), the schwa, consonant clusters without an inserted vowel (`school`, not *इस्कूल*), `-teen` vs. `-ty` stress.
