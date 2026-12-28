#!/usr/bin/env python3
"""Split a single-folder course taught from English into a target spine + English overlay.

    python3 tests/extract_spine.py Estonian et          # writes Languages/Estonian/{spine,overlays/en}/
    python3 tests/extract_spine.py Estonian et --dry    # report only

For every `Languages/<Name>/<LevelFolder>/Stage_*.md`:
  * each table the compiler would drill as prompts (a 3-column `| English … | … | Pronunciation |`
    table inside a `##` lesson) is split by row:
      spine    `| ID | <Target> answer | Pronunciation |`   answer + pronunciation, by ID
      overlay  `| ID | English prompt  | Pronunciation |`   English cue, `—` = spine pronunciation
  * every other line (titles, prose, insights, reference tables) stays in the overlay unchanged.
IDs are `<code>.<level>.<stage>.<seq>` (`et.01B.03.007`), numbered in authoring order within a
stage file. A row the compiler skips (empty cue or answer) keeps no ID and stays in the overlay.

Other files move with the overlay (authoring briefs `*Prompt*.md`, per-level `README.md`) and the
course's `course.json` moves to `overlays/en/`. `Sources.md`, `README.md` and `language.json` at
the language root stay where they are. The original level folders are removed.

The check that nothing changed is `python3 tests/golden_courses.py`: the course must compile to the
same data apart from the new prompt `id` fields (see STRIP_PROMPT_IDS there).
"""
import argparse
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "Webpage"))
import build  # noqa: E402


def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def row(cs):
    return "| " + " | ".join(cs) + " |"


def is_drilled_prompt_header(header):
    h = [c.lower() for c in header]
    return len(h) == 3 and "english" in h[0] and "pronunciation" in h[2]


def split_stage(text, id_prefix, target_name):
    """Return (overlay_text, spine_text, n_ids, n_unidentified)."""
    lines = text.splitlines()
    overlay, spine = [], []
    module_title = None
    in_lesson = False
    lesson_heading = None
    lesson_written = False
    seq = 0
    n_ids = n_skip = 0
    i = 0
    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if s.startswith("|"):
            j = i
            while j < len(lines) and lines[j].strip().startswith("|"):
                j += 1
            block = lines[i:j]
            header = cells(block[0])
            if in_lesson and is_drilled_prompt_header(header):
                if not lesson_written:
                    spine.append("")
                    spine.append(lesson_heading)
                    lesson_written = True
                spine.append("")
                spine.append(row(["ID", f"{target_name} answer", "Pronunciation"]))
                spine.append("|---|---|---|")
                overlay.append(row(["ID", "English prompt", "Pronunciation"]))
                for b in block[1:]:
                    r = cells(b)
                    if any("---" in c for c in r):
                        overlay.append(b)
                        continue
                    if len(r) != 3 or not build.clean(r[0]) or not build.clean(r[1]):
                        # Skipped by the compiler today: keep it, without an ID, so nothing is lost.
                        overlay.append(row(["", r[0], r[2] if len(r) > 2 else ""]) if len(r) == 3 else b)
                        n_skip += 1
                        continue
                    seq += 1
                    pid = f"{id_prefix}.{seq:03d}"
                    spine.append(row([pid, r[1], r[2]]))
                    overlay.append(row([pid, r[0], "—"]))
                    n_ids += 1
            else:
                overlay.extend(block)
            i = j
            continue
        if s.startswith("# ") and module_title is None:
            module_title = s
        if s.startswith("## "):
            in_lesson = True
            lesson_heading = s
            lesson_written = False
        overlay.append(line)
        i += 1
    head = [
        module_title or f"# {id_prefix}",
        "",
        f"> **Target spine** — the {target_name} answers and pronunciation of this stage, by prompt ID. "
        f"The lesson text, Teacher Insights and the cue for each ID live in the overlays "
        f"(`../../overlays/<source>/`, same file name). Edit an answer here once and every course into "
        f"{target_name} picks it up.",
    ]
    spine_text = "\n".join(head + spine) + "\n" if n_ids else ""
    overlay_text = "\n".join(overlay) + ("\n" if text.endswith("\n") else "")
    return overlay_text, spine_text, n_ids, n_skip


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("folder")
    ap.add_argument("code")
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    lang_dir = ROOT / "Languages" / a.folder
    target_name = a.folder
    spine_dir, overlay_dir = lang_dir / "spine", lang_dir / "overlays" / "en"
    if spine_dir.exists() or overlay_dir.exists():
        sys.exit(f"{lang_dir} already has spine/ or overlays/en/")
    level_dirs = [lang_dir / LV["folder"] for LV in build.LEVELS if (lang_dir / LV["folder"]).is_dir()]
    total = skipped = 0
    for d in level_dirs:
        level_code = d.name.split("_", 1)[0]
        for f in sorted(d.rglob("*")):
            if f.is_dir():
                continue
            rel = f.relative_to(lang_dir)
            m = re.match(r"Stage_(\d+)", f.name)
            if f.suffix == ".md" and m and "Prompt" not in f.name:
                prefix = f"{a.code}.{level_code}.{int(m.group(1)):02d}"
                ov, sp, n, k = split_stage(f.read_text(encoding="utf-8"), prefix, target_name)
                total += n
                skipped += k
                if not a.dry:
                    (overlay_dir / rel).parent.mkdir(parents=True, exist_ok=True)
                    (overlay_dir / rel).write_text(ov, encoding="utf-8")
                    if sp:
                        (spine_dir / rel).parent.mkdir(parents=True, exist_ok=True)
                        (spine_dir / rel).write_text(sp, encoding="utf-8")
            elif not a.dry:
                (overlay_dir / rel).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(f, overlay_dir / rel)
    print(f"{a.folder}: {total} prompt IDs, {skipped} rows left without an ID")
    if a.dry:
        return
    for d in level_dirs:
        shutil.rmtree(d)
    if (lang_dir / "course.json").exists():
        shutil.move(str(lang_dir / "course.json"), str(overlay_dir / "course.json"))


if __name__ == "__main__":
    main()
