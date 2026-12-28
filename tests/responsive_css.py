"""Source-level cascade checks; does not render or claim browser/device coverage.
Optional local QA uses tinycss2/cssselect2, never application/build dependencies.
© 2026 Sangam Panta — TongueBlock is licensed CC BY-NC-ND 4.0.
"""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
import cssselect2
import tinycss2

ROOT = Path(__file__).resolve().parents[1]
CSS = "\n".join(p.read_text() for p in sorted((ROOT / "Webpage/src/css").glob("*.css")))
RULES = tinycss2.parse_stylesheet(CSS, skip_comments=True, skip_whitespace=True)


def media(query, width, height, standalone):
    if "," in query:
        return any(media(q, width, height, standalone) for q in query.split(","))
    for kind, axis, value in re.findall(r"\((min|max)-(width|height):\s*(\d+)px\)", query):
        actual = width if axis == "width" else height
        if kind == "min" and actual < int(value) or kind == "max" and actual > int(value):
            return False
    if "display-mode" in query and not standalone:
        return False
    if "prefers-reduced-motion" in query:
        return False
    if "pointer" in query and width > 920:
        return False
    if "hover" in query and width > 920:
        return False
    return True


def matcher(width, height, standalone):
    result = cssselect2.Matcher()

    def visit(rules):
        for rule in rules:
            assert rule.type != "error", rule
            if rule.type == "at-rule" and rule.lower_at_keyword == "media":
                if media(tinycss2.serialize(rule.prelude), width, height, standalone):
                    visit(tinycss2.parse_rule_list(rule.content, skip_comments=True, skip_whitespace=True))
            elif rule.type == "at-rule" and rule.lower_at_keyword == "container":
                # Explicit narrow-container model, not a measurement of actual layout.
                if width <= 440:
                    visit(tinycss2.parse_rule_list(rule.content, skip_comments=True, skip_whitespace=True))
            elif rule.type == "qualified-rule":
                declarations = tinycss2.parse_declaration_list(rule.content, skip_comments=True, skip_whitespace=True)
                assert not any(d.type == "error" for d in declarations)
                try:
                    selectors = cssselect2.compile_selector_list(rule.prelude)
                except cssselect2.SelectorError:
                    continue  # Vendor-specific pseudo-elements cannot match this static DOM.
                for selector in selectors:
                    result.add_selector(selector, declarations)
    visit(RULES)
    return result


def styles(m, wrapper):
    found = {}
    for specificity, order, pseudo, declarations in m.match(wrapper):
        if pseudo:
            continue
        for declaration in declarations:
            if declaration.type != "declaration":
                continue
            priority = (declaration.important, specificity, order)
            if declaration.name not in found or priority >= found[declaration.name][0]:
                found[declaration.name] = (priority, tinycss2.serialize(declaration.value).strip())
    return {k: v[1] for k, v in found.items()}


def document(theme, playback=False, keyboard=False):
    text = f'''<html data-theme="{theme}"><body class="drill-active drill-toolbar {'handsfree-visible' if playback else ''} {'keyboard-open' if keyboard else ''}">
      <header class="site"><div class="brand"><h1 id="brand">TongueBlock</h1><div class="sub"/></div></header>
      <div id="viewApp" class="shell"><div id="player">
        <section class="hf-transport" id="transport"><div class="hf-controls"><button id="play" class="hf-button hf-primary"/></div></section>
        <div id="drillCard" class="card"><div class="bubble correction"><div class="body">
          <span id="answer" class="ans" lang="ne"/><div class="pron" id="pron"/>
        </div></div><div class="player-nav" id="nav"/></div>
      </div></div><nav class="tabbar" id="tabbar"/><div class="toast" id="toast"/>
      <div class="modal-backdrop"><div id="settingsModal"><div class="modal-box" id="modal"/></div></div>
    </body></html>'''
    return {e.id: e for e in cssselect2.ElementWrapper.from_html_root(ET.fromstring(text)).iter_subtree() if e.id}


checks = 0
for width, height in [(320, 568), (390, 844), (768, 1024), (844, 390), (1024, 768), (1440, 900), (1920, 1080)]:
    for theme in ["light", "dark", "oled", "sepia"]:
        for standalone in [False, True]:
            m = matcher(width, height, standalone)
            nodes = document(theme, playback=True)
            assert styles(m, nodes["answer"])["font-size"].startswith("clamp("), (width, "sentence typography overridden")
            assert styles(m, nodes["pron"])["font-size"] == "1rem"
            assert styles(m, nodes["answer"])["letter-spacing"] == "normal"
            assert styles(m, nodes["nav"])["display"] == "none", "Duplicate action bars during playback"
            assert styles(m, nodes["tabbar"])["background"] == "var(--card)", (theme, "theme surface drift")
            if width <= 920:
                assert styles(m, nodes["transport"])["position"] == "fixed"
                assert "--bottom-chrome" in styles(m, nodes["toast"])["bottom"]
            else:
                assert styles(m, nodes["brand"]).get("display") != "none", "Wide PWA lost brand context"
                assert styles(m, nodes["transport"])["position"] == "sticky"
            if height <= 500:
                assert "--viewport-height" in styles(m, nodes["modal"])["max-height"]
            checks += 1

m = matcher(390, 844, True)
nodes = document("dark", keyboard=True)
assert styles(m, nodes["tabbar"])["display"] == "none"
assert styles(m, nodes["nav"])["bottom"] == "var(--keyboard-inset)"
print(f"{checks} width/height × theme × browser/PWA cascade cases + keyboard rules passed.")
print("Source cascade analysis only; visual layout, overflow and platform behavior still require browser/device QA.")
