#!/usr/bin/env python3
"""Audit every authored prompt in `Languages/` against the compiled application.

Prompts disappear in several different ways, so the audit runs independent checks:

1. **Structural** — every table block in every curriculum file is classified.
   build.py only treats a block as drills when row 1 holds `english` in column 0
   and `pronunciation` in column 2; anything else is demoted to static reference
   material in the lesson guide. A block with **no `|---|` separator** is always a
   bug (row 1 silently became the header), and a *prompt-like* block that got
   demoted is content loss.
2. **Content** — every authored prompt row is compared as a tuple (`English`,
   `answer`, `romanisation`, `pronunciation`) against the prompts actually shipped in
   `COURSE_DATA`, per language, per level, per lesson, with source file and line
   numbers for anything that does not match. The romanisation entry is `""` for
   every Latin-script language and carries the `[bracketed]` text for languages
   written in another script (Nepali), so a lost or mangled transliteration is
   reported like any other content loss.
3. **Transliteration pairing** — any shipped prompt whose answer is not in the Latin
   script must carry a `trans` that is word-parallel with it, because that pair is
   what every rendering surface prints together (AGENTS.md §2.15). A missing or
   mismatched reading fails the audit; `ans`/`trans` pairs are not transliterated on
   the fly anywhere in the app, so this is the only place the pair is checked.
4. **Bracket convention** — a bracketed answer cell must be a complete
   `native [romanisation]` pair, bracketed text last. `build.split_answer()` leaves any
   other bracketed cell untouched (so nothing is truncated), but then the reading never
   reaches `trans` and the cell prints its brackets verbatim — so it fails the audit
   here rather than shipping as a broken pair.

Usage:
    python3 Webpage/verify_prompts.py                # summary + any diffs
    python3 Webpage/verify_prompts.py --per-lesson   # one line per lesson
    python3 Webpage/verify_prompts.py --json report.json

Exit code is 0 only when every authored prompt is shipped exactly once, in the
right lesson, and every bracketed answer is a valid transliteration pair.
"""

from __future__ import annotations

import argparse
import collections
import contextlib
import io
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import build  # noqa: E402  — reuse the compiler's own normalisation rules

SEPARATOR_CHARS = set("-: ")
SKIP_NAMES = ("README.md", "Sources.md")


