# 03 — Build Pipeline

`../Webpage/build.py` is the only code path that produces shippable HTML. It is a single-file Python 3 script
with **no third-party imports** (`argparse`, `base64`, `gzip`, `datetime`, `json`, `os`, `pathlib`, `re`, `sys`).

```bash
cd <repo root>
python3 Webpage/build.py
```

The normal build discovers all 30 courses from `Languages/**/course.json`. Nineteen
integrated overlays carry pair-specific journey and coach routes. Their held-stage counts
come from `course.json`; the held lesson files stay outside the active overlays.

Paths are resolved from `__file__`, so the script works from any working directory.

## Declarative configuration

| Constant | Meaning |
|---|---|
| `LANGUAGES` | **Derived, not hand-written**: `discover_courses()` builds one entry per course from `Languages/<Name>/language.json` (profile: `code`, `name`, `autonym`, `flag`, `file`, `levelNames`) and each `course.json` (`id`, `order`, `title`, `pause`, `pause_roman`, `micro`, `nativeName`, `levels`, `download`). A `course.json` sits in `Languages/<Name>/` for a single-folder course taught from English, or in `Languages/<Name>/overlays/<src>/` beside a `Languages/<Name>/spine/` for a spine + overlay course. Fields starting with `_` are build-only and never shipped |
| `LEVELS` | The ten level folders with their app `id` and the shared English default `name` / `desc` |
| `MARKER` | `__COURSE_DATA__` — the placeholder replaced with the compiled JSON |

## Inputs and skip rules

The compiler walks `Languages/<Lang>/<folder>/**/*.md` (sorted, recursive) and skips any file whose name:

- contains `Prompt` (authoring briefs such as `Level_01_Prompt.md`)
- is `README.md`
- is `Sources.md`

A level folder that produces zero lessons is omitted from the output entirely. Each emitted level also
carries its **name** and **description**, shown on the level card. Name: the course's own `levels.<id>.name` in
`course.json`, else the level name written in the learner's language (the source profile's `levelNames`), else the
shared English `name`. Description: the course's `levels.<id>.desc`, else the shared `desc`. The blurbs were written for the Finnic courses, so a language whose own systems differ
takes its own wording rather than inheriting one that names another language's content — the Nepali cards
otherwise advertised *"Nordic culture"* and *"spoken speech"* on a level Nepali does not have, *"double
consonants"* (a Finnic concept) and a *"case table"* (Nepali has postpositions). **A new language checks its level
cards as part of registration**, not only its folder. Prompts only come from tables
that survive `flush_table`'s 3-column test — silent demotion is the classic content-loss trap, which is why
every content change must be followed by [`verify_prompts.py`](../Webpage/verify_prompts.py):

```bash
python3 Webpage/verify_prompts.py          # structural + per-lesson content audit of every shipped artifact
```

## Parsing

`parse_md()` is a line-oriented state machine. Per line, in evaluation order:

| Order | Condition | Effect |
|---|---|---|
| 1 | starts with `\|` | Flush pending paragraph, then append to the table buffer |
| 2 | a table is buffered and the line is not a table row | Flush the table |
| 3 | blank line | Flush the paragraph (ends a prose block) |
| 4 | `# ` and no module title yet | Set the file's module title (renamed) |
| 5 | `## ` | Close the current lesson, open a new one |
| 6 | `### ` | Append a `heading` guide block |
| 7 | `---` | Ignored (horizontal rule / separator) |
| 8 | `> ` | Append a `callout` guide block |
| 9 | `- `, `* `, or `1. ` | Append a `list` guide block and mirror the text into `notes` |
| 10 | anything else | Accumulate into the paragraph buffer |

