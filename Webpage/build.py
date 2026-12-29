#!/usr/bin/env python3
"""
TongueBlock — build script.

Converts the course markdown into embedded JSON and injects it into template.html, producing the
portable single-file app: TongueBlock.html

Usage:  python3 build.py [--bump] [--no-bump]
"""
import argparse
import base64
import gzip
import datetime
import json
import os
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent
ROOT = WEB.parent
SRC_DIR = WEB / "src"
STANDALONE_DIR = WEB / "standalone"
OUT = WEB / "TongueBlock.html"
# The public origin. Moving to a custom domain is this one value (or `TB_SITE_URL=https://… python3
# Webpage/build.py`): the canonical link, share-card image, JSON-LD, sitemap <loc> and robots.txt
# Sitemap line are all written from it. Keep the pages.dev host serving after the move — offline
# single-file copies call its /api/* endpoints directly.
SITE_URL = os.environ.get("TB_SITE_URL", "https://tongueblock.pages.dev").rstrip("/")
MARKER = "__COURSE_DATA__"
# The multi-language <title>/og:title/twitter:title text in src/template.html. A standalone
# artefact replaces every occurrence with its own single-language title, so the token must be
# present verbatim — a template rewording that lost it used to leave a downloaded copy
# advertising all three languages, silently.
SITE_TITLE = "TongueBlock — Hands-Free Language Learning"
PUBLIC_FONTS = """  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link
    href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
    rel="stylesheet" media="print" onload="this.media='all'">
  <noscript>
    <link
      href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
      rel="stylesheet">
  </noscript>"""

# Import next_version helper for automatic version advancement
try:
    from next_version import next_version, apply_version
except ImportError:
    # If running from another directory or directly
    sys.path.insert(0, str(WEB))
    from next_version import next_version, apply_version

# Courses are discovered from the curriculum folders, not listed here (any-to-any architecture,
# 00-Development/Any-to-Any-Architecture-Proposal.md):
#   Languages/<Name>/language.json            one profile per language: code, names, flag, level names
#   Languages/<Name>/course.json              a course taught from English (single-folder layout)
#   Languages/<Name>/overlays/<src>/course.json + Languages/<Name>/spine/
#                                             a course from <src> into <Name> (spine + overlay layout)
# A course.json holds what only that course says: its ID, order, titles, pause line, micro-copy,
# per-level overrides and its download card. Everything a language says about itself (its names,
# flag, the file-name token and the level names written in that language) lives in its profile.
LANGUAGES_DIR = ROOT / "Languages"


def load_profiles(root=ROOT):
    """Language profiles keyed by ISO code; folder name recorded for path building."""
    profiles = {}
    for f in sorted((root / "Languages").glob("*/language.json")):
        prof = json.loads(f.read_text(encoding="utf-8"))
        prof["folder"] = f.parent.name
        if prof["code"] in profiles:
            raise ValueError(f"{f}: duplicate language code {prof['code']}")
        profiles[prof["code"]] = prof
    return profiles


