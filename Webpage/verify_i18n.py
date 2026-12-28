#!/usr/bin/env python3
"""Verify Webpage/src/i18n/*.json key parity and placeholder parity against en.json."""
import json
import pathlib
import re
import sys

I18N_DIR = pathlib.Path(__file__).resolve().parent / "src" / "i18n"
PLACEHOLDER = re.compile(r"\{[a-zA-Z0-9_]+\}")


def main() -> int:
    en_path = I18N_DIR / "en.json"
    if not en_path.exists():
        print(f"✗ missing {en_path}")
        return 1
    en = json.loads(en_path.read_text(encoding="utf-8"))
    en_keys = set(en.keys())
    problems = 0
    files = sorted(I18N_DIR.glob("*.json"))
    for p in files:
        data = json.loads(p.read_text(encoding="utf-8"))
        keys = set(data.keys())
        missing = sorted(en_keys - keys)
        extra = sorted(keys - en_keys)
        empty = sorted(k for k, v in data.items() if not isinstance(v, str) or not v.strip())
        bad_ph = []
        for k in sorted(en_keys & keys):
            if set(PLACEHOLDER.findall(en[k])) != set(PLACEHOLDER.findall(data[k])):
                bad_ph.append((k, PLACEHOLDER.findall(en[k]), PLACEHOLDER.findall(data[k])))
        if missing or extra or empty or bad_ph:
            problems += 1
            print(f"✗ {p.name}: missing={len(missing)} extra={len(extra)} empty={len(empty)} bad_placeholders={len(bad_ph)}")
            for m in missing[:10]:
                print(f"    missing: {m}")
            for e in extra[:10]:
                print(f"    extra:   {e}")
            for k, a, b in bad_ph[:10]:
                print(f"    placeholder mismatch on {k}: en={a} vs {p.stem}={b}")
        else:
            print(f"✓ {p.name:10s} ({len(data)} keys)")
    if problems:
        return 1
    print(f"\n✓ all {len(files)} UI locales have 100% key and placeholder parity ({len(en_keys)} keys)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
