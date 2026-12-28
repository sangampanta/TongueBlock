# Nepali Sources & Checking Order

Per AGENTS.md §5, Nepali content is authored **from Nepali-language references**, never by machine-translating
Finnish or Estonian. This file records what was used and the order to check a new form in.

## Authorities

| Source | What it settles | Link |
|---|---|---|
| **नेपाल प्रज्ञा प्रतिष्ठान** (Nepal Academy) — *नेपाली बृहत् शब्दकोश* | The standard dictionary: spelling, gender/class, spelling of loans | <https://np.wikipedia.org/wiki/नेपाल_प्रज्ञा_प्रतिष्ठान> |
| **नेपाली वर्णमाला / वर्णविन्यास** references | Devanagari orthography, conjuncts (`क्ष`, `त्र`, `ज्ञ`), `श/ष/स`, `इ/ई`, `उ/ऊ` lengths | — |
| **व्याकरणचन्द्रोदय / माध्यमिक नेपाली व्याकरण** (school grammar references) | Case markers (`ले`, `लाई`, `मा`, `सँग`, `बाट`), verb agreement, honorific levels | — |
| **The Constitution of Nepal (2015) नेपालको संविधान** and government notices | The formal written register, official vocabulary | <https://www.lawcommission.gov.np/> |
| **Real Nepali conversations** (native speaker review) | Spoken cadence, the honorific choice in context, whether a phrase actually sounds natural | — |
| **CEFR-aligned Nepali coursebooks** (e.g. *Nepali in Use*, Tribhuvan University teaching materials) | Learner-friendly sequencing of A1 → B1 material | — |
| **Wiktionary conjugation tables** — [`गर्नु`](https://en.wiktionary.org/wiki/%E0%A4%97%E0%A4%B0%E0%A5%8D%E0%A4%A8%E0%A5%81) and [`हुनु`](https://en.wiktionary.org/wiki/%E0%A4%B9%E0%A5%81%E0%A4%A8%E0%A5%81) | The complete masculine/feminine finite paradigm for a regular and for the irregular verb: present, negative, simple past, past negative, habitual past, perfect, at plain / respectful / high-respect levels | linked |
| **English Wikipedia — [_Nepali grammar_](https://en.wikipedia.org/wiki/Nepali_grammar)** | Pronoun inventory ("pronouns do not distinguish gender"), 3rd-person middle-grade/plural masculine `छन्/हुन्छन्` vs feminine `छिन्/हुन्छिन्` | linked |
| **Tribhuvan University eLibrary grammar theses** | The finding that Nepali distinguishes gender in the **third-person low- and middle-respect singular** (where Bhojpuri does not) | <https://elibrary.tucl.edu.np/> |
| **Turnbull, *Nepali Grammar* (1887)** | Historical paradigm evidence: 3sg feminine past `garina` (गरिन), the feminine negative past, and the colloquial/prescriptively-discouraged `छे` copula | <https://archive.org/details/nepaligrammarvoc0000turn> |
| **NepaliSabda dictionary** | Attested word-level forms, e.g. `गइन` "she did not go" (explicitly distinguished from affirmative `गइन्`) | <https://nepalisabda.com/> |
| **Shrestha (2024), *Proceedings of the Linguistic Society of America* 9(1)** | 3rd-person honorific/gender agreement in a corpus; feminine `-छे`/`-छिन्`; the usage finding that women are referred to with more MedHon/HiHon forms | <https://doi.org/10.3765/plsa.v9i1.5647> |

## Checking order

1. **Spelling and word class** — *नेपाली बृहत् शब्दकोश* / Nepal Academy dictionary.
2. **Verb form** — build the whole paradigm (present, negative, past, respect level) before writing one prompt;
   a lone form invites errors in agreement.
3. **Case marker** — confirm the marker the verb actually governs (`-लाई` for the object of `दिनु`, `-सँग` for
   `कुरा गर्नु`), not the marker an English preposition suggests.
4. **Register** — formal written vs everyday spoken; the app drills the standard, and marks spoken variants as
   recognition material only.
5. **Native speaker review** — the final gate for cadence and naturalness, especially for phonetics: every
   phonetic guide is a claim about stress and length.

## Third-person gender agreement — the he/she rule

Researched 2026-10-22 after the owner reported that the Lesson Guide taught *He and She* as one answer. The **pronouns** really are shared, but the old course then kept every third-person verb masculine and deliberately avoided the feminine forms — that was the defect. The standard language distinguishes the natural gender of a third-person referent on the **verb** in the plain and respectful rungs:

The full evidence base — pronoun inventory, masculine/feminine paradigms for five verbs, the owner's-example verdict, usage tendency, 15 cited sources with confidence tags, and the native-check list — is the research brief [`00-Development/Nepali-Gender-Agreement-Research.md`](../../00-Development/Nepali-Gender-Agreement-Research.md).

| Slot | Plain masculine | Plain feminine | Respectful masculine | Respectful feminine | High respect (neutral) |
|---|---|---|---|---|---|
| present habitual + | `गर्छ` *garchha* | `गर्छे` *garchhe* | `गर्छन्` *garchhan* | `गर्छिन्` *garchhin* | `गर्नुहुन्छ` |
| present habitual − | `गर्दैन` *gardaina* | `गर्दिने` *gardine* | `गर्दैनन्` *gardainan* | `गर्दिनन्` *gardinan* | `गर्नुहुन्न` |
| simple past + | `गर्यो` *garyo* | `गरी` *gari* | `गरे` *gare* | `गरिन्` *garin* | `गर्नुभयो` |
| simple past − | `गरेन` *garena* | ⚠️ **not drilled** — school dictionaries and Turnbull 1887 give `गरिन` *garin* (no halant), while Wiktionary's `-इने` looks like a passive/gerundive homograph; rows needing it use a perfect negative instead | `गरेनन्` *garenan* | ⚠️ **not drilled** (Wiktionary only) | `गर्नुभएन` |
| past habitual | `गर्थ्यो` *garthyo* | `गर्थी` *garthi* | `गर्थे` *garthe* | `गर्थिन्` *garthin* | `गर्नुहुन्थ्यो` |
| past copula | `थियो` *thiyo* | `थी` *thee* | `थिए` *thie* | `थिइन्` *thiin* | `हुनुहुन्थ्यो` |
| existential copula + | `छ` *chha* | `छ` *(same)* | `छन्` *chhan* | `छिन्` *chhin* | `हुनुहुन्छ` |
| existential copula − | `छैन` *chaina* | `छैन` *(same)* | `छैनन्` *chainan* | `छैनन्` *(standard for both genders; `छैनिन्` is popular/poetic — recognition only)* | `हुनुहुन्न` |
| continuous present | `गर्दै छ` *gardai chha* | `गर्दै छ` *(same)* | `गर्दै छन्` | `गर्दै छिन्` | `गर्दै हुनुहुन्छ` |
| perfect | `गरेको छ` *gareko chha* | `गरेकी छ` *gareki chha* | `गरेका छन्` | `गरेकी छिन्` *gareki chhin* | `गर्नुभएको छ` |

- **Pronouns are respect rungs, not genders**: `ऊ` (plain), `उनी` (respectful), `उहाँ` (high respect) — each serves a man or a woman. `उनी` is **not** "she": a respected man is `उनी गर्छन्`, a respected woman is `उनी गर्छिन्`; the pronoun is identical.
- **Usage tendency, not grammar**: Nepali speakers commonly refer to a woman at the middle (respectful) rung — so *she* often surfaces as `उनी … गर्छिन्` — which is why the owner heard "She = उनी". `उनी` is equally *he (respected)*, and `ऊ … गर्छे` is used of a woman too. Teach the tendency as a usage note; never as a pronoun gender. (Corpus evidence: Shrestha 2024, LSA *Proceedings* 9(1).) 
- **Not every sentence differs**: the plain copulas (`ऊ यहाँ छ` = *he/she is here*), the plain continuous (`ऊ जाँदै छ`), dative/impersonal constructions (`मन पर्छ`, `लाग्छ`, `चाहिन्छ`) and every high-respect `-नुहुन्छ` form are genuinely gender-neutral. Where the construction is neutral the course keeps one answer; everywhere else the verb follows the English prompt's gender.
- **Three high-risk categories are deliberately NOT drilled**: (1) the **feminine simple-past negative** — the likely standard shape is `गरिन / गइन / भइन` (no halant; Turnbull 1887 *garina*, NepaliSabda `गइन` "she did not go"), but it is still on native review, so rows needing a negative past are restructured with a perfect negative (`… गरेकी छैन`) or a high-respect neutral (`… गर्नुभएन`); (2) **feminine plural agreement** — standard modern third-person plural is gender-neutral (`छन् / गर्छन् / गरे / गर्दैनन्`); `छिन् / गर्छिन् / गरिन्` are singular respectful-feminine; (3) `छैनिन्` — attested in popular/poetic usage but absent from the authoritative paradigms (use `छैनन्`). All three are on the native-review list below.
- **Where it is drilled**: Level 1 Stage 1 Lesson 3 (*Two Dials: Respect and Gender*); Level 1.2 Stage 1 (pronoun rack + gender dial), Stage 2 (present matrix `-छ`/`-छे`, `-छन्`/`-छिन्`), Stage 3 (negative engine `-दैन`/`-दिने`, `-दैनन्`/`-दिनन्`); and every later level's he/she prompts.
- **Audit**: `python3 Webpage/verify_prompts.py` enforces the answer/reading pairing. A prompt whose English refers to a woman must not end in a masculine-only third-person form (`-छन्`, `-यो`, `-दैन`, `-थ्यो`, `-एको`) unless the construction is one of the neutral ones above.
- **Orthography**: the feminine 3sg past ends in **long ी (U+0940)** — `गरी`, `भनी`, `दिई`, `गई`, `दिइन्`, `गइन्` — while the absolutive "having done" ends in **short ि (U+093F)**: `गरि`, `भनि`, `दिइ`, `गइ`. Never mix the two code points.


## Romanisation policy — one spelling per word

Because `ans` and `trans` are word-parallel, the two tiers can be aligned word by word, which turns the whole
course into `(Devanagari word → romanisation)` pairs and makes an inconsistency **machine-detectable**. That
audit is the reason the corpus went from **46 words spelled two ways to none**:

- **Run it after any authoring batch.** Align every prompt's two tiers, collect the romanisations per Devanagari
  word, and report every word with more than one. A new level that introduces its own reading of an old word
  shows up immediately.
- **The canonical form is the corpus majority for that word**, with ties broken toward the Devanagari (a long
  vowel matra written doubled). Postpositions are the exception: each one is spelled one way **everywhere**
  (`-लाई` = `lai`, `-बाट` = `bata`, `-मा` = `maa`, `-सँग` = `sanga`, `-भन्दा` = `bhanda`, `-सम्म` = `samma`),
  chosen by their total count across the course rather than per compound word.
- **`व` is written `w`** (`wataa`, `wichaarmaa`, `aawashyak`, `warsha`), as the level-1.1 author recorded; it is
  often *spoken* `b`, and the phonetics column carries that.
- Two words legitimately appear with two romanisations and are **not** defects: `ऊ` (`u` the pronoun versus *Oo*
  the vowel's name) and `दिन` (`din` *day* versus `dina` *to give*).
- **The long-vowel question is still open.** The majority produced `paani`, `chiya`, `saathi`, `garmi`, `thulo`,
  `kafi`, `sadhain` where the matras are long (`पानी`, `चिया`, `साथी`, `गर्मी`, `ठूलो`, `कफी`, `सधैं`), while
  `khoosee`, `nepaaleemaa`, `aaeka`, `risaaeko` follow the matras. Both are accepted from learners (`romanNorm()`
  collapses `aa`→`a`, `ee`→`i`, `oo`→`u`), so this is a **display** question: a native reviewer should settle
  whether to double long vowels everywhere and, if so, the sweep is one pass over these seven words.

## Folklore sources — what Level 6 may use, and how it must be credited

Researched 2026-10-17 for the folklore stage (Level 6). One finding shapes the whole stage: **Nepali's
best-attested *named* tales are Newar — Nepal Bhasa titles from the Kathmandu Valley — not pan-Nepali, and its
animal fables are Panchatantra-derived.** Each tale therefore carries its own credit line, and the rule that
follows from it is absolute: **never label a Newar or a Kirati tale simply "Nepali folklore."**

### The four Newar tales (credit: *Newar / Kathmandu Valley telling*, Nepal Bhasa title)

| Tale | Title (Nepal Bhasa) | Roles | Source |
|---|---|---|---|
| Old Nanny Goat | `धों च्वलेचा` *Dhon Cholechā* | cruel stepmother · virtuous stepdaughter `पुन्थखु मैंचा` · the goat who feeds her · the stepsister (the fool) · Lakhey demons | Karuna Kar Vaidya, *Folk Tales of Nepal: First Series* (1961), 1–13; Kansakar, *Nyakan Bakhan* (1966), 1 |
| The Sparrow's Lost Bean | `चखुंचायागु तंगु कयगु` *Chakhunchāyāgu Tangu Kaygu* | sparrow (weak claimant) · five officials, an escalating ladder of cowards · an ant (the small trickster who wins) · the king's elephant (comic leverage) | Kansakar, *Nyakan Bakhan* (1966), 89; Tuladhar, *Chakhunchiyā Tangu Kaygu* (1991) |
| Gurumapa, the ogre of Itum Bahal | `गुरुमापा` *Gurumāpā* | the gambler `केश चन्द्र` (the fool) · Gurumapa (monster/trickster) · his sister (moral counterweight) · the townspeople who negotiate him down | Slusser, *Nepal Mandala* (1982), 364; Alok Tuladhar, *ECS Nepal*, 10 Apr 2015; *Nepali Times*, 22–28 Jul 2005 |
| Singha Sartha Aju | `सिंहसार्थ आजु` *Singha Sārtha Aju* | the merchant hero · the companions who fail (a clean foil set) · the demonesses who seduce them | Todd T. Lewis, *History of Religions* (1993), 135–160; Slusser, *Nepal Mandala* (1982), 363 |

The sparrow tale is a **chain tale** — the best single fit for a graded dialogue ladder, because each rung adds
one character and one sentence. Gurumapa is anchored to a real site (Itum Bahal) and a festival that still
happens (the Holi-night feast at Tundikhel).

### The animal fables — Panchatantra in Nepali

The trickster pairing of the Finnish stage (*Otso Karhu* / *Viekas Kettu*) has **no Nepali equivalent with fixed
personal names**. What Nepali has, sourced, is a fixed *characterology*:

* **`स्याल` (*syāl*) — the jackal**, the cunning one. Tulasi Diwasa, *नेपाली लोककथा: केही अध्ययन* (Nepal Rajakiya
  Pragya Pratisthan, 1976), states that in Nepali folk tales the jackal **mostly takes the side of a person in
  trouble, bringing help and justice**.
* **`बाघ` (*bāgh*) — the tiger**, the villain — in the same source, portrayed as *extremely treacherous and
  untrustworthy*. This is the inversion a learner must hear: in Nepali tellings **the tiger is the traitor and
  the jackal is the helper**, not the other way round.
* Diwasa's canonical cast, for building scenes: `स्याल` jackal · `बाघ` tiger · `हात्ती` elephant · `साँप` snake ·
  `कुकुर` dog · `मुसो` mouse · `बिरालो` cat · `बाँदर` monkey · `खरायो` hare · `सिंह` lion · `भँगेरो` sparrow ·
  `कोइली` cuckoo · `काग` crow · `न्याउली` myna. Bear `भालु`, wolf `ब्वाँसो`.
* Diwasa classifies *"पशुपक्षीसम्बन्धी अथवा पञ्चतन्त्रीय"* — **animal tales and Panchatantra-type tales in one
  slot**, which is the finding that matters: in Nepali they are one tradition. The Nepal Bhasa Panchatantra is
  the **तन्त्राख्यान *Tantrakhyān*** (NS 638 ≈ 1518 CE).
* Nepali proverbs show how deep it runs: **`बाघको छालामा स्यालको रजाईं`** (*a jackal's quilt on a tiger's
  hide*), **`काग र उल्लुको जस्तो सम्बन्ध हुनु`** (*to be related like the crow and the owl*).

**So the animal lessons are Panchatantra-derived and must say so** — that is not a weakness to hide, it is the
accurate classification, and the Nepali plan already names this slot *"Nepali Pañcatantra-derived versions"*.
A tale whose own record calls it an adaptation (e.g. `इमानदार दाउरे`, *the honest woodcutter*, which Wikipedia
itself flags as *"an adaptation of an older story, Panchatantra"*) is labelled **Panchatantra-derived, told in
Nepali** on the card.

### Kirati and Indigenous material (credit the community, never "Nepali folklore")

* `गोल्मा राजा र गोल्मा रानी` *Golmā Rājā ra Golmā Rānī* — the ancestral king-and-queen pair of the eastern
  hills, attached to sacred landscapes and migration memory. Belongs to **Rai, Sunuwar, Hayu, Thami, Tamang and
  Lepcha** communities (Sindhuli, Dolakha, Bhojpur, Khotang, Sankhuwasabha, the Darjeeling–Sikkim border). There
  is **no conclusive historical confirmation** that they were real rulers — they are remembered, not documented.
* `रैछाकुले` *Raichhākule* (Kokchilipa) — a culture hero of the **Kirat Rai**, preserver of *Mundum*, teacher of
  settled agriculture; tied to Tuwachung Jayajum and Halesi Caves, Khotang, Koshi Province.
* `स्वस्थानी व्रत कथा` *Svasthānī Vrata Kathā* — the month-long recited cycle through Magh, the most widely
  known of these in modern Nepal, with a strong Newar/Kathmandu-Valley rooting (Sankhu). **Sanskritic/Puranic
  material naturalised in Nepal — not a Nepali-origin composition**, so it is never called a Nepali folk tale.

### The attribution law for this curriculum

1. **Retell the folk tradition, never a retelling's text.** Every modern English or Nepali *retelling* is
   copyrighted — Kesar Lall (*Folk Tales from the Kingdom of Nepal*, *The Seven Sisters*), Sakya & Griffith
   (*Tales of Kathmandu*, 1980), Patricia Hitchcock (*The King Who Rides a Tiger*, 1966), Karuna Kar Vaidya
   (1961), Kansakar (1966). They are **sources to cite, not text to reuse**; every sentence the learner drills
   is written for this course, at summary level, in our own words.
2. **Name the collection and the teller's community** on the lesson and in this file. Newar tales carry their
   **Nepal Bhasa title** beside the Nepali one.
3. **Say when a tale is an adaptation** — Panchatantra-derived, Puranic-naturalised — rather than presenting it
   as an anonymous village original.
4. Collections to cite: **Tulasi Diwasa, `नेपाली लोककथा`** (Nepal Rajakiya Pragya Pratisthan, 2031 BS;
   122 tales; the authority for the characterology above — **not digitised**), Kesar Lall, Karuna Kar Vaidya,
   Kansakar `न्यकन बाखं` (1966).

### Could not verify — build nothing on these

* A **named, printed, indigenous Nepali jackal/tiger trickster tale**. Everything animal-shaped and attested
  traces to Panchatantra/Hitopadesha/Jātaka. Whether one hides inside Diwasa's 122 tales is unknown, because the
  book is not digitised.
* Kansakar's *Nyakan Bakhan* (1966) **has no catalogue record found** (possibly a transliteration issue:
  `न्यकन` / `न्ह्यकन बाखं`) — the two tales it is cited for are attributed through Wikipedia.
* Whether *Singha Sartha Aju* derives from the *Valāhassa Jātaka* — **analysis, not a source**.
* **Specific tales in current Nepali school readers** (Curriculum Development Centre) — nothing confirmed.
* Which of these the learner's own community tells — a Great Tibetan/Himalayan, Madhesi or western-hills
  learner may meet different tellings.

## Pending native-speaker review

Rule 5 of the checking order is the final gate, and it has **not** been passed for any level yet. These are the
specific claims a native speaker should confirm or correct, gathered from the authors of Levels 1.1 and 1.2.
Nothing here is known to be wrong — it is the list of things that are *assertions* rather than dictionary facts.

| Area | What to confirm | Where |
|---|---|---|
| **Phonetics** | Every pronunciation guide is a claim about stress and length. Minimal pairs used in the sound lab: `दिन/दीन`, `फुल/फूल`, `मन/मान`, `पल/फल`, `ताल/थाल`, `दान/धान`, `डर/दर` | Levels 1, 1.1, 1.2 |
| **Numeral spelling variants** | 22/23/27/28 written `बाइस / तेइस / सत्ताइस / अठ्ठाइस` (Wiktionary prefers `बाईस / तेईस / सत्ताईस / अट्ठाईस`); both occur in print | Level 1.1 |
| **Ordinal suffix** | Written `-औं` with anusvara (`पाँचौं`, matching this course's `छौं`) where Wiktionary writes `-औँ`; 29th as `उनन्तीसौं`; 1900 as `उन्नाइस सय` beside `एक हजार नौ सय` | Level 1.1 |
| **Negative orthography** | Nasal-dot spellings `जाँदिनँ / गर्दिनँ / खाँदिनँ` versus `जान्दिनँ` style | Level 1.2 |
| **Forms charted but never drilled** | The `तँ` row (`छस् / होस् / जान्छस्`), `तपाईंहरू` + `हुनुहुन्छ`, and `होइनौं` (1pl identity negative) are shown in reference racks only — confirm the shapes before they are ever drilled | Level 1.2 |
| **Vocabulary not found in a dictionary** | `तिहाइ` (⅓), `चौथाइ` (¼), and the everyday tech names `एट, बिन्दु, स्ल्यास, ड्यास, अन्डरस्कोर` | Levels 1.1, 1.2 |
| **Usual phrasing** | `मन पर्छ / मन पर्दैन`, `चाहिँदैन`, `चिया खानु` for *drink tea*, `टेबल` romanised `tebal`, `उसँग` versus `उससँग` | Levels 1.1, 1.2 |
| **Honorific agreement** | **Resolved 2026-10-22**: the course now teaches both rungs — `उनी` takes the respectful `-छन्` / `-छिन्` family (`उनी आउँछन्` he / `उनी आउँछिन्` she), and the high-respect `-नुहुन्छ` series is the gender-neutral option for `उहाँ` (`उहाँ आउनुहुन्छ`). `उनी … हुनुहुन्छ` is heard as extra-elevated but is not the neutral pairing. The old choice (only `उनी + हुनुहुन्छ`, feminine forms avoided) is superseded. | Level 1.2 |
| **Roman tier decision** | Dentals and retroflexes merge in the bracket tier (`त`/`ट` → `ta`, `द`/`ड` → `da`), with the tongue position carried in the phonetics column instead — confirm this does not mislead a learner or the tile matcher; also `व` romanised `wa` though often spoken `b` | Levels 1.1, 1.2 |
| **Classifier teaching** | `वटा` taught as the standard written ticket with `ओटा` (`दुई ओटा किताब`) as its spoken twin, and `जना` for people | Levels 1, 1.1 |
| **Dates and clock** | `गते` with Bikram Sambat month names, `तारिख` as the Gregorian counterpart, `सवा / साढे / पौने`, and `बज्यो` (statement) versus `बजे` (at) | Level 1.1 |
| **Past-tense romanisation** | The `-एँ`/`-एन` endings romanised `gaen / khaaen / aaena`, and `थिइनँ` as `thiina` (chosen so it does not collide with the feminine `थिइन`) | Level 2 |
| **Feminine third person** | **Resolved 2026-10-22**: the feminine paradigm is verified against Wiktionary, Wikipedia and modern published usage and is now **drilled**, not avoided — `गर्छे / गर्दिने / गरी / गर्थी / थी / गरेकी` at the plain rung and `गर्छिन् / गर्दिनन् / गरिन् / थिइन् / गरेकी छिन्` at the respectful rung. The prose claim that gender survives only in "careful speech" / written style was wrong and has been removed. Still on native review: the plain feminine negative past (likely `गरिन/गइन`), `छैनिन्`, and feminine plurals — none is drilled. See [§Third-person gender agreement](#third-person-gender-agreement--the-heshe-rule) and the research brief [`00-Development/Nepali-Gender-Agreement-Research.md`](../../00-Development/Nepali-Gender-Agreement-Research.md). | Levels 1–6 |
| **Feminine negative past (native check U1)** | The plain 3sg feminine negative past is **`गरिन / गइन / भइन` / `आइन / दिइन`** (no halant) per Turnbull 1887 and NepaliSabda, while Wiktionary lists `-इने` (apparently the passive/gerundive `-इने` homograph). The course does **not drill** either; rows were restructured to perfect negatives (`… गरेकी छैन`) or high-respect neutral (`… गर्नुभएन`). A native speaker should confirm `गइन`-style forms before they are ever drilled. | Levels 2–6 |
| **Perfect-negative restructure** | Because the plain feminine negative past is unverified, ~20 English simple-past negatives ("she did not go / did not understand …") are answered with the **perfect negative** (`… गएकी छैन` *she has not gone*) or a high-respect neutral. Confirm the aspect gloss is acceptable for a drill whose English prompt stays simple past. | Levels 2–6 |
| **Feminine plurals (native check U2)** | Standard modern 3pl is neutral (`छन् / गर्छन् / गरे / गर्दैनन्`); `छिन् / गर्छिन् / गरिन्` are singular respectful-feminine. The course never applies feminine agreement to a plural. Confirm whether an all-female group may optionally take `छिन् / गर्छिन् / गइन्` (recognition note only). | Levels 1–6 |
| **`छैनिन्` (native check U3)** | Popular/poetic (`छैनिन् मेरी आमा`) but absent from the grammar paradigms; the course drills `छैनन्` for both genders and mentions `छैनिन्` only as recognition. Confirm or drop. | Levels 1–6 |
| **Impersonal helpers (native check)** | `पर्नु` in the obligation construction (`उसले काम गर्नुपर्थ्यो`) and the feeling/cost senses of `लाग्नु` (`मलाई … लाग्छ`) do not agree with the agent's gender. Confirm the course's wording that the helper stays `पर्थ्यो` / `लाग्छ` whatever the agent's gender. | Levels 2–3 |
| **Obligation forms** | `चाहनु` negatives (`चाहन्नँ / चाहँदैन / चाहँदैनौं`), the long `-नु` before `पर्छ` (`उसले जानु पर्छ`) beside the fused `जानुपर्छ`, and `म हिजो बजार जानुपर्थ्यो` without the ergative | Level 2 |
| **Perfect and aspect** | `धेरै किताब छन्` beside `धेरै किताबहरू छन्`; `यहाँ पानी हुँदैन`; `हुन्छ` for a permanent location (`मेरो घर काठमाडौंमा हुन्छ`) | Level 2 |
| **Genitive agreement** | The `-को / -का / -की` series with feminine heads (`रामकी दिदी`, `भएकी आमा`) and the `आफ्नै` emphasis claim | Level 2 |
| **Complex/clitic patterns** | `जान मिल्छ / मिल्दैन`, `किताब दुई सय रुपैयाँ लाग्छ`, `भन्दा` as a comparative (may belong to a later level), `…मात्र` placement, the redundant `भनेर … भन्नुभयो`, embedded `कि` questions, and the double `-लाई` in `आमाले मलाई उसलाई किताब दिन भन्नुभयो` | Level 2 |
| **Register level (3.1) — spoken forms** | The contractions `भो`, `गो`, `-नुभो` and the merged perfects `भाको`, `गाको`, `आको` as everyday spoken/chat forms; the verbless questions `के गर्दै?`, `कता?`, `सन्चै?`; `पसलतिर` as *just to the shop*; `भो, पुग्यो!` | Level 3.1 |
| **Register level (3.1) — particles and address** | The functions claimed for `रे`, `क्यारे`, `नि`, `त`, `ल`, `है`, `न` (including `भोलि आउनू ल` and `ढिलो नगर्नू है`); `हजुर` as *pardon?*; `अँ` as the familiar *yes*; which kinship terms take the familiar versus polite imperative (`भाइ, यता आऊ` vs `दाइ, … दिनुहोस्`) | Level 3.1 |
| **Register level (3.1) — formal written** | `रहनेछ` / `गरिनेछ` joined spelling; `बस्ने छैन` written apart; `गरिएको छ`; the `निवेदन` formulae `श्रीमान् प्रधानाध्यापकज्यू`, `उपर्युक्त सम्बन्धमा`, `दिनुहुन अनुरोध गर्दछु`, `निवेदक`; the Roman chat spellings (`k xa`, `pugey`, `vetaula`) shown as recognition only | Level 3.1 |
| **Level 7 (Proficiency & Living in Nepal)** | The counterfactual `… भएको भए … आउँथें` paradigm (`हुन्थी` for *she*); `उनको … गर्ने विचार छ` for an intention; the counter phrases `… का लागि आएको / आएकी हुँ`, `दस्तुर कहाँ तिर्ने?`, `कोठा भाडामा पाइन्छ?`, `पानी पनि भाडामै पर्छ?`, `मलाई डाक्टरलाई देखाउनु छ`; that no official CEFR Nepali exam exists (the level presents itself as self-assessed practice) | Level 7 |
| **Verb-family analysis** | The `-उ` nose-dot family (`पिउँछ / पिउँदै / पिएको`, `आउँछ`, `पाउँछ`) and the split into dot-free (`दिनु`, `लिनु`) and consonant families (`सक्नु`, `लाग्नु`) | Level 2 |
| **Level 3 phrasing** | `चाहन्नँ` / `चाहँदैन` (with `चाहँदिनँ` also in print); the soft request rung `दिनुहोला` / `गरिदिनुहोला`; the particles `खै`, `लौ`, `लौ न`; `मलाई पैसा पर्थ्यो` versus the safer `चाहिन्छ` / `चाहियो`; `फर्कन्छु` / `फर्कंदैन`; `भर पर्छ`, `हेरौंला`, `फुर्सद`, `नरमाइलो`, `अल्छी लाग्छ`, `रिस उठ्छ` | Level 3 |
| **Feeling constructions** | The dative-subject set `थकाइ`, `भोक`, `तिर्खा`, `निद्रा`, `जाडो`, `गर्मी` + `लाग्छ`, drilled impersonally — confirm `लाग्दैन` is the natural negative for each; `मलाई … आउँछ` for language ability; `थकित` versus the everyday `थकेको` / `थकाइ लाग्छ` | Level 3 |
| **Vocabulary and register** | `शौख` as *hobby*, `खाली समय` as *free time*, `फिल्म` versus `चलचित्र`, `कहीँ` versus `कतै`, and whether `कता` really is restricted to motion verbs | Level 3 |
| **Postposition attachment** | Time postpositions written bare (`एक हप्ताभित्र`, `तीन बजेसम्म`, `पाँच बजेपछि`) with no `-को`, and `अगाडि` versus `अघि` for *before*; `सन्चै` versus `सञ्चै`; `कति बेर पर्खनु?` | Level 3 |
| **Feminine agreement in Level 3** | **Resolved 2026-10-22**: the split is real — a bare `ऊ` / plain copula stays neutral (`ऊ ठूलो छ` covers he and she), while an explicitly female subject takes the feminine verb (`मेरी आमा भान्सामा छिन्`), and a declinable adjective describing a woman takes `-ी` where the course already uses it (`ठूली`, `जेठी`). Feminine agreement is now drilled throughout. | Level 3 |
| **Four romanisation policy questions** | Left deliberately unresolved rather than guessed, because each would rewrite dozens of rows: **(a)** long final `ा` in loanwords (`चिया` is written `chiya` 61×, `chiyaa` 11×); **(b)** `व` as `w` (`wataa`) versus `b`/`v` (`bichaarmaa` / `vichaarmaa` for `विचारमा`); **(c)** clitic length in `-लाई` (`haamilai` / `haamilaai`, `sabailai` / `sabaailai`); **(d)** nasal spelling (`साँझ` as `saajh` / `saanjh`), and `कफी` as `kafi` / `kaphee`. Note the Written drill accepts either spelling for all of them (`romanNorm()` collapses `aa`→`a`, `ee`→`i`, `oo`→`u`), so this is a display-consistency question, not a correctness one | Levels 1–3 |
| **Syllable-split claims** | `हिँड्नु` romanised `hindnu` but split `HIN-dnu / HIND-chhu` in the phonetics | Level 3 |
| **Derivations and their limits** | The `-आइ` measures (`लमाइ, चौडाइ, अग्लाइ, होचाइ, गहिराइ, मोटाइ`, and `अग्लाइ` rather than `उचाइ` for a tree); the claim that `राम्रोता / ठूलोता / मिठोता` are *not* Nepali; the living `-ता` set (`आवश्यकता, क्षमता, सफलता, शुद्धता, महत्व`, `स्वस्थ → स्वास्थ्य`); `-पन` (`बालपन, मूर्खपन, आफ्नोपन, गरिबपन` vs `गरिबी`) and that `लामोपन` is unused; `कामु` (racked as archaic, mostly a surname) | Level 4 |
| **Suffix families** | `-वाला` / `-वाली` trades and whether `दूधवाली` / `चियावाली` are the idiomatic feminine forms; the agentive `-इका` / `-नी` (`लेखिका, गायिका, शिक्षिका, मालिकनी`) with `कलाकार` / `कर्मचारी` unisex; `घरायसी` as a fixed word rather than a live suffix | Level 4 |
| **Verb rection list** | `कुरा गर्नु`+`सँग`, `सोध्नु`/`दिनु`+`लाई`, `हेर्नु`+`लाई`/`मा`/bare, `पर्खनु`+`लाई` for a person but bare for a thing, `किन्नु`/`लिनु`/`सिक्नु`+`बाट`, `विश्वास गर्नु`/`रुचि हुनु`/`खुसी हुनु`+`मा`, `डराउनु`+`बाट`/`सँग`, and the ergative `-ले` appearing in the transitive past but absent in the habitual | Level 4 |
| **Register and stance claims** | **Partially resolved 2026-10-22**: the claim that "verbs do not mark the gender of the subject in everyday Nepali" was wrong and has been removed; `मालिकनी पसलमा काम गर्छिन्` is now the drilled answer. Still open: `गैर-` as legal/official written only; `तै` deliberately never drilled alone (only inside `तैपनि`); the `-भर`/`-भरि` and `हप्तैपिच्छे`/`महिनैपिच्छे`/`दिनहुँ` set with `वर्षैपिच्छे` avoided. | Level 4 |
| **Level 4–5 vocabulary** | `औषधालय, भोजनालय, बाटोघाटो, गाडीभाडा, डेरा, लामखुट्टे, डुङ्गा, बरफ, छाता, कक्षा, बिदा, मौसम, सङ्गीत, हिमाल` (*mountains*); `धन्यवाद` — its **first appearance in the course**, since Levels 1–3 never teach a thank-you | Levels 4, 5 |
| **Level 5 constructions** | `कति पर्छ?` vs `कति लाग्छ?`; `कार्ड चल्छ?`; `बिल कति भयो?`; the light-verb past `मैले कोठा बुक गरें` / `उसले … गरेन`; the future `म भोलि जाने छु` with frozen `जाने छैन` and plural `… आउने छन्`; `तपाईंलाई केमा रुचि छ?`; `मलाई त्यो हुन्छ`; the soft rung `पर्खिदिनुहोला` / `मद्दत गरिदिनुहोला`; `तिमी अहिले किन आयौ?` chosen over the colloquial `किन आएको?`; `रसिद` vs `रसीद`; `प्लेट` romanised `plet` | Level 5 |
| **Level 6 folklore — plot details** | The reading of *Dhon Cholecha*'s second half as **frightened away / ran home** rather than killed; the exact **terms of Gurumapa's bargain** (the file teaches only "a promise, and the feast at Holi night"); `लाखे` as the bare noun for the demon-dancer; `गेडा` as the drilled word for the sparrow's bean (the Nepal Bhasa `कयगु` may name a specific pulse — `सिमी`/`भटमास` are alternatives); the five officials left deliberately **unnamed** as `पहिलो…पाँचौं अधिकारी` | Level 6, Stage 2 |
| **Level 6 folklore — frames and new lexemes** | `एक दिन` and `अन्तमा`, `कथा सकियो` as the closing frame, `कसले भन्यो`; the tale nouns `अधिकारी, पखेटा, जुवाडी, बचन, रजाईं, लोभी, असल, एक्लै, पुर्खा, सम्झना, भाइ, डाँडा, खोला, ढुङ्गा, गुफा, माटो, कमिला, उल्लु, सुँगुर, बाख्रा`; the two proverbs taught whole with literal meaning only (`बाघको छालामा स्यालको रजाईं`, `काग र उल्लुको जस्तो सम्बन्ध हुनु`) | Level 6, Stage 2 |
| **Level 6 past forms derived by pattern** | Drilled for the first time, formed on the taught `-यो/-एन` rule rather than taken from a dictionary: `देख्यो, बुझेन, तर्स्यो, भाग्यो, भागेनन्, पढेनन्, बिर्सेन/बिर्सेनन्/बिर्संदैनन्, सम्झ्यो, फर्कियो, खोज्यो, भेट्यो/भेटेन, राखेन, पुग्यो/पुगेनन्, खेल्यो, जितेन, हेरेन, खस्यो/खसेन, बच्यो, चढ्यो/चढेनन्, उड्यो, हिँड्यो/हिँडेन, बनाएनन्, बोल्यो, सुनेन/सुनेनन्, जवाफ दिएन, हरायो/हराएन, बचायो` | Level 6 |
| **Level 6 new lexemes and romanisation** | `केटली ketlee, चुल्हो chulho, दशैं Dashain, टिका tika, जमरा jamaraa, आशीर्वाद aashirwaad, तिहार Tihaar, देउसी deusee, भैलो bhailo, लक्ष्मी Lakshmee, दियो diyo, बत्ती battee, छिमेकी chhimekee, पाहुना paahunaa, अतिथि atithi, खुवाउनु khuvaaunu, माया maayaa, भगवान् bhagawaan, चाड chaad, खेती khetee, हाट haat, धान dhaan, मकै makai, आलु aalu, साग saag, खेत khet, डोको doko, गोठ goth, पहाड pahaad, जहाज jahaaj, ट्राफिक traafik, भीड bheed, सडक sadak, तीर्थ teertha, दर्शन darshan`; the kinship block `दाजु/भाइ/दिदी/बहिनी/मामा/काका/हजुरबुबा/हजुरआमा/नाता/सम्मान`; `हजुर`/`हजुरको` and `नमस्कार` (taught as the formal-written twin of `नमस्ते`) and `कृपया` (taught as the *written* please, explicitly not the everyday softener, which Level 5 prose says Nepali lacks); the weekday set `आइतबार, सोमबार, मङ्गलबार, बुधबार, बिहीबार` added beside the attested `शुक्रबार`/`शनिबार`; `भाषा` drilled standalone for the first time | Level 6 |
| **Level 6 collocations and stances** | `चिया खानु` (drink tea) against `पानी पिउनु` — taught as a deliberate split; `हाट लाग्छ` ("the market takes hold"); `लाइनमा बस्नु` for standing in a queue; `मलाई भोक लाग्दैन` as the natural negative of `भोक लाग्छ`; `आज शनिबार हो।` using the identity copula `हो` where the corpus elsewhere uses `आज … छ`; `म पोखराबाट आउँछु।` chosen for *I am from Pokhara* because `कहाँको` is unattested; `उनीहरू पोखराका हुन्।`; the respectful progressive `तपाईं कहाँ जाँदै हुनुहुन्छ?`; the rung-2 wish forms `आउनुहोला, जानुहोला, बसिदिनुहोला` and the polite imperative `पिउनुहोस्`, modelled on the attested `दिनुहोला`/`पर्खिदिनुहोला`; `अतिथि देवो भव` (file spelling) against the classical `अतिथिदेवो भव`, and whether quoting the maxim whole is acceptable | Level 6 |
| **Level 6 cultural framing** | Whether the file's deliberate hedges are pitched right: Dashain ritual order, household size and which rituals a family keeps; the double-refusal dance; temple entry rules; crop mix and market frequency — all stated as varying by region, community, altitude or family; **festival dates never stated** (lunar); **no claim about caste-linked practice**; the `देउसी`/`भैलो` **song texts staged out entirely** | Level 6, Stage 3 |
| **Homograph in the tale stage** | `दियो` is both *oil lamp* and *gave* (past of `दिनु`) — same spelling, same romanisation; only the lamp sense is drilled, but confirm the tile-matching drill cannot confuse the two | Level 6 |
| **Phonetics** | Every guide in Level 6 is an assertion about stress and length (`MAAN-chhe-ha-roo`, `SA-har-maa`, `CHHI-me-kee`, `KRI-pa-yaa`, `HA-jur`, `ba-JAAR-baa-ta`, `KET-lee`, `CHUL-ho`, `khu-VAAU-nu`, `TRAA-fik`, `BAINK`), and the corpus holds both `Baink` and `BANK` for `बैंक` | Levels 6, and every level |
| **New-to-course lexemes in the review stage** | `तरकारी, दाल, प्लेट, कुर्सी, अफिस, बैंक, रेल, मन्दिर, यात्रा, सङ्गीत, संस्कृति, इतिहास, राजनीति, सल्लाह, स्वास्थ्य, शब्दकोश, औषधि, सन्देश, खबर, तयार, व्यस्त, जवान, सुरु, पूर्व, फुर्सद, बिरामी, महत्त्वपूर्ण, मिठो, पिरो, गुलियो, सोझो, फरक, साँचो` plus the verbs `पुग्नु, फर्कनु, सिकाउनु, पत्याउनु, उभिनु, पठाउनु, सुधार्नु, बिर्सनु, हिज्जे गर्नु` | Level 5 |

## Conventions this curriculum uses

### Third-person gender

A third-person answer follows the **English prompt's** gender: `He …` takes the masculine shape, `She …` the feminine shape. The pronoun stays the same; only the verb ending (and a declinable adjective, where the course uses one) changes. If the construction is genuinely neutral — plain `छ`/`छैन`/`हो`/`होइन`, plain continuous, `मन पर्छ`/`लाग्छ`/`चाहिन्छ`, or any `-नुहुन्छ` high-respect form — both genders share the answer. Never write `ऊ` for *she* because "Nepali is gender-neutral"; write `ऊ … गर्छे`. Romanisation of the drilled forms: `garchhe`, `gardine`, `gari`, `garthi`, `thee`, `gareki`, `garchhin`, `gardinan`, `garin`, `thiin`, `chhin`. The undrilled feminine past negatives (`-इने`/`-इनन्`) and `छैनिन्` are recognition-only until native review.

* **Romanisation** — practical *Roman Nepali* as learners meet it online and on signage, deliberately without
  diacritics so it can be typed on any keyboard: `chha` for `छ`, `chhu` for `छु`, `chhaun` for `छौं`,
  `aa`/`a`, `ee`, `oo`, `ai`, `au`. The Written modality accepts tolerant variants (`cha` = `chha`,
  `s` = `sh`), so the spelling in the brackets is the *target*, not the only accepted answer.
* **Dental vs retroflex** — practical romanisation merges `त/ट`, `द/ड`, `थ/ठ`; the tongue-curling contrast is
  taught in Level 1.1 (Sound & Numbers), never ignored.
* **Phonetics** — the stressed syllable is capitalised inside hyphenated syllables (`ma GHAR JAAN-chhu.`), so a
  learner can see both rhythm and boundaries.
* **English prompts** — they must express the same thought as the other languages' rows so the courses stay
  comparable, while the Nepali answer is authored from Nepali grammar, not translated.