def discover_courses(root=ROOT):
    """Every course the curriculum folders define, in `order`, as the registry entries the
    compiler and the verifiers read. A course folder without a matching language profile, or a
    profile code that disagrees with the course's `to`, fails the build rather than shipping a
    half-registered course."""
    profiles = load_profiles(root)
    by_folder = {p["folder"]: p for p in profiles.values()}
    found = []
    courses = list((root / "Languages").rglob("course.json"))
    for f in sorted(courses):
        rel = f.parent.relative_to(root / "Languages")
        parts = rel.parts
        target = by_folder.get(parts[0])
        if target is None:
            raise ValueError(f"{f}: no Languages/{parts[0]}/language.json profile")
        c = json.loads(f.read_text(encoding="utf-8"))
        integrated = "journey" in c
        if len(parts) == 3 and parts[1] == "overlays":
            src_code = parts[2]
            spine = f"{parts[0]}/spine"
            if not (root / "Languages" / spine).is_dir():
                raise ValueError(f"{f}: overlay without a {spine}/ folder")
        elif len(parts) == 1:
            src_code, spine = c.get("from", "en"), None
        else:
            raise ValueError(f"{f}: course.json must sit in Languages/<Name>/ or Languages/<Name>/overlays/<src>/")
        if c.get("from", src_code) != src_code or c.get("to", target["code"]) != target["code"]:
            raise ValueError(f"{f}: from/to disagree with the folder ({src_code} → {target['code']})")
        source = profiles.get(src_code)
        if source is None:
            raise ValueError(f"{f}: no language profile for source '{src_code}'")
        entry = {
            "id": c["id"],
            "from": src_code,
            "to": target["code"],
            "name": target["name"],
        }
        if c.get("nativeName"):
            entry["nativeName"] = c["nativeName"]
        entry.update({
            "fromName": source["autonym"],
            "flag": target["flag"],
            "fromFlag": source["flag"],
            "folder": rel.as_posix(),
        })
        if spine:
            entry["spine"] = spine
            entry["overlay"] = rel.as_posix()
        entry.update({
            "standalone": target["file"] if src_code == "en" else f"{source['file']}_to_{target['file']}",
            "title": c["title"],
            "pause": c["pause"],
            "pause_roman": c.get("pause_roman", ""),
            "micro": c["micro"],
            # Build-only fields (not shipped in the course data): ordering, per-level overrides,
            # the source language's own level names and the download card.
            "_order": c["order"],
            "_levels": c.get("levels", {}),
            "_levelNames": source.get("levelNames", {}) if src_code != "en" else {},
            "_download": c["download"],
            # Optional Teacher Insight explanations written for this course's learners
            # (05_coach.js: insights[key] and fallback replace the code's own text).
            "_coach": json.loads((f.parent / "coach.json").read_text(encoding="utf-8"))
                      if (f.parent / "coach.json").exists() else None,
        })
        if integrated:
            entry["_journey"] = c["journey"]
            entry["_heldStages"] = c.get("heldStages", 0)
        found.append(entry)
    ids = [e["id"] for e in found]
    dupes = {i for i in ids if ids.count(i) > 1}
    if dupes:
        raise ValueError(f"duplicate course id(s): {', '.join(sorted(dupes))}")
    found.sort(key=lambda e: (e["_order"], e["id"]))
    return found


LANGUAGES = discover_courses()

LEVELS = [
    {"id": "foundation_blocks", "folder": "01_Foundation_Blocks", "name": "Level 1: Foundation Blocks",
     "desc": "Core sentence building · essential verbs, questions & negation"},
    {"id": "sound_and_numbers", "folder": "01B_Sound_and_Numbers", "name": "Level 1.1: Sound & Numbers",
     "desc": "The Toolkit & Momentum Bridge · alphabet, pure vowels, double consonants & counting architecture"},
    {"id": "grammar_inventory", "folder": "01C_Grammar_Inventory", "name": "Level 1.2: Grammar Inventory",
     "desc": "The Lookup Shelf · pronoun & case table, present-tense matrix, negative engine & question ladder"},
    {"id": "structural_expansion", "folder": "02_Structural_Expansion", "name": "Level 2: Structural Expansion",
     "desc": "Subordinate clauses, conditional, past tenses & complex repair"},
    {"id": "conversational_flow", "folder": "03_Conversational_Flow", "name": "Level 3: Conversational Flow",
     "desc": "Natural conversation blocks, connectors & everyday fluency"},
    {"id": "register", "folder": "03B_Register", "name": "Level 3.1: Spoken & Written Registers",
     "desc": "Real street speech · contractions, worn endings, fused connectors & register control"},
    {"id": "word_architecture", "folder": "04_Word_Architecture", "name": "Level 4: Word Architecture",
     "desc": "Word families, compounds, suffixes & case patterns"},
    {"id": "real_world_scenarios", "folder": "05_Real_World_Scenarios", "name": "Level 5: Real-World Scenarios",
     "desc": "Practical drills · travel, requests, conversation & repair"},
    {"id": "master_dialogues", "folder": "06_Master_Dialogues", "name": "Level 6: Master Dialogues",
     "desc": "Folk fables, Nordic culture, conversation building blocks & spoken speech"},
    {"id": "exam_certification", "folder": "07_Exam_Certification", "name": "Level 7: Exam & Citizenship",
     "desc": "CEFR A1–C2 · official residency & citizenship exams"},
]


