---
description: "Use when: run after-work steps, release the app, ship a release, run the release pipeline, bump + document + build + verify + clean + push."
agent: "agent"
---
Run the release orchestrator at `00-Development/00-After-Work-Steps.md` (5 steps, in order).

Each step is owned by a leaf guide — do not restate or re-derive its rules:

1. Bump the app version — `.agent/03-build-pipeline.md#version-bump-protocol`
   (`python3 Webpage/next_version.py --check` → `--apply`, then `build.py --no-bump`)
2. Update documentation — `.agent/agent_instructions/UpdateMD.md` (`.agent/` files, `AGENTS.md` if rules
   changed, and the `User-Manual.md` + `User-Manual.html` pair if behaviour changed) plus the
   internal `log.md` entry
3. Build & verify all distribution targets — `python3 Webpage/build.py`, then
   `verify_prompts.py`, `verify_insights.py`, `verify_language_refs.py`, `tests/`
4. Make the workspace and `.git/objects` lean — `.agent/agent_instructions/GitPushMD.md`
5. Commit and push to `origin main` — `.agent/agent_instructions/GitPushMD.md`, only because this
   command is an explicit push instruction

Modifiers:
- "don't push" → stop after step 4 and report.
- "QA build" / "testing build" → `kind: qa`; no `changelog.md` entry, never pushed.
- "no docs" → skip the documentation refresh but still write the `log.md` entry.

Rules:
- **Fail-stop:** if any gate fails, stop and report which step — never push a broken release.
- **Never reuse** a version.
- **Both targets:** `Webpage/index.html` (Cloudflare/localhost) and `Webpage/TongueBlock.html`
  plus every standalone file must be built and behave.
- Report: the release-context block, each gate's exact evidence, files changed, and the pushed
  commit hash.
