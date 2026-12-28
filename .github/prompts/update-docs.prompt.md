---
description: "Use when: update the docs, update documentation, refresh the docs, update architecture documents."
agent: "agent"
---
Follow `.agent/agent_instructions/UpdateMD.md`.

- Update **only** the documents affected by the current work; verify every changed claim against
  code or the compiled artifacts.
- Respect audiences: `00-Documentation/` is user-facing (no file paths, tests or build detail);
  `.agent/` and `AGENTS.md` are internal reference.
- Keep **one home per fact** — `.agent/` owns architecture, `AGENTS.md` owns rules, `log.md` owns
  per-build history, `changelog.md` owns user-facing release notes. Replace duplicates with links.
  Placement rules: `.agent/agent_instructions/project-layout.md`.
- The user manual is `00-Documentation/User Manual/User-Manual.md` + `User-Manual.html` — the HTML
  is the visual representation of the MD (same headings, order, wording and version), styled with
  the app's own theme tokens and self-contained.
- Keep `log.md` out of scope (that is the release orchestrator's step).
- If the changelog is in scope, add one plain-language entry at the top with the current version.

Do **not** bump versions, build, commit, or push.

Report: files changed by audience, what was corrected, duplicates removed, and anything that
could not be verified.
