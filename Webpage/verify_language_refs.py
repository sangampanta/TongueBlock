#!/usr/bin/env python3
"""Cross-language reference audit — AGENTS.md §2.16.

TongueBlock ships several target languages side by side, but a learner studies **one at a
time**. A lesson, guide block or Teacher Insight that explains the target language by
contrasting it with *another course language* ("Unlike Finnish, Estonian …") only helps a
learner who already studies both; it is noise — or a contradiction — for everyone else, and
it gets worse with every language added. Learner-facing content may therefore compare the
target language with **English** (the app's instruction language) and nothing else, and a
course's prompts use that course's own realia.

Four independent checks, all learner-facing:

1. **Curriculum prose and prompts** — every `Stage_*.md` under `Languages/<Course>/` is
   compiled into the app (guide blocks, notes, chips, titles and prompt rows), so any
   mention of another *shipped course language* is a failure. Authoring briefs
   (`README.md`, `Sources.md`, `Level_*_Prompt.md`) are not app content and are skipped —
   they legitimately compare languages as internal documentation.
   Descriptive references to non-course languages are *not* flagged: Nepali's Sanskrit and
   Persian layers, `š`/`ž` as foreign letters, Swedish names carrying `å`, loanwords such as
   Estonian `davai` — those describe the target language itself, and no learner needs a
   second course to understand them.

2. **Teacher Insights** (`src/js/05_coach.js`) — authored per language inside one function,
   grouped by `coachKey === 'xx'` branches. Inside a branch, another course language's
   name is a failure, and so is a `lang: 'yy'` segment whose code is neither the branch's own
   language nor English (a Finnish or Nepali example voiced inside the Estonian course).

3. **Prompt realia** — English prompts name places from the target language's own realia
   (Finland/Helsinki; Estonia/Tallinn; Nepal/Kathmandu…). When a row names a known place and
   the answer names a *different* known place, the row is a copy artefact and the prompt
   contradicts the answer (this is how "I live in Helsinki. → `Ma elan Tallinnas.`" shipped
   in the Estonian course). The table below is extended when a language is registered; a
   language missing from it simply skips check 3 instead of producing false failures. The
   English cell is scanned for *every* known label, and the answer for every shipped
   language's forms, so a foreign place on either side surfaces the mismatch.

4. **Third-language grammar comparisons** — a *descriptive* mention of a non-course language
   is allowed (Nepali's Sanskrit/Persian layers, `š`/`ž` as foreign letters, a Russian
   loanword), but a grammatical comparison with one is not: "Unlike Spanish, which attaches
   pronouns to infinitive endings…" helps only a Spanish speaker, exactly like the
   Finnish/Estonian comparisons this rule removed. The learner's own (source)
   language is the only permitted comparison.

Usage:
    python3 Webpage/verify_language_refs.py          # audit, exit 1 on any failure
    python3 Webpage/verify_language_refs.py --json report.json
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import build  # noqa: E402  — reuse the registered course list


# Language-name evidence, per course id. Only forms that unambiguously name the *language*
# are listed: a bare "Eesti" or "Suomi" can be a country name, and a country is legitimate
# vocabulary; "Estonian"/"eesti keel"/"suomea" name the language itself.
LANG_ALIASES = {
    "fi": (r"\bfinnish\b", r"\bfinnland\b", r"\bsuomi\b", r"\bsuomea\b", r"\bsuomeksi\b",
           r"\bsuomen kiel\w*\b", r"\bsoome\b"),
    "et": (r"\bestonian\b", r"\bestonia\b", r"\beesti keel\w*\b", r"\beesti keeles\b",
           r"\bviro\w*\b"),
    "ne": (r"\bnepali\b", r"\bnepalese\b", r"\bnepal\b", r"\bनेपाली\b", r"\bनेपाल\b"),
    "es": (r"\bspanish\b", r"\bespañol\b", r"\bcastellano\b", r"\bcastilian\b"),
    "az": (r"\bazerbaijani\b", r"\bazeri\b", r"\bazərbaycan dil\w*\b", r"\bazərbaycanca\b"),
}

# Course realia: English label → the target forms that express that same place in any
# shipped course. Inflected forms are listed because answers are full sentences. Check 3
# only fires when the English cell names a known place AND the answer names another one.
PLACES = [
    ("Finland", {
        "fi": ("Suomi", "Suomen", "Suomessa", "Suomesta", "Suomeen", "Suomea"),
        "et": ("Soome", "Soomes", "Soomest", "Soomele", "Soomeen"),
        "az": ("Finlandiya", "Finlandiyada", "Finlandiyadan", "Finlandiyaya", "Finlandiyanın"),
    }),
    ("Azerbaijan", {
        "az": ("Azərbaycanda", "Azərbaycandan", "Azərbaycana", "Azərbaycanın", "Azərbaycan Respublikası", "Azərbaycan Respublikasının"),
    }),
    ("Baku", {
        "az": ("Bakı", "Bakıda", "Bakıdan", "Bakıya", "Bakının", "Bakılı", "Bakılıdır"),
    }),
    ("Ganja", {
        "az": ("Gəncə", "Gəncədə", "Gəncədən", "Gəncəyə", "Gəncənin", "Gəncəli", "Gəncəlidir"),
    }),
    ("Sheki", {
        "az": ("Şəki", "Şəkidə", "Şəkidən", "Şəkiyə", "Şəkinin", "Şəkili", "Şəkilidir"),
    }),
    ("Helsinki", {
        "fi": ("Helsinki", "Helsingin", "Helsingissä", "Helsingistä", "Helsinkiin"),
        "et": ("Helsingi", "Helsingis", "Helsingist", "Helsingisse"),
        "az": ("Helsinkidə", "Helsinkidən", "Helsinkiyə", "Helsinkinin"),
    }),
    ("Tampere", {
        "fi": ("Tampere", "Tampereen", "Tampereella", "Tampereelta", "Tampereelle"),
    }),
    ("Turku", {
        "fi": ("Turku", "Turun", "Turussa", "Turusta", "Turkuun"),
    }),
    ("Espoo", {
        "fi": ("Espoo", "Espoon", "Espoossa", "Espoosta", "Espooseen"),
    }),
    ("Estonia", {
        "et": ("Eesti", "Eestis", "Eestist", "Eestisse", "Eestit"),
        "fi": ("Viro", "Viron", "Virossa", "Virosta", "Viroon"),
        "az": ("Estoniya", "Estoniyada", "Estoniyadan", "Estoniyaya", "Estoniyanın"),
    }),
    ("Tallinn", {
        "et": ("Tallinn", "Tallinna", "Tallinnas", "Tallinnast", "Tallinnasse"),
        "fi": ("Tallinna", "Tallinnan", "Tallinnassa", "Tallinnasta", "Tallinnaan"),
        "az": ("Tallin", "Tallində", "Tallindən", "Tallinə", "Tallinin"),
    }),
    ("Tartu", {
        "et": ("Tartu", "Tartus", "Tartust", "Tartusse"),
        "az": ("Tartuda", "Tartudan", "Tartuya", "Tartunun"),
    }),
    ("Pärnu", {
        "et": ("Pärnu", "Pärnus", "Pärnust", "Pärnusse"),
        "az": ("Pärnuda", "Pärnudan", "Pärnuya", "Pärnunun"),
    }),
    ("Narva", {
        "et": ("Narva", "Narvas", "Narvast", "Narvase"),
        "az": ("Narvada", "Narvadan", "Narvaya", "Narvanın"),
    }),
    ("Nepal", {
        "ne": ("नेपाल", "नेपालमा", "नेपालको", "नेपालबाट", "Nepal", "Nepalmaa"),
    }),
    ("Kathmandu", {
        "ne": ("काठमाडौं", "काठमाडौंमा", "काठमाडौंबाट", "काठमाडौंदेखि",
               "काठमाडौंको", "Kathmandu"),
    }),
    ("Pokhara", {
        "ne": ("पोखरा", "पोखरामा", "पोखराबाट", "पोखरासम्म", "पोखराको", "पोखराका",
               "Pokhara"),
    }),
    ("Spain", {"es": ("España",)}),
    ("Madrid", {"es": ("Madrid",)}),
    ("Sevilla", {"es": ("Sevilla",)}),
    ("Valencia", {"es": ("Valencia",)}),
    ("Bilbao", {"es": ("Bilbao",)}),
    ("Granada", {"es": ("Granada",)}),
    ("Málaga", {"es": ("Málaga",)}),
    ("Zaragoza", {"es": ("Zaragoza",)}),
]

_STAGE_GLOB = "Stage_*.md"
# A grammatical comparison with a language that is not English is a cross-reference even when
# the language is not a course (it only helps learners of that language). Descriptive
# mentions — "Russian loanword", "Sanskrit layer", "Swedish O", "as in Swedish names",
# "Unlike French cuisine" — do not count: those describe the target language or a thing, not
# a grammar rule. A language that IS a registered course is skipped here because it is
# caught by LANG_ALIASES (so adding Spanish as a course would not flag its own course).
_THIRD_LANG = (r"(?:Spanish|French|Russian|Swedish|German|Italian|Portuguese|Arabic|Hindi|"
               r"Chinese|Japanese|Korean|Latin)")
_CMP_FRAME = re.compile(
    r"\b(?:unlike|just\s+like\s+in|just\s+like|as\s+in|like\s+in|like|compared\s+(?:to|with)|"
    r"easier\s+than|harder\s+than|more\s+\w+\s+than)\s+(?:the\s+)?(" + _THIRD_LANG + r")\b",
    re.IGNORECASE)
# "<Language> attaches/uses/has …" is a grammar statement about that language even without
# a comparing frame (the shape a reworded "Unlike Spanish, which attaches…" can take).
_THIRD_VERB = re.compile(
    r"\b(" + _THIRD_LANG + r")\s+(?:attaches?|uses?|has|have|marks?|puts?|places?|adds?|"
    r"takes?|drops?|changes?|builds?|forms?)\b", re.IGNORECASE)
# …unless the language name is modifying a thing, not stating a rule.
_CMP_ALLOW = re.compile(
    r"\s+(?:names?|cuisine|food|loanwords?|letters?|script|speakers?|culture|music|films?|"
    r"cinema|fashion|wines?|cheese|bread|traditions?|customs?|folklore|stories|tales?|"
    r"etymology|origin|writers?|painters?|poets?|cuisine)\b", re.IGNORECASE)
_COURSE_NAMES = {L["name"].lower() for L in build.LANGUAGES}


def _third_language_hits(line: str):
    """Yield (language, whole_match) for grammar comparisons with non-course languages."""
    for regex in (_CMP_FRAME, _THIRD_VERB):
        for m in regex.finditer(line):
            lang = (m.group(1) or "").strip()
            if not lang or lang.lower() in _COURSE_NAMES:
                continue
            if _CMP_ALLOW.match(line, m.end()):
                continue
            yield lang, m.group(0)
_SPELLED = re.compile(r"^[A-ZÄÖÜÕŠŽ](?:-[A-ZÄÖÜÕŠŽ])+$")
_DEVANAGARI = re.compile(r"[\u0900-\u097F]")


def _form_re(form: str):
    """Word-boundary match. Combining marks are not `\\w` in Python, so Devanagari needs
    script-aware boundaries — and the inflected forms are listed explicitly."""
    if _DEVANAGARI.search(form):
        return re.compile(r"(?<![\u0900-\u097F])" + re.escape(form) + r"(?![\u0900-\u097F])")
    return re.compile(r"(?<!\w)" + re.escape(form) + r"(?!\w)")
_PLACE_EN = {label: re.compile(r"\b" + re.escape(label) + r"(?:'s)?\b") for label, _ in PLACES}
_PLACE_TARGET = [
    (label, {code: [_form_re(form) for form in forms]
             for code, forms in by_lang.items()})
    for label, by_lang in PLACES
]


def _classify_line(line: str) -> str:
    """Comments are authoring notes, not learner-facing: ignore pure and trailing comments."""
    s = line.strip()
    if not s or s.startswith("//") or s.startswith("/*") or s.startswith("*"):
        return ""
    cut = s.find("//")
    if cut != -1:
        s = s[:cut]
    return s


def _course_allowed_langs(course):
    """Language codes a course may legitimately reference: its own source (`from`) and target (`to`)."""
    return {course.get("from", "en"), course.get("to", course["id"]), course["id"]}


def scan_curriculum():
    """Check 1 — another shipped course language named in any compiled curriculum file."""
    problems, files, rows = [], 0, 0
    for course in build.LANGUAGES:
        allowed = _course_allowed_langs(course)
        folders = []
        if course.get("spine"):
            folders.append((ROOT / "Languages" / course["spine"], {course.get("to", "en")}))
        folders.append((ROOT / course.get("_draft", pathlib.Path("Languages") / course["folder"]), allowed))
        for folder, folder_allowed in folders:
            if not folder.is_dir():
                continue
            for path in sorted(folder.rglob(_STAGE_GLOB)):
                files += 1
                text = path.read_text(encoding="utf-8")
                for lineno, line in enumerate(text.splitlines(), 1):
                    if line.startswith("|"):
                        rows += 1
                    for other_id, pats in LANG_ALIASES.items():
                        if other_id in folder_allowed:
                            continue
                        for pat in pats:
                            if re.search(pat, line, re.IGNORECASE):
                                problems.append({
                                    "check": "curriculum",
                                    "course": course["id"],
                                    "file": str(path.relative_to(ROOT)),
                                    "line": lineno,
                                    "foreign": other_id,
                                    "text": line.strip()[:220],
                                })
                                break
                    for lang, whole in _third_language_hits(line):
                        problems.append({
                            "check": "third-language",
                            "course": course["id"],
                            "file": str(path.relative_to(ROOT)),
                            "line": lineno,
                            "foreign": lang,
                            "text": line.strip()[:220],
                        })
    return problems, {"files": files, "prompt_rows": rows}


def scan_coach():
    """Check 2 — another course language named, or another course's samples voiced."""
    path = HERE / "src" / "js" / "05_coach.js"
    if not path.exists():
        return [], {"branches": 0}
    by_id = {c["id"]: c for c in build.LANGUAGES}
    branch_re = re.compile(r"coachKey\s*===\s*'([\w-]+)'")
    lang_seg_re = re.compile(r"lang:\s*'(\w+)'")
    branch, problems, branches = None, [], set()
    for lineno, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        marker = branch_re.search(line)
        if marker:
            branch = marker.group(1)
            branches.add(branch)
        code = _classify_line(line)
        if not code:
            continue
        if branch and branch in by_id:
            allowed = _course_allowed_langs(by_id[branch])
            for other_id, pats in LANG_ALIASES.items():
                if other_id in allowed:
                    continue
                for pat in pats:
                    if re.search(pat, code, re.IGNORECASE):
                        problems.append({
                            "check": "coach",
                            "course": branch,
                            "file": "src/js/05_coach.js",
                            "line": lineno,
                            "foreign": other_id,
                            "text": code.strip()[:220],
                        })
                        break
            for lang, whole in _third_language_hits(code):
                problems.append({
                    "check": "third-language",
                    "course": branch,
                    "file": "src/js/05_coach.js",
                    "line": lineno,
                    "foreign": lang,
                    "text": code.strip()[:220],
                })
            for seg in lang_seg_re.finditer(code):
                if seg.group(1) in allowed:
                    continue
                problems.append({
                    "check": "coach-voice",
                    "course": branch,
                    "file": "src/js/05_coach.js",
                    "line": lineno,
                    "foreign": seg.group(1),
                    "text": code.strip()[:220],
                })
    return problems, {"branches": len(branches)}