def scan_file(path: pathlib.Path, spine_prompts=None):
    """Mirror build.parse_md's structure while keeping file/line provenance.

    Returns (lessons, rows, tables, shape):
      lessons — ordered [(module, lesson)] for every `## ` section, including the
                ones with no prompts (build.py emits a day for each, so they must
                be present to keep lesson-by-lesson pairing aligned)
      rows    — (lesson_index, line, (en, ans, trans, pron)); only inside a lesson, since
                a prompt table before the first `## ` becomes module intro material
      tables  — (line, kind, row_count, has_separator, first_row, prompt_like, in_lesson)
      shape   — (line, raw_answer_cell) for a bracketed answer cell that is not a
                `native [romanisation]` pair, so the bracket convention can fail the audit
    """
    lessons, rows, tables, table, shape = [], [], [], [], []
    module, lesson_idx = "", None

    def cells(text: str):
        return [c.strip() for c in text.strip().strip("|").split("|")]

    def flush_table():
        if not table:
            return
        block, table[:] = table[:], []
        start = block[0][0]
        head = cells(block[0][1])
        has_sep = len(block) > 1 and set(block[1][1].replace("|", "").strip()) <= SEPARATOR_CHARS
        header = [c.lower() for c in head]
        has_pron_col = len(header) == 3 and ("pronunciation" in header[2] or "ääntäminen" in header[2])
        is_overlay_id = spine_prompts is not None and len(header) == 3 and header[0] == "id" and has_pron_col
        is_prompt = len(header) == 3 and "english" in header[0] and "pronunciation" in header[2]
        is_overlay_direct = (
            spine_prompts is not None
            and len(header) == 3
            and not is_overlay_id
            and ("prompt" in header[0] or "vihje" in header[0] or "suomi" in header[0] or "finnish" in header[0])
            and ("english" in header[1] or "answer" in header[1] or "vastaus" in header[1] or "englanti" in header[1])
            and has_pron_col
        )
        if is_overlay_id and lesson_idx is not None:
            kept = 0
            for line_no, text in block[1:]:
                c = cells(text)
                if len(c) != 3 or any("---" in x for x in c):
                    continue
                pid, cue, pron_ov = (build.clean(x) for x in c)
                if not pid or not cue:
                    continue
                if pid not in spine_prompts:
                    shape.append((line_no, f"unknown spine ID: {pid}"))
                    continue
                ans, trans, spine_pron = spine_prompts[pid]
                pron = pron_ov if (pron_ov and pron_ov not in ("—", "-")) else spine_pron
                rows.append((lesson_idx, line_no, (cue, ans, trans, pron)))
                kept += 1
            tables.append((start, "prompt", kept, has_sep, head[0][:48], kept, True, len(head)))
            return
        if (is_prompt or is_overlay_direct) and lesson_idx is not None:
            kept = 0
            for line_no, text in block[1:]:
                c = cells(text)
                if len(c) != 3 or any("---" in x for x in c):
                    continue
                en, raw_ans, pron = (build.clean(x) for x in c)
                if not en or not raw_ans:
                    continue
                ans, trans = build.split_answer(raw_ans)
                # A bracketed answer cell that split_answer does not read as a
                # `native [romanisation]` pair either prints its brackets verbatim or hides its
                # reading from the pairing rule — a convention break, not a style choice.
                if ("[" in raw_ans or "]" in raw_ans) and not trans:
                    shape.append((line_no, raw_ans))
                rows.append((lesson_idx, line_no, (en, ans, trans, pron)))
                kept += 1
            tables.append((start, "prompt", kept, has_sep, head[0][:48], kept, True, len(head)))
            return
        prompt_like = sum(
            1
            for _, text in block[1:]
            if len(c := cells(text)) == 3 and c[1].startswith("`") and c[2].startswith("`")
        )
        tables.append((start, "reference", len(block) - 1, has_sep, head[0][:48], prompt_like,
                       lesson_idx is not None, len(head)))

    for line_no, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        stripped = line.strip()
        if stripped.startswith("|"):
            table.append((line_no, line))
            continue
        flush_table()
        if not stripped:
            continue
        if stripped.startswith("# ") and not module:
            module = build.app_module_title(build.clean(stripped[2:]))
        elif stripped.startswith("## "):
            lessons.append((module, build.app_lesson_title(build.clean(stripped[3:]))))
            lesson_idx = len(lessons) - 1
    flush_table()
    return lessons, rows, tables, shape


def source_files(folder: pathlib.Path):
    """The files build.py compiles for a level folder, in compile order."""
    return [
        p
        for p in sorted(folder.rglob("*.md"))
        if "Prompt" not in p.name and p.name not in SKIP_NAMES
    ]


def authored(root: pathlib.Path, language: dict):
    """Authored prompts per level, in exactly the order build.py compiles them."""
    is_spine_overlay = bool(language.get("spine") and language.get("overlay"))
    base = root / "Languages" / (language["overlay"] if is_spine_overlay else language["folder"])
    if "_draft" in language:
        base = root / language["_draft"]
    spine_base = (root / "Languages" / language["spine"]) if is_spine_overlay else None
    levels = []
    for level in build.LEVELS:
        folder = base / level["folder"]
        if not folder.is_dir():
            continue
        groups, stats = [], {
            "prompt_tables": 0,
            "reference_tables": 0,
            "malformed": [],
            "demoted": [],
            "pre_lesson": [],
            "wide": [],
            "roman_shape": [],
        }
        for path in source_files(folder):
            spine_prompts = None
            if is_spine_overlay:
                spine_path = spine_base / path.relative_to(base)
                spine_prompts = build.parse_spine_file(spine_path.read_text(encoding="utf-8")) if spine_path.is_file() else {}
            lessons, rows, tables, shape = scan_file(path, spine_prompts=spine_prompts)
            rel = str(path.relative_to(root))
            offset = len(groups)
            for module, lesson in lessons:
                groups.append(((module, lesson), []))
            for line, kind, count, has_sep, first, prompt_like, in_lesson, ncols in tables:
                if kind == "prompt":
                    stats["prompt_tables"] += 1
                    continue
                stats["reference_tables"] += 1
                if ncols > 3:
                    stats["wide"].append(
                        {"file": rel, "line": line, "first_row": first, "rows": count, "columns": ncols}
                    )
                if not in_lesson and prompt_like >= 1:
                    stats["pre_lesson"].append(
                        {"file": rel, "line": line, "first_row": first, "rows": prompt_like}
                    )
                elif not has_sep:
                    stats["malformed"].append(
                        {"file": rel, "line": line, "first_row": first, "rows": count}
                    )
                elif prompt_like >= 3:
                    stats["demoted"].append(
                        {"file": rel, "line": line, "first_row": first, "rows": prompt_like}
                    )
            for line_no, raw_ans in shape:
                stats["roman_shape"].append(
                    {"file": rel, "line": line_no, "answer": raw_ans[:120]}
                )
            for lesson_idx, line, row in rows:
                groups[offset + lesson_idx][1].append((rel, line, row))
        levels.append({"id": level["id"], "name": level["name"], "groups": groups, "stats": stats})
    return levels


