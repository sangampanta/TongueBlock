# 01 — Architecture Overview

TongueBlock is a **zero-dependency, offline-first language-acquisition web app**. Course content is authored
as Markdown, compiled by a Python script into a single self-contained HTML file, and optionally enhanced at
runtime by a Cloudflare edge service for a password gate and human-quality neural speech.

## The four subsystems

| # | Subsystem | Entry point | Role |
|---|---|---|---|
| 1 | **Curriculum source** | [`../Languages/`](../Languages) | Human-authored Markdown. The single source of truth for all lesson content. |
| 2 | **Compiler** | [`../Webpage/build.py`](../Webpage/build.py) | Parses Markdown → `COURSE_DATA` JSON → injects into the HTML skeleton → emits two full editions plus one standalone per course. |
| 3 | **Web application** | [`../Webpage/src/template.html`](../Webpage/src/template.html) | The runtime: skeleton + 12 CSS + 17 JS modules, inlined into one file. No framework, no bundler. |
| 4 | **Edge service** | [`../functions/`](../functions), [`../Webpage/sw.js`](../Webpage/sw.js) | Cloudflare Pages Functions (auth gate, TTS proxy) plus the PWA manifest and service worker. |

Subsystems 1→2 are build-time; 3→4 are runtime. **Subsystems 3 and 4 never read Markdown** — only the
compiled JSON embedded in the HTML.

## Content model

Lesson content belongs to one of two layers: the shared **Standard Core** and the language-specific
**Register** layer. The compiler treats them identically — a level is just a folder of `Stage_*.md` files
plus one `LEVELS` entry, so no runtime, schema, icon or service-worker change is involved, and the two
layers can ship independently.

Every course is a **pair** `<source>-<target>` (`en-fi`, `az-et`): the target language's **spine**
(`Languages/<Target>/spine/`, answers and pronunciation by prompt ID) joined with one learner-language
**overlay** (`Languages/<Target>/overlays/<source>/`, titles, prose, insights, cues and an optional
`coach.json`). A new pair is a new overlay folder — no runtime change. Details: AGENTS.md §4 and
[`02-curriculum-model.md`](./02-curriculum-model.md).

