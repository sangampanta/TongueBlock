# English Target Course — Reusable Spine + Source Overlay Architecture

This directory houses TongueBlock's **English-as-a-target-language** curriculum, structured as a reusable **Target Spine** paired with plug-in **Source Overlays** so the English curriculum is authored **once** and repurposed across any future speaker language (`fi`, `et`, `ne`, `es`, …).

## Directory layout

```text
Languages/English/
├── README.md                 ← This architecture guide
├── Sources.md                ← Standard English authorities, folklore credits & attribution
├── spine/                    ← Universal English Target Spine (levels 01 through 07)
│   ├── 01_Foundation_Blocks/Stage_*.md
│   └── ...
└── overlays/                 ← Per-speaker-language overlays (cues, guides, Teacher Insights)
    └── fi/                   ← Pilot overlay: Finnish → English (`fi-en`)
        ├── README.md
        ├── 01_Foundation_Blocks/Stage_*.md
        └── ...
```

## How `build.py` compiles a Spine + Overlay course

1. Each file in `spine/<LevelFolder>/Stage_*.md` defines canonical prompt IDs (`en.<level>.<stage>.<seq>`) mapped to the English target answer (`ans`) and a universal pronunciation guide (`pron`).
2. Each matching file in `overlays/<src>/<LevelFolder>/Stage_*.md` supplies:
   - Localized `# ` module and `## ` lesson headings,
   - Localized orientation prose and dual-layer Teacher Insights (📐 Grammar Rule + 🧸 Child/Beginner Analogy + ✨ Paired Contrast Examples),
   - 3-column ID-linked tables `| ID | <Source> prompt | Pronunciation |` that bind each canonical spine ID to its cue in the speaker's language (and optional speaker-tailored pronunciation override; `—` inherits the Spine's pronunciation).
3. An overlay may also include optional L1-specific appendix lessons using direct 3-column prompt tables (`| <Source> prompt | English answer | Pronunciation |`) for contrasts unique to that source language.

## Adding a new speaker language (e.g. Swedish → English)

Shipped overlays: `fi` (`fi-en`), `et` (`et-en`), `es` (`es-en`), `ne` (`ne-en`).

1. Copy the stage filenames from `spine/` into `overlays/<src>/` (never duplicate or modify `spine/`).
2. Translate the prompt cues and localize the lesson guides and dual-layer Teacher Insights for `<src>` speakers, adding L1-specific pitfall callouts where `<src>` contrasts with English.
3. Add `overlays/<src>/course.json` (id, order, title, pause line, micro-copy, level descriptions, download card) and, if `<src>` is new, a `Languages/<Src>/language.json` profile; `Webpage/build.py` discovers the course from these.
4. Add `<src>` UI strings to `UI_STRINGS` in `Webpage/src/js/01_constants.js`, a `JOURNEY_PLANS['<src>-en']` entry in `04_journey.js`, and bilingual coach insights in `05_coach.js`. Register the `<src>` cue voice in `02_audio.js` (`NEURAL_VOICES`, `GREETINGS`, `LANG_SPEECH`, `VOICE_HINTS`) and `functions/api/tts.js`; add the speaker pill name/flag fallback, the download card (`template.html`) and its button wiring (`04_navigation.js`); add any `<src>` register-tag words to the tag regexes in `01_constants.js` / `06_player.js`; and add the course to `verify_prompts.py` `TARGETS`, `verify_insights.py` and `tests/journey.test.cjs`.
5. Run `python3 Webpage/build.py`, `verify_prompts.py`, `verify_insights.py`, and `verify_language_refs.py`.
