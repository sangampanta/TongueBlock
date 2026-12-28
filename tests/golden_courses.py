#!/usr/bin/env python3
"""Golden-output check for the any-to-any migration.

Compiles every course with Webpage/build.py's `build()` (no HTML written, no version bump) and
compares each course's compiled data with a saved baseline, so a refactor of the compiler or the
curriculum folders can prove that no learner-visible course data changed.

    python3 tests/golden_courses.py --save   # record the baseline (run on the commit you trust)
    python3 tests/golden_courses.py          # compare; exit 1 on any difference

The baseline is one SHA-256 per course in tests/golden/courses.sha256. With --dump DIR the full
compiled JSON of each course is also written to DIR, so two dumps can be diffed to find a change.

Course IDs that are deliberately renamed are listed in RENAMED (old -> new): the new course is then
compared with the old course's hash, with only its `id` field mapped back.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "Webpage"))
import build  # noqa: E402

BASELINE = ROOT / "tests" / "golden" / "courses.sha256"

# Deliberate course-ID renames, old -> new. Empty until the ID migration lands.
RENAMED = {"fi": "en-fi", "et": "en-et", "ne": "en-ne", "es": "en-es", "az": "en-az"}

# Courses moved to a spine + overlay layout: their prompts gain a spine `id` field, which the app
# does not read. That one field is removed before hashing, so everything else must still match.
STRIP_PROMPT_IDS = {"et", "fi", "ne", "es", "az"}


def canonical(lang):
    return json.dumps(lang, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def fingerprint(cid, lang):
    """SHA-256 of a course as the baseline records it: `id` set to `cid`, spine ids stripped."""
    lang = json.loads(canonical(dict(lang, id=cid)))
    if cid in STRIP_PROMPT_IDS:
        for lv in lang["levels"]:
            for day in lv["days"]:
                for p in day["prompts"]:
                    p.pop("id", None)
    return hashlib.sha256(canonical(lang).encode("utf-8")).hexdigest()


def compile_courses():
    data = build.build()
    return {lang["id"]: lang for lang in data["languages"]}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--save", action="store_true", help="record the baseline")
    ap.add_argument("--dump", metavar="DIR", help="also write each course's compiled JSON to DIR")
    args = ap.parse_args()

    courses = compile_courses()
    if args.dump:
        out = Path(args.dump)
        out.mkdir(parents=True, exist_ok=True)
        for cid, lang in courses.items():
            (out / f"{cid}.json").write_text(
                json.dumps(lang, ensure_ascii=False, sort_keys=True, indent=1), encoding="utf-8")

    hashes = {cid: fingerprint(cid, lang) for cid, lang in courses.items()}

    if args.save:
        BASELINE.parent.mkdir(parents=True, exist_ok=True)
        BASELINE.write_text("".join(f"{h}  {cid}\n" for cid, h in sorted(hashes.items())),
                            encoding="utf-8")
        print(f"Saved {len(hashes)} course hashes to {BASELINE.relative_to(ROOT)}")
        return 0

    if not BASELINE.exists():
        print("No baseline: run with --save first.")
        return 1
    expected = {}
    for line in BASELINE.read_text(encoding="utf-8").splitlines():
        h, cid = line.split(None, 1)
        expected[cid.strip()] = h

    failures = []
    for old_id, h in expected.items():
        new_id = RENAMED.get(old_id, old_id)
        if new_id not in courses:
            failures.append(f"missing course {new_id}" + (f" (was {old_id})" if new_id != old_id else ""))
            continue
        if fingerprint(old_id, courses[new_id]) != h:
            failures.append(f"changed course {new_id}")
    known = {RENAMED.get(c, c) for c in expected}
    new_courses = sorted(set(courses) - known)

    for f in failures:
        print(f"  ✗ {f}")
    if new_courses:
        print(f"  + new courses (not in baseline): {', '.join(new_courses)}")
    if failures:
        print(f"✗ {len(failures)} of {len(expected)} baseline courses differ")
        return 1
    print(f"✓ all {len(expected)} baseline courses compile identically")
    return 0


if __name__ == "__main__":
    sys.exit(main())