def clean(s: str) -> str:
    # LaTeX arrow macros are authored in the markdown as `$\rightarrow$` / `$\leftrightarrow$`,
    # and also *inside* a longer math span such as `$p \rightarrow v, t \rightarrow d$`.
    # Replace every occurrence of the macro itself, not just the `$macro$` form: matching only
    # the wrap left `\rightarrow` printed literally in learner-facing sentences.
    s = s.replace("\\leftrightarrow", "↔").replace("\\rightarrow", "→")
    # Any other `$\macro$` is a leftover teX command with no meaning to a learner; drop it
    # rather than print a backslash and a command name.
    s = re.sub(r"\$\\[a-zA-Z]+\$", "", s)
    s = re.sub(r"[`*_$]+", "", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


# Non-Latin script blocks a course may be written in. Mirrors NON_LATIN_SCRIPT in
# src/js/01_constants.js — Python cannot import the runtime and the runtime cannot import
# Python, so the block list is written once on each side (verify_prompts.py reuses this one).
NON_LATIN_SCRIPT = re.compile(
    r"[\u0370-\u03ff\u0400-\u052f\u0530-\u058f\u0590-\u05ff\u0600-\u06ff\u0700-\u074f"
    r"\u0900-\u097f\u0980-\u09ff\u0a00-\u0a7f\u0a80-\u0aff\u0b00-\u0b7f\u0b80-\u0bff"
    r"\u0c00-\u0c7f\u0c80-\u0cff\u0d00-\u0d7f\u0d80-\u0dff\u0e00-\u0e7f\u0e80-\u0eff"
    r"\u0f00-\u0fff\u1000-\u109f\u10a0-\u10ff\u1100-\u11ff\u1200-\u137f\u13a0-\u13ff"
    r"\u1780-\u17ff\u2e80-\u2eff\u3040-\u30ff\u3100-\u312f\u31a0-\u31bf\u3400-\u4dbf"
    r"\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7af\uf900-\ufaff\ufb50-\ufdff\ufe70-\ufeff]"
)


def split_answer(raw: str):
    """Split a non-Latin answer cell into its native text and romanisation.

    Languages that are not written in the Latin alphabet (Nepali) keep the
    romanised transliteration inside the answer cell — ``म घर जान्छु। [Ma ghar
    janchhu.]`` — so prompt tables stay exactly 3 columns (invariant 2). Returns
    ``(native, romanisation)``; ``romanisation`` is ``""`` for every other
    language. A cell that is not a complete ``native [romanisation]`` pair — no
    bracket, an unclosed bracket, an empty side, text after the closing bracket,
    a Latin-script answer with a bracketed aside, or a bracketed reading that is
    not Latin — is returned **untouched**, so nothing is ever truncated or
    reinterpreted. The test is content-driven, not per-language: it fires on the
    text (AGENTS.md §2.15).
    """
    open_at = raw.find("[")
    if open_at == -1:
        return raw, ""
    close_at = raw.find("]", open_at)
    if close_at == -1:
        return raw, ""
    # The reading is the *trailing* bracketed part; anything after it would be dropped
    # silently by a split, so such a cell is left whole.
    if raw[close_at + 1:].strip():
        return raw, ""
    native = raw[:open_at].strip()
    roman = raw[open_at + 1:close_at].strip()
    if not native or not roman:
        return raw, ""
    # Only a non-Latin answer has a reading to split off, and only a Latin bracket content is
    # that reading: a Latin answer with `[an aside]` is prose, not a transliteration pair.
    if not NON_LATIN_SCRIPT.search(native) or NON_LATIN_SCRIPT.search(roman):
        return raw, ""
    return native, roman


def app_terms(text: str) -> str:
    """Replace source-media terminology in learner-facing labels and notes.

    The curriculum sources now label sections ``Lesson``; the ``Track`` rules are a
    legacy net for older wording and must still cover suffixed labels (``3A``/``3B``),
    which the original single-digit pattern silently skipped.
    """
    text = re.sub(r"\bCD\s+(\d+)\b", r"Stage \1", text)
    text = re.sub(r"\bTracks\s+(\d+[A-Z]?)\s*([–-])\s*(\d+[A-Z]?)\b", r"Lessons \1\2\3", text)
    return re.sub(r"\bTrack\s+(\d+[A-Z]?)\b", r"Lesson \1", text)


def app_module_title(title: str) -> str:
    """Convert source-media labels to learner-friendly app stages."""
    title = re.sub(r"^Advanced\s+CD\s+(\d+)\s*[—-]\s*", r"Stage \1 — ", title)
    return app_terms(title)


def app_lesson_title(title: str) -> str:
    """Convert source section labels without changing lesson content."""
    title = app_terms(title)
    if title.startswith("Pedagogical Orientation"):
        return title.replace("Pedagogical Orientation", "Introduction", 1)
    if title == "Final Foundation Challenge":
        return "Foundation Review"
    return title


def parse_spine_file(text: str):
    """Parse a reusable target-language spine file (`Languages/<Target>/spine/.../Stage_*.md`).

    Spine prompt tables carry 3 columns: `| ID | <Target> answer | Pronunciation |`.
    Returns an ordered dict mapping canonical prompt ID -> (ans, trans, default_pron).
    """
    prompts = {}
    table = []

    def flush():
        nonlocal table
        if not table:
            return
        rows = [[c.strip() for c in r.strip("|").split("|")] for r in table]
        table = []
        if not rows:
            return
        header = [c.lower() for c in rows[0]]
        if len(header) != 3 or header[0] != "id" or "pronunciation" not in header[2]:
            return
        for r in rows[1:]:
            if len(r) != 3 or any("---" in c for c in r):
                continue
            pid, raw_ans, pron = clean(r[0]), clean(r[1]), clean(r[2])
            if not pid or not raw_ans:
                continue
            if pid in prompts:
                raise ValueError(f"Duplicate spine prompt ID: {pid}")
            ans, trans = split_answer(raw_ans)
            prompts[pid] = (ans, trans, pron)

    for line in text.splitlines():
        s = line.strip()
        if s.startswith("|"):
            table.append(line)
        else:
            flush()
    flush()
    return prompts


def parse_md(text: str, spine_prompts=None, target_lang="fi"):
    """Parse a course file without dropping learner-facing Markdown content.

    Each ``##`` section becomes a lesson. Three-column prompt tables become
    interactive prompts:
      - Standard single-folder course: `| English prompt | <Target> answer | Pronunciation |`
      - Spine + Overlay course (`spine_prompts` provided):
        `| ID | <Source> prompt | Pronunciation |` (resolving target answer and fallback
        pronunciation from the shared target spine by ID), or an optional direct
        L1-appendix table `| <Source> prompt | <Target> answer | Pronunciation |`.
    All prose, subheadings, callouts, lists, and reference tables are retained as
    ordered guide blocks.
    """
    days = []
    module_title = ""
    cur = None
    table = []
    paragraph = []
    module_intro = []

    def target_guide():
        return cur["guide"] if cur is not None else module_intro

    def flush_paragraph():
        nonlocal paragraph
        if paragraph:
            text_value = app_terms(clean(" ".join(paragraph)))
            if text_value:
                target_guide().append({"type": "paragraph", "text": text_value})
        paragraph = []

    def flush_table():
        nonlocal table
        if not table:
            table = []
            return
        rows = [[c.strip() for c in r.strip("|").split("|")] for r in table]
        table = []
        if not rows:
            return
        header = [c.lower() for c in rows[0]]
        if header[0] == "english warm-up":
            # Retired 2026-11-13: a listen-once model sat outside the teacher-student cycle and
            # played one time where every drill plays three. Author models as ordinary prompt rows.
            raise ValueError("`English warm-up` tables are retired — author these models as ordinary "
                             "`English prompt` rows so they get the full three-repetition drill")
        has_pron_col = len(header) == 3 and ("pronunciation" in header[2] or "ääntäminen" in header[2])
        is_overlay_id_table = (
            spine_prompts is not None
            and len(header) == 3
            and header[0] == "id"
            and has_pron_col
        )
        is_prompt_table = (
            len(header) == 3
            and "english" in header[0]
            and "pronunciation" in header[2]
        )
        is_overlay_direct_table = (
            spine_prompts is not None
            and len(header) == 3
            and not is_overlay_id_table
            and ("prompt" in header[0] or "vihje" in header[0] or "suomi" in header[0] or "finnish" in header[0])
            and ("english" in header[1] or "answer" in header[1] or "vastaus" in header[1] or "englanti" in header[1])
            and has_pron_col
        )
        if is_overlay_id_table and cur is not None:
            for r in rows[1:]:
                if len(r) != 3 or any("---" in c for c in r):
                    continue
                pid, cue, pron_ov = clean(r[0]), clean(r[1]), clean(r[2])
                if not pid or not cue:
                    continue
                if pid not in spine_prompts:
                    raise ValueError(f"Overlay references unknown spine prompt ID: {pid}")
                ans, trans, spine_pron = spine_prompts[pid]
                pron = pron_ov if (pron_ov and pron_ov not in ("—", "-")) else spine_pron
                p_obj = {
                    "id": pid,
                    "en": cue,
                    "ans": ans,
                    "pron": pron,
                }
                if trans:
                    p_obj["trans"] = trans
                cur["prompts"].append(p_obj)
        elif (is_prompt_table or is_overlay_direct_table) and cur is not None:
            for r in rows[1:]:
                if len(r) != 3:
                    continue
                if any("---" in c for c in r):
                    continue
                en, raw_ans, pron = clean(r[0]), clean(r[1]), clean(r[2])
                if not en or not raw_ans:
                    continue
                ans, trans = split_answer(raw_ans)
                p_obj = {
                    "en": en,
                    "ans": ans,
                    "pron": pron,
                }
                if trans:
                    p_obj["trans"] = trans
                cur["prompts"].append(p_obj)
        else:
            headers = [app_terms(clean(c)) for c in rows[0]]
            body = []
            for r in rows[1:]:
                if any("---" in c for c in r):
                    continue
                body.append([app_terms(clean(c)) for c in r])
            if headers and body:
                target_guide().append({"type": "table", "headers": headers, "rows": body})

    def close_day():
        nonlocal cur
        flush_paragraph()
        flush_table()
        if cur:
            cur["chips"] = list(cur["chips"])
            days.append(cur)
        cur = None

    for line in text.splitlines():
        s = line.strip()
        if s.startswith("|"):
            flush_paragraph()
            table.append(line)
            continue
        if table:
            flush_table()
        if not s:
            flush_paragraph()
            continue
        if s.startswith("# ") and not module_title:
            flush_paragraph()
            module_title = app_module_title(clean(s[2:]))
            continue
        if s.startswith("## "):
            close_day()
            cur = {
                "title": app_lesson_title(clean(s[3:])),
                "module": module_title,
                "notes": [],
                "guide": module_intro if not days else [],
                "chips": [],
                "prompts": [],
            }
            module_intro = []
            continue
        if s.startswith("### "):
            flush_paragraph()
            # A guide sub-heading is a learner-facing title just like a `##` lesson title, so it
            # gets the same source-media rename (`Pedagogical Orientation` → `Introduction`);
            # `### Pedagogical Orientation` inside a numbered lesson used to leak verbatim.
            target_guide().append({"type": "heading", "text": app_lesson_title(clean(s[4:]))})
            continue
        if s == "---":
            flush_paragraph()
            continue
        if s.startswith(">"):
            flush_paragraph()
            target_guide().append({"type": "callout", "text": app_terms(clean(s[1:]))})
            continue
        m = re.match(r"^(?:[*\-]|\d+\.)\s+(.*)$", s)
        if m:
            flush_paragraph()
            item = app_terms(clean(m.group(1)))
            target_guide().append({"type": "list", "text": item})
            if cur is not None:
                cur["notes"].append(item)
        else:
            paragraph.append(s)
        if target_lang != "en":
            for tok in re.findall(r"`([^`]+)`", s):
                t = clean(tok)
                if cur is None or not t:
                    continue
                if not re.search(r"[äöüõÄÖÜÕåéèəığşçƏİĞŞÇ]", t):
                    continue
                if not any(c.islower() for c in t):
                    continue
                if 2 <= len(t) <= 28 and len(t.split()) <= 3:
                    if t not in cur["chips"]:
                        cur["chips"].append(t)
    flush_paragraph()
    flush_table()
    close_day()
    return days


def build(root=ROOT):
    out = {"version": 1, "built": "", "privatePreview": False, "languages": []}
    for L in LANGUAGES:
        is_spine_overlay = bool(L.get("spine") and L.get("overlay"))
        base = root / "Languages" / (L["overlay"] if is_spine_overlay else L["folder"])
        if not base.exists():
            base = root / L["folder"]
        if not base.exists():
            print(f"  ! language folder missing: {base}")
            continue
        spine_base = (root / "Languages" / L["spine"]) if is_spine_overlay else None
        if is_spine_overlay and not spine_base.exists():
            print(f"  ! spine folder missing: {spine_base}")
            continue
        lang = {
            "id": L["id"],
            "from": L.get("from", "en"),
            "to": L.get("to", L["id"]),
            "name": L["name"],
            "nativeName": L.get("nativeName", L["name"]),
            "fromName": L.get("fromName", "English"),
            "flag": L["flag"],
            "fromFlag": L.get("fromFlag", "🇬🇧"),
            "standalone": L.get("standalone", L["name"]),
            "title": L["title"],
            "pause": L["pause"],
            "pause_roman": L.get("pause_roman", ""),
            "micro": L["micro"],
            "levels": [],
        }
        if L.get("_coach"):
            lang["coach"] = L["_coach"]
        if "_journey" in L:
            groups = json.loads((base / "coach_routes.json").read_text())[lang["to"]]
            lang["journey"] = L["_journey"]
            lang["routes"] = {}
            for key, ids in groups.items():
                for pid in ids:
                    if pid in lang["routes"] or key not in lang["coach"]["insights"]:
                        raise ValueError((lang["id"], pid, key))
                    lang["routes"][pid] = key
            lang["heldStages"] = L["_heldStages"]
        for LV in LEVELS:
            d = base / LV["folder"]
            if not d.exists():
                continue
            days = []
            for p in sorted(p for p in d.rglob("*.md")):
                if "Prompt" in p.name:
                    continue
                if p.name == "README.md":
                    continue
                if p.name == "Sources.md":
                    continue
                spine_prompts = None
                if is_spine_overlay:
                    rel_stage = p.relative_to(base)
                    spine_path = spine_base / rel_stage
                    if spine_path.exists():
                        spine_prompts = parse_spine_file(spine_path.read_text(encoding="utf-8"))
                    else:
                        spine_prompts = {}
                try:
                    parsed = parse_md(
                        p.read_text(encoding="utf-8"),
                        spine_prompts=spine_prompts,
                        target_lang=lang["to"],
                    )
                except ValueError as error:
                    raise ValueError(f"{p}: {error}") from error
                for lesson in parsed:
                    # Route references survive insertions/reordering. Renaming a source file
                    # or heading is an identity change and must carry an explicit migration.
                    lesson["source"] = p.relative_to(base).as_posix()
                    lesson["id"] = lesson["source"] + "::" + lesson["title"]
                days.extend(parsed)
            if days:
                n_prompts = sum(len(day["prompts"]) for day in days)
                modules = list(dict.fromkeys(day["module"] for day in days))
                # A level's name and blurb are written for the course it was authored for; a language
                # whose own systems or instruction language differ takes its own wording.
                # Order: the course's own override, then the level name written in the learner's
                # language (source profile), then the shared English default.
                own = L["_levels"].get(LV["id"], {})
                level_name = own.get("name") or L["_levelNames"].get(LV["id"]) or LV["name"]
                level_desc = own.get("desc") or LV["desc"]
                lang["levels"].append({
                    "id": LV["id"], "name": level_name, "desc": level_desc,
                    "days": days, "promptCount": n_prompts,
                    "moduleCount": len(modules),
                })
                print(f"  {L['folder']}/{LV['folder']}: {len(days)} days, "
                      f"{n_prompts} prompts")
        out["languages"].append(lang)
    return out


def download_cards_html() -> str:
    """Render the per-course download cards from the discovered courses (course.json `download`)."""
    from html import escape
    cards = []
    profiles = load_profiles()
    for L in LANGUAGES:
        d = L["_download"]
        # Plain English course name for copy that names the course ("Finnish", "Azerbaijani → English").
        label = profiles[L["to"]]["name"] if L["from"] == "en" else \
            f"{profiles[L['from']]['name']} → {profiles[L['to']]['name']}"
        filename = f"TongueBlock_{L['standalone']}.html"
        cards.append(
            '<div class="download-card">\n'
            '            <div class="download-card-header">\n'
            '              <span class="download-card-icon ic" data-icon="globe"></span>\n'
            '              <div class="download-card-title-group">\n'
            f'                <div class="download-card-title">{escape(d["title"], quote=False)}</div>\n'
            f'                <div class="download-card-meta">{escape(d["meta"], quote=False)}</div>\n'
            '              </div>\n'
            '            </div>\n'
            f'            <p class="download-card-desc">{escape(d["desc"], quote=False)}</p>\n'
            f'            <button class="pill pill-green download-action-btn" data-dl-file="{escape(filename)}" data-course="{escape(L["id"])}" data-course-label="{escape(label)}">\n'
            f'              <span class="ic download-btn-ic" data-icon="download"></span>{escape(d["button"], quote=False)}\n'
            '            </button>\n'
            '          </div>'
        )
    return "\n\n          ".join(cards)


def get_template() -> str:
    """Load and assemble template from modular sources in src/."""
    tpl_file = SRC_DIR / "template.html"
    if not tpl_file.exists():
        raise FileNotFoundError(f"Template skeleton missing: {tpl_file}")
    tpl = tpl_file.read_text(encoding="utf-8")
    css_files = sorted((SRC_DIR / "css").glob("*.css"))
    js_files = sorted((SRC_DIR / "js").glob("*.js"))
    css_bundle = "\n\n".join(f.read_text(encoding="utf-8") for f in css_files)
    js_bundle = "\n\n".join(f.read_text(encoding="utf-8") for f in js_files)
    tpl = tpl.replace("/* __INLINE_CSS__ */", css_bundle).replace("/* __INLINE_JS__ */", js_bundle)
    # Embed logo icons as data URIs so every target (incl. offline file://) shows them
    for size in (32, 180, 256):
        icon = WEB / "icons" / f"icon-{size}.png"
        uri = "data:image/png;base64," + base64.b64encode(icon.read_bytes()).decode()
        tpl = tpl.replace(f"__ICON_{size}__", uri)
    # One download card per course, from each course.json — a new language pair needs no
    # template edit. The button carries its file name and course id; 04_navigation.js wires
    # every `[data-dl-file]` button and reads the course id for stats from it.
    assert "<!-- __DOWNLOAD_CARDS__" in tpl, "template is missing the download-cards marker"
    tpl = re.sub(r"<!-- __DOWNLOAD_CARDS__[^>]*-->", lambda _m: download_cards_html(), tpl)
    # Interface sounds are synthesised at runtime (13_sfx.js), so the build inlines no
    # audio. A single-file app cannot fetch a sibling .mp3 over file://, and inlining
    # authored samples was measured at ~10 KB per cue — see 00-Planning/CustomSounds-Plan.md
    # section 5.6 for the deferred MP3 path and its cost evidence.
    return tpl


def safe_json_dumps(obj) -> str:
    """Serialize JSON safely for direct embedding within HTML <script> blocks."""
    s = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    # Prevent HTML script tag breakout in inline <script> blocks
    return s.replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")


def main():
    parser = argparse.ArgumentParser(description="TongueBlock build compiler.")
    parser.add_argument("--bump", dest="bump", action="store_true",
                        help="Bump the version and build number before compiling")
    parser.add_argument("--no-bump", dest="bump", action="store_false",
                        help="Do not bump version, keep current version stamp")
    parser.set_defaults(bump=os.environ.get("CF_PAGES") != "1")
    args = parser.parse_args()

    if args.bump:
        new_v, old_v = next_version()
        apply_version(new_v, old_v)
        print(f"TongueBlock — auto-bumped version: {old_v} → {new_v}")
    elif os.environ.get("CF_PAGES") == "1":
        print("TongueBlock — Cloudflare Pages build: preserving committed version")

    print("TongueBlock — building…")
    data = build()
    data["built"] = datetime.date.today().isoformat()
    tpl = get_template().replace("__PRIVATE_CSP__", '<meta http-equiv="Content-Security-Policy" content="connect-src \'self\' blob: data:; form-action \'none\'">' if data["privatePreview"] else "")
    tpl = tpl.replace("__PUBLIC_FONTS__", "" if data["privatePreview"] else PUBLIC_FONTS)
    assert MARKER in tpl, "template is missing the data marker"
    assert "__CANONICAL_URL__" in tpl, "template is missing the canonical-URL token"
    assert SITE_TITLE in tpl, "template is missing the multi-language title text"

    # Load externalized UI locale dictionaries from Webpage/src/i18n/*.json
    i18n_dir = SRC_DIR / "i18n"
    all_ui_strings = {
        p.stem: json.loads(p.read_text(encoding="utf-8"))
        for p in sorted(i18n_dir.glob("*.json"))
    }
    assert "en" in all_ui_strings, "Webpage/src/i18n/en.json is required"
    assert "__UI_STRINGS__" in tpl, "template is missing __UI_STRINGS__ marker"

    # Ensure standalone output directory exists
    STANDALONE_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Target: Full multi-language distribution. Compress when the complete
    # course JSON would exceed the Pages per-asset limit.
    embedded_data = safe_json_dumps(data)
    if len(embedded_data.encode()) > 20 * 1024**2:
        packed = gzip.compress(embedded_data.encode(), compresslevel=6, mtime=0)
        embedded_data = json.dumps(base64.b64encode(packed).decode())
    html = (tpl.replace(MARKER, embedded_data)
               .replace("__UI_STRINGS__", safe_json_dumps(all_ui_strings))
               .replace("__CANONICAL_URL__", SITE_URL + "/")
               .replace("__SITE_URL__", SITE_URL))
    assert MARKER not in html, "course data marker was not substituted"
    assert "__UI_STRINGS__" not in html, "UI_STRINGS marker was not substituted"
    assert "__CANONICAL_URL__" not in html, "canonical URL token was not substituted"
    assert "__SITE_URL__" not in html, "site URL token was not substituted"
    if len(html.encode()) >= 25 * 1024**2:
        raise ValueError("Complete edition exceeds Pages file limit")
    OUT.write_text(html, encoding="utf-8")
    index_file = WEB / "index.html"
    index_file.write_text(html, encoding="utf-8")
    outputs = [f"{OUT.name} ({OUT.stat().st_size / 1024:.0f} KB)", f"{index_file.name}"]

    # 2. Target: Standalone single-language distributions (ultra-lightweight for direct phone offline copying)
    for lang in data["languages"]:
        lang_data = {
            "version": data["version"],
            "built": data["built"],
            "privatePreview": data["privatePreview"],
            "languages": [lang]
        }
        src_locale = lang.get("from", "en")
        lang_ui_strings = {"en": all_ui_strings["en"]}
        if src_locale in all_ui_strings:
            lang_ui_strings[src_locale] = all_ui_strings[src_locale]
        lang_out = STANDALONE_DIR / f"TongueBlock_{lang.get('standalone') or lang['name']}.html"
        # A single-language artefact must not advertise all three languages in its tab title
        # or its share card: the file is opened on a phone and shared by URL, so the title is
        # the one line that says which course the download contains.
        lang_html = (tpl.replace(MARKER, safe_json_dumps(lang_data))
                        .replace("__UI_STRINGS__", safe_json_dumps(lang_ui_strings))
                        .replace("__CANONICAL_URL__", f"{SITE_URL}/standalone/{lang_out.name}")
                        .replace("__SITE_URL__", SITE_URL)
                        .replace(SITE_TITLE, lang["title"]))
        assert "__CANONICAL_URL__" not in lang_html, f"canonical URL token left in {lang_out.name}"
        assert lang["title"] in lang_html, f"single-language title not applied in {lang_out.name}"
        lang_out.write_text(lang_html, encoding="utf-8")
        outputs.append(f"standalone/{lang_out.name} ({lang_out.stat().st_size / 1024:.0f} KB)")

    # Keep the sitemap's <lastmod> in step with the build date so it never goes stale.
    sitemap = WEB / "sitemap.xml"
    if sitemap.exists():
        sm = sitemap.read_text(encoding="utf-8")
        sm = re.sub(r"<lastmod>[^<]*</lastmod>", f"<lastmod>{data['built']}</lastmod>", sm)
        sm = re.sub(r"<loc>https?://[^/<]+/", f"<loc>{SITE_URL}/", sm)
        sitemap.write_text(sm, encoding="utf-8")
    robots = WEB / "robots.txt"
    if robots.exists():
        rb = robots.read_text(encoding="utf-8")
        rb = re.sub(r"https?://[^/\s]+/", f"{SITE_URL}/", rb)
        robots.write_text(rb, encoding="utf-8")

    print(f"\nDone → " + ", ".join(outputs))


if __name__ == "__main__":
    main()