def scan_prompt_realia():
    """Check 3 — an English prompt names one known place, the answer names another."""
    problems, checked = [], 0
    for course in build.LANGUAGES:
        code = course["id"]
        target, source = course["to"], course["from"]
        if not any(target in forms for _, forms in _PLACE_TARGET):
            continue
        folder = ROOT / course.get("_draft", pathlib.Path("Languages") / course["folder"])
        if not folder.is_dir():
            continue
        # A spine + overlay course keeps the cue in the overlay and the answer in the spine, joined
        # by prompt ID: resolve the pair so the place check sees the same row the learner drills.
        spine_answers = {}
        if course.get("spine"):
            for sp in sorted((ROOT / "Languages" / course["spine"]).rglob(_STAGE_GLOB)):
                for line in sp.read_text(encoding="utf-8").splitlines():
                    if line.startswith("|"):
                        c = [x.strip() for x in line.strip().strip("|").split("|")]
                        if len(c) == 3 and c[0] and c[0].lower() != "id":
                            spine_answers[c[0]] = c[1]
        for path in sorted(folder.rglob(_STAGE_GLOB)):
            for lineno, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                if not line.startswith("|"):
                    continue
                cells = [c.strip() for c in line.strip().strip("|").split("|")]
                if len(cells) != 3:
                    continue
                english, answer = cells[0], cells[1]
                if cells[0] in spine_answers:
                    english, answer = cells[1], spine_answers[cells[0]]
                english = english.replace("`", "")
                answer_plain = answer.replace("`", "").replace("**", "")
                if _SPELLED.match(answer_plain.strip()):
                    continue  # a spelling drill: the answer is letters, not a sentence
                # The cue is in the course's source language: English place names for a course
                # from English, that language's own forms otherwise (Azerbaijani "Tallində").
                if source == "en":
                    en_found = {label for label, pat in _PLACE_EN.items() if pat.search(english)}
                else:
                    en_found = {label for label, by_lang in _PLACE_TARGET
                                if any(p.search(english) for p in by_lang.get(source, []))}
                if not en_found:
                    continue
                checked += 1
                target_found = {
                    label for label, forms_list in _PLACE_TARGET
                    if any(p.search(answer_plain)
                           for forms in forms_list.values() for p in forms)
                }
                if target_found and target_found != en_found:
                    problems.append({
                        "check": "realia",
                        "course": code,
                        "file": str(path.relative_to(ROOT)),
                        "line": lineno,
                        "english_place": sorted(en_found),
                        "answer_place": sorted(target_found),
                        "text": line.strip()[:220],
                    })
    return problems, {"rows_with_place": checked}


