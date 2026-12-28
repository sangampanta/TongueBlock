---
description: "Use when: push to git, commit and push, push my changes, commit this."
agent: "agent"
---
Follow `.agent/agent_instructions/GitPushMD.md` in **standalone** mode.

- `git status` + `git diff --stat` first; state exactly what will be committed.
- Clean generated/temporary artifacts before staging (`.DS_Store`, `Webpage/__pycache__/`,
  scratch output). Never hand-edit the generated HTML artifacts — they come from `build.py`.
- Stage intentional files explicitly; never an unreviewed `git add .`.
- Run the pre-commit checks: secrets, large files, no build artifacts staged. Remember that
  `Webpage/` is a **public** Pages root.
- Commit with a conventional message; push `origin main`.

Do **not** bump the version, update docs, or rebuild. Do **not** create a tag.

Report: files committed, commit hash, branch, and push result.
