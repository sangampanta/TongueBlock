#!/usr/bin/env python3
"""Teacher-Insight voice audit.

A Teacher Insight is authored in `src/js/05_coach.js` as a list of `{ text, lang }`
segments, so English commentary is voiced in English and target examples in the target
voice. The defect this guards against: an *English* segment that quotes a target
fragment — "Finnish adds -ta or -tä", "takes the double-ä ending" — which the English
voice then pronounces with English phonetics.

`expandVoiceSegments()` in `src/js/01_constants.js` lifts those fragments into their own
target-voiced segments at speak time, using only unambiguous evidence:

  * a target-only letter   ä ö ü õ š ž å
  * a non-Latin script run (Devanagari)
  * a standalone hyphen-morpheme  -lle / -ta / -stä
  * the author's backticks        `se`

This script mirrors those rules in Python. It **fails** if any English-voiced segment
would still carry a target-only letter or script run (i.e. the JS splitter and this
mirror have drifted), and it reports — informationally — English parts that quote a
course word the splitter cannot detect (a word with no diacritics), which are candidates
for explicit backticks.

Usage:
    python3 Webpage/verify_insights.py            # audit + course-word report
    python3 Webpage/verify_insights.py --no-vocab # skip the (slower) course lookup
"""

import contextlib
import importlib.util
import io
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
COACH = ROOT / "src" / "js" / "05_coach.js"
BUILD = ROOT / "build.py"

TARGET_LETTER = re.compile(r"[äöüõšžåəığşçÄÖÜÕŠŽÅƏİĞŞÇ]")
DEVANAGARI = re.compile(r"[\u0900-\u097F]")
MORPHEME = re.compile(r"^-[a-zA-Zäöüõšžåəığşç]{1,4}$")
PART = re.compile(r"text:\s*'((?:[^'\\]|\\.)*)',\s*lang:\s*'(\w+)'")
BACKTICK = re.compile(r"`([^`]+)`")
LATIN_WORD = re.compile(r"^[A-Za-zäöüõšžåəığşçÄÖÜÕŠŽÅƏİĞŞÇ]+$")

# Mirror of LETTER_NAMES in 01_constants.js: a single letter is spoken by name, and a
# one/two-letter token is capitalised with a full stop so no engine reads it as initials.
LETTER_NAMES = {
    "fi": {"a": "aa", "e": "ee", "i": "ii", "o": "oo", "u": "uu", "y": "yy",
           "ä": "ää", "ö": "öö", "n": "än", "t": "tee", "s": "äs", "k": "koo",
           "l": "äl", "m": "äm", "r": "är", "p": "pee", "v": "vee", "h": "hoo",
           "j": "jii", "d": "dee", "g": "gee", "b": "bee", "f": "äf", "c": "see",
           "q": "kuu", "w": "vee", "x": "äks", "z": "tset", "å": "åå", "š": "š", "ž": "ž"},
    "et": {"a": "aa", "e": "ee", "i": "ii", "o": "oo", "u": "uu", "õ": "õõ",
           "ä": "ää", "ö": "öö", "ü": "üü", "n": "enn", "t": "tee", "s": "ess",
           "k": "kaa", "l": "ell", "m": "emm", "r": "err", "p": "pee", "v": "vee",
           "h": "haa", "j": "jott", "d": "dee", "g": "gee", "b": "bee", "f": "eff",
           "c": "tsee", "q": "kuu", "w": "vee", "x": "iks", "y": "üü", "z": "zee",
           "š": "šaa", "ž": "žee"},
}


def spoken_fragment(tok, lang):
    """Mirror of spokenFragment(): hyphen off, letter named, short tokens closed as words."""
    t = str(tok or "").lstrip("-'\"\u201c(")
    core = t.rstrip(")\"\u201d,;:!?.")
    names = LETTER_NAMES.get(lang)
    if not names or not LATIN_WORD.match(core):
        return t
    lower = core.lower()
    if len(lower) == 1 and lower in names:
        return names[lower][:1].upper() + names[lower][1:] + "."
    if len(lower) <= 2:
        return lower
    return t

