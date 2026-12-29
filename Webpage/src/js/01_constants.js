      var APP_VERSION = 'v2026.12.2905';
      var LS = 'tongueblock.v2';
      var THEME_LS = 'tongueblock.theme';
      try {
        if (!localStorage.getItem(LS) && localStorage.getItem('langdaily.v2')) {
          localStorage.setItem(LS, localStorage.getItem('langdaily.v2'));
        }
        if (!localStorage.getItem(THEME_LS) && localStorage.getItem('langdaily.theme')) {
          localStorage.setItem(THEME_LS, localStorage.getItem('langdaily.theme'));
        }
      } catch (e) {}

      /* Hands-Free thinking time. `autoPlaySec` is the base pause (a 1.5–6.0 s setting); these
         multiply the WHOLE computed pause — base plus the sentence-length bonus — and the
         formula scales its ceiling by the same factor, so
         min(10m, m*(base+extra)) === m*min(10, base+extra): the curve keeps its shape and clips
         at exactly the same sentence lengths at every level. A future edit that raises the
         ceiling without scaling it would flatten the long-sentence end. */
      var THINK_TIME_LEVELS = {
        snappy:   { mult: 0.85, label: 'Snappy',   hint: '0.85x' },
        standard: { mult: 1.0,  label: 'Standard', hint: '1.0x' },
        generous: { mult: 1.3,  label: 'Generous', hint: '1.3x' }
      };
      var THINK_TIME_KEYS = ['snappy', 'standard', 'generous'];
      function thinkTimeLevel() {
        var s = (typeof state !== 'undefined' && state) ? state.thinkTime : null;
        return THINK_TIME_LEVELS[s] ? THINK_TIME_LEVELS[s] : THINK_TIME_LEVELS.standard;
      }
      function thinkTimeMult() { return thinkTimeLevel().mult; }

      /* ---- Bilingual coach: which fragments are spoken in the target voice ----
         A Teacher Insight is authored as a list of { text, lang } segments, so English
         commentary is voiced in English and target examples in the target voice. The gap
         was fragments *inside* English commentary — "Finnish adds -ta or -tä", "takes the
         double-ä ending", "an extra -e in hän tarvitsee". Those were spoken by the English
         voice, which teaches the wrong sound.

         Detection uses ONLY unambiguous evidence: a target-only letter (ä ö ü õ š ž å),
         a non-Latin script run, a standalone hyphen-morpheme, or the author's backticks.
         A dictionary test is deliberately absent — ordinary English words collide with
         Finnish ones (idea, example, just are all Finnish words), and a false positive
         reads an entire English sentence in a Finnish voice, which is worse than the
         accent this fixes. */
      var TARGET_ONLY_LETTER = /[äöüõšžåəığşçÄÖÜÕŠŽÅƏİĞŞÇ]/;
      var TARGET_SCRIPT_RUN = /[\u0900-\u097F]/;
      /* Per-language policy. `suffixes: 'english'` keeps a rule's ending (-lle, -ta) in
         the teacher's English voice while letters and scripts still switch — set it that
         way if the segment sounds better as English. A new language inherits 'target'. */
      var VOICE_FRAGMENT_POLICY = {
        fi: { suffixes: 'target' },
        et: { suffixes: 'target' },
        ne: { suffixes: 'target' },
        en: { suffixes: 'target' }
      };
      function isTargetFragment(tok) {
        return TARGET_ONLY_LETTER.test(tok) || TARGET_SCRIPT_RUN.test(tok);
      }
      function targetFragmentLang() {
        var lid = targetLang();
        return (lid && VOICE_FRAGMENT_POLICY[lid]) ? lid : null;
      }
      /* Letter names, for the fragments that are a single letter. A teacher says "ää", not
         the glyph, and every TTS engine reads a letter name as a word instead of spelling
         or skipping it. Nepali is absent on purpose: a Devanagari letter already carries its
         vowel, so the `ne` voice reads it correctly untouched. */
      var LETTER_NAMES = {
        fi: { a: 'aa', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'äf', g: 'gee', h: 'hoo', i: 'ii',
              j: 'jii', k: 'koo', l: 'äl', m: 'äm', n: 'än', o: 'oo', p: 'pee', q: 'kuu', r: 'är',
              s: 'äs', t: 'tee', u: 'uu', v: 'vee', w: 'vee', x: 'äks', y: 'yy', z: 'tset',
              å: 'åå', ä: 'ää', ö: 'öö', š: 'š', ž: 'ž' },
        et: { a: 'aa', b: 'bee', c: 'tsee', d: 'dee', e: 'ee', f: 'eff', g: 'gee', h: 'haa', i: 'ii',
              j: 'jott', k: 'kaa', l: 'ell', m: 'emm', n: 'enn', o: 'oo', p: 'pee', q: 'kuu', r: 'err',
              s: 'ess', t: 'tee', u: 'uu', v: 'vee', w: 'vee', x: 'iks', y: 'üü', z: 'zee',
              ä: 'ää', ö: 'öö', õ: 'õõ', ü: 'üü', š: 'šaa', ž: 'žee' }
      };
      function capitalizeWord(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
      /* Short fragments are the one thing TTS engines reliably mangle: an isolated "ta" is
         read as the initials "t, a", while "tä" happens to be read as a syllable — which is
         how the same rule ended up voiced two different ways. Two deterministic repairs:
           • a single letter is spoken by NAME ("ä" -> "Ää."), which is what a teacher says;
           • a one- or two-letter token gets a capital and a full stop ("ta" -> "Ta."), the
             form every engine reads as a word rather than as initials.
         Longer fragments are left exactly as authored, and scripts with no Latin letter-name
         table (Devanagari) are untouched. */
      function spokenFragment(tok, lang) {
        var t = String(tok || '').replace(/^[-"'(“‘]+/, '');
        var core = t.replace(/[)"'”,;:!?.]+$/, '');
        var names = LETTER_NAMES[lang];
        if (!names || !/^[A-Za-zäöüõšžåəığşçÄÖÜÕŠŽÅƏİĞŞÇ]+$/.test(core)) return t;
        var lower = core.toLowerCase();
        if (lower.length === 1 && names[lower]) return capitalizeWord(names[lower]) + '.';
        /* A two-letter fragment leaves bare and lowercase: the period belongs to the sentence,
           and playSinglePiece()'s device-voice guard matches exactly ^[letters]{1,2}$. */
        if (lower.length <= 2) return lower;
        return t;
      }
      /* Expands English-voiced segments that quote target fragments into finer segments.
         Returns the input untouched when there is nothing to split, so the common case
         costs one pass and no allocation of new audio. */
      function expandVoiceSegments(segments, fallbackLang) {
        var tgt = targetFragmentLang();
        if (!tgt || !Array.isArray(segments)) return segments;
        var suffixesSwitch = VOICE_FRAGMENT_POLICY[tgt].suffixes !== 'english';
        var out = [];
        function push(tok, lang, proto) {
          var t = String(tok || '');
          if (lang === tgt) t = spokenFragment(t, lang);   // hyphen off + a word, not initials
          if (!t.trim()) return;
          var last = out[out.length - 1];
          if (last && last.lang === lang) { last.text += ' ' + t; return; }
          var seg = { text: t, lang: lang };
          if (proto) {
            if (typeof proto.rate === 'number') seg.rate = proto.rate;
            if (proto.voiceId) seg.voiceId = proto.voiceId;
            if (typeof proto.voiceIndex === 'number') seg.voiceIndex = proto.voiceIndex;
          }
          out.push(seg);
        }
        var src = sourceLang();
        segments.forEach(function (seg) {
          if (!seg || !seg.text) return;
          var lang = seg.lang || fallbackLang || src;
          if (lang !== src) { push(seg.text, lang, seg); return; }
          /* Backticks are the author's explicit marker: `-lle`, `se`, `the`, whatever the letters. */
          String(seg.text).split(/`([^`]+)`/).forEach(function (piece, i) {
            if (i % 2 === 1) { push(piece, tgt, seg); return; }
            if (!piece) return;
            /* When commentary itself is in a non-English language (e.g. Finnish commentary
               teaching English), only explicit backticks mark target fragments — Finnish words
               naturally carry ä/ö and must stay in the Finnish voice. */
            if (src !== 'en') { push(piece, src, seg); return; }
            piece.split(/\s+/).forEach(function (word) {
              if (!word) return;
              var bare = word.replace(/^[("'“]+|[)"'”,;:!?.]+$/g, '');
              var isMorph = suffixesSwitch && /^-[a-zäöüõšžåəığşç]{1,4}$/i.test(bare);
              if (!isMorph && isTargetFragment(word)) {
                /* "double-ä": split the target tail out, or a Finnish voice would read
                   "double" with Finnish phonetics. */
                var hy = word.lastIndexOf('-');
                if (hy > 0 && word.length - hy - 1 <= 4) {
                  push(word.slice(0, hy + 1), 'en', seg);
                  push(word.slice(hy + 1), tgt, seg);
                  return;
                }
              }
              push(word, (isMorph || isTargetFragment(word)) ? tgt : 'en', seg);
            });
          });
        });
        /* Identity check rather than a flag: when nothing actually moved, hand back the
           caller's own array, so the 300+ insights that need no split cost no new objects
           and no new audio requests. */
        var same = out.length === segments.length && out.every(function (s, i) {
          return s.lang === segments[i].lang && s.text === segments[i].text;
        });
        return same ? segments : out;
      }

      function $(id) { return document.getElementById(id); }      function el(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) n.className = cls;
        if (text !== undefined && text !== null) n.textContent = text;
        return n;
      }

      /* Typing feedback. The sound sheet asks for one `ui_keypress` per 60 ms rather than one per
         character, so a fast typist gets a texture instead of a machine-gun. */
      var _lastKeySfx = 0;
      function keySfx() {
        var now = Date.now();
        if (now - _lastKeySfx < 60) return;
        _lastKeySfx = now;
        if (typeof Sfx !== 'undefined' && Sfx.play) Sfx.play('ui_keypress');
      }

      /* Look up a course descriptor in COURSE.languages by course id (e.g. 'fi', 'fi-en'). */
      function courseMeta(courseId) {
        var id = courseId || (typeof state !== 'undefined' ? state.lang : null);
        try {
          var list = (COURSE && COURSE.languages) || [];
          for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) return list[i];
          }
        } catch (e) { }
        return null;
      }

      /* Target speech/writing language code ('fi', 'et', 'ne', 'en') for a course id.
         Legacy courses ('fi', 'et', 'ne') map to themselves; pair courses ('fi-en') map to `to` ('en'). */
      function targetLang(courseId) {
        var id = courseId || (typeof state !== 'undefined' ? state.lang : null);
        var meta = courseMeta(id);
        if (meta && meta.to) return meta.to;
        if (id && String(id).indexOf('-') !== -1) return String(id).split('-').pop();
        return id || 'en';
      }

      /* Instruction / cue language code ('en', 'fi', …) for a course id. */
      function sourceLang(courseId) {
        var id = courseId || (typeof state !== 'undefined' ? state.lang : null);
        var meta = courseMeta(id);
        if (meta && meta.from) return meta.from;
        if (id && String(id).indexOf('-') !== -1) return String(id).split('-')[0];
        /* No course chosen yet: the learner speaks their own language. */
        if (!id && typeof state !== 'undefined' && state.nativeLang) return state.nativeLang;
        return 'en';
      }

      /* Voice for a spoken UI announcement (hands-free handovers, recap prompts). Every spoken
         announcement is an i18n key (`*Speech` in Webpage/src/i18n/<lang>.json), so an instruction
         language with its own dictionary speaks the line in its own voice. A language without one
         falls back to the English line, which must then be read by an English voice — an Estonian
         or Azerbaijani voice reading English text (and an English voice reading Azerbaijani text,
         the bug this generic rule replaced) were the old failure modes. */
      function spokenUiLang(courseId) {
        var src = sourceLang(courseId);
        return (src && src !== 'en' && UI_STRINGS[src]) ? src : 'en';
      }

      /* Whether the active UI speaks a language other than English — the single test for
         "show this course under its native name". It replaced three hand-kept
         `fi || es || ne` lists that silently left Estonian and Azerbaijani speakers with
         English course names inside their own sentences. */
      function uiIsNative() {
        var lg = uiLang();
        return !!(lg && lg !== 'en' && UI_STRINGS[lg]);
      }

      /* Active UI language: follows the selected speaker language on Home, or the active course's
         instruction language when inside a course. Defaults to 'en'. */
      function uiLang() {
        try {
          var onLanding = $('viewLanding') && !$('viewLanding').classList.contains('hidden');
          if (!onLanding && typeof state !== 'undefined' && state && state.lang) {
            return sourceLang(state.lang);
          }
          if (typeof state !== 'undefined' && state && state.nativeLang) return state.nativeLang;
          if (COURSE && COURSE.languages && COURSE.languages.length === 1 && COURSE.languages[0].from) {
            return COURSE.languages[0].from;
          }
        } catch (e) { }
        return 'en';
      }

      /* UI locale dictionaries are authored in Webpage/src/i18n/<lang>.json and injected
         by build.py as window.UI_STRINGS (all locales in full editions; en + course source
         locale in single-language standalones). */
      var UI_STRINGS = window.UI_STRINGS || {};

      function applyUiLocale(langOverride) {
        if (typeof document === 'undefined' || !document.querySelectorAll) return;
        var lg = langOverride || uiLang();
        var nodes = document.querySelectorAll('[data-i18n]');
        for (var i = 0; i < nodes.length; i++) {
          var k = nodes[i].getAttribute('data-i18n');
          if (k) nodes[i].textContent = uiT(k, null, lg);
        }
        /* Static prose with inline emphasis (<strong>, <em>, <a>): the string is our own
           authored markup from src/i18n/*.json, never learner or network input. */
        nodes = document.querySelectorAll('[data-i18n-html]');
        for (i = 0; i < nodes.length; i++) {
          k = nodes[i].getAttribute('data-i18n-html');
          if (k) nodes[i].innerHTML = uiT(k, null, lg);
        }
        /* Attributes: data-i18n-attr="title:key;aria-label:key2". */
        nodes = document.querySelectorAll('[data-i18n-attr]');
        for (i = 0; i < nodes.length; i++) {
          var pairs = (nodes[i].getAttribute('data-i18n-attr') || '').split(';');
          for (var j = 0; j < pairs.length; j++) {
            var at = pairs[j].split(':');
            if (at.length === 2 && at[0] && at[1]) nodes[i].setAttribute(at[0], uiT(at[1], null, lg));
          }
        }
        /* The page language follows the UI language. Besides screen-reader voice selection,
           CSS `text-transform: uppercase` is locale-aware: under lang="en" Azerbaijani
           `istənilən` uppercased to `ISTƏNILƏN` instead of `İSTƏNİLƏN` (dotted İ). */
        if (document.documentElement && document.documentElement.lang !== lg) document.documentElement.lang = lg;
      }

      function uiT(key, vars, langOverride) {
        var lg = langOverride || uiLang();
        var dict = UI_STRINGS[lg] || UI_STRINGS.en;
        var s = (dict[key] !== undefined) ? dict[key] : (UI_STRINGS.en[key] !== undefined ? UI_STRINGS.en[key] : key);
        if (vars) {
          Object.keys(vars).forEach(function (k) {
            var v = String(vars[k]);
            /* Nepali UI prints its own numerals (चरण १, not चरण 1), matching the
               Devanagari digits the course's own stage and lesson titles use. */
            if (lg === 'ne' && /^[0-9.,]+$/.test(v)) v = v.replace(/[0-9]/g, function (d) { return '०१२३४५६७८९'.charAt(+d); });
            s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), function () { return v; });
          });
        }
        return s;
      }

      /* Marks learner-facing target-language text so screen readers switch
         voice instead of reading a non-Latin script with English phonetics. */
      function langOf() {
        if (typeof state === 'undefined' || !state.lang) return 'en';
        return targetLang(state.lang);
      }

      /* The active language's display name, read from the course data so a new
         language never needs another `? 'Estonian' : 'Finnish'` ternary. */
      function langName(code) {
        var id = code || (typeof state !== 'undefined' ? state.lang : null);
        var ui = uiLang();
        var fallback = { en: 'English', fi: 'Finnish', et: 'Estonian', ne: 'Nepali', es: 'Spanish', az: 'Azerbaijani' };
        if (ui === 'fi') fallback = { en: 'englanti', fi: 'suomi', et: 'viro', ne: 'nepali', es: 'espanja', az: 'azeri' };
        if (ui === 'es') fallback = { en: 'inglés', fi: 'finés', et: 'estonio', ne: 'nepalí', es: 'español', az: 'azerbaiyano' };
        if (ui === 'ne') fallback = { en: 'अङ्ग्रेजी', fi: 'फिनिस', et: 'इस्टोनियाली', ne: 'नेपाली', es: 'स्पेनिस', az: 'अजरबैजानी' };
        if (ui === 'et') fallback = { en: 'inglise keel', fi: 'soome keel', et: 'eesti keel', ne: 'nepali keel', es: 'hispaania keel', az: 'aserbaidžaani keel' };
        if (ui === 'az') fallback = { en: 'ingilis dili', fi: 'fin dili', et: 'eston dili', ne: 'nepal dili', es: 'ispan dili', az: 'Azərbaycan dili' };
        try {
          var list = (COURSE && COURSE.languages) || [];
          for (var i = 0; i < list.length; i++) {
            if (list[i].id !== id) continue;
            if (uiIsNative() && list[i].from === ui && list[i].nativeName) return list[i].nativeName;
            /* Any other course in a localised interface: name its target language in the
               interface language, so a list of courses never mixes two languages. */
            var tgt = list[i].to || targetLang(id);
            if (ui !== 'en' && fallback[tgt]) return fallback[tgt];
            return list[i].name;
          }
        } catch (e) { }
        return fallback[id] || 'the target language';
      }

      /* The language the content surfaces should speak about: the active one, or the
         first course language before the learner has chosen. A single-language
         standalone build then names its own language — a Nepali-only file opened
         before choosing anything used to advertise Finnish voices and call the
         language "the target language". `langOf()` is the `lang=` attribute variant
         and deliberately answers 'en' when nothing is chosen. */
      function contentLang() {
        if (typeof state !== 'undefined' && state.lang) return targetLang(state.lang);
        try {
          /* No course chosen yet: the first course taught in the learner's own language, so an
             Azerbaijani speaker's Settings offer an Estonian voice, not the first course's. */
          var speaker = (typeof state !== 'undefined' && state.nativeLang) || 'en';
          var own = COURSE.languages.filter(function (l) { return (l.from || 'en') === speaker; })[0];
          if (own) return targetLang(own.id);
          if (COURSE && COURSE.languages && COURSE.languages.length) return targetLang(COURSE.languages[0].id);
        } catch (e) { }
        return 'fi';
      }

      function nfc(s) {
        var t = String(s || '');
        return t.normalize ? t.normalize('NFC') : t;
      }

      /* Locale-aware case folding: Azerbaijani pairs I<->ı and İ<->i, so plain
         .toLowerCase() turns capital I into dotted i and İ into i+combining-dot. */
      function foldCase(s, langOverride) {
        var str = nfc(s);
        var lg = langOverride || (typeof targetLang === 'function' ? targetLang() : 'en');
        if (lg === 'az') {
          try { return str.toLocaleLowerCase('az'); } catch (e) {}
        }
        return str.toLowerCase();
      }

      /* Normalizes prompt and spoken/written strings for accurate comparison.
         Latin punctuation is stripped as before; the Devanagari marks that carry
         no sound (danda `।`, double danda `॥`) and the joiners a recogniser may
         insert between conjuncts (ZWJ/ZWNJ) go with them, and NFC folds combining
         sequences so two spellings of one syllable compare equal. */
      function cleanTestString(s) {
        return foldCase(s)
          .replace(/[\u0964\u0965\u200c\u200d]/g, '')
          .replace(/[.,!?:;«»"“”'’()—–\-_/\\`…¿¡]/g, '')
          .replace(/\s+/g, ' ')
          .trim();
      }

      /* An answer cell may offer alternatives separated by ` / ` (`vesi / vettä`,
         `ma vajan / mul on vaja`). Any one of them, or the whole cell, is a correct answer —
         a learner who types or says `vesi` must not be marked wrong for omitting `vettä`. */
      function answerAlternatives(s) {
        var full = String(s || '');
        var out = [full];
        if (/\s\/\s/.test(full)) {
          full.split(/\s+\/\s+/).forEach(function (part) {
            part = part.trim();
            if (part && out.indexOf(part) < 0) out.push(part);
          });
        }
        return out;
      }

      /* Spoken check shared by Learn and Test: a recognised utterance matches when it is,
         or contains, any accepted alternative of the answer (cleaned). */
      function spokenMatchesAnswer(spoken, ans) {
        var cs = cleanTestString(spoken);
        if (!cs) return false;
        return answerAlternatives(ans).some(function (alt) {
          var ca = cleanTestString(alt);
          return !!ca && (cs === ca || cs.indexOf(ca) !== -1);
        });
      }

      /* A Blocks tile shows a word as it is spelled: only the punctuation at its edges is
         removed (so a sentence-final `?` or a Spanish `¿` does not telegraph position), while
         an in-word apostrophe or hyphen stays — `don't`, `I'm`, `linja-auto`, `1918-ci` —
         instead of collapsing into `dont`, `Im`, `linjaauto`, `1918ci`. Shared by the tray
         and the distractor engine so a target word and its distractors are cleaned alike. */
      var TILE_EDGE_PUNCT = /^[\u0964\u0965.,!?:;«»"“”'’()—–\-_/\\`…¿¡]+|[\u0964\u0965.,!?:;«»"“”'’()—–\-_/\\`…¿¡]+$/g;
      function tileWord(w) {
        return String(w || '').trim().replace(TILE_EDGE_PUNCT, '').trim();
      }

      /* English contraction equivalence for answer checking. Outside the Register level a
         learner who types or says `He doesn't need help` for the authored `He does not need
         help` (or the reverse) has produced the same sentence, so both are accepted. The
         expansion runs *before* cleanTestString strips apostrophes, because once `we're` has
         become `were` (and `we'll` → `well`, `it's` → `its`) the two can no longer be told
         apart. `'s` and `'d` are ambiguous (is/has, would/had), so they expand to every
         reading and two answers match when any readings coincide. */
      function englishContractionVariants(s) {
        var t = nfc(s).toLowerCase().replace(/[‘’ʼ`]/g, "'");
        t = t.replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not')
          .replace(/\bcan't\b/g, 'can not').replace(/\bcannot\b/g, 'can not')
          .replace(/\bain't\b/g, 'is not').replace(/\blet's\b/g, 'let us')
          .replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are')
          .replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will');
        var forms = [t];
        [[/\b(he|she|it|that|what|where|who|there|here|how|when|why)'s\b/, ['is', 'has']],
         [/\b(i|you|he|she|it|we|they|that|there|who)'d\b/, ['would', 'had']]].forEach(function (rule) {
          var out = [];
          forms.forEach(function (f) {
            var guard = 0;
            var pending = [f];
            while (pending.length && guard++ < 16) {
              var cur = pending.shift();
              if (!rule[0].test(cur)) { out.push(cur); continue; }
              rule[1].forEach(function (full) { pending.push(cur.replace(rule[0], '$1 ' + full)); });
            }
            out = out.concat(pending);
          });
          forms = out.slice(0, 16);
        });
        return forms.map(cleanTestString);
      }

      function englishContractionEquivalent(a, b) {
        var va = englishContractionVariants(a), vb = englishContractionVariants(b);
        for (var i = 0; i < va.length; i++) {
          if (va[i] && vb.indexOf(va[i]) !== -1) return true;
        }
        return false;
      }

      /* Contraction tolerance applies to English-target prompts only, and never in the
         Register level or to a register-tagged cue, where contracted vs full is the answer. */
      function promptAllowsContractionTolerance(p) {
        if (!p) return false;
        var course = p._langId || (typeof state !== 'undefined' ? state.lang : null);
        if (targetLang(course) !== 'en') return false;
        var lvl = p._levelId || (typeof state !== 'undefined' ? state.level : null);
        if (lvl === 'register') return false;
        return !/\((yleiskieli|puhekieli|kirjakeel|kõnekeel|estándar|coloquial|contracción|forma completa|directo|spoken|written|formal|informal|street|colloquial|casual|chat|sms|familiar|standard|मानक|बोलचाल|छोटो रूप|पूरा रूप|सीधा|औपचारिक|अनौपचारिक)\)/i.test(String(p.en || ''));
      }

      /* Tolerant comparison for a Romanised answer (Nepali), so a learner who types
         `ma ghar janchu` is not failed over the long vowels or the aspiration
         spelling the curriculum happens to use. Both sides run through it, so a
         real difference — an ending, a pronoun, a word order — still counts. */
      function romanNorm(s) {
        return cleanTestString(s)
          .replace(/chh/g, 'ch')
          .replace(/aa/g, 'a')
          .replace(/ee/g, 'i')
          .replace(/oo/g, 'u')
          .replace(/sh/g, 's')
          .replace(/w/g, 'v')
          .replace(/([a-z])\1+/g, '$1');
      }

      /* Word-for-word Roman labels for a prompt's native words, used by the word
         tray and the tiles. `ans` and `trans` are authored word-parallel (see
         Languages/Nepali/README.md); a mismatch — a hand-edited table — returns
         null so a wrong label is never printed. */
      function promptRomanWords(p) {
        if (!p || !p.trans) return null;
        var a = String(p.ans || '').trim().split(/\s+/);
        var t = String(p.trans || '').trim().split(/\s+/);
        if (!a.length || a.length !== t.length) return null;
        return t;
      }

      /* True when a string contains text from a script that is **not** Latin — the
         test that decides whether a phrase needs a Romanised reading at all, and
         whether a Latin-script system voice may read it out loud.

         The check is by Unicode block, not by "not in the Latin range": an earlier
         version treated anything outside the Latin blocks as non-Latin, which made
         an em dash (`—`), a curly quote or an emoji in a Finnish answer look like a
         foreign script — and, worse, would have made the no-native-voice guard
         refuse to speak that perfectly ordinary Finnish sentence. Punctuation is
         punctuation in every script, so punctuation is not what this tests.

         Blocks cover the scripts a TongueBlock language may realistically use:
         Greek, Cyrillic, Armenian, Hebrew, Arabic, Syriac, the Indic scripts
         (Devanagari, Bengali, Gurmukhi, Gujarati, Oriya, Tamil, Telugu, Kannada,
         Malayalam, Sinhala), Thai, Lao, Tibetan, Myanmar, Georgian, Ethiopic,
         Cherokee, Khmer, CJK, Hangul, Yi and the Arabic presentation forms.
         **Adding a language in a script that is not listed starts here.** */
      var NON_LATIN_SCRIPT = /[\u0370-\u03ff\u0400-\u052f\u0530-\u058f\u0590-\u05ff\u0600-\u06ff\u0700-\u074f\u0900-\u097f\u0980-\u09ff\u0a00-\u0a7f\u0a80-\u0aff\u0b00-\u0b7f\u0b80-\u0bff\u0c00-\u0c7f\u0c80-\u0cff\u0d00-\u0d7f\u0d80-\u0dff\u0e00-\u0e7f\u0e80-\u0eff\u0f00-\u0fff\u1000-\u109f\u10a0-\u10ff\u1100-\u11ff\u1200-\u137f\u13a0-\u13ff\u1780-\u17ff\u2e80-\u2eff\u3040-\u30ff\u3100-\u312f\u31a0-\u31bf\u3400-\u4dbf\u4e00-\u9fff\ua000-\ua4cf\uac00-\ud7af\uf900-\ufaff\ufb50-\ufdff\ufe70-\ufeff]/;

      function hasNonLatinText(s) {
        return NON_LATIN_SCRIPT.test(String(s || ''));
      }

      /* ---------- Non-Roman script contract (see AGENTS.md §2.15) ----------
         A non-Roman answer is never printed without its Romanised reading: every
         surface that shows a target phrase shows the reading beside it, so a
         learner who cannot yet read the script is never forced to hunt for it.
         Both helpers return '' rather than guessing — a Latin answer needs no
         reading, and a missing or non-word-parallel `trans` prints nothing
         instead of a wrong reading. */
      function translitOf(native, roman) {
        if (!hasNonLatinText(native)) return '';
        return String(roman || '').trim();
      }

      function promptTranslit(p) {
        if (!p || !promptRomanWords(p)) return '';
        return translitOf(p.ans, p.trans);
      }

      /* ---------- Roman → native word index (the 🧩 word tray) ----------
         A language written in another script plays the word tray in its Roman tier,
         and every tile prints the native word beneath it so the learner can see what
         `baschhu` looks like written. A tile's own prompt supplies the pairing for
         the words of the target sentence, but the **distractor** tiles come from
         other prompts and from the hand-written confusable tables, so they need a
         course-wide index to look their spelling up. Built once per language.

         Keyed twice — the exact Roman word, and `romanNorm()` of it — so a table
         that spells a word `kathmaadaun` still finds the course's `kaatmaadaun`.
         Where one spelling maps to several native words (दिन *day* vs `dina` *to
         give*) the most frequent pairing wins, and a word the course has never
         paired returns '' so the caller draws no label instead of inventing one. */
      var ROMAN_INDEX_STRIP = /[.,!?;:।॥«»"“”'’()\[\]{}—–\-\/\\`…*]/g;
      var romanIndexCache = {};
      var romanTierCache = {};

      function stripIndexWord(s) {
        return String(s == null ? '' : s).replace(ROMAN_INDEX_STRIP, '').trim();
      }

      function nativeRomanIndex(langOverride) {
        var lang = langOverride || contentLang();
        if (romanIndexCache[lang]) return romanIndexCache[lang];
        var exact = {}, norm = {};
        function note(roman, native) {
          var key = stripIndexWord(roman).toLowerCase();
          var nat = stripIndexWord(native);
          if (!key || !nat) return;
          if (!exact[key]) exact[key] = {};
          exact[key][nat] = (exact[key][nat] || 0) + 1;
          var nk = romanNorm(key);
          if (nk) {
            if (!norm[nk]) norm[nk] = {};
            norm[nk][nat] = (norm[nk][nat] || 0) + 1;
          }
        }
        var langs = (typeof COURSE !== 'undefined' && COURSE.languages) || [];
        for (var i = 0; i < langs.length; i++) {
          if (langs[i].id !== lang) continue;
          var levels = langs[i].levels || [];
          for (var l = 0; l < levels.length; l++) {
            var days = levels[l].days || [];
            for (var d = 0; d < days.length; d++) {
              var prs = days[d].prompts || [];
              for (var p = 0; p < prs.length; p++) {
                var pr = prs[p];
                if (!pr.trans) continue;
                var a = String(pr.ans || '').trim().split(/\s+/);
                var t = String(pr.trans || '').trim().split(/\s+/);
                if (!a.length || a.length !== t.length) continue;
                for (var w = 0; w < a.length; w++) note(t[w], a[w]);
              }
            }
          }
          break;
        }
        var idx = {
          exact: exact, norm: norm,
          best: function (map) {
            var top = '', most = 0;
            for (var k in map) { if (map[k] > most) { most = map[k]; top = k; } }
            return top;
          }
        };
        romanIndexCache[lang] = idx;
        return idx;
      }

      /* The native spelling of one Roman word, or '' when the course has never
         paired it — an empty return draws nothing rather than a guess. */
      function nativeForRoman(word, langOverride) {
        var key = stripIndexWord(word).toLowerCase();
        if (!key) return '';
        var idx = nativeRomanIndex(langOverride);
        if (idx.exact[key]) return idx.best(idx.exact[key]);
        var nk = romanNorm(key);
        if (nk && idx.norm[nk]) return idx.best(idx.norm[nk]);
        return '';
      }

      /* ---------- Native → Roman readings (lesson guides) ----------
         A guide is authored prose: it quotes target words and whole sentences inline, and a
         Nepali lesson note full of Devanagari is unreadable to a learner who has not yet
         learned the script. The reading is never invented — it comes from the course's own
         word-parallel `ans`/`trans` pairs, the same source the tray tiles use. A sentence
         that the course has paired is answered with its whole reading; otherwise a run is
         answered word by word only when **every** word is known. One unknown word means no
         reading for that run (`''`), which is the honest failure mode. */

      var romanNativeCache = {};

      /* Script facts the course teaches but never answers with on their own: the letters, the
         independent vowels and the vowel signs of Devanagari. A guide quotes them while it
         explains a sound ("क + ा = का"), and the word index cannot help because no prompt's
         answer is a bare letter. The readings follow the Sound Lab's own naming and are used
         only when the prompt index has no entry for the word — a drilled word always wins. */
      var NEPALI_SCRIPT_READINGS = {
        'क': 'ka', 'ख': 'kha', 'ग': 'ga', 'घ': 'gha', 'ङ': 'nga',
        'च': 'cha', 'छ': 'chha', 'ज': 'ja', 'झ': 'jha', 'ञ': 'nya',
        'ट': 'ta', 'ठ': 'tha', 'ड': 'da', 'ढ': 'dha', 'ण': 'na',
        'त': 'ta', 'थ': 'tha', 'द': 'da', 'ध': 'dha', 'न': 'na',
        'प': 'pa', 'फ': 'pha', 'ब': 'ba', 'भ': 'bha', 'म': 'ma',
        'य': 'ya', 'र': 'ra', 'ल': 'la', 'व': 'va',
        'श': 'sha', 'ष': 'sha', 'स': 'sa', 'ह': 'ha',
        'क्': 'k', 'ख्': 'kh', 'ग्': 'g', 'च्': 'ch', 'ज्': 'j', 'त्': 't',
        'द्': 'd', 'न्': 'n', 'प्': 'p', 'ब्': 'b', 'म्': 'm', 'र्': 'r', 'ल्': 'l', 'स्': 's',
        'क्ष': 'ksha', 'त्र': 'tra', 'ज्ञ': 'gya',
        'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo',
        'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au',
        'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
        'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
        'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': 'silent',
        /* Devanagari digits appear in lesson titles (e.g. “(०–१०)”) and rules; they are
           script facts like the letters above, so a guide or title can read them aloud. */
        '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
        '५': '5', '६': '6', '७': '7', '८': '8', '९': '9'
      };

      function romanNativeIndex(langOverride) {
        var lang = langOverride || contentLang();
        if (romanNativeCache[lang]) return romanNativeCache[lang];
        var words = {}, phrases = {};
        function bump(map, key, value) {
          if (!key || !value) return;
          var rec = map[key] || (map[key] = {});
          rec[value] = (rec[value] || 0) + 1;
        }
        var langs = (typeof COURSE !== 'undefined' && COURSE.languages) || [];
        for (var i = 0; i < langs.length; i++) {
          if (langs[i].id !== lang) continue;
          var levels = langs[i].levels || [];
          for (var l = 0; l < levels.length; l++) {
            var days = levels[l].days || [];
            for (var d = 0; d < days.length; d++) {
              var prs = days[d].prompts || [];
              for (var p = 0; p < prs.length; p++) {
                var pr = prs[p];
                if (!pr.trans) continue;
                var a = String(pr.ans || '').trim().split(/\s+/);
                var tr = String(pr.trans || '').trim().split(/\s+/);
                if (!a.length || a.length !== tr.length) continue;
                /* Only whole *sentences* go in the phrase map. A single word takes its
                   reading from the word map, which never carries a sentence's `?` or `.`. */
                if (a.length > 1) bump(phrases, cleanTestString(pr.ans), stripReadingPunctuation(pr.trans));
                for (var w = 0; w < a.length; w++) bump(words, stripIndexWord(a[w]), stripIndexWord(tr[w]));
              }
            }
          }
          break;
        }
        var idx = { words: words, phrases: phrases };
        romanNativeCache[lang] = idx;
        return idx;
      }

      function bestReading(rec) {
        if (!rec) return '';
        var top = '', most = 0;
        for (var k in rec) { if (rec[k] > most) { most = rec[k]; top = k; } }
        return top;
      }

      function romanForNative(word, langOverride) {
        var lang = langOverride || contentLang();
        var key = stripIndexWord(word);
        if (!key) return '';
        var idx = romanNativeIndex(lang);
        if (idx.words[key]) return bestReading(idx.words[key]);
        var alt = nfc(key).replace(/[\u200c\u200d]/g, '');
        if (alt !== key && idx.words[alt]) return bestReading(idx.words[alt]);
        if (lang === 'ne' && NEPALI_SCRIPT_READINGS[key]) return NEPALI_SCRIPT_READINGS[key];
        return '';
      }

      /* Loose comparison used only to notice that the author already wrote the reading
         next to the phrase ("आशा छ aashaa chha", "… छ। (GEET-maa SAM-jha-naa CHHA.)"), so a
         second copy is not appended. It is deliberately forgiving: a false positive costs
         nothing (the reading is already there), a false negative costs a duplicate. */
      function squashReading(s) {
        return String(s || '').toLowerCase()
          .replace(/[^a-z0-9\u0900-\u097f]/g, '')
          .replace(/chh/g, 'ch').replace(/aa/g, 'a').replace(/ee/g, 'i')
          .replace(/oo/g, 'u').replace(/sh/g, 's').replace(/w/g, 'v')
          .replace(/([a-z])\1+/g, '$1');
      }

      function stripReadingPunctuation(reading) {
        return String(reading == null ? '' : reading).replace(/[.?!\u0964\u0965]+$/, '').trim();
      }

      /* Has the author already written this reading right here? Compared against the Latin
         text that follows the phrase, so an existing "आशा छ aashaa chha" or
         "… छ। (GEET-maa SAM-jha-naa CHHA.)" is not given a second copy. A one-word reading is
         matched against whole Latin tokens (so `हो home` still gets its reading); a
         multi-word reading is matched as a run from the start of the tail. */
      function readingFollows(text, from, reading) {
        var r = squashReading(reading);
        if (!r) return true;
        /* Only the text up to the next Devanagari letter belongs to this phrase. Without that
           stop, the reading of a *later* word ("का (kaa)") was being taken as the reading of an
           earlier one ("क"), and the earlier letter was left bare. */
        var tail = String(text).slice(from, from + 90);
        var stop = tail.search(/[\u0900-\u097f]/);
        if (stop !== -1) tail = tail.slice(0, stop);
        if (/\s/.test(String(reading).trim())) {
          return squashReading(tail).indexOf(r) === 0;
        }
        var tokens = tail.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 3);
        for (var i = 0; i < tokens.length; i++) {
          if (squashReading(tokens[i]) === r) return true;
        }
        return false;
      }

      /* Split one guide string into plain and roman segments.
         Order of preference, each step only using readings the course itself has paired:
           1. the whole Devanagari run matches a paired sentence → one reading after it;
           2. otherwise every word in the run is annotated in place, separators preserved;
           3. a word the course has never paired gets nothing.
         Returns null when there is nothing to annotate, so callers keep their fast path. */
      function nativeTextSegments(text, langOverride, opt) {
        var s = String(text == null ? '' : text);
        /* `[reading]` is the course's own transliteration convention in an answer cell, and
           a title that already contains parentheses cannot grow a second pair inside it. */
        var readingOpen = (opt && opt.bracket) ? ' [' : ' (', readingClose = (opt && opt.bracket) ? ']' : ')';
        if (!hasNonLatinText(s)) return null;
        function isDev(ch) { return NON_LATIN_SCRIPT.test(ch); }
        /* A run starts on a letter or sign, never on a danda — "।" is punctuation, and
           annotating it would print "( )" after every Nepali sentence. */
        function startsRun(ch) { return /[\u0900-\u0963\u0966-\u097f]/.test(ch); }
        function isSep(ch) {
          return ch === ' ' || ch === '\u00a0' || ch === ',' || ch === ';' || ch === ':' ||
                 ch === '\u0964' || ch === '\u0965' || ch === '(' || ch === ')' || ch === '-' ||
                 ch === '\u2013' || ch === '\u2014' || ch === '"' || ch === '\u201c' ||
                 ch === '\u201d' || ch === "'" || ch === '\u2019';
        }
        var segs = [], plainStart = 0, i = 0, n = s.length;

        function emit(textPart, from, to, reading) {
          if (from > plainStart) segs.push({ t: s.slice(plainStart, from) });
          segs.push({ t: textPart });
          segs.push({ t: readingOpen + reading + readingClose, roman: true });
          plainStart = to;
        }

        while (i < n) {
          if (!startsRun(s[i])) { i++; continue; }
          var start = i, end = i + 1;
          while (end < n) {
            if (isDev(s[end])) { end++; continue; }
            if (isSep(s[end])) {
              var j = end;
              while (j < n && isSep(s[j])) j++;
              if (j < n && isDev(s[j])) { end = j; continue; }
            }
            break;
          }
          var run = s.slice(start, end);
          var phrase = bestReading(romanNativeIndex(langOverride).phrases[cleanTestString(run)]);
          if (phrase && !readingFollows(s, end, phrase)) {
            emit(run, start, end, phrase);
            i = end;
            continue;
          }
          /* Word by word. First collect the words and their readings: when the whole run is
             known and the author already wrote its reading after it ("आशा छ aashaa chha"), the
             run is left exactly as authored rather than annotated word by word. */
          var parts = [], allKnown = true;
          var wStart = start;
          while (wStart < end) {
            var wEnd = wStart;
            while (wEnd < end && !isSep(s[wEnd])) wEnd++;
            var word = s.slice(wStart, wEnd);
            var reading = isDev(word[0] || '') ? romanForNative(word, langOverride) : '';
            if (reading) parts.push({ from: wStart, to: wEnd, word: word, reading: reading });
            else if (isDev(word[0] || '')) allKnown = false;
            wStart = wEnd;
            while (wStart < end && isSep(s[wStart])) wStart++;
          }
          if (allKnown && parts.length && readingFollows(s, end, parts.map(function (x) { return x.reading; }).join(' '))) {
            i = end;
            continue;
          }
          for (var pi = 0; pi < parts.length; pi++) {
            var part = parts[pi];
            var isLastWord = (part.to >= end);
            if (!isLastWord || !readingFollows(s, part.to, part.reading)) {
              emit(part.word, part.from, part.to, part.reading);
            }
          }
          i = end;
        }
        if (!segs.length) return null;
        if (plainStart < n) segs.push({ t: s.slice(plainStart) });
        return segs;
      }

      /* Append a string to a DOM parent, pairing every phrase the course can read. Used by
         the lesson guide *and* by every surface that prints an English prompt: a Nepali prompt
         such as "the vowel अ" is unreadable to an international learner without its reading. */
      function appendRomanText(parent, text, langOverride, opt) {
        var segs = nativeTextSegments(text, langOverride, opt);
        if (!segs) {
          parent.appendChild(document.createTextNode(text == null ? '' : text));
          return parent;
        }
        segs.forEach(function (seg) {
          if (seg.roman) parent.appendChild(el('span', 'roman-inline', seg.t));
          else parent.appendChild(document.createTextNode(seg.t));
        });
        return parent;
      }

      /* The same pairing as a plain string, for surfaces that build HTML (⌘K results). */
      function romanAnnotatedText(text, langOverride, opt) {
        var segs = nativeTextSegments(text, langOverride, opt);
        if (!segs) return String(text == null ? '' : text);
        var out = '';
        for (var i = 0; i < segs.length; i++) out += segs[i].t;
        return out;
      }

      /* Does the current language carry a Romanised tier at all? Asked once of the
         whole course — a language's script does not change from lesson to lesson —
         and remembered, because the answer decides whether every tray tile can be
         labelled (see the distractor filter in `07_distractors.js`). */
      function languageHasRomanTier(langOverride) {
        var lang = langOverride || contentLang();
        if (lang in romanTierCache) return romanTierCache[lang];
        var has = false;
        var langs = (typeof COURSE !== 'undefined' && COURSE.languages) || [];
        for (var i = 0; i < langs.length; i++) {
          if (langs[i].id !== lang) continue;
          var levels = langs[i].levels || [];
          for (var l = 0; l < levels.length && !has; l++) {
            var days = levels[l].days || [];
            for (var d = 0; d < days.length && !has; d++) {
              var prs = days[d].prompts || [];
              for (var p = 0; p < prs.length; p++) {
                if (prs[p].trans) { has = true; break; }
              }
            }
          }
          break;
        }
        romanTierCache[lang] = has;
        return has;
      }

      /* ---------- Interface sound (mute state only) ----------
         Playback lives in 13_sfx.js, which owns the Web Audio graph and redefines
         click/correct/error/bowl as named voices. Nothing here touches an AudioContext.
         Names and voice recipes: 00-Planning/CustomSounds-Plan.md */
      var Sound = (function () {
        var enabled = true;
        function paint() {
          var sb = $('soundBtn');
          if (!sb) return;
          // Only swap the label span (keyed for applyUiLocale) and keep the SVG icon.
          var lbl = sb.querySelector('[data-i18n]');
          if (lbl) { lbl.setAttribute('data-i18n', enabled ? 't_Sound' : 't_Mute'); lbl.textContent = uiT(enabled ? 't_Sound' : 't_Mute'); }
          sb.setAttribute('aria-pressed', enabled ? 'true' : 'false');
        }
        return {
          /* Boot-time adoption of the stored preference: sets the flag and paints the
             toggle but deliberately does NOT persist. `setEnabled` writes through save(),
             and save() also records the current prompt position — at boot that position
             has not been restored from `state.positions` yet, so persisting here reset
             "Continue Where You Left Off" to prompt 1 on every single load.
             `v` is `state.sfxMuted`, so the flag is inverted here — testing `v !== false`
             made every reload start muted for a learner whose preference reads "sound on",
             which then wrote the same `false` back on the next toggle, so the choice never
             stuck. Keep the polarity tied to the key's name. */
          restore: function (v) {
            enabled = (v !== true);
            paint();
            return enabled;
          },
          setEnabled: function (v, silent) {
            enabled = !!v;
            paint();
            try { state.sfxMuted = !enabled; save(); } catch (e) { }
            if (!silent) toast(enabled ? 'Sound FX enabled' : 'Sound FX muted');
            return enabled;
          },
          toggle: function () {
            var v = this.setEnabled(!enabled);
            try { Sfx.play(v ? 'ui_toggle_on' : 'ui_toggle_off'); } catch (e) { }
            return v;
          },
          isEnabled: function () { return enabled; },
          /* Replaced by the real voices once 13_sfx.js loads; silent no-ops until then. */
          click: function () { },
          correct: function () { },
          error: function () { },
          bowl: function () { }
        };
      })();