def main() -> int:
    ap = argparse.ArgumentParser(description="Audit learner-facing content for cross-language references.")
    ap.add_argument("--json", metavar="FILE", help="write the findings to a JSON report")
    args = ap.parse_args()

    curriculum, c1_stats = scan_curriculum()
    coach, c2_stats = scan_coach()
    realia, c3_stats = scan_prompt_realia()
    problems = curriculum + coach + realia

    print("Cross-language reference audit (AGENTS.md §2.16)")
    print(f"  1. curriculum: {c1_stats['files']} Stage_*.md files scanned")
    print(f"  2. coach:      {c2_stats['branches']} language branches scanned in 05_coach.js")
    print(f"  3. realia:     {c3_stats['rows_with_place']} prompt rows checked for place mismatch")

    if args.json:
        pathlib.Path(args.json).write_text(
            json.dumps({"problems": problems,
                        "stats": {"curriculum": c1_stats, "coach": c2_stats, "realia": c3_stats}},
                       ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if not problems:
        print("\n✓ no cross-language references, third-language contrasts, foreign coach samples "
          "or prompt/answer place mismatches")
        return 0

    for kind in ("curriculum", "third-language", "coach", "coach-voice", "realia"):
        group = [p for p in problems if p["check"] == kind]
        if not group:
            continue
        print(f"\n✗ {len(group)} {kind} problem(s):")
        for p in group:
            if kind == "realia":
                print(f"   [{p['course']}] {p['file']}:{p['line']}  "
                      f"English says {p['english_place']} but answer says {p['answer_place']}")
                print(f"      {p['text']}")
            else:
                print(f"   [{p['course']}] {p['file']}:{p['line']}  "
                      f"(references {p['foreign']})  {p['text']}")
    print(f"\n✗ {len(problems)} problem(s). Learner-facing content may compare the target "
          "language only with the learner's own (source) language.")
    return 1


if __name__ == "__main__":
    sys.exit(main())
