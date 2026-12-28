---
description: "Use when: bump the version, bump the app version, increment the build number, change the version."
agent: "agent"
---
Follow `.agent/03-build-pipeline.md#version-bump-protocol` in **standalone** mode.

- Read the current version **from the version files**, never from docs or `changelog.md`:
  `Webpage/src/js/01_constants.js`, `Webpage/sw.js`, and both badges in
  `Webpage/src/template.html`.
- Compute the next number per the project scheme: `vYYYY.MM.DDNN` from the **system clock**,
  counter = highest build number for that date + 1 (`01` for the first build of the day).
- Apply it with `python3 Webpage/next_version.py --apply`, then confirm with `--check`.
- Do **not** run `build.py` afterwards without `--no-bump`, and do not run it at all in this mode.

Do **not** build, commit, or push. Do not write release notes.

Report: the release-context block (`version`, `display`, `tag`, `kind`), files changed, and any
remaining hits of the previous version with why each is historical.
