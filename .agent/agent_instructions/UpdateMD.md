# Task: Update Documentation Files

## Don't change anything in this file: 'UpdateMD.md'.

Check all relevant sources of information in the project and update the following documentation files so they contain accurate, current, and non‑duplicated content:

- All `.md` files inside the `.agent` folder and subfolders.
- `AGENTS.md` only if needs to be updated too. It is the main source of truth for the agents. 


## Requirements
- Ensure all information is up to date.
- Remove or consolidate repeated content across documents.
- Keep each document focused on its intended purpose.
- Maintain consistent structure, terminology, and formatting across the documentation set.
- **Make the project and `.git/objects` lean (keep reusable dependencies, if any):**
  - Remove unnecessary temporary files (`Webpage/__pycache__/`, `.DS_Store` files via `find . -name .DS_Store -delete`, scratch scripts, temporary logs/screenshots outside `.gemini/`), while keeping any reusable dependencies and all tracked project files intact (`git status --short`).
  - Compact `.git/objects` using **safe Git commands only** (`find .git -name .DS_Store -delete && git gc --prune=now` and verify with `git count-objects -vH` and `git fsck`) — never delete files inside `.git/objects` by hand. Update the `.git` object-store measurement in `.agent/03-build-pipeline.md` if it changed.

## Output
- Updated `.md` files with corrected, current, and non‑redundant information, and a clean, compacted workspace and `.git/objects` store.
