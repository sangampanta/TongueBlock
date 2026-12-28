#!/usr/bin/env python3
"""Estonian → pronunciation guide in Azerbaijani letters, for the Azerbaijani → Estonian overlay.

The Estonian spine's guides are written for English readers (`Seh ohn VUY-mah-lik`). An
Azerbaijani reader gives those letters Azerbaijani values, so the az overlay carries its own
guides. Estonian spelling is phonemic and its stress falls on the first syllable of native words,
so the guide is derived from the answer itself:

    ä → ə   õ → ı   j → y   š → ş   ž → j   y → ü   c → ts   x → ks   q → k   w → v
    a vowel + i inside one syllable (ai, ei, õi, ui …) → vowel + y   (Azerbaijani "ay", "ey")
    g before a, o, u, õ → q   (Estonian g is always hard; Azerbaijani g before a back vowel is read soft)
    long vowels and double consonants stay doubled (aa, ll, tt)
    syllables: one consonant between vowels opens the next syllable; of a cluster, the last
    consonant does; the first syllable of every word of two or more syllables is stressed and
    written in capitals with Azerbaijani case rules (i → İ, ı → I).

    python3 tests/respell_et_az.py "See on võimalik."          # → se on VIY-ma-lik.
    python3 tests/respell_et_az.py --apply Languages/Estonian/overlays/az

`--apply` fills every overlay ID row whose pronunciation cell is `auto` with the guide for the
spine answer of that ID, and replaces `{{say:<Estonian>}}` in prose with the plain guide. Prose guides
are never backticked: the compiler turns a backticked token with letters such as ə/ü into a
key-pattern chip, so only Estonian itself goes in backticks (Azerbaijani words go in *italics*).
It is an authoring tool: the guides it writes are stored in the overlay and can be edited there.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "Webpage"))

VOWELS = set("aeiouõäöüy")
LETTERS = {"ä": "ə", "õ": "ı", "j": "y", "š": "ş", "ž": "j", "y": "ü", "c": "ts", "x": "ks",
           "q": "k", "w": "v"}
UPPER = {"i": "İ", "ı": "I"}


def az_upper(s):
    return "".join(UPPER.get(ch, ch.upper()) for ch in s)


def syllables(word):
    """Split a lower-case Estonian word into syllables (orthographic, before letter mapping)."""
    nuclei = [(m.start(), m.end()) for m in re.finditer(r"[aeiouõäöüy]+", word)]
    if len(nuclei) <= 1:
        return [word]
    cuts = []
    for (s1, e1), (s2, _) in zip(nuclei, nuclei[1:]):
        cluster = s2 - e1
        cuts.append(s2 - 1 if cluster >= 1 else s2)
    out, prev = [], 0
    for c in cuts:
        out.append(word[prev:c])
        prev = c
    out.append(word[prev:])
    return [s for s in out if s]


BACK = set("aouõ")


def map_syllable(syl, following=""):
    """`following` is the rest of the word, so a syllable-final g sees the next vowel."""
    out = []
    for i, ch in enumerate(syl):
        nxt = (syl[i + 1:] + following)[:1]
        if ch == "i" and i > 0 and syl[i - 1] in VOWELS and syl[i - 1] != "i":
            out.append("y")  # second half of a diphthong
        elif ch == "g" and nxt in BACK:
            out.append("q")  # a hard g before a back vowel is Azerbaijani q (aga → aqa)
        else:
            out.append(LETTERS.get(ch, ch))
    return "".join(out)


# Words the rules cannot read: foreign words inside Estonian sentences, and vowel sequences that
# are two syllables rather than a diphthong. Checked before the rules.
WORD_OVERRIDES = {"example": "ek-SAMP-le", "maria": "MA-ri-a", "e": "E"}


def respell_word(word, single):
    lw = word.lower()
    if lw in WORD_OVERRIDES:
        return WORD_OVERRIDES[lw]
    if not re.fullmatch(r"[a-zõäöüšž]+", lw):
        return word
    raw = syllables(lw)
    syls = [map_syllable(s, "".join(raw[k + 1:])) for k, s in enumerate(raw)]
    if len(syls) == 1:
        return az_upper(syls[0]) if single else syls[0]
    syls[0] = az_upper(syls[0])
    return "-".join(syls)


LETTER_NAMES = {"A": "aa", "B": "bee", "C": "tsee", "D": "dee", "E": "ee", "F": "eff", "G": "gee",
                "H": "haa", "I": "ii", "J": "yott", "K": "kaa", "L": "ell", "M": "emm", "N": "enn",
                "O": "oo", "P": "pee", "Q": "kuu", "R": "err", "S": "ess", "Š": "şaa", "Z": "zee",
                "Ž": "jee", "T": "tee", "U": "uu", "V": "vee", "W": "kaksisvee", "X": "iks",
                "Y": "iqrek", "Õ": "ı", "Ä": "ə", "Ö": "ö", "Ü": "ü"}
SPELLED = re.compile(r"\b[A-ZÕÄÖÜŠŽ](?:-[A-ZÕÄÖÜŠŽ])+\b")


def respell(text):
    """Respell an Estonian phrase; punctuation, digits and spacing are kept. A spelled-out code
    (`K-O-D-U`) is read by its Estonian letter names (`kaa-oo-dee-uu`)."""
    spelled = [m.group(0) for m in SPELLED.finditer(text)]
    if spelled:
        parts = SPELLED.split(text)
        out = [respell(parts[0]) if parts[0].strip() else parts[0]]
        for code, rest in zip(spelled, parts[1:]):
            out.append("-".join(LETTER_NAMES[ch] for ch in code.split("-")))
            out.append(respell(rest) if re.search(r"[A-Za-zÕÄÖÜŠŽõäöüšž]", rest) else rest)
        return "".join(out)
    words = re.findall(r"[A-Za-zÕÄÖÜŠŽõäöüšž]+", text)
    single = len(words) == 1
    parts = re.split(r"([A-Za-zÕÄÖÜŠŽõäöüšž]+)", text)
    out = []
    for p in parts:
        out.append(respell_word(p, single) if re.fullmatch(r"[A-Za-zÕÄÖÜŠŽõäöüšž]+", p) else p)
    return "".join(out)


def apply(overlay_dir):
    import build
    overlay_dir = Path(overlay_dir)
    spine_dir = overlay_dir.parent.parent / "spine"
    filled = said = 0
    for f in sorted(overlay_dir.rglob("Stage_*.md")):
        sp = spine_dir / f.relative_to(overlay_dir)
        answers = build.parse_spine_file(sp.read_text(encoding="utf-8")) if sp.exists() else {}
        lines = f.read_text(encoding="utf-8").splitlines()
        changed = False
        for i, line in enumerate(lines):
            if line.startswith("|"):
                c = [x.strip() for x in line.strip().strip("|").split("|")]
                if len(c) == 3 and c[0] in answers and c[2] == "auto":
                    lines[i] = f"| {c[0]} | {c[1]} | `{respell(answers[c[0]][0])}` |"
                    filled += 1
                    changed = True
            if "{{say:" in line:
                new = re.sub(r"\{\{say:([^}]+)\}\}", lambda m: respell(m.group(1)), lines[i])
                said += lines[i].count("{{say:")
                lines[i] = new
                changed = True
        if changed:
            f.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"filled {filled} pronunciation cells, {said} inline guides")


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "--apply":
        apply(sys.argv[2])
    else:
        for t in sys.argv[1:]:
            print(respell(t))