# Ordinary English words that are also Finnish/Estonian words. Only used to keep the
# informational list readable — never to change voicing (a dictionary test misfires:
# "idea", "example" and "just" are all Finnish vocabulary too).
ENGLISH_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "but", "by", "can", "do", "for", "from",
    "has", "have", "he", "her", "his", "if", "in", "is", "it", "its", "just", "like",
    "me", "my", "no", "not", "of", "on", "one", "or", "our", "out", "she", "so", "that",
    "the", "their", "them", "then", "there", "these", "they", "this", "to", "up", "use",
    "was", "we", "what", "when", "which", "who", "why", "will", "with", "you", "your",
    "idea", "example", "word", "book", "box", "hands", "hand", "case", "cases", "form",
    "thing", "things", "same", "much", "many", "only", "also", "both", "very", "more",
    "because", "about", "after", "before", "into", "over", "under", "here", "where",
}


def authored_parts():
    src = COACH.read_text()
    return [(m.group(1).replace("\\'", "'"), m.group(2)) for m in PART.finditer(src)]


def authored_parts_by_language():
    """Group authored parts by the `coachKey === 'xx'` branch (05_coach.js dispatch) they sit in.

    Insights are authored per language inside one big function, so a part's language is the
    nearest preceding branch marker. Without this grouping the audit cannot tell whether a
    Finnish-letter fragment would be voiced by the Estonian voice (a real bug class), because
    the parts of all three courses look identical to a flat regex.
    """
    src = COACH.read_text()
    markers = [(m.start(), m.group(1)) for m in re.finditer(r"coachKey\s*===\s*'([\w-]+)'", src)]
    grouped = {}
    for m in PART.finditer(src):
        lang = "unknown"
        for pos, lid in markers:
            if pos < m.start():
                lang = lid
        grouped.setdefault(lang, []).append(
            (m.group(1).replace("\\'", "'"), m.group(2)))
    return grouped


def trigger_keys_by_branch():
    """Insight keys each `coachKey === 'xx'` dispatch branch of 05_coach.js can return."""
    src = COACH.read_text()
    markers = [(m.start(), m.group(1)) for m in re.finditer(r"coachKey\s*===\s*'([\w-]+)'", src)]
    keys = {}
    for i, (pos, lid) in enumerate(markers):
        end = markers[i + 1][0] if i + 1 < len(markers) else len(src)
        keys.setdefault(lid, [])
        for k in re.findall(r"key:\s*['\"]([\w-]+)['\"]", src[pos:end]):
            if k not in keys[lid]:
                keys[lid].append(k)
    return keys


def overlay_coach_audit():
    """Teacher Insight explanations supplied as data by a course overlay (`coach.json`).

    The trigger runs in the target's branch (05_coach.js coachDispatchKey); the overlay supplies
    the text. Errors: an explanation for a key no trigger returns, a missing text/grammar/child
    field, or a spoken part voiced in a language that is neither the course's source nor its
    target. Coverage gaps (a trigger with no explanation in a cross pair, which is then silent)
    are reported, not failed, so a pair can ship level by level."""
    triggers = trigger_keys_by_branch()
    problems = 0
    courses = [c for c in build.LANGUAGES if c.get("_coach")]
    cross = [c for c in build.LANGUAGES if c["from"] != "en" and c["to"] != "en"]
    if not courses and not cross:
        return 0
    print("\nOverlay Teacher Insights (coach.json):")
    for c in cross:
        if not c.get("_coach"):
            print(f"  ℹ {c['id']}: no coach.json yet — every insight and the fallback tip are silent")
    for c in courses:
        coach = c["_coach"]
        branch = c["to"] if c["to"] != "en" else c["id"]
        expected = list(triggers.get(branch, []))
        if "_journey" in c:
            import json
            folder = ROOT.parent / "Languages" / c["folder"]
            routes = folder / "coach_routes.json"
            expected = sorted(set(expected) | set(json.loads(routes.read_text())[branch]))
        given = coach.get("insights", {})
        allowed = {c["from"], c["to"]}
        for key, ins in given.items():
            if key not in expected:
                print(f"  ✗ {c['id']}: explanation for unknown insight key {key!r} (branch {branch!r})")
                problems += 1
            for field in ("text", "grammar", "child"):
                if not ins.get(field):
                    print(f"  ✗ {c['id']}: {key} has no {field!r}")
                    problems += 1
            for part in ins.get("parts", []):
                if part.get("lang") not in allowed or not part.get("text"):
                    print(f"  ✗ {c['id']}: {key} part voiced as {part.get('lang')!r} "
                          f"(must be one of {sorted(allowed)}): {str(part.get('text'))[:60]}")
                    problems += 1
        missing = [k for k in expected if k not in given]
        is_cross = c["from"] != "en" and c["to"] != "en"
        print(f"  {c['id']}: {len(given) - len([k for k in given if k not in expected])}/{len(expected)} "
              f"insights explained · fallback {'✓' if coach.get('fallback') else '—'}"
              + (f" · silent until written: {', '.join(missing)}" if missing and is_cross else ""))
    return problems


