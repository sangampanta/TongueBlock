#!/usr/bin/env python3
"""Tag the static English chrome in Webpage/src/template.html for localisation.

One-shot authoring helper (re-runnable: already-tagged text is skipped). For every
learner-visible English text run and title / aria-label / placeholder attribute in <body>:

* an element whose only content is text        -> data-i18n="key"        (textContent)
* text mixed with inline formatting only       -> data-i18n-html="key"   (innerHTML)
  (strong, em, b, i, code, br, a, small, span without attributes)
* text beside icons, controls or blocks        -> the run is wrapped in <span data-i18n="key">
* attributes                                   -> data-i18n-attr="title:key;aria-label:key"

Keys reuse an existing en.json key whose English value is identical, otherwise `t_<slug>`.
The licence and credit regions (AGENTS.md Cardinal Rule 6) are never touched.

    python3 tests/i18n_tag_template.py            # dry run: report
    python3 tests/i18n_tag_template.py --apply    # rewrite template.html + en.json
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TPL = ROOT / "Webpage/src/template.html"
EN = ROOT / "Webpage/src/i18n/en.json"

VOID = {"input", "br", "img", "meta", "link", "hr", "source", "wbr", "area", "col", "embed", "track"}
OPAQUE = {"script", "style", "noscript", "svg", "kbd", "textarea", "pre", "code"}
INLINE = {"strong", "em", "b", "i", "br", "a", "small", "code", "u"}
SKIP_CLASSES = {"about-license", "dev-app-line", "dev-by-line", "footer-dev-text", "app-version-badge",
                "dev-name", "dev-affil", "brand-title"}
# Elements whose text JS rewrites at runtime: localised in JS with uiT(), never stamped here.
DYNAMIC_IDS = {"headSub", "headMicro", "hesitateCountSide", "targetVoiceLabel", "voiceTipsText", "hapticsHint",
               "statsSyncText", "confirmModalTitle", "confirmModalOkBtn", "sprintStartBtn", "scorecardHeader",
               "scorecardTitle", "scorecardSub", "updateNowBtn"}
ATTRS = ("title", "aria-label", "placeholder")
NO_TRANSLATE = re.compile(r"^(TongueBlock|sangampanta\.com|Sangam Panta|CC BY-NC-ND 4\.0|v\d{4}\.\d{2}\.\d{4}"
                          r"|[\d.,%x×:/ -]+|[A-Z]{1,3}|Cmd\+K|⌘K|Esc)$")
TOKEN = re.compile(r"<!--.*?-->|<(/?)([a-zA-Z][\w-]*)((?:[^>\"']|\"[^\"]*\"|'[^']*')*)>|[^<]+", re.S)
ATTR_RE = re.compile(r"""([\w:-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|[^\s>]+))?""")


def norm(t):
    return re.sub(r"\s+", " ", t).strip()


def has_words(t):
    t = norm(t)
    return bool(re.search(r"[A-Za-z]{2,}", t)) and not NO_TRANSLATE.match(t)


def slug(text, taken, en):
    words = re.findall(r"[A-Za-z0-9]+", text)[:5]
    base = "t_" + "".join(w[:1].upper() + w[1:].lower() for w in words) or "t_x"
    key, n = base, 2
    while key in taken and taken[key] != text:
        key, n = f"{base}{n}", n + 1
    return key


class Node:
    def __init__(self, name, attrs_src, start, end, parent):
        self.name, self.attrs_src, self.start, self.end_open, self.parent = name, attrs_src, start, end, parent
        self.children = []   # ('text', start, end) | ('el', Node)
        self.close_start = self.close_end = None

    def attrs(self):
        return {m.group(1).lower(): (m.group(3) if m.group(3) is not None else (m.group(4) or "")) for m in ATTR_RE.finditer(self.attrs_src)}

    def skipped(self):
        n = self
        while n:
            a = n.attrs() if n.name != "#root" else {}
            cls = set((a.get("class") or "").split())
            if cls & SKIP_CLASSES or n.name in OPAQUE or "creativecommons" in a.get("href", "") \
                    or n.attrs().get("id") == "siteFooter" and False:
                return True
            if "data-i18n" in a or "data-i18n-html" in a or a.get("id") in DYNAMIC_IDS:
                return True
            n = n.parent
        return False


def parse(src, body_start):
    root = Node("#root", "", body_start, body_start, None)
    cur = root
    for m in TOKEN.finditer(src, body_start):
        tok = m.group(0)
        if tok.startswith("<!--"):
            continue
        if m.group(2):
            name = m.group(2).lower()
            if m.group(1):  # closing
                n = cur
                while n is not root and n.name != name:
                    n = n.parent
                if n is not root:
                    n.close_start, n.close_end = m.start(), m.end()
                    cur = n.parent
                continue
            node = Node(name, m.group(3), m.start(), m.end(), cur)
            cur.children.append(("el", node))
            if name not in VOID and not m.group(3).rstrip().endswith("/"):
                cur = node
            if name in ("script", "style"):  # skip raw text to its close tag
                close = src.find("</" + name, m.end())
                node.children.append(("text", m.end(), close))
        else:
            cur.children.append(("text", m.start(), m.end()))
    return root


def walk(n):
    for kind, *rest in n.children:
        if kind == "el":
            yield rest[0]
            yield from walk(rest[0])


def plan(src, en):
    body = src.index("<body")
    root = parse(src, body)
    edits = []      # (pos, kind, payload) applied back-to-front
    added = {}
    by_value = {norm(v): k for k, v in en.items() if isinstance(v, str)}
    taken = dict(en)

    def key_for(text):
        t = norm(text)
        if t in by_value:
            return by_value[t]
        k = slug(t, taken, en)
        taken[k] = t
        added[k] = t
        by_value[t] = k
        return k

    html_nodes = set()
    id_tagged = []

    def ancestors(n):
        p = n.parent
        while p:
            yield p
            p = p.parent

    for n in walk(root):
        if n.close_start is None and n.name not in VOID:
            continue
        if n.skipped() or any(anc in html_nodes for anc in ancestors(n)):
            continue
        a = n.attrs()
        # attributes
        if "data-i18n-attr" not in a:
            pairs = []
            for at in ATTRS:
                v = a.get(at)
                if v and has_words(v) and not ("creativecommons" in a.get("href", "")) \
                        and "sangampanta.com" not in a.get("href", ""):
                    pairs.append(f"{at}:{key_for(v.replace('&amp;', '&'))}")
            if pairs:
                edits.append((n.end_open - 1 - (1 if src[n.end_open - 2] == "/" else 0), "insert", f' data-i18n-attr="{";".join(pairs)}"'))
        if n.name in VOID or n.name in OPAQUE:
            continue
        texts = [(s, e) for k, *r in n.children if k == "text" for s, e in [r] if has_words(src[s:e])]
        if not texts:
            continue
        els = [r[0] for k, *r in n.children if k == "el"]
        inner = src[n.end_open:n.close_start]
        if not els:
            k = key_for(inner.replace("&amp;", "&"))
            edits.append((n.end_open - 1, "insert", f' data-i18n="{k}"'))
            if a.get("id"):
                id_tagged.append((a["id"], k))
        elif all(e.name in INLINE and (e.name != "a" or True) and not any(c for c in e.children if c[0] == "el" and c[1].name not in INLINE) for e in els) \
                and not any(e.attrs().get("id") or "data-i18n" in e.attrs_src for e in els):
            k = key_for(norm(inner))
            edits.append((n.end_open - 1, "insert", f' data-i18n-html="{k}"'))
            html_nodes.add(n)
            if a.get("id"):
                id_tagged.append((a["id"], k))
        else:
            for s, e in texts:
                raw = src[s:e]
                lead = raw[:len(raw) - len(raw.lstrip())]
                trail = raw[len(raw.rstrip()):]
                k = key_for(raw.replace("&amp;", "&"))
                edits.append((s, "replace", (e, f'{lead}<span data-i18n="{k}">{raw.strip()}</span>{trail}')))
    plan.id_tagged = id_tagged
    return edits, added


def apply(src, edits):
    for pos, kind, payload in sorted(edits, key=lambda x: x[0], reverse=True):
        if kind == "insert":
            src = src[:pos] + payload + src[pos:]
        else:
            end, text = payload
            src = src[:pos] + text + src[end:]
    return src


def main():
    src = TPL.read_text(encoding="utf-8")
    en = json.loads(EN.read_text(encoding="utf-8"))
    edits, added = plan(src, en)
    print(f"{len(edits)} edits, {len(added)} new keys")
    for i, k in plan.id_tagged:
        print(f"  ID #{i} -> {k}")
    for k, v in added.items():
        print(f"  {k}: {v[:100]}")
    if "--apply" in sys.argv:
        TPL.write_text(apply(src, edits), encoding="utf-8")
        en.update(added)
        EN.write_text(json.dumps(en, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print("applied")


if __name__ == "__main__":
    main()