**Table classification** happens on flush: a buffered table becomes prompts when it has exactly 3 columns with
`english` in header 0 and `pronunciation` in header 2; otherwise it is stored as a reference `table` block.
(`English warm-up` headers are retired and rejected by `parse_md()`.) See the
[curriculum model](./02-curriculum-model.md#markdown--app-data-model) for the authoring and data contract.

**Module intro placement:** the accumulated intro blocks are attached to the *first* lesson of a file only.
Every subsequent lesson in that file starts with an empty guide. `build()` adds each lesson’s language-relative `source` and a source/heading `id` for playlist references (schema in `02-curriculum-model.md`).

**Chip extraction** runs on every line: backticked tokens containing a diacritic, with at least one lowercase
letter, 2–28 characters, and ≤3 words, are collected (deduplicated) into the lesson's `chips`.

## Text transforms

| Function | Behaviour |
|---|---|
| `clean()` | every `\rightarrow` / `\leftrightarrow` → `→` / `↔` (also inside a longer math span such as `$p \rightarrow v$`), any other `$\macro$` dropped; strips `` ` ``, `*`, `_`, `$`; collapses whitespace; trims |
| `app_terms()` | `CD N` → `Stage N`; legacy `Track N` / `Track N A` → `Lesson N` / `Lesson N A`; `Tracks A–B` → `Lessons A–B` |
| `app_module_title()` | `Advanced CD N — ` → `Stage N — `, then `app_terms()` |
| `app_lesson_title()` | `app_terms()`, plus `Pedagogical Orientation` → `Introduction` and `Final Foundation Challenge` → `Foundation Review`; applied to `##` lesson titles **and** to `###` guide sub-headings, so a numbered lesson cannot leak source-media wording |
| `split_answer()` | splits an answer cell only when it is a **trailing** `native [romanisation]` pair (native side non-Latin, reading side Latin, nothing after `]`); any other bracketed cell is returned untouched so nothing is truncated, and `verify_prompts.py` fails the build on such a cell |
| `safe_json_dumps()` | `json.dumps(ensure_ascii=False, separators=(",", ":"))` then escapes `<`, `>`, `&` as `\u003c`, `\u003e`, `\u0026` to prevent `</script>` breakout |

## Assembly

`get_template()` builds the HTML skeleton in memory:

1. Read `src/template.html` and retain the existing optional web-font links.
2. Concatenate every `src/css/*.css` (glob sorted) and replace `/* __INLINE_CSS__ */`.
3. Concatenate every `src/js/*.js` (glob sorted) and replace `/* __INLINE_JS__ */`.
4. Base64-inline `icons/icon-{32,180,256}.png` as data URIs, replacing `__ICON_32__`, `__ICON_180__`, `__ICON_256__`.

`main()` asserts the marker/canonical/title tokens are present in the skeleton and were substituted per artifact (a silent no-op replacement used to leave a standalone copy advertising every language), then writes 32 artifacts and finishes two bookkeeping steps. Every standalone embeds plain JSON. The 30-route full edition embeds deterministic gzip-compressed JSON as base64 and opens it with `DecompressionStream`:

| Step | Why |
|---|---|
| Replace `__CANONICAL_URL__` per artifact | The site root for `index.html`/`TongueBlock.html`; the file's own path for each `standalone/TongueBlock_<Language>.html`, so a downloaded copy never canonicalises to the index |
| Replace `__SITE_URL__` (share image, JSON-LD) and rewrite the sitemap `<loc>` host and the `robots.txt` Sitemap line from `SITE_URL` (env `TB_SITE_URL` overrides) | A domain move is one value, not a hunt through the template |
| Rewrite `<lastmod>` in `Webpage/sitemap.xml` from `data["built"]` | The sitemap cannot go stale, because no human has to remember to date it |

Because CSS and JS are concatenated in **filename sort order**, the numeric prefixes are the load order:
`00_icons.js` defines the `ICONS` library first, `01_constants.js` follows with the shared helpers (`$()`,
`el()`, `Sound`) used everywhere else, and `12_app.js` must stay last of the boot chain (`13_sfx.js`, `14_stats.js` and `15_milestone.js` are the post-boot addenda — the sound engine, community telemetry and the locally generated milestone-card modal, all defined and used only after boot).

## Outputs

| Target | Content | Written by |
|---|---|---|
| `Webpage/TongueBlock.html` | All courses in the selected build mode | `main()` → `OUT` |
| `Webpage/index.html` | **The same string**, written a second time | `main()` → `index_file` |
| `Webpage/standalone/TongueBlock_<Course>.html` | One course only, filename from the course's `standalone` token | Loop over `data["languages"]` |

`standalone/` is created if missing. Adding a course (a new overlay) therefore automatically adds a standalone
build. The token is the target's `file` name for an English-taught course (`TongueBlock_Finnish.html`) and
`<Source>_to_<Target>` otherwise (`TongueBlock_Azerbaijani_to_Estonian.html`), so renaming a language's `file`
renames its artifacts.

## Determinism

Both the Markdown walk and the CSS/JS globs are sorted, and `built` is a date. A same-day `--no-bump` rebuild with no
source changes is **byte-identical** — verified on 2026-10-13 when a documentation-only change was compiled
and `git diff` showed no modification to any of the generated artifacts. Use that property as a sanity check:
if a doc-only edit changes compiled output, something in the pipeline is non-deterministic.

## Reading the build output

```
TongueBlock — building…
  Finnish/01_Foundation_Blocks: 36 days, 960 prompts
  …
Done → TongueBlock.html (NNNN KB), index.html, standalone/TongueBlock_Finnish.html (NNNN KB), standalone/TongueBlock_Estonian.html (NNNN KB), standalone/TongueBlock_Nepali.html (NNNN KB), standalone/TongueBlock_Spanish.html (NNNN KB), standalone/TongueBlock_{Finnish,Estonian,Spanish,Nepali}_to_English.html (NNNN KB each)
```

- Each line is a level that produced content. **A missing level line means its folder is empty or absent.**
- `Done →` lists only the languages/artifacts actually written.
- The KB figures are illustrative here on purpose — the current byte sizes are stamped once, in
  [`README.md`](./README.md), so this sample cannot drift out of date.
- `! language folder missing: …` means a discovered course points at a non-existent directory.
- `ValueError: …course.json: …` means a course folder is half-registered: no profile for its target or source, an
  overlay without a `spine/`, a `from`/`to` that disagrees with the folder, or a duplicate course id.
- `AssertionError: template is missing the download-cards marker` means `<!-- __DOWNLOAD_CARDS__ -->` was removed
  from the download modal in `src/template.html`; the per-course cards are generated there from `course.json`.
- `AssertionError: template is missing the data marker` means `__COURSE_DATA__` was removed from the template.
- `FileNotFoundError: Template skeleton missing` means `src/template.html` is gone.

## Version-bump protocol

The app version is hardcoded in **four** places and they must move together, or the service worker will keep
serving a stale cache:

| # | File | Where |
|---|---|---|
| 1 | `src/js/01_constants.js` | `var APP_VERSION = 'vYYYY.MM.DDNN';` |
| 2 | `sw.js` | `const APP_VERSION` — drives `CACHE_NAME = 'tongueblock-' + APP_VERSION` |
| 3 | `src/template.html` | `<span class="app-version-badge">` badge |
| 4 | `src/template.html` | `<span class="footer-version-pill" id="footerVersion">` pill |

`manifest.json` has no version field and needs no edit.

### The version format is strict

```text
v2026.10.1401
 │    │  │ └── Build  two-digit sequence **for that date** (01, 02, 03 …)
 │    │  └──── Date   day of the system clock
 │    └─────── Month
 └──────────── Year
```

- The date is **today from the system clock** (`date +%Y.%m.%d`) — never a guessed, rounded, or hand-typed time.
- The build number counts builds **on that date**: `01` for the first build of the day, `02` for the next change
  the same day, and so on. It **restarts at `01`** the moment the date changes.
- Two digits, zero-padded. There is **no hour/minute component** — an earlier revision of this document showed
  `vYYYY.MM.DDHH`, which is wrong and produced off-scheme versions such as `v2026.10.1355`.
- Work that crosses midnight takes the build number of the date it is built on, not of the day it started.

Helper — reads the current version from `01_constants.js` and the date from the clock:

```bash
python3 Webpage/next_version.py           # print the next version, e.g. v2026.10.1602
python3 Webpage/next_version.py --apply   # write it to all four locations (reports each file)
python3 Webpage/next_version.py --check   # report/validate the current version against today's date
```

If the helper's build number disagrees with one already promised or published, or you are unsure which date a
change belongs to, **ask the user to confirm** rather than guessing.

## Change workflow

1. Edit `Languages/**` (content) and/or `src/**` (app).
2. For any content or app/runtime change that produces a new distributable build, run `python3 Webpage/build.py` locally once. It bumps the version and build number (`vYYYY.MM.DDNN`) across all four source locations and compiles every target. Documentation-only edits do not need a build or version bump. Use `--no-bump` only to reassemble an already-versioned source tree; if you already ran `python3 Webpage/next_version.py --apply`, also use `--no-bump`.
3. Run `python3 Webpage/verify_prompts.py` — it must report `0 missing / 0 extra / 0 malformed` for all
   languages and every shipped artifact (recipe 3 in [`08-invariants-and-traps.md`](./08-invariants-and-traps.md)).
   Content changes also run `python3 Webpage/verify_language_refs.py` (recipe 12 — no cross-language
   references, AGENTS.md §2.16), and insight edits run `python3 Webpage/verify_insights.py` (recipe 11).
4. Cloudflare Pages reassembles the committed sources without changing the version. Pages exposes `CF_PAGES=1`, and the build script defaults to no bump in that environment; configure its command as `python3 Webpage/build.py --no-bump` as an explicit safeguard. This keeps generated deployment files, local HTML, and the PWA cache on the same release identifier.
5. Log the change in [`../log.md`](../log.md) (AGENTS.md Cardinal Rule 3).
6. Commit locally if useful — **never `git push` without explicit user instruction** (AGENTS.md Cardinal Rule 1).

Never combine `next_version.py --apply` with the default local `build.py`: that would increment twice. A deployment reassembly of an already-built release is not a new release and must not bump.

### Keeping the local repo small

The workspace is a **blobless partial clone** (see the next section), so the object store holds commits,
trees and only those blobs something has actually read. Measure with `git count-objects -vH`, never `du`:
`.git` sits on the Google Drive mount, where `du` once reported `.git/objects` as 36 KB while a 3.57 MB pack
sat inside it.

**Current local measurement (2026-12-29, `v2026.12.2905`, before this release commit):** `git count-objects -vH` reports **0 loose objects**, **2,640 packed objects in 2 packs / 20.09 MiB `size-pack`**, and no garbage; `git fsck` exits cleanly. The requested `git gc --prune=now` was blocked by automatic approval review because it can delete recoverable unreachable objects before staging. The previous 2026-12-28 snapshot was **0 loose objects**, **6,307 packed objects in 2 packs / 67.81 MiB** after compaction.

The store is only reset below that by the fresh-clone swap in GitPushMD §4, which is measured separately:
`.git` **216 KB / 240 objects / one 60.48 KiB pack, no blobs**, and reading one historical blob fetches
exactly that blob (`git show HEAD~1:log.md` → 209.19 KiB, store 448 KB / 241 objects / 270.74 KiB). The swap
leaves the working tree alone, `main` stays level with `origin/main`, `git hash-object` matches
`git rev-parse HEAD:<file>`, and `git fetch origin` is silent (GitPushMD §5).

Loose objects are the normal growth pattern — every build rewrites the generated artifacts and nothing repacks
them — so plain `git gc --prune=now` is the routine step (piles of 20.46 MiB, 22.79 MiB, 6.17 MiB, 22 MB
and today's 12.01 MiB were each cleared to **0 loose**). It never rewrites branch history: `HEAD` and its
tree hash stay byte-identical, the working tree stays clean, `git fsck` passes and checkpoint refs survive. Loose-and-
unreachable are not the same thing, so inspect `git count-objects -vH` and `git fsck --full` before deleting
anything by hand.

**A promisor pack is a floor that compaction cannot move.** `git gc --prune=now` and `git repack -a -d` both
leave a promisor pack byte-identical, so unreachable objects stranded inside it are unreclaimable that way:
here **367 of them (302 blobs / 59 trees / 6 commits, 75.0 MB raw)** survived both commands at 1,067 objects
and 7.31 MiB, and `git verify-pack -v` confirmed every id sat in `pack-37a01e6…` — which is why compaction
stopped at **7.5 MB**. Only the fresh-clone swap in GitPushMD §4 replaced that pack (it also drops
`refs/agents/**`). **Never delete a promisor pack by hand** — the current revision's own content is inside it.

Expiring reflogs
(`git reflog expire --expire=now --all`) is the only step that discards local recovery points; use it only
when the owner asks for the smallest possible object store, and never as routine maintenance.

`.DS_Store` files that Finder/Drive writes *inside* `.git` (including under `refs/`) are not Git objects and
break `git fsck` — that trap, its symptom and the cleanup are documented once, in
[`08-invariants-and-traps.md`](./08-invariants-and-traps.md). Nothing under `refs/agents/**` is pushed; those
checkpoint refs are local only.

### Why this workspace is a blobless partial clone

The five built artifacts (~19 MB of HTML per revision) are tracked, because they *are* the deliverable — a
learner downloads them — so **a full local clone grows by roughly 116 KB per build commit, forever**
(measured: 31 delta-compressed revisions of the three HTML files cost 3.6 MB packed). GitHub is not the
problem; history is cheap *there*. The local checkout is, which is why this workspace runs a **blobless
partial clone**: git keeps commits and trees locally (~10 KB per commit) and fetches a blob only when it
actually reads content that is not in the working tree. The runnable clone and its reversal are in
[`agent_instructions/GitPushMD.md`](./agent_instructions/GitPushMD.md) §4 and §6.

Measured on this repo (2026-10-15, `v2026.10.1544`): `.git` **5.2 MB → 3.2 MB**, of which ~2.6 MB is the
*current* revision's own content (the artifacts and icons — anything you build, diff or commit needs it) and
the rest is metadata for the whole history. What changes is growth: **~10 KB per build commit instead of
~116 KB**, so 100 more builds add ~1 MB rather than ~12 MB, and nothing is ever rewritten. `git log`,
`git status`, `git diff`, `git commit` and `git push` behave normally; only reading a blob that is *not* in
the working tree (`git show <old>:<file>`, `git log -p`) needs network and fetches transparently.

Two consequences to expect:

- Swapping `.git` drops `refs/agents/**`, the agent host's per-turn workspace snapshots (local-only, ~2.4 MB
  here, present in no remote). Rewinding *those* snapshots stops working; repository history is unaffected.
- Do **not** run the squash recipe below on a partial clone unless you truly want to rewrite the remote's
  history. Its whole purpose was local size, which the filter now solves without touching GitHub.

A **sparse** checkout layered on top of the filter (`.git/info/sparse-checkout` excluding the five generated
artifacts) drops another ~2.5 MB — measured `.git` 3.2 MB → 1.1 MB — but sparse-excluded paths carry
`skip-worktree`, so a rebuilt artifact does not appear in `git status` and is silently skipped by
`git add -A`. **That can stop deployments without any error**: the committed `index.html` is what Cloudflare
serves. Only choose it if you always stage artifacts explicitly (`git add --sparse …`).

Day-to-day commands — the push workflow, health checks, the reversal, the macOS/Drive gotchas, a
panic-button table and a pre-push checklist — are in the human-facing
[`agent_instructions/GitPushMD.md`](./agent_instructions/GitPushMD.md). This section is the
rationale; that file is the how-to.

### Squashing the history to a single root commit

If `.git/objects` is still heavy — or the *remote's* history has grown and you want it collapsed — the whole
history can be reduced to a single root commit without touching the working tree. **This rewrites published
history and needs a force push; the partial clone above is the better answer to local size.** Do it **at the
end of a batch, never mid-work**: once the orphan commit replaces the branch, the previous commits are
unreachable from it. Note that the session checkpoint refs under `refs/agents/**` keep pinning some
pre-rewrite objects, so the space reclaimed is less than the object count suggests. The recipe itself is in
[`agent_instructions/GitPushMD.md`](./agent_instructions/GitPushMD.md) §9.

Measured on 2026-10-15 (`v2026.10.1524`), the second squash that day: **129 loose objects → 0** and `.git`
**13 MB → 4.3 MB**, leaving a **4.04 MiB** pack. Re-measured the same day at `v2026.10.1544` with a plain
`git gc --prune=now` (**no** squash): **227 loose objects (20.46 MiB) → 0**, `.git` **25 MB → 5.3 MB**, one
**5.02 MiB** pack holding all 1,013 objects, `garbage: 0`. Loose objects are the whole problem here — a
handful of full-size HTML artifact revisions sit uncompressed until a repack touches them.

The pack is **not** mostly the shipped repo. `git rev-list --objects main` reaches only **241 objects (9.35 MB
uncompressed — dominated by the five HTML artifacts)**; the other **578 objects (147 MB uncompressed)** are
pinned solely by `refs/agents/**`, the agent host's own per-turn checkpoints. Those survive `--prune=now`
because a ref still points at them, so the squash cannot shrink them and deleting them would break session
resume. Because the checkpoints are near-duplicate copies of the same HTML, they cost only a fraction of a
megabyte once packed — which is why `.git` lands near 4 MB and no further squash will change that much.

---

_Verified: 2026-12-29 (`v2026.12.2905`) — 32-artifact build, version checks and pre-commit object-store measurement refreshed. Earlier: 2026-12-09 (`v2026.12.0903`) — standalone filenames follow the course pair._