def load_target(path: pathlib.Path):
    """Read COURSE_DATA out of any built target (PWA or standalone)."""
    import base64, gzip
    match = re.search(r'var embedded = (.*);', path.read_text(encoding="utf-8"))
    if not match:
        return None
    data = json.loads(match[1])
    return json.loads(gzip.decompress(base64.b64decode(data))) if isinstance(data, str) else data


def app_version(root: pathlib.Path) -> str:
    txt = (root / "Webpage" / "src" / "js" / "01_constants.js").read_text(encoding="utf-8")
    m = re.search(r"APP_VERSION\s*=\s*['\"]([^'\"]+)", txt)
    return m.group(1) if m else "?"


TARGETS = [
    ("TongueBlock.html (offline / file://)", "Webpage/TongueBlock.html", None),
    ("index.html (PWA / Cloudflare)", "Webpage/index.html", None),
] + [
    # One standalone per discovered course (build.discover_courses), in course order.
    (f"standalone/TongueBlock_{L['standalone']}.html",
     f"Webpage/standalone/TongueBlock_{L['standalone']}.html", L["id"])
    for L in build.LANGUAGES
]


def retired_listen_once_fields(language):
    """Listen-once warm-ups (`warmup`) and the model-first preface (`modelFirst`) were retired on
    2026-11-13: every model is an ordinary prompt with the full three-repetition drill. A shipped
    prompt carrying either field means a stale artifact or a reintroduced side channel."""
    return sum(
        1 for level in language["levels"] for day in level["days"] for p in day["prompts"]
        if "warmup" in p or "modelFirst" in p
    )


def verify_targets(root: pathlib.Path, authored_sets: dict, version_expected: str, report: dict):
    """Every shipped artifact must carry exactly the authored prompts it should."""
    problems = 0
    print("\n═══ shipped artifacts")
    print(f"  {'Target':38} {'Languages':>9} {'Prompts':>8} {'Missing':>8} {'Extra':>6}  Version")
    target_rows = []
    for label, rel, only_lang in TARGETS:
        path = root / rel
        if not path.is_file():
            print(f"  {label:38} — not built")
            continue
        data = load_target(path)
        if data is None:
            print(f"  {label:38} — COURSE_DATA missing")
            problems += 1
            continue
        txt = path.read_text(encoding="utf-8")
        version = re.search(r"APP_VERSION\s*=\s*['\"]([^'\"]+)", txt)
        version = version.group(1) if version else "?"
        langs = [L for L in data["languages"] if only_lang is None or L["id"] == only_lang]
        retired = sum(retired_listen_once_fields(L) for L in langs)
        if retired:
            print(f"  ✗ {label}: {retired} prompt(s) still carry retired `warmup`/`modelFirst` fields")
            problems += 1
        shipped = collections.Counter(
            prompt_tuple(p) for L in langs for lv in L["levels"] for d in lv["days"] for p in d["prompts"]
        )
        expected = collections.Counter()
        for L in langs:
            expected.update(authored_sets.get(L["id"], collections.Counter()))
        missing, extra = expected - shipped, shipped - expected
        problems += sum(missing.values()) + sum(extra.values())
        if version != version_expected:
            problems += 1
        print(f"  {label:38} {len(langs):9} {sum(shipped.values()):8} {sum(missing.values()):8} "
              f"{sum(extra.values()):6}  {version}{'' if version == version_expected else '  <-- STALE'}")
        target_rows.append({
            "target": rel,
            "languages": [L["id"] for L in langs],
            "prompts": sum(shipped.values()),
            "missing": [list(k) for k in missing.elements()],
            "extra": [list(k) for k in extra.elements()],
            "version": version,
        })
    report["targets"] = target_rows
    return problems


