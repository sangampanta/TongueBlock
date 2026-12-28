#!/usr/bin/env python3
"""Author a new source-language overlay from an existing one, table by table.

    python3 tests/overlay_draft.py show Languages/Estonian/overlays/en/01_Foundation_Blocks/Stage_01_Foundations.md
        Prints the reference overlay compactly: prose as is, every ID table as a numbered cue list.

    python3 tests/overlay_draft.py build DRAFT.md REFERENCE.md OUT.md [--header "Azerbaijani prompt"]
        Writes OUT.md from DRAFT.md. In the draft, each prompt table is written as a cue block:

            @@ID
            first cue
            second cue
            @@END

        Cue block N is bound to ID table N of REFERENCE.md row by row, and the build fails unless the
        number of blocks and the number of rows in each block match exactly, so an ID can never be
        mistyped or shifted. Each row is written `| <id> | <cue> | auto |`; run
        tests/respell_et_az.py --apply (or the target's own respeller) to fill the pronunciation.
"""
import re
import sys
from pathlib import Path


def id_tables(text):
    """[(header_line_index, [(id, cue)])] for every `| ID | … |` table, in order."""
    lines = text.splitlines()
    out, i = [], 0
    while i < len(lines):
        if lines[i].strip().startswith("|"):
            j = i
            while j < len(lines) and lines[j].strip().startswith("|"):
                j += 1
            head = [c.strip().lower() for c in lines[i].strip().strip("|").split("|")]
            if head and head[0] == "id":
                rows = []
                for ln in lines[i + 1:j]:
                    c = [x.strip() for x in ln.strip().strip("|").split("|")]
                    if len(c) == 3 and not set(c[0]) <= set("-: "):
                        rows.append((c[0], c[1]))
                out.append((i, rows))
            i = j
        else:
            i += 1
    return out


def spine_answers(path):
    """Answers of the spine file paired with an overlay file (…/<Name>/overlays/<src>/X → …/<Name>/spine/X)."""
    p = Path(path).resolve()
    parts = p.parts
    if "overlays" not in parts:
        return {}
    k = parts.index("overlays")
    sp = Path(*parts[:k], "spine", *parts[k + 2:])
    if not sp.exists():
        return {}
    out = {}
    for ln in sp.read_text(encoding="utf-8").splitlines():
        c = [x.strip() for x in ln.strip().strip("|").split("|")]
        if len(c) == 3 and c[0] and c[0].lower() != "id" and not set(c[0]) <= set("-: "):
            out[c[0]] = c[1].strip("`")
    return out


def show(path):
    text = Path(path).read_text(encoding="utf-8")
    answers = spine_answers(path)
    lines = text.splitlines()
    tables = {start: rows for start, rows in id_tables(text)}
    i, n = 0, 0
    while i < len(lines):
        if i in tables:
            n += 1
            rows = tables[i]
            print(f"@@ID  [table {n}: {len(rows)} rows]")
            for k, (pid, cue) in enumerate(rows, 1):
                print(f"  {k}. {cue}  ⟶  {answers.get(pid, '?')}")
            print("@@END")
            while i < len(lines) and lines[i].strip().startswith("|"):
                i += 1
            continue
        print(lines[i])
        i += 1


def build(draft, reference, out, header):
    ref = id_tables(Path(reference).read_text(encoding="utf-8"))
    dlines = Path(draft).read_text(encoding="utf-8").splitlines()
    result, blocks, i = [], 0, 0
    while i < len(dlines):
        if dlines[i].strip() == "@@ID":
            j = i + 1
            cues = []
            while j < len(dlines) and dlines[j].strip() != "@@END":
                if dlines[j].strip():
                    cues.append(re.sub(r"^\s*\d+\.\s+", "", dlines[j]).strip())
                j += 1
            if j == len(dlines):
                sys.exit(f"{draft}: @@ID block {blocks + 1} has no @@END")
            if blocks >= len(ref):
                sys.exit(f"{draft}: more cue blocks than the reference has ID tables ({len(ref)})")
            rows = ref[blocks][1]
            if len(rows) != len(cues):
                sys.exit(f"{draft}: block {blocks + 1} has {len(cues)} cues, reference table has {len(rows)} "
                         f"(first reference cue: {rows[0][1]!r})")
            for c in cues:
                if "|" in c:
                    sys.exit(f"{draft}: a cue may not contain '|': {c!r}")
            result.append(f"| ID | {header} | Pronunciation |")
            result.append("|---|---|---|")
            for (pid, _), cue in zip(rows, cues):
                result.append(f"| {pid} | {cue} | auto |")
            blocks += 1
            i = j + 1
            continue
        result.append(dlines[i])
        i += 1
    if blocks != len(ref):
        sys.exit(f"{draft}: {blocks} cue blocks, reference has {len(ref)} ID tables")
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text("\n".join(result).rstrip("\n") + "\n", encoding="utf-8")
    print(f"{out}: {blocks} tables, {sum(len(r) for _, r in ref)} IDs bound")


if __name__ == "__main__":
    if sys.argv[1] == "show":
        show(sys.argv[2])
    elif sys.argv[1] == "build":
        hdr = "Azerbaijani prompt"
        if "--header" in sys.argv:
            hdr = sys.argv[sys.argv.index("--header") + 1]
        build(sys.argv[2], sys.argv[3], sys.argv[4], hdr)