The taxonomy, folder mapping and current status are documented once, in
[`02-curriculum-model.md`](./02-curriculum-model.md#content-layers-standard-core-vs-register); the binding
rule is AGENTS.md §5.

## Data flow

```
Languages/<Language>/<Level>/Stage_*.md          ← human-authored source of truth
        │
        │  python3 Webpage/build.py   → parse_md() per file
        ▼
COURSE_DATA {
  version, built,
  languages[] → levels[] → days[] → { prompts[], guide[], notes[], chips[] }
}
        │
        │  safe_json_dumps() → replaces the __COURSE_DATA__ marker in src/template.html
        ▼
single-file HTML  (CSS + JS + data all inlined)
        │
        ├── Webpage/TongueBlock.html                     all languages — offline file:// use
        ├── Webpage/index.html                           byte-identical clone — Cloudflare Pages / PWA entry
        └── Webpage/standalone/TongueBlock_<Course>.html one per course (11) — lightweight phone copy:
                                                          `<Target>` for an English-taught course
                                                          (`TongueBlock_Finnish.html`), otherwise
                                                          `<Source>_to_<Target>`
                                                          (`TongueBlock_Azerbaijani_to_Estonian.html`)
```

## Repository map

```
TongueBlock/
├── AGENTS.md                  Corrected rulebook: cardinal rules, pedagogy, quality checklist
├── README.md                  High-level project readme
├── LICENSE                    CC BY-NC-ND 4.0 — use/share freely, no modification or commercial use
├── log.md                     Append-only change log (newest first)
├── wrangler.toml              Cloudflare Pages config → pages_build_output_dir = "Webpage"
├── .agent/                    ← this architecture map (documentation only, never built)
├── 00-Documentation/          Human-only manual documentation (changelog + User Manual)
├── 00-Development/            Design specs, research briefs and rollout plans (gitignored — local only, not shipped, not build inputs)
├── Languages/                 Curriculum source
│   ├── Finnish/               README.md and Sources.md are compiler-ignored
│   ├── Estonian/              Mirrors Finnish structure exactly for the shared levels
│   │                          (a language-specific Register level breaks that symmetry by design)
│   └── Nepali/                Devanagari + a Romanised tier (`trans`) + phonetics — see its README.md
├── Webpage/
│   ├── build.py               The compiler (Python 3 stdlib only)
│   ├── next_version.py        Version helper: derives the next `vYYYY.MM.DDNN` and writes all four locations
│   ├── verify_prompts.py      Prompt-parity audit: authored Markdown rows vs the prompts in every shipped artifact
│   ├── README.md              Developer-facing readme for the web app
│   ├── src/
│   │   ├── template.html      HTML skeleton, holds the __COURSE_DATA__ and __CANONICAL_URL__ markers
│   │   ├── css/               01_theme … 12_responsive (12 files)
│   │   └── js/                00_icons … 15_milestone (17 files)
│   ├── icons/                 PWA icons; 32/180/256 px are base64-inlined into the HTML
│   ├── standalone/            Single-language builds (generated)
│   ├── TongueBlock.html       Generated — do not hand-edit
│   ├── index.html             Generated — do not hand-edit
│   ├── manifest.json          PWA manifest (no version field; install identity only)
│   ├── sw.js                  Service worker: cache-first + update banner (owns APP_VERSION/CACHE_NAME)
│   ├── _headers               Security headers (CSP, HSTS) + robots directives for downloads
│   ├── 404.html               Real not-found page (makes Pages answer unknown paths with 404)
│   ├── robots.txt             Crawl policy + sitemap pointer
│   ├── sitemap.xml            One URL; <lastmod> refreshed by build.py
│   └── og-image.png           1200×630 social card for og:/twitter: metadata
├── functions/                 Cloudflare Pages Functions
│   ├── _middleware.js         Toolchain 404s + password gate (HMAC auth-token cookie)
│   ├── api/stats.js           Community stats & anonymous telemetry ledger (exempt from password gate)
│   └── api/tts.js             Neural TTS proxy + ?probe=1 capability check (exempt from the gate)
├── SECURITY-REVIEW.md         Audit findings, fixes and the outstanding owner actions
```

## Distribution targets

| Artifact | Audience | Contents |
|---|---|---|
| `Webpage/TongueBlock.html` | Direct `file://` open on any device | All languages inlined |
| `Webpage/index.html` | Cloudflare Pages, PWA install | Byte-identical clone of the above |
| `Webpage/standalone/TongueBlock_{Finnish,Estonian,Nepali,Spanish,Azerbaijani}.html` | Phone offline copy for an English speaker | One English-taught course |
| `Webpage/standalone/TongueBlock_{Finnish,Estonian,Spanish,Nepali,Azerbaijani}_to_English.html` | Phone offline copy for a speaker of that language | English course taught in that language |
| `Webpage/standalone/TongueBlock_Azerbaijani_to_Estonian.html` | Phone offline copy for an Azerbaijani speaker | The first cross-pair course (`az-et`) |

Byte sizes for the current build are recorded once, in the build stamp at the foot of [`README.md`](./README.md).

All thirteen are **generated artifacts**. Editing them by hand is lost work — change `src/` or `Languages/` and rebuild.

## Technology stack

| Layer | Choice | Why it matters |
|---|---|---|
| Compiler | Python 3, standard library only | No virtualenv, no requirements.txt, no install step |
| Runtime | Vanilla JavaScript (ES5-style, IIFEs, `var`) | No transpiler, no bundler, no npm |
| Styling | Hand-written CSS with theme custom properties | Four themes — Light, Dark, OLED Pure Black, Warm Paper/Sepia — all via `data-theme` on `<html>` and one semantic token contract |
| Speech (offline) | Browser Web Speech API + Web Audio API | Zero audio assets: speech uses system voices and every interface sound is synthesised at runtime — see the sound engine in [`04-web-app-runtime.md`](./04-web-app-runtime.md#interface-sound-engine-13_sfxjs) |
| Speech (online) | Microsoft neural voices via the `/api/tts` proxy | Falls back to native voices on any failure |
| Persistence | `localStorage` | Learner progress stays local unless the learner exports or shares it; optional TTS and anonymous aggregate stats use the network |
| Hosting | Cloudflare Pages + Pages Functions | Optional password gate; edge TTS; community stats; PWA caching |
| Local dev | `.vscode/launch.json` → Chrome at `http://localhost:8090` | Any static server on that port works |

## Hard constraints

1. **Zero runtime dependencies.** The app must open and fully function from `file://` with no network.
2. **Single-file distribution.** Everything (CSS, JS, data, small icons) is inlined into one HTML document.
3. **No build toolchain beyond `python3`.** No npm, no node, no bundler, no minifier, no transpiler.
4. **Offline-first.** Network features (neural TTS, community stats sync) are progressive enhancements with local fallbacks.
5. **Privacy by design.** Learner progress is stored locally and is not part of aggregate telemetry. Optional network features are separate: TTS sends requested text to the speech proxy, and community stats sends aggregate event counts (respecting DNT/GPC). There is no in-app feedback form (removed 2026-12-09); learners reach the owner on social media or WhatsApp.
6. **The Markdown is the source of truth.** Never patch generated HTML to fix content.

---

_Verified: 2026-12-09 (`v2026.12.0904`) — `functions/api/feedback.js` removed from the repo map; privacy line no longer lists a feedback form. Earlier: 2026-12-09 (`v2026.12.0903`) — pair courses (spine + overlay), thirteen artifacts. Earlier: 2026-11-13 (`v2026.11.1302`) — The source map, subsystem boundaries and five distribution targets match the current build._