def spoken_segments(text, lang, lang_of_segment="fi"):
    """Mirror of expandVoiceSegments() for one authored segment."""
    if lang != "en":
        return [(lang, text)]
    raw = []
    pieces = BACKTICK.split(text)  # odd indexes are backticked
    for i, piece in enumerate(pieces):
        if i % 2 == 1:
            raw.append(("__target__", piece))
            continue
        if not piece:
            continue
        for word in piece.split():
            bare = re.sub(r'^[("‘“]+|[)"’”,;:!?.]+$', "", word)
            is_morph = bool(MORPHEME.match(bare))
            is_frag = bool(TARGET_LETTER.search(word) or DEVANAGARI.search(word))
            if not is_morph and is_frag:
                # "double-ä": the target tail is split out so "double" stays English.
                hy = word.rfind("-")
                if hy > 0 and len(word) - hy - 1 <= 4:
                    raw.append(("en", word[:hy + 1]))
                    raw.append(("__target__", word[hy + 1:]))
                    continue
            raw.append(("__target__" if (is_morph or is_frag) else "en", word))
    # expandVoiceSegments() merges adjacent same-language tokens; mirror that so the
    # "did this part split?" count matches what actually reaches the audio engine.
    merged = []
    for seg_lang, chunk in raw:
        if seg_lang == "__target__":
            chunk = spoken_fragment(chunk, lang_of_segment)
        if merged and merged[-1][0] == seg_lang:
            merged[-1] = (seg_lang, merged[-1][1] + " " + chunk)
        else:
            merged.append((seg_lang, chunk))
    return merged


def _load_build():
    spec = importlib.util.spec_from_file_location("tb_build", BUILD)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


build = _load_build()


def course_vocab():
    mod = build
    # build() prints one line per level; this audit only wants the data.
    with contextlib.redirect_stdout(io.StringIO()):
        data = mod.build()
    vocab = {}
    for lang in data["languages"]:
        words = set()
        for level in lang["levels"]:
            for day in level["days"]:
                for prompt in day["prompts"]:
                    for tok in re.findall(r"[a-zäöüõšžå]+", (prompt.get("ans") or "").lower()):
                        if len(tok) > 2:
                            words.add(tok)
                for chip in day.get("chips") or []:
                    for tok in re.findall(r"[a-zäöüõšžå]+", chip.lower()):
                        if len(tok) > 2:
                            words.add(tok)
        # Keyed by target language, not course id: `en-fi` and any other course into Finnish
        # share one vocabulary (course ids name the pair since the any-to-any rename).
        vocab.setdefault(lang.get("to") or lang["id"], set()).update(words)
    return vocab


