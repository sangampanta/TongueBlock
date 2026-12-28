#!/usr/bin/env python3
"""TongueBlock version helper — enforces the strict version scheme.

    vYYYY.MM.DDNN

    Year   2026
    Month  10
    Date   14
    Build  01   ← two-digit build number **for that date**

The date always comes from the system clock. The first build on a given date is
`01`, every further build on the *same* date increments it, and a new date
restarts it at `01`. Example: `v2026.10.1401` is 14 Oct 2026, first build of
that day; the next change that day is `v2026.10.1402`.

Usage:
    python3 Webpage/next_version.py             # print the next version (no writes)
    python3 Webpage/next_version.py --apply     # write it to all four locations
    python3 Webpage/next_version.py --check     # report/validate the current version

Four locations move together (AGENTS.md §7 — stale service-worker caches):
    src/js/01_constants.js   APP_VERSION
    sw.js                    APP_VERSION (drives CACHE_NAME)
    src/template.html        .app-version-badge and #footerVersion pill
"""
import argparse
import datetime
import re
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent
SOURCES = [
    WEB / "src" / "js" / "01_constants.js",
    WEB / "sw.js",
    WEB / "src" / "template.html",
]
# The date part is always 8 digits (YYYY.MM.DD), so everything after it is the build number.
VERSION_RE = re.compile(r"v(\d{4})\.(\d{2})\.(\d{2})(\d+)")
# How many times each file must carry the version (AGENTS.md §7 — four hardcoded locations:
# APP_VERSION, the sw.js cache name, and the two template badges).
EXPECTED_HITS = {SOURCES[0]: 1, SOURCES[1]: 1, SOURCES[2]: 2}


def current_version():
    """Return (version string, year, month, day, build) as read from the app constants."""
    text = SOURCES[0].read_text(encoding="utf-8")
    match = VERSION_RE.search(text)
    if not match:
        sys.exit("ERROR: no vYYYY.MM.DDNN version found in %s" % SOURCES[0].name)
    year, month, day, build = (int(g) for g in match.groups())
    return match.group(0), year, month, day, build


def next_version(today=None):
    """Return (next version string, previous version string) for the system date."""
    version, year, month, day, build = current_version()
    today = today or datetime.date.today()
    stamped = datetime.date(year, month, day)
    if stamped > today:
        # A clock or timezone change (or a hand-edited version) put the workspace ahead of the
        # clock. Silently returning today's `01` would move the version *backwards* and reuse a
        # number the deployed build already had, so refuse instead and let a human decide.
        sys.exit(
            "ERROR: the workspace version %s is stamped for a LATER date than the system clock "
            "(%s).\nThe next build would move the version backwards to v%04d.%02d.%02d01; nothing "
            "has been written.\nFix the system clock, or confirm the intended version with the "
            "owner and update the four locations by hand."
            % (version, today.isoformat(), today.year, today.month, today.day))
    if stamped == today:
        build += 1          # same day → continue that date's build sequence
    else:
        build = 1           # new day → first build of the day
    return "v%04d.%02d.%02d%02d" % (today.year, today.month, today.day, build), version


def apply_version(new, old):
    """Replace *old* with *new* in every version location; report what changed.

    All four hardcoded locations must move together: a file that does not carry the
    current value, or that carries it fewer/more times than its badge contract, fails
    the bump instead of silently leaving a stale or missing badge behind.
    """
    changed = {}
    for path in SOURCES:
        text = path.read_text(encoding="utf-8")
        hits = text.count(old)
        if hits == 0:
            sys.exit("ERROR: %s does not contain %s" % (path, old))
        if hits != EXPECTED_HITS[path]:
            sys.exit("ERROR: %s contains %s %d time(s), expected %d — the four version "
                     "locations no longer match their contract"
                     % (path, old, hits, EXPECTED_HITS[path]))
        path.write_text(text.replace(old, new), encoding="utf-8")
        changed[path.relative_to(WEB.parent)] = hits
    return changed


def version_locations():
    """Return [(path, [version strings found])] for every hardcoded version location."""
    found = []
    for path in SOURCES:
        text = path.read_text(encoding="utf-8")
        found.append((path, [m.group(0) for m in VERSION_RE.finditer(text)]))
    return found


def check():
    version, year, month, day, build = current_version()
    today = datetime.date.today()
    stamped = datetime.date(year, month, day)
    print("current version : %s  (date %s, build %02d)" % (version, stamped.isoformat(), build))
    print("system date     : %s" % today.isoformat())

    problems = 0
    for path, found in version_locations():
        rel = path.relative_to(WEB.parent)
        expected = EXPECTED_HITS[path]
        if found == [version] * expected:
            print("location        : %-28s %s (x%d)" % (rel, version, len(found)))
        else:
            problems += 1
            print("location        : %-28s MISMATCH — %s (expected %s x%d)"
                  % (rel, found or "no version", version, expected))
    if problems:
        print("status          : FAILED — the version locations disagree; run "
              "`python3 Webpage/next_version.py --apply` (or fix the drifted file) before "
              "building, or service-worker caches will not invalidate correctly")
        return 1

    if stamped == today:
        print("status          : OK — today's date; the next build is %02d" % (build + 1))
    else:
        print("status          : version is stamped for a different date; "
              "the next build will be v%04d.%02d.%02d01" % (today.year, today.month, today.day))
    return 0


def main():
    parser = argparse.ArgumentParser(description="TongueBlock version helper (vYYYY.MM.DDNN).")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--apply", action="store_true", help="write the next version to all four locations")
    group.add_argument("--check", action="store_true", help="report and validate the current version")
    args = parser.parse_args()

    if args.check:
        return check()

    new, old = next_version()
    if args.apply:
        for path, hits in apply_version(new, old).items():
            print("  %s → %s (%d)" % (path, new, hits))
        print("Version bump: %s → %s" % (old, new))
    else:
        print(new)
    return 0


if __name__ == "__main__":
    sys.exit(main())