def prompt_tuple(p: dict):
    """English, native answer, romanisation (non-Latin scripts only), pronunciation."""
    return (p["en"], p["ans"], p.get("trans", ""), p["pron"])


# The non-Latin script blocks live in build.py, so the compiler that splits an answer and the
# audit that judges it cannot drift apart; the JS runtime writes the same blocks down in
# src/js/01_constants.js because neither side can import the other.
NON_LATIN = build.NON_LATIN_SCRIPT


def translit_problems(prompts) -> list:
    """Prompts whose answer is not in the Latin script but has no usable `trans`.

    AGENTS.md §2.15: a non-Roman answer is never rendered without its reading, so a
    missing transliteration — or one that is not word-parallel with the answer, which
    `promptRomanWords()` refuses to print — is a defect rather than a style choice.
    """
    out = []
    for p in prompts:
        ans = (p.get("ans") or "").strip()
        if not NON_LATIN.search(ans):
            continue
        trans = (p.get("trans") or "").strip()
        if not trans:
            out.append({"en": p.get("en", ""), "ans": ans, "trans": "", "problem": "missing transliteration"})
        elif len(trans.split()) != len(ans.split()):
            out.append({
                "en": p.get("en", ""), "ans": ans, "trans": trans,
                "problem": f"word count {len(trans.split())} vs {len(ans.split())}",
            })
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=str(ROOT), help="repo root (default: this script's parent folder)")
    ap.add_argument("--per-lesson", action="store_true", help="print one line per lesson")
    ap.add_argument("--json", metavar="PATH", help="write the full report as JSON")
    args = ap.parse_args()
    root = pathlib.Path(args.root).resolve()

    data = load_target(root / "Webpage" / "TongueBlock.html")
    if data is None:
        raise SystemExit("! COURSE_DATA not found in TongueBlock.html — run: python3 Webpage/build.py")
    by_id = {L["id"]: L for L in build.LANGUAGES}
    report = {"app_version": app_version(root), "built": data.get("built"), "languages": []}
    missing_all, extra_all, malformed_all, demoted_all, pairing_all, pre_lesson_all, wide_all = [], [], [], [], [], [], []
    translit_all, roman_shape_all = [], []
    authored_sets: dict = {}

    print(f"TongueBlock prompt audit — app {report['app_version']} (built {report['built']})")
    print(f"source root: {root}\n")

    for language in data["languages"]:
        meta = by_id.get(language["id"])
        if meta is None:
            print(f"! {language['name']}: no build.LANGUAGES entry — cannot locate sources\n")
            continue
        authored_levels = {lv["id"]: lv for lv in authored(root, meta)}
        lang_report = {"id": language["id"], "name": language["name"], "levels": [], "missing": [], "extra": []}
        a_all, c_all = collections.Counter(), collections.Counter()

        print(f"═══ {language['name']} ({meta['folder']})")
        print(f"  {'Level':34} {'Lessons':>7} {'Authored':>9} {'Shipped':>8} {'Missing':>8} {'Extra':>6}  Tables")
        for level in language["levels"]:
            src = authored_levels.get(level["id"], {"groups": [], "stats": {}})
            groups = src["groups"]
            stats = src["stats"] or {"prompt_tables": 0, "reference_tables": 0, "malformed": [], "demoted": [],
                                     "pre_lesson": [], "wide": [], "roman_shape": []}
            a_rows = [row for _, rows in groups for _, _, row in rows]
            c_rows = [prompt_tuple(p) for d in level["days"] for p in d["prompts"]]
            a_count, c_count = collections.Counter(a_rows), collections.Counter(c_rows)
            missing, extra = a_count - c_count, c_count - a_count
            a_all.update(a_count)
            c_all.update(c_count)
            translit_all.extend(
                {"language": language["name"], "level": level["name"], "lesson": d["title"], **bad}
                for d in level["days"] for bad in translit_problems(d["prompts"])
            )

            table_note = f"prompt={stats['prompt_tables']} ref={stats['reference_tables']}"
            if stats["malformed"]:
                table_note += f" MALFORMED={len(stats['malformed'])}"
            if stats["demoted"]:
                table_note += f" DEMOTED={len(stats['demoted'])}"
            if stats["pre_lesson"]:
                table_note += f" pre-lesson={len(stats['pre_lesson'])}"
            print(f"  {level['name']:34} {len(level['days']):7} {len(a_rows):9} {len(c_rows):8} "
                  f"{sum(missing.values()):8} {sum(extra.values()):6}  {table_note}")

            lv_report = {
                "level": level["name"],
                "lessons": len(level["days"]),
                "authored": len(a_rows),
                "shipped": len(c_rows),
                "missing": [{"prompt": list(k), "count": v} for k, v in missing.items()],
                "extra": [{"prompt": list(k), "count": v} for k, v in extra.items()],
                "malformed_tables": stats["malformed"],
                "demoted_blocks": stats["demoted"],
                "pre_lesson_tables": stats["pre_lesson"],
                "wide_tables": stats["wide"],
                "roman_shape_problems": stats["roman_shape"],
                "per_lesson": [],
            }
            malformed_all.extend({"language": language["name"], "level": level["name"], **m} for m in stats["malformed"])
            demoted_all.extend({"language": language["name"], "level": level["name"], **d} for d in stats["demoted"])
            pre_lesson_all.extend({"language": language["name"], "level": level["name"], **d} for d in stats["pre_lesson"])
            wide_all.extend({"language": language["name"], "level": level["name"], **d} for d in stats["wide"])
            roman_shape_all.extend({"language": language["name"], "level": level["name"], **d} for d in stats["roman_shape"])

            for idx, day in enumerate(level["days"]):
                lesson_rows = groups[idx][1] if idx < len(groups) else []
                authored_key = groups[idx][0] if idx < len(groups) else ("?", "?")
                if authored_key != (day["module"], day["title"]):
                    pairing_all.append({
                        "language": language["name"],
                        "level": level["name"],
                        "index": idx,
                        "authored": list(authored_key),
                        "shipped": [day["module"], day["title"]],
                    })
                a_lesson = collections.Counter(row for _, _, row in lesson_rows)
                c_lesson = collections.Counter(prompt_tuple(p) for p in day["prompts"])
                m_lesson, x_lesson = a_lesson - c_lesson, c_lesson - a_lesson
                lv_report["per_lesson"].append({
                    "module": day["module"],
                    "lesson": day["title"],
                    "authored": sum(a_lesson.values()),
                    "shipped": sum(c_lesson.values()),
                    "missing": [k[0] for k in m_lesson.elements()],
                    "extra": [k[0] for k in x_lesson.elements()],
                })
                if args.per_lesson:
                    flag = "  <-- MISMATCH" if (m_lesson or x_lesson) else ""
                    print(f"      {day['module'][:28]:28} {day['title'][:44]:44} "
                          f"{sum(a_lesson.values()):4}/{sum(c_lesson.values()):<4}{flag}")
                for row in m_lesson.elements():
                    file, line = next(((p, l) for p, l, r in lesson_rows if r == row), ("?", 0))
                    lang_report["missing"].append({
                        "level": level["name"],
                        "module": day["module"],
                        "lesson": day["title"],
                        "file": file,
                        "line": line,
                        "prompt": list(row),
                    })
                for row in x_lesson.elements():
                    lang_report["extra"].append({
                        "level": level["name"],
                        "module": day["module"],
                        "lesson": day["title"],
                        "prompt": list(row),
                    })
            lang_report["levels"].append(lv_report)

        print(f"  {'TOTAL':34} {'':7} {sum(a_all.values()):9} {sum(c_all.values()):8} "
              f"{sum((a_all - c_all).values()):8} {sum((c_all - a_all).values()):6}\n")
        authored_sets[language["id"]] = a_all
        missing_all.extend({"language": language["name"], **m} for m in lang_report["missing"])
        extra_all.extend({"language": language["name"], **e} for e in lang_report["extra"])
        report["languages"].append(lang_report)

    a_total = sum(lv["authored"] for L in report["languages"] for lv in L["levels"])
    c_total = sum(lv["shipped"] for L in report["languages"] for lv in L["levels"])
    print(f"GRAND TOTAL: authored={a_total}  shipped={c_total}  "
          f"parity={'OK' if a_total == c_total else 'FAILED'}")

    target_problems = verify_targets(root, authored_sets, report["app_version"], report)

    if missing_all:
        print(f"\n✗ {len(missing_all)} authored prompt(s) never reach the app:")
        for m in missing_all[:40]:
            print(f"   [{m['language']}] {m['file']}:{m['line']}  {m['module']} / {m['lesson']}\n"
                  f"        {m['prompt'][0]}  →  {m['prompt'][1]}")
    if extra_all:
        print(f"\n✗ {len(extra_all)} shipped prompt(s) have no authored source:")
        for e in extra_all[:40]:
            print(f"   [{e['language']}] {e['module']} / {e['lesson']}: {e['prompt'][0]}  →  {e['prompt'][1]}")
    if pairing_all:
        print(f"\n✗ {len(pairing_all)} lesson(s) are paired to the wrong compiled day:")
        for p in pairing_all[:20]:
            print(f"   [{p['language']}] {p['level']} #{p['index']}: authored {p['authored']} vs shipped {p['shipped']}")
    if pre_lesson_all:
        print(f"\n✗ {len(pre_lesson_all)} prompt-headed table(s) sit before the first `## ` lesson, so they render as guide tables:")
        for p in pre_lesson_all[:20]:
            print(f"   [{p['language']}] {p['file']}:{p['line']}  {p['first_row']}  ({p['rows']} rows)")
    if malformed_all:
        print(f"\n✗ {len(malformed_all)} table(s) missing the |---| separator (row 1 became the header):")
        for m in malformed_all[:20]:
            print(f"   [{m['language']}] {m['file']}:{m['line']}  first row: {m['first_row']}  ({m['rows']} rows)")
    if demoted_all:
        print(f"\n! {len(demoted_all)} prompt-like block(s) demoted to reference tables — confirm each is an intentional chart:")
        for d in demoted_all[:20]:
            print(f"   [{d['language']}] {d['file']}:{d['line']}  {d['first_row']}  ({d['rows']} rows)")
    if wide_all:
        print(f"\n! {len(wide_all)} table(s) have 4+ columns, so they can never drill (reference charts by the 3-column contract):")
        for w in wide_all[:24]:
            print(f"   [{w['language']}] {w['file']}:{w['line']}  {w['columns']} cols / {w['rows']} rows  {w['first_row']}")
    if translit_all:
        print(f"\n✗ {len(translit_all)} prompt(s) in a non-Roman script have no usable transliteration (AGENTS.md §2.15):")
        for t in translit_all[:24]:
            print(f"   [{t['language']}] {t['level']} / {t['lesson']}  {t['ans']}  →  "
                  f"{t['trans'] or '(none)'}  [{t['problem']}]  ({t['en']})")
    if roman_shape_all:
        print(f"\n✗ {len(roman_shape_all)} answer cell(s) use brackets that are not a trailing "
              f"`native [romanisation]` pair:")
        for r in roman_shape_all[:24]:
            print(f"   [{r['language']}] {r['file']}:{r['line']}  {r['answer']}")
    if not (missing_all or extra_all or malformed_all or pairing_all or pre_lesson_all
            or translit_all or roman_shape_all) and not target_problems:
        print("\n✓ every authored prompt row is shipped exactly once, in its own lesson, in every shipped artifact")
        print("✓ every non-Roman script answer carries a word-parallel transliteration")
        print("✓ every bracketed answer is a trailing `native [romanisation]` pair")
        print("✓ no shipped prompt carries a retired listen-once `warmup`/`modelFirst` field")

    report.update({
        "missing_total": len(missing_all),
        "extra_total": len(extra_all),
        "malformed_total": len(malformed_all),
        "demoted_total": len(demoted_all),
        "pairing_total": len(pairing_all),
        "pre_lesson_total": len(pre_lesson_all),
        "wide_total": len(wide_all),
        "translit_total": len(translit_all),
        "translit_problems": translit_all,
        "roman_shape_total": len(roman_shape_all),
        "roman_shape_problems": roman_shape_all,
        "target_problems": target_problems,
    })
    if args.json:
        pathlib.Path(args.json).write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
        print(f"\nreport written to {args.json}")

    return 0 if not (missing_all or extra_all or malformed_all or pairing_all or pre_lesson_all
                     or translit_all or roman_shape_all or target_problems) else 1


if __name__ == "__main__":
    sys.exit(main())