def main(argv):
    if not COACH.exists():
        print(f"✗ missing {COACH}")
        return 1

    parts = authored_parts()
    if not parts:
        print("✗ no authored { text, lang } parts found in 05_coach.js — parser out of date")
        return 1

    english = [t for t, l in parts if l == "en"]
    residual, split_parts = [], 0
    for text in english:
        segs = spoken_segments(text, "en")
        if len(segs) > 1:
            split_parts += 1
        for lang, chunk in segs:
            if lang == "en" and (TARGET_LETTER.search(chunk) or DEVANAGARI.search(chunk)):
                residual.append((chunk, text))

    print(f"Parts authored: {len(parts)}  (English commentary: {len(english)})")
    print(f"English parts that split into target fragments: {split_parts}")

    # Per-language view. The same English sentence can sit in any course, so a fragment is
    # only valid if it is voiced by the language that course is written in: a Finnish "ä"
    # must never be sent to the Estonian voice, and Devanagari belongs to Nepali alone.
    grouped = authored_parts_by_language()
    print("\nPer-language fragment audit:")
    problems = 0
    # Courses come from the curriculum folders (build.discover_courses), never a hand-kept list.
    profiles = build.load_profiles()
    for course in build.LANGUAGES:
        lid = course["id"]
        group = grouped.get(lid) or []
        if course["from"] != "en":
            src_code, tgt_code = course["from"], course["to"]
            src_label = profiles[src_code]["name"]
            tgt_label = profiles[tgt_code]["name"]
            src_parts = [t for t, l in group if l == src_code]
            tgt_examples = [t for t, l in group if l == tgt_code]
            print(f"  {lid}: {len(src_parts):3d} {src_label} commentary parts · {len(tgt_examples):3d} {tgt_label} example parts  ✓")
            continue
        en_parts = [t for t, l in group if l == "en"]
        frags, split_here = [], 0
        for text in en_parts:
            segs = spoken_segments(text, "en", lid)
            if len(segs) > 1:
                split_here += 1
            frags.extend(chunk for lang, chunk in segs if lang == "__target__")
        names = set(LETTER_NAMES.get(lid, {}).values())
        bare = [f for f in frags if re.fullmatch(r"[A-Za-zäöüõšžå]{1,2}[.]", f)
                and f[:-1].lower() not in names]
        deva = [f for f in frags if DEVANAGARI.search(f)]
        latin_diacritic = [f for f in frags if TARGET_LETTER.search(f)]
        bad = (bare and f"1–2 letter fragment {bare[0]!r} punctuated (route guard would miss it)") or \
              (deva and lid != "ne" and f"Devanagari {deva[0]!r} voiced as {lid}") or \
              (latin_diacritic and lid == "ne" and f"Latin {latin_diacritic[0]!r} voiced as ne")
        if bad:
            problems += 1
        print(f"  {lid}: {len(en_parts):3d} English parts · {split_here:2d} split · "
              f"{len(set(frags)):2d} distinct fragments"
              + (f"  ✗ {bad}" if bad else "  ✓"))
        if frags:
            shown = sorted(set(frags))
            print(f"       {', '.join(repr(f) for f in shown[:10])}"
                  + (" …" if len(shown) > 10 else ""))

    if residual:
        print(f"\n✗ {len(residual)} English-voiced fragment(s) would still use the English voice:")
        for chunk, text in residual[:12]:
            print(f"   • {chunk!r} in: {text[:80]}")
        print("\nAdd a backtick marker (`-ta`) or extend the rules in expandVoiceSegments().")
        return 1
    audio = (ROOT / "src" / "js" / "02_audio.js").read_text()
    guard = ("shortFragment" in audio and "pickBestNativeVoice" in audio)
    print("\n✓ short-fragment voice route guard present in 02_audio.js" if guard else
          "\n✗ playSinglePiece()'s short-fragment device route is missing — 1–2 letter tokens will be spelled by the neural voice")
    if not guard:
        problems += 1
    problems += overlay_coach_audit()
    if problems:
        print(f"\n✗ {problems} language-specific voicing problem(s) above.")
        return 1
    print("✓ no English-voiced segment retains a target-only letter or script run")
    print("✓ every fragment is voiced by the language it belongs to, and none is left as initials")

    if "--no-vocab" in argv:
        return 0

    try:
        vocab = course_vocab()
    except Exception as exc:  # noqa: BLE001 - report and keep the audit useful
        print(f"\n(skipped course-vocabulary report: {exc})")
        return 0

    for lang_id in ("fi", "et"):
        words = vocab.get(lang_id) or set()
        flagged = []
        for text in english:
            for tok in re.findall(r"[a-zäöüõšžå]+", text.lower()):
                if tok in words and tok not in ENGLISH_STOPWORDS and tok not in flagged_ok(text):
                    flagged.append((tok, text))
                    break
        if flagged:
            print(f"\nℹ {len(flagged)} English part(s) quote a {lang_id} course word the splitter "
                  f"cannot detect (no diacritic) — candidates for backticks:")
            for tok, text in flagged[:8]:
                print(f"   • {tok!r} in: {text[:78]}")
    return 0


def flagged_ok(_text):
    """Placeholder for a future allowlist; keeps the check readable."""
    return set()


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
