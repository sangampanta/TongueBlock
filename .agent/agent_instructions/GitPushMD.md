# Git & Push Guide

**History lives on GitHub. The local `.git` stays small and flat.**

This is the practical how-to for the repository itself — nothing here changes app code. The technical
rationale, measurements and git-workspace internals live in
[`03-build-pipeline.md`](../03-build-pipeline.md); this file is the version you actually run.

---

## 🛑 The rule that outranks everything else

**Never `git push` without an explicit instruction from the owner.** A push to `main` triggers a Cloudflare
Pages deployment, so pushing is a *release*, not a save. Committing locally is always fine — that is how work
is preserved (AGENTS.md Cardinal Rule 1). When you are unsure whether a push is wanted, ask.

**Permission alone is not enough.** Even when a push is requested, the app must first pass the
**pre-push gate in section 2** — verified running, version bumped. A push publishes to real learners; an
unverified push is worse than a delayed one.

---

## 1. The everyday flow

```bash
# 1. What did I change?
git status

# 2. Compile and verify (build.py auto-bumps the version & build number by default)
python3 Webpage/build.py                     # auto-bumps vYYYY.MM.DDNN and writes all targets
python3 Webpage/verify_prompts.py            # must be 0 missing / 0 extra / 0 malformed

# 3. Make workspace & .git/objects lean (strip unnecessary files and loose objects)
find .git -name .DS_Store -delete            # clean Finder/Drive junk
git gc --prune=now                           # prune unneeded loose objects in .git/objects

# 4. Log it (AGENTS.md Cardinal Rule 3)
#    …append a dated, bulleted entry to log.md

# 5. Commit locally (safe, always allowed)
git add -A
git commit -m "…"

# 6. Push ONLY when explicitly asked AND the pre-push gate (section 2) has passed
git push origin main

# 7. Post-push maintenance (keep local .git minimal after remote sync)
git reflog expire --expire=now --all && git gc --prune=now   # drop old reflogs & compact objects
```

**What belongs in a commit**

| Path | Commit it? | Why |
|---|---|---|
| `Webpage/src/**` | ✅ | the app source of truth |
| `Languages/**` | ✅ | the curricula |
| `Webpage/index.html` | ✅ | **the deployed app** — Cloudflare serves this file |
| `Webpage/TongueBlock.html`, `Webpage/standalone/*.html` | ✅ | the downloadable offline copies |
| `Webpage/sw.js`, `manifest.json`, `icons/` | ✅ | PWA layer (service worker caches by version) |
| `functions/**`, `wrangler.toml`, `_headers` | ✅ | edge/TTS layer |
| `.agent/**`, `00-Documentation/**` | ✅ | public documentation and release notes |
| `log.md` | ❌ | private local work history; intentionally gitignored |
| `00-Development/**` | ❌ | gitignored internal working notes — local only |
| `.DS_Store` | ❌ | already in `.gitignore`; Finder junk |

> ⚠️ **Never hand-edit the generated HTML artifacts.** They are rebuilt by `build.py` from
> `Webpage/src/`. Editing them directly loses the change on the next build.

---

## 2. 🚧 The pre-push gate — bump once, build, then verify

**A push is a release.** Cloudflare Pages redeploys on push to `main` and real learners get the build within
minutes, so the push is the last step of a verified change — never a way to find out whether it works.

### Step 1 — Build the release version

Run the local build once:

```bash
python3 Webpage/build.py
```

This bumps the version once and regenerates all artifacts. Do not run `next_version.py --apply` and then the
default build; that would increment twice. If you manually applied the version bump first, use
`python3 Webpage/build.py --no-bump`.

### Step 2 — Verify the app actually runs

Compiling is **not** verifying. `build.py` proves the Markdown parsed and the bundle assembled; it says
nothing about whether the flow you just changed works.

| # | Check | How |
|---|---|---|
| 1 | Build is clean | No errors, expected level lines, all targets written |
| 2 | Content parity, if `Languages/**` changed | `python3 Webpage/verify_prompts.py` → `0 missing / 0 extra / 0 malformed` |
| 3 | The changed surface works | open the built app and **exercise the exact flow you touched** — drill a prompt, run a test, open the modal, tap the chip. Not "it loads" — the actual feature |
| 4 | Console is clean | DevTools console during that exercise: no errors, no failed requests |
| 5 | Phone **and** desktop | 390 px (phone/PWA shape — different chrome: tab bar, toolbar chips, search placement) **and** ≥921 px |
| 6 | Both deployment targets | `Webpage/TongueBlock.html` (`file://`) **and** `Webpage/index.html`; add the relevant `standalone/*.html` if a language was touched |
| 7 | No regressions in the neighbours | the flows next to your change still work — state resets, lesson navigation, TTS/mic, sounds |
| 8 | The version badge shows the new number | Settings → About, or the footer version pill. Local artifacts show the release version; after deployment, the live badge and `sw.js` must show that same version. Cloudflare's build uses `--no-bump` (see [`07-edge-deployment-and-pwa.md`](../07-edge-deployment-and-pwa.md#deployment-flow)) |
| 9 | Discovery metadata, if the course set or title changed | Step 3 of [`00-After-Work-Steps.md`](../../00-Development/00-After-Work-Steps.md) then recipe 13 in [`08-invariants-and-traps.md`](../08-invariants-and-traps.md#verification-recipes): JSON-LD `inLanguage`, the descriptions, `manifest.json` and the `<noscript>` paragraph name every shipped course. Neither `verify_prompts.py` nor `verify_insights.py` covers this |

> ⚠️ **Report honestly.** If a check could not be performed, say so explicitly and do not describe the app as
> verified. "Build passes" is not "app verified".

> 💡 If you test a **served** build on a device that already has the PWA installed, the service worker may
> still hand you the *previous* build from cache. The version badge tells you which build you are actually
> looking at — trust the badge, not the URL.

### Step 3 — Slim down workspace & `.git/objects`, commit, then push

Before committing and pushing, make the local project lean by pruning all unnecessary files and loose objects:

```bash
# 1. Clean OS/Drive junk and make workspace lean
find .git -name .DS_Store -delete

# 2. Prune unneeded loose objects in .git/objects before staging
git gc --prune=now

# 3. Review tree — ensure ONLY absolutely necessary workspace files are present
git status                  # expect generated artifacts, sources and public docs — no accidental scratch files

# 4. Commit and push (push ONLY with explicit permission and after steps 1 & 2 pass)
git add -A
git commit -m "…"
git push origin main

# 5. Post-push maintenance — once pushed to remote, expire reflogs and compact .git/objects to baseline
git reflog expire --expire=now --all && git gc --prune=now
```

`APP_VERSION` must be identical in all four source locations (`01_constants.js`, `sw.js`, and both badges in
`template.html`) in the strict `vYYYY.MM.DDNN` form. `sw.js` derives its cache name from the version, so every
new distributable build—content or app/runtime—needs a new version. Documentation-only changes do not need a
build or bump. Cloudflare Pages rebuilds the committed source without incrementing it, keeping the live version
aligned with local `.html` artifacts.

---

## 3. Why the local repo used to grow

The five built artifacts are **~11 MB of HTML per revision** and they are tracked on purpose — they *are*
the deliverable a learner downloads. Every build therefore adds a fresh copy of each to history.

| | Cost |
|---|---|
| One build commit, measured | **~116 KB** packed (31 delta-compressed revisions of the three HTML files = 3.6 MB) |
| 100 build commits | **+~12 MB**, and it never shrinks |
| Metadata per commit (commits + trees) | **~10 KB** |

GitHub is not the problem: history is cheap *there*. The **local checkout** was, which is why the repository
had been repeatedly squashed — throwing history away on GitHub to save local disk. That is the wrong
trade: keep everything on GitHub, and make the **local clone** thin instead.

---

## 4. One-time setup: a blobless partial clone

A partial clone keeps commits and trees locally, and fetches a file's *content* only when something actually
reads it. History stays complete on GitHub; the local repo stops accumulating old revisions.

```bash
# Fresh clone
git clone --filter=blob:none https://github.com/sangampanta/TongueBlock.git

# Already have a workspace with the files in place? Swap only the .git directory:
git clone --filter=blob:none --no-checkout \
    https://github.com/sangampanta/TongueBlock.git /tmp/tb-partial
mv .git /tmp/tb-old-git          # keep the old one until you are happy
mv /tmp/tb-partial/.git .git
git read-tree HEAD               # rebuild the index from HEAD; the working tree is untouched
git status                       # must print nothing
```

**Measured on this repository** (2026-10-15, `v2026.10.1544`):

| | Full clone | Blobless partial clone |
|---|---|---|
| `.git` | 5.2 MB | **3.4 MB** (156 KB before any artifact is read) |
| Growth per build commit | ~116 KB | **~10 KB** |
| After 100 more builds | ~+12 MB | **~+1 MB** |
| Old-revision file contents | offline | fetched from GitHub on demand |

The ~3 MB floor is the **current revision's own content** (the artifacts and icons) — anything you build,
diff, commit or ship locally needs it. What disappears is the cost of every *other* revision.

**Measured again on this workspace (2026-10-23, `v2026.10.2303`):** it had drifted back to a *full* clone with
a loose-object pile — `.git` **13 MB**, of which `.git/objects` was **12 MB** (a 4 MB pack plus **8.4 MB in 69
loose objects**, largely repeated copies of the five HTML artifacts). `git gc --prune=now` alone took it to
**4.4 MB**; the section-4 swap then produced **176 KB** (36 KB of objects) before any blob was read, and
**3.5 MB** once the health checks in section 5 fetched the current revision's own content back. Working tree
plus `.git`: **34 MB → 25 MB**. The reflog is the tell — a healthy partial clone keeps a handful of entries,
so if `git count-objects -vH` reports loose objects again, repeat the two commands above.

> 💡 Reading an old revision (`git show HEAD~1:log.md`, `git log -p`) pulls a pack back from GitHub, so `.git`
> grows to the ~3 MB floor again. That is expected, not corruption.

**What behaves exactly as before:** `git log`, `git status`, `git diff`, `git commit`, `git push`,
`git fetch`, `build.py`, and every file in the working tree.

**What needs network:** reading a blob that is not in the working tree — `git show <old>:<file>`,
`git log -p`, checking out an old revision. The fetch is automatic and silent.

---

## 5. Verifying a partial clone is healthy

```bash
git status --short                      # empty — working tree matches HEAD
git log --oneline                       # full history is present
git rev-parse main origin/main          # identical SHAs when in sync
git hash-object Webpage/src/js/06_player.js    # must equal:
git rev-parse HEAD:Webpage/src/js/06_player.js
git show HEAD~1:log.md | head -3        # proves on-demand fetch works (needs network)
git fetch origin                        # must succeed without complaints
```

---

## 6. Going back to a full clone (fully reversible)

```bash
git config --unset remote.origin.promisor
git config --unset remote.origin.partialclonefilter
git fetch --refetch origin              # re-downloads every object, all filters removed
```

Measured: `.git` **128 KB → 2.8 MB**, `remote.origin.promisor` and `…partialclonefilter` cleared. Nothing
else changes — the working tree, branches and history are untouched.

---

## 7. Optional: minimum-size local checkout — read the warning first

A sparse checkout layered on the filter skips the generated artifacts locally:

```bash
git clone --filter=blob:none --sparse https://github.com/sangampanta/TongueBlock.git
cd TongueBlock
git sparse-checkout set --no-cone '/*' '!/Webpage/*.html' '!/Webpage/standalone' '!/Webpage/icons'
```

Measured: `.git` **1.1 MB** and a **4.3 MB** working tree instead of 16 MB.

> ⚠️ **This changes how you stage artifacts — get it wrong and deployments go stale.** Excluded paths carry
> the `skip-worktree` bit, so after `build.py` rewrites `index.html`:
>
> | Command | Result |
> |---|---|
> | `git status --short` | shows ` M Webpage/index.html` — the change **is** visible |
> | `git add -A` | **stages nothing** — it silently skips the path |
> | `git add --sparse -A` | stages it ✅ |
> | `git add --sparse Webpage/index.html` | stages it ✅ |
>
> So in a sparse setup always stage with `--sparse`, and check that the five artifacts appear in
> `git status` before committing. Miss it and the committed `index.html` — the file Cloudflare actually
> serves — stays old while you keep pushing successfully. Only choose this if the ~2.5 MB is worth the extra
> care; the recommended setup in section 4 keeps the full working tree and cannot lose a deploy.

---

## 8. macOS + Google Drive gotchas & keeping the local repo lean

The workspace lives on the Google Drive mount, and Finder writes `.DS_Store` files into `.git` itself.

| Symptom | Cause | Fix |
|---|---|---|
| `git fsck` → `error: refs/.DS_Store: badRefName` / `badRefContent` | Finder/Drive dropped `.DS_Store` inside `.git/refs/`, which git reads as **ref files** | `find .git -name .DS_Store -delete` |
| Loose objects pile up (20 MB+) | nothing repacked them | `git gc --prune=now` |
| `.git` shrinks/grows oddly in `du` | Drive's mount reports sizes lazily | trust `git count-objects -vH` (`size` + `size-pack`), not `du` |

**Measured on this repository (2026-10-16, `v2026.10.1605`):** the pile is real well before 20 MB —
`git gc --prune=now` took `.git` **17 MB → 4.7 MB** (−72 %): 240 loose objects / 13.23 MiB → **0 loose**,
466 objects in two packs (4.46 MiB). It dropped exactly 20 *unreachable* objects (7.0 MB uncompressed, owned
by no commit, branch or reflog) and nothing else — the working tree, `HEAD` and its tree hash were verified
unchanged by diffing the object inventory before and after.

The `.DS_Store` files **come back within minutes** of any Finder browsing — treat the delete as a routine
step before `gc` or a push, not a one-off. To stop Finder writing them on network/USB volumes:
`defaults write com.apple.desktopservices DSDontWriteNetworkStores -bool true` (it does not cover the Drive
File Provider volume, so the routine delete stays useful).

### Keeping the workspace and `.git/objects` lean

To keep the local repository lean, strip out everything unnecessary and preserve only what is strictly required for this project (plus any reusable dependencies, if present):

1. **Workspace hygiene (remove unnecessary files, keep reusable dependencies)**:
   - Purge Finder / macOS metadata and Python bytecode caches: `find . -name .DS_Store -delete && rm -rf Webpage/__pycache__`.
   - Remove any temporary scratch files, ad-hoc test outputs, logs, or stray screenshots outside `.gemini/`.
   - **Keep reusable dependencies (if any exist)** for future builds unless disk space is the specific reason for cleaning.
   - Always run `git status --short` to ensure nothing tracked was deleted and only legitimate workspace deliverables (`Webpage/src/**`, `Languages/**`, built artifacts, `functions/**`, docs) are tracked.
2. **Object hygiene in `.git/objects` (Before & After push — safe Git commands only)**:
   - Because the 5 generated HTML artifacts are tracked, iterative editing and rebuilding generates large loose blobs in `.git/objects`.
   - ⚠️ **Never delete files or packfiles inside `.git/objects` by hand** — doing so corrupts repository history and promisor packs. Always compact `.git/objects` using safe Git commands and verify size with `git count-objects -vH` (never `du`).
   - **Before pushing**: Run `find .git -name .DS_Store -delete && git gc --prune=now` before staging/committing to pack loose objects and discard unreachable blobs, keeping `.git/objects` lean.
   - **After pushing**: Once changes are securely pushed to `origin main`, expire local reflogs and repack:
     ```bash
     find .git -name .DS_Store -delete
     git reflog expire --expire=now --all && git gc --prune=now
     git count-objects -vH
     ```
     This safely discards old commit pointers and unreachable objects, returning `.git` to its bare minimum working floor.
   - **Deep reset**: If unreachable promisor objects from agent snapshots accumulate (e.g. `size-pack` growing beyond 10 MB), perform the blobless partial-clone swap in [section 4](#4-one-time-setup-a-blobless-partial-clone) to instantly reclaim the disk space.

---

## 9. Only if you must shrink **GitHub** itself

The partial clone solves *local* size. If the **remote** history has itself grown too heavy and you accept
rewriting published history, the whole history can be collapsed to one root commit:

```bash
git checkout --orphan fresh
git commit -m "feat: TongueBlock — fresh history at <version>"
git branch -D main && git branch -m fresh main
find .git -name .DS_Store -delete
git reflog expire --expire=now --all && git gc --prune=now
git push --force-with-lease origin main      # only with explicit permission
```

> ⚠️ This **discards every previous commit on GitHub** (`--force-with-lease` will refuse if someone else
> pushed in the meantime). The working tree is preserved exactly, but the history is not. Do it at the end of
> a batch, never mid-work. With a partial clone in place you should not need this anymore.

---

## 10. Panic button

| Situation | Do this |
|---|---|
| Something looks wrong after swapping `.git` | `mv .git /tmp/broken-git && mv /tmp/tb-old-git .git` (restores the previous repo) |
| Local clone damaged beyond repair | re-clone: `git clone --filter=blob:none <url> /tmp/tb && mv .git /tmp/old && mv /tmp/tb/.git .git && git read-tree HEAD` |
| Accidentally shallow-cloned | `git fetch --unshallow` |
| `cannot use bare repository … (safe.bareRepository is 'explicit')` | address it explicitly: `git push file:///path/to/repo.git main` |
| Pushed and the live site looks stale | check the deployed version: `curl -s https://tongueblock.pages.dev/sw.js \| grep -o "v2026[0-9.]*"` |
| Need a file from an old commit | `git show <sha>:Webpage/src/js/06_player.js` (fetches from GitHub automatically) |

---

## 11. Before you push — checklist

- [ ] **The pre-push gate (section 2) passed** — the changed flow was exercised in the browser, at phone
      width **and** desktop, with a clean console, on `TongueBlock.html` **and** `index.html`
- [ ] `python3 Webpage/build.py` ran and printed the expected level lines
- [ ] `python3 Webpage/verify_prompts.py` → `0 missing / 0 extra / 0 malformed` (content changes)
- [ ] `APP_VERSION` bumped in all four places and the version badge shows it (app/runtime changes)
- [ ] `log.md` has a dated entry for the change
- [ ] **Local repo & `.git/objects` lean** — unneeded files/scratch cleaned, `.DS_Store` purged (`find .git -name .DS_Store -delete`), loose objects pruned via `git gc --prune=now`
- [ ] `git status` reviewed — the five artifacts are **included**, not skipped (sparse setups: stage with `git add --sparse -A`)
- [ ] The owner asked for the push (or explicitly confirmed it when asked)

---

_Verified: 2026-10-15 against `APP_VERSION v2026.10.1544` — every figure and command here was executed on
this repository, not estimated: blobless partial clone `.git` 5.2 MB → 3.4 MB with history growth ~116 KB →
~10 KB per build commit; the `--refetch` reversal (128 KB → 2.8 MB); the sparse variant (1.1 MB) including
its staging trap (`git status` shows the rebuilt artifact, `git add -A` skips it, `git add --sparse` stages
it); and the push path exercised against a simulated remote. The pre-push gate in section 2 is the procedure
used to verify this session's own changes._
