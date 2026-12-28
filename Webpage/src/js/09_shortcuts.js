      /* ---------- Lesson Notes, Guide & Insights & Review ---------- */

      /* The merged study surface. One <details> panel holds two sections whose data pipelines
         stay separate: the per-prompt Teacher Insight (built by the drill in 06_player.js and
         adopted here with appendChild, so its Listen-Coach listener survives the move) and the
         lesson-level compiled `d.guide` blocks. No nested accordion is created and no insight is
         re-authored here — hands-free keeps reading `getSpecificGrammarInsight().parts`, which
         this surface never touches. */
      var notesPanelOpen = false;   // remembered across prompt advances
      var notesAutoOpen = false;    // set by the drill on a pattern's first appearance

      function renderGuideBlocks(container, d) {
        var blocks = d.guide || [];
        if (!blocks.length) return false;
        var guide = el('div', 'source-guide');
        var currentList = null;
        blocks.forEach(function (block) {
          if (block.type === 'list') {
            if (!currentList) { currentList = el('ul'); guide.appendChild(currentList); }
            appendRomanText(currentList.appendChild(el('li')), block.text);
            return;
          }
          currentList = null;
          if (block.type === 'heading') {
            appendRomanText(guide.appendChild(el('h3')), block.text);
          } else if (block.type === 'callout') {
            appendRomanText(guide.appendChild(el('p', 'guide-callout')), block.text);
          } else if (block.type === 'paragraph') {
            appendRomanText(guide.appendChild(el('p')), block.text);
          } else if (block.type === 'table') {
            var wrap = el('div', 'table-wrap');
            var headers = block.headers || [];
            var rows = block.rows || [];

            /* Determine which columns hold target-language forms rather than English labels or
               phonetic pronunciation guides, so "Quiz Table" can mask them for tap-to-reveal
               self-testing and tap-to-listen audio (Engaging-Learning-Journey §7.3). */
            var targetColMask = headers.map(function (h, cIdx) {
              var hl = String(h || '').toLowerCase();
              if (/^(person|who|rung|english|meaning|pronunciation|aloud|what it|its job|built from|source|where adapted|use it with|type|tense|move|door|distance|machine|family|owner|level|job)$/.test(hl.trim())) {
                return false;
              }
              if (hl.indexOf('pronunciation') !== -1 || hl.indexOf('aloud') !== -1 || hl.indexOf('meaning') !== -1 || hl.indexOf('what it') !== -1 || hl.indexOf('built from') !== -1) {
                return false;
              }
              return cIdx > 0 || rows.some(function (r) { return hasNonLatinText(r[cIdx] || ''); });
            });
            if (!targetColMask.some(Boolean) && headers.length > 1) {
              targetColMask[1] = true;
            }

            var bar = el('div', 'guide-table-bar');
            var hintSpan = el('span', 'guide-table-hint');
            hintSpan.innerHTML = ICONS.svg('sound_on') + ' ' + uiT('ux_TapAnyTargetCell');
            var quizBtn = el('button', 'guide-table-quiz-btn');
            quizBtn.type = 'button';
            quizBtn.setAttribute('aria-pressed', 'false');
            quizBtn.innerHTML = ICONS.svg('eye_off') + ' ' + uiT('ux_QuizTable');
            quizBtn.title = uiT('ux_HideTargetLanguageCells');
            bar.appendChild(hintSpan);
            bar.appendChild(quizBtn);
            wrap.appendChild(bar);

            var table = el('table', 'source-table');
            var thead = el('thead'); var hr = el('tr');
            headers.forEach(function (h) { appendRomanText(hr.appendChild(el('th')), h); });
            thead.appendChild(hr); table.appendChild(thead);
            var tbody = el('tbody');
            var targetCells = [];
            rows.forEach(function (row) {
              var tr = el('tr');
              row.forEach(function (cell, cIdx) {
                var td = tr.appendChild(el('td'));
                appendRomanText(td, cell);
                var rawCell = String(cell || '').replace(/[`*]/g, '').trim();
                var speakable = rawCell.replace(/\s*\(.*?\)\s*/g, ' ').replace(/\s*\[.*?\]\s*/g, ' ').trim();
                if (targetColMask[cIdx] && speakable && speakable !== '—' && speakable !== '-') {
                  td.classList.add('guide-cell-target');
                  td.tabIndex = 0;
                  td.setAttribute('role', 'button');
                  td.title = 'Tap to listen: ' + speakable;
                  td.addEventListener('click', function () {
                    var wasCloze = td.classList.contains('cloze-hidden');
                    if (wasCloze) {
                      td.classList.remove('cloze-hidden');
                      td.classList.add('cloze-revealed');
                      Sfx.play('drill_reveal');
                    } else {
                      Sfx.play('ui_tap_secondary');
                    }
                    if (! /^-[a-zäöõü]+$/i.test(speakable)) {
                      TTS.speak(speakable, targetLang());
                    }
                  });
                  td.addEventListener('keydown', function (ev) {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault();
                      td.click();
                    }
                  });
                  targetCells.push(td);
                }
              });
              tbody.appendChild(tr);
            });
            table.appendChild(tbody);
            wrap.appendChild(table);

            var quizActive = false;
            quizBtn.addEventListener('click', function () {
              quizActive = !quizActive;
              Sfx.play(quizActive ? 'ui_toggle_on' : 'ui_toggle_off');
              quizBtn.classList.toggle('active', quizActive);
              quizBtn.setAttribute('aria-pressed', quizActive ? 'true' : 'false');
              quizBtn.innerHTML = ICONS.svg(quizActive ? 'eye' : 'eye_off') + ' ' + uiT(quizActive ? 'ux_ShowAll' : 'ux_QuizTable');
              targetCells.forEach(function (td) {
                td.classList.toggle('cloze-hidden', quizActive);
                td.classList.remove('cloze-revealed');
              });
            });

            guide.appendChild(wrap);
          }
        });

        container.appendChild(guide);
        return true;
      }

      /* opts: { open: boolean|null, guideOnly: boolean }
         `open === null` (the default) means "use the remembered state, or auto-open"; an explicit
         boolean is a forcing branch (prompt-less intro / day-complete cards) and never writes the
         memory, so visiting a guide-only card cannot leave the drill panel open. */
      function renderLessonNotesPanel(card, d, opts) {
        opts = opts || {};
        var guideOnly = !!opts.guideOnly;
        var insightBox = (!guideOnly && card.querySelector) ? card.querySelector('#promptInsightBox') : null;
        var hasGuide = (d.guide || []).length > 0;
        if (!insightBox && !hasGuide) return;

        var defaultOpen = notesPanelOpen;
        if (opts.open == null && notesAutoOpen) { defaultOpen = true; notesAutoOpen = false; }
        var isOpen = (opts.open != null) ? !!opts.open : defaultOpen;

        var details = el('details', 'notes-panel');
        details.id = 'lessonNotesPanel';
        details.open = isOpen;

        var summary = el('summary', 'notes-summary');
        var stitle = el('span', 'notes-summary-title');
        stitle.innerHTML = ICONS.svg('book') + ' ' + escapeHTML(uiT('lessonNotesTitle'));
        summary.appendChild(stitle);
        var sside = el('span', 'notes-summary-side');
        var badgeText = (insightBox && hasGuide) ? (uiT('thisSentence') + ' · ' + uiT('thisLesson'))
          : (insightBox ? uiT('thisSentence') : uiT('lessonGuide'));
        sside.appendChild(el('span', 'notes-summary-badge', badgeText));
        summary.appendChild(sside);
        details.appendChild(summary);

        var content = el('div', 'notes-content');

        if (insightBox) {
          var insightSection = el('div', 'notes-section notes-section-insight');
          insightSection.appendChild(insightBox);
          content.appendChild(insightSection);
        }

        if (hasGuide) {
          if (insightBox) content.appendChild(el('div', 'notes-divider'));
          var guideSection = el('div', 'notes-section notes-section-guide');
          var glabel = el('div', 'notes-section-label');
          glabel.innerHTML = ICONS.svg('book') + ' ' + escapeHTML(uiT('lessonGuideScenario'));
          guideSection.appendChild(glabel);
          renderGuideBlocks(guideSection, d);
          content.appendChild(guideSection);
        }

        details.appendChild(content);
        card.appendChild(details);

        /* A programmatic `open` fires `toggle` too; the first event is the render itself and must
           not speak, so only a learner's own tap reaches the sound engine. Seeded from the state
           we are rendering, so a panel rendered closed still speaks on its first real tap. */
        var skipNextToggle = isOpen;
        details.addEventListener('toggle', function () {
          if (opts.open == null) notesPanelOpen = details.open;
          if (skipNextToggle) { skipNextToggle = false; return; }
          try { Sfx.play(details.open ? 'ui_open_panel' : 'ui_close_panel'); } catch (err) {}
        });
      }

      /* Kept for the prompt-less branches (intro and day-complete cards): guide only, opened. */
      function renderLessonGuide(card, d, isOpen) {
        renderLessonNotesPanel(card, d, { open: !!isOpen, guideOnly: true });
      }

      function renderLessonReview(card, d) {
        var headRow = el('div', 'review-head-row');
        var headText = el('div');
        headText.appendChild(el('div', 'section-label', uiT('ux_CalmReview')));
        headText.appendChild(el('h3', null, uiT('ux_TranslateAloudBeforeReading')));
        headRow.appendChild(headText);

        var list = el('div', 'review-list');
        var itemNodes = [];

        if (d.prompts && d.prompts.length > 1) {
          var scenePlaying = false;
          var roleplayMuteB = false;
          var roleplayTimer = null;
          var sceneControls = el('div', 'review-scene-controls');

          var muteBBtn = el('button', 'pill pill-sm review-roleplay-btn');
          muteBBtn.type = 'button';
          muteBBtn.setAttribute('aria-pressed', 'false');
          muteBBtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('ux_RoleplaySpeakPartB');
          muteBBtn.title = uiT('ux_MuteSpeakerBDuring');
          muteBBtn.addEventListener('click', function () {
            roleplayMuteB = !roleplayMuteB;
            Sfx.play(roleplayMuteB ? 'ui_toggle_on' : 'ui_toggle_off');
            muteBBtn.classList.toggle('active', roleplayMuteB);
            muteBBtn.setAttribute('aria-pressed', roleplayMuteB ? 'true' : 'false');
            muteBBtn.innerHTML = ICONS.svg('spoken') + (roleplayMuteB ? ' Roleplay: Part B Muted (Your Turn)' : ' Roleplay: Speak Part B');
          });
          sceneControls.appendChild(muteBBtn);

          var playSceneBtn = el('button', 'nav-btn primary review-scene-btn');
          playSceneBtn.type = 'button';
          playSceneBtn.innerHTML = ICONS.svg('play') + ' ' + uiT('ux_PlayFullDialogueScene');
          playSceneBtn.title = uiT('ux_PlayAllPromptsIn');

          function stopScenePlayback() {
            scenePlaying = false;
            if (roleplayTimer) { clearTimeout(roleplayTimer); roleplayTimer = null; }
            TTS.stop();
            playSceneBtn.innerHTML = ICONS.svg('play') + ' ' + uiT('ux_PlayFullDialogueScene');
            itemNodes.forEach(function (n) {
              n.classList.remove('playing');
              n.classList.remove('roleplay-your-turn');
            });
          }

          playSceneBtn.addEventListener('click', function () {
            if (scenePlaying) {
              Sfx.play('ui_toggle_off');
              stopScenePlayback();
              return;
            }
            scenePlaying = true;
            Sfx.play('ui_toggle_on');
            playSceneBtn.innerHTML = ICONS.svg('stop') + ' ' + uiT('ux_StopScene');

            function runTurn(turnIdx) {
              if (!scenePlaying || turnIdx >= d.prompts.length) {
                stopScenePlayback();
                return;
              }
              itemNodes.forEach(function (n, ni) {
                n.classList.toggle('playing', ni === turnIdx);
                n.classList.toggle('roleplay-your-turn', roleplayMuteB && (turnIdx % 2 === 1) && ni === turnIdx);
              });
              var pr = d.prompts[turnIdx];
              if (roleplayMuteB && (turnIdx % 2 === 1)) {
                Sfx.play('drill_your_turn');
                var waitSec = (typeof calculateDynamicPause === 'function') ? calculateDynamicPause(pr.en, 3.2) : 3.5;
                roleplayTimer = setTimeout(function () {
                  runTurn(turnIdx + 1);
                }, waitSec * 1000);
              } else {
                TTS.speak({
                  text: pr.ans,
                  lang: targetLang(),
                  rate: state.speechRate || 0.95,
                  voiceIndex: turnIdx % 2
                }, targetLang(), state.speechRate || 0.95, function () {
                  if (!scenePlaying) return;
                  roleplayTimer = setTimeout(function () {
                    runTurn(turnIdx + 1);
                  }, 320);
                });
              }
            }
            runTurn(0);
          });
          sceneControls.appendChild(playSceneBtn);
          headRow.appendChild(sceneControls);
        }
        card.appendChild(headRow);

        d.prompts.forEach(function (p, pIdx) {
          var item = el('div', 'review-item');
          item.tabIndex = 0;
          item.setAttribute('role', 'button');
          item.title = uiT('ux_TapToListen');
          var reviewEn = appendRomanText(el('div', 'review-en'), p.en);
          reviewEn.appendChild(document.createTextNode(' →'));
          item.appendChild(reviewEn);
          item.appendChild(el('div', 'review-answer', p.ans));
          var reading = promptTranslit(p);
          if (reading) item.appendChild(el('div', 'translit review-roman', reading));
          if (p.pron) item.appendChild(el('div', 'review-pron', p.pron));
          item.addEventListener('click', function () {
            Sfx.play('ui_tap_secondary');
            if (typeof speakPromptAnswer === 'function') speakPromptAnswer(p, pIdx);
            else TTS.speak(p.ans, targetLang());
          });
          itemNodes.push(item);
          list.appendChild(item);
        });
        card.appendChild(list);
        if (d.prompts.length) {
          var frame = el('div', 'lesson-focus');
          frame.appendChild(el('div', 'eyebrow', uiT('ux_TodaySReusableFrame')));
          frame.appendChild(el('strong', null, d.prompts[0].ans));
          var frameReading = promptTranslit(d.prompts[0]);
          if (frameReading) frame.appendChild(el('div', 'translit', frameReading));
          frame.appendChild(el('p', null, uiT('ux_TheGoalIsTo')));
          card.appendChild(frame);
        }
      }

      /* ---------- Global Course Search (Cmd+K) ----------
         The index is built lazily, once per page load, straight from the
         embedded COURSE data — nothing is persisted, so a rebuild/re-deploy
         re-indexes the new content automatically.

         Scope, across **every** language (not just the selected one):
           level    → level name + description
           stage    → the module (stage) name, jumping to its first lesson
           lesson   → lesson title, stage name, key-pattern chips **and** the
                      lesson notes / scenario-guide prose
           prompt   → English, target answer and pronunciation guide
         Insights are generated at render time by 05_coach.js from a grammar
         rule table rather than stored per prompt, so they are reached through
         their prompt and the guide prose that names the same grammar.        */
      var searchIndex = null;
      var SEARCH_RENDER_CAP = 25;
      var SEARCH_KIND_LABEL = { level: 'Level', stage: 'Stage', lesson: 'Lesson', prompt: 'Prompt' };

      function guideText(blocks) {
        var parts = [];
        (blocks || []).forEach(function (b) {
          if (b.text) parts.push(b.text);
          if (b.headers) parts.push(b.headers.join(' '));
          if (b.rows) b.rows.forEach(function (r) { parts.push(r.join(' ')); });
        });
        return parts.join(' ');
      }

      function matchSnippet(text, q) {
        if (!text) return '';
        var i = text.toLowerCase().indexOf(q);
        if (i === -1) return text.length > 120 ? (text.slice(0, 120) + '…') : text;
        var start = Math.max(0, i - 40);
        var end = Math.min(text.length, i + q.length + 80);
        return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
      }

      function escapeHTML(str) {
        if (!str) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      function highlightMatch(text, query) {
        if (!text) return '';
        if (!query || !query.trim()) return escapeHTML(text);
        var q = query.trim();
        var escaped = escapeHTML(text);
        var reg = new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
        return escaped.replace(reg, '<mark class="search-mark">$1</mark>');
      }

      var RECENT_SEARCHES_KEY = 'TB_RECENT_SEARCHES';
      function getRecentSearches() {
        try {
          var raw = localStorage.getItem(RECENT_SEARCHES_KEY);
          return raw ? JSON.parse(raw) : [];
        } catch (e) { return []; }
      }
      function addRecentSearch(query) {
        if (!query || query.trim().length < 2) return;
        var q = query.trim();
        var list = getRecentSearches().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
        list.unshift(q);
        if (list.length > 5) list = list.slice(0, 5);
        try { localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(list)); } catch (e) { }
      }

      function clearRecentSearches() {
        try { localStorage.removeItem(RECENT_SEARCHES_KEY); } catch (e) { }
      }

      function buildSearchIndex() {
        if (searchIndex) return searchIndex;
        var idx = [];
        COURSE.languages.forEach(function (l) {
          var langMeta = l.flag + ' ' + langName(l.id);
          var route = journeyRoute(l.id);
          if (route) idx.push({ kind: 'route', meta: langMeta, langId: l.id, title: route.title,
            sub: route.description, hay: (l.name + ' ' + langName(l.id) + ' ' + route.title + ' ' + route.description + ' hands-free playlist').toLowerCase() });
          l.levels.forEach(function (lv) {
            var levelMeta = l.flag + ' ' + langName(l.id) + ' · ' + lv.name;
            idx.push({
              kind: 'level', meta: langMeta, langId: l.id, levelId: lv.id, dayIdx: 0, pIdx: 0,
              title: lv.name, sub: lv.desc || '',
              hay: (l.name + ' ' + langName(l.id) + ' ' + l.title + ' ' + lv.name + ' ' + (lv.desc || '')).toLowerCase()
            });
            var stageFirstDay = {};
            lv.days.forEach(function (d, dayIdx) {
              if (!Object.prototype.hasOwnProperty.call(stageFirstDay, d.module)) stageFirstDay[d.module] = dayIdx;
              var body = guideText(d.guide);
              idx.push({
                kind: 'lesson', meta: levelMeta, langId: l.id, levelId: lv.id, dayIdx: dayIdx, pIdx: 0,
                title: d.title, sub: d.module, bodyText: body,
                hay: (d.title + ' ' + d.module + ' ' + (d.chips || []).join(' ')).toLowerCase(),
                body: body.toLowerCase()
              });
              d.prompts.forEach(function (p, pIdx) {
                idx.push({
                  kind: 'prompt', meta: levelMeta + ' · ' + d.title,
                  langId: l.id, levelId: lv.id, dayIdx: dayIdx, pIdx: pIdx,
                  en: p.en, ans: p.ans, trans: p.trans || '', pron: p.pron,
                  hay: (p.en + ' ' + p.ans + ' ' + (p.trans || '') + ' ' + (p.pron || '')).toLowerCase()
                });
              });
            });
            Object.keys(stageFirstDay).forEach(function (mod) {
              idx.push({
                kind: 'stage', meta: levelMeta, langId: l.id, levelId: lv.id, dayIdx: stageFirstDay[mod], pIdx: 0,
                title: mod, sub: 'Tests at the end of this stage',
                hay: mod.toLowerCase()
              });
            });
          });
        });
        searchIndex = idx;
        return searchIndex;
      }

      var searchCourseScope = '';
      function openSearch() {
        closeSidebar();
        var modal = $('searchModal');
        Sfx.play('ui_open_panel');
        modal.classList.remove('hidden');
        var input = $('courseSearchInput');
        input.value = '';
        searchCourseScope = state.lang || '';
        var scope = $('searchScopeControls');
        if (!scope) { scope = el('div', 'journey-search-scope'); scope.id = 'searchScopeControls'; input.parentNode.appendChild(scope); }
        scope.innerHTML = '';
        [[state.lang || '', state.lang ? langName() : 'All languages'], ['', 'All languages']].forEach(function (pair, i) {
          if (i && !state.lang) return;
          var btn = journeyButton(scope, pair[1], 'search', function () {
            searchCourseScope = pair[0];
            Array.prototype.forEach.call(scope.children, function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
            runSearch(input.value);
          });
          btn.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        });
        input.focus();
        runSearch('');
      }

      function closeSearch() {
        Sfx.play('ui_close_panel');
        $('searchModal').classList.add('hidden');
      }

      function runSearch(query) {
        var resultsEl = $('searchResults');
        resultsEl.innerHTML = '';
        var q = query.toLowerCase().trim();
        if (!q) {
          var recents = getRecentSearches();
          if (recents.length > 0) {
            var recWrap = el('div', 'recent-searches-wrap');
            recWrap.appendChild(el('span', 'recent-label', uiT('ux_Recent')));
            recents.forEach(function (rq) {
              var chip = el('button', 'pill pill-sm recent-chip', rq);
              chip.type = 'button';
              chip.addEventListener('click', function () {
                Sfx.play('ui_tap_primary');
                var input = $('courseSearchInput');
                if (input) { input.value = rq; runSearch(rq); }
              });
              recWrap.appendChild(chip);
            });
            /* Recents are stored in localStorage and are the only search state the app
               keeps, so this is the one control that forgets them. It re-renders the
               empty-query view, which is what removes the row it lives in. */
            var clearRecents = el('button', 'pill pill-sm recent-clear');
            clearRecents.type = 'button';
            clearRecents.title = uiT('ux_ForgetTheRecentSearches');
            clearRecents.innerHTML = ICONS.svg('trash') + ' ' + uiT('ux_ClearRecent');
            clearRecents.addEventListener('click', function () {
              Sfx.play('ui_tap_secondary');
              clearRecentSearches();
              runSearch('');
            });
            recWrap.appendChild(clearRecents);
            resultsEl.appendChild(recWrap);
          }
          resultsEl.appendChild(el('div', null, uiT('ux_SearchEveryLevelStage')));
          return;
        }
        var idx = buildSearchIndex();
        var matches = [];
        for (var i = 0; i < idx.length; i++) {
          var m = idx[i];
          if (searchCourseScope && m.langId !== searchCourseScope) continue;
          var pos = (m.hay || '').indexOf(q);
          var inBody = false;
          if (pos === -1 && m.body) {
            pos = m.body.indexOf(q);
            inBody = pos !== -1;
          }
          if (pos === -1) continue;
          var hay = inBody ? m.body : m.hay;
          var before = pos === 0 ? '' : hay.charAt(pos - 1);
          /* Rank: the hit's own name first, then lesson notes/stage context,
             then prompt/other content; whole-word matches win inside a tier. */
          var inTitle = !!m.title && m.title.toLowerCase().indexOf(q) !== -1;
          var tier = inTitle ? 0 : (inBody ? 1 : 2);
          m._inBody = inBody;
          m._rank = tier * 2 + (before && /[a-z0-9äöüõåéè]/i.test(before) ? 1 : 0);
          matches.push(m);
        }
        if (!matches.length) {
          resultsEl.appendChild(el('div', null, searchCourseScope ? 'No matches in this course. Try All languages to widen your search.' : 'No matches in any language, level, stage, lesson, notes or prompt.'));
          return;
        }
        matches.sort(function (a, b) { return a._rank - b._rank; });
        var shown = matches.slice(0, SEARCH_RENDER_CAP);
        if (matches.length > shown.length) {
          resultsEl.appendChild(el('div', 'search-count',
            'Showing ' + shown.length + ' of ' + matches.length + ' matches — keep typing to narrow the list.'));
        }

        shown.forEach(function (m) {
          var hit = el('button', 'search-hit');
          hit.type = 'button';
          var head = el('div', 'meta');
          head.appendChild(el('span', 'search-kind', (m.kind === 'route' ? 'Playlist' : SEARCH_KIND_LABEL[m.kind])));
          head.appendChild(document.createTextNode(m.meta));
          hit.appendChild(head);
          if (m.kind === 'prompt') {
            var enDiv = el('div', 'en');
            enDiv.innerHTML = highlightMatch(romanAnnotatedText(m.en), q) + ' →';
            hit.appendChild(enDiv);
            var ansDiv = el('div', 'ans');
            ansDiv.innerHTML = highlightMatch(m.ans, q);
            hit.appendChild(ansDiv);
            /* Non-Roman answers carry their reading here too (§2.15). */
            var readingText = translitOf(m.ans, m.trans);
            if (readingText) {
              var transDiv = el('div', 'ans-roman');
              transDiv.innerHTML = highlightMatch(readingText, q);
              hit.appendChild(transDiv);
            }
            if (m.pron) {
              var pronDiv = el('div', 'pron');
              pronDiv.innerHTML = highlightMatch(m.pron, q);
              hit.appendChild(pronDiv);
            }
          } else {
            var titleDiv = el('div', 'en');
            titleDiv.innerHTML = highlightMatch(m.title, q);
            hit.appendChild(titleDiv);
            var detail = (m.kind === 'lesson' && m._inBody) ? matchSnippet(m.bodyText, q) : (m.sub || '');
            if (detail) {
              /* The snippet is a window into the lesson's guide prose, which quotes the target
                 script; a bare Devanagari fragment there is as unreadable as one on a prompt
                 (§2.15). Annotate the extracted window from the entry's own language so a
                 learner sees "sign (मात्रा [maatraa])" instead of script alone; a word the
                 course has never paired stays bare. */
              var snipDiv = el('div', 'search-snippet');
              snipDiv.innerHTML = highlightMatch(romanAnnotatedText(detail, m.langId, { bracket: true }), q);
              hit.appendChild(snipDiv);
            }
          }
          hit.addEventListener('click', function () { jumpToSearchHit(m); });
          resultsEl.appendChild(hit);
        });
      }

      /* Jump target for a hit. Clears Polish-review filtering (a hit index is a
         position in the full prompt list) and the drill state, per AGENTS.md. */
      function jumpToSearchHit(m) {
        var input = $('courseSearchInput');
        if (input && input.value) addRecentSearch(input.value);
        if (autoPlay.active) stopAutoPlay('search');
        leaveJourney();
        if (m.kind === 'route') { closeSearch(); openJourneyRoute(m.langId); return; }
        state.lang = m.langId;
        state.level = m.levelId;
        state.day = m.dayIdx;
        state.filterHesitated = false;
        P = { i: m.pIdx || 0, s: 0 };
        /* A hit that matched the lesson notes / scenario guide (not a prompt) is invisible while
           the merged panel is collapsed, so open it for the landing render. */
        if (m._inBody && (m.kind === 'lesson' || m.kind === 'stage')) notesAutoOpen = true;
        resetDrillState();
        save();
        closeSearch();
        closeSidebar();
        requestScrollReset();
        showApp();
      }

      $('searchBtn').addEventListener('click', openSearch);
      $('searchCloseBtn').addEventListener('click', closeSearch);
      $('courseSearchInput').addEventListener('input', function (e) { keySfx(); runSearch(e.target.value); });
      $('sideDrawerCloseBtn').addEventListener('click', closeSidebar);
      $('sidebarBackdrop').addEventListener('click', closeSidebar);

      /* ---------- Settings Hub: Audio & Voice panel renderer ----------
         Populates the voice pickers from the live TTS engine and state.
         Called every time the Audio & Voice tab is opened. */
      function renderSettingsAudioTab() {
        var langCode = contentLang();
        var langLabel = langName(langCode);
        var neuralVoices = TTS.getNeuralVoices(langCode);
        var defaultVoice = neuralVoices.length ? neuralVoices[0].name.replace(/\s*★.*$/, '') : langLabel;

        // Update labels and advice based on active language
        var labelEl = $('targetVoiceLabel');
        if (labelEl) labelEl.textContent = uiT('set_targetVoice', { lang: langLabel });

        var tipsBox = $('voiceTipsText');
        if (tipsBox) {
          var offlineNote = TTS.getVoices(langCode).length
            ? uiT('set_offlineFallback')
            : uiT('set_noOfflineVoice', { lang: langLabel });
          tipsBox.innerHTML = uiT('set_voiceTip', { voice: defaultVoice, lang: langLabel }) + ' ' + offlineNote;
        }

        var fiSel = $('fiVoiceSelect');
        fiSel.innerHTML = '';
        var targetVoices = TTS.getVoices(langCode);
        var bestVoice = TTS.getBestVoice(langCode);
        var savedVoice = state.selectedVoices && state.selectedVoices[langCode];
        var neuralList = TTS.getNeuralVoices(langCode);

        // Add Microsoft Online Neural Voices first as Default
        var optGroupNeural = document.createElement('optgroup');
        optGroupNeural.label = uiT('set_neuralGroup');
        neuralList.forEach(function (nv, nvIdx) {
          var opt = el('option', null, nv.name);
          opt.value = nv.id;
          /* A saved choice wins; otherwise the list's own first entry is the default, so a
             language added later is never left with no voice selected. */
          opt.selected = savedVoice ? (nv.id === savedVoice || nv.name === savedVoice) : (nvIdx === 0);
          optGroupNeural.appendChild(opt);
        });
        fiSel.appendChild(optGroupNeural);

        var optGroupNative = document.createElement('optgroup');
        optGroupNative.label = uiT('set_nativeGroup');
        /* The change handler reads this marker, never the (localised) label text. */
        optGroupNative.setAttribute('data-native', '1');

        if (targetVoices.length === 0) {
          var optNone = el('option', null, uiT('set_noNativeVoice', { lang: langLabel }));
          optNone.setAttribute('data-none', '1');
          optGroupNative.appendChild(optNone);
        } else {
          /* Fairest first, by the language's own hints (`TTS.rankDeviceVoice`), then
             alphabetically — no language is named here. */
          targetVoices.sort(function (a, b) {
            var aRank = TTS.rankDeviceVoice(langCode, a.name);
            var bRank = TTS.rankDeviceVoice(langCode, b.name);
            if (aRank !== bRank) return bRank - aRank;
            return a.name.localeCompare(b.name);
          });

          targetVoices.forEach(function (v) {
            var rank = TTS.rankDeviceVoice(langCode, v.name);
            var badge = rank === 2 ? ' ★ ' + uiT('set_badgeDefault') : (rank === 1 ? ' ★ ' + uiT('set_badgeNatural') : ''); /* <option> holds text only */
            var label = v.name + badge + ' [' + v.lang + ']';
            var opt = el('option', null, label);
            opt.value = v.name;
            if (savedVoice === v.name) {
              opt.selected = true;
            }
            optGroupNative.appendChild(opt);
          });
        }
        fiSel.appendChild(optGroupNative);

        $('fiVoiceStatus').innerHTML = '<span style="color:var(--accent);">' + ICONS.svg('bolt') + ' ' + uiT('set_defaultVoiceStatus') + '</span>';
        /* If this deployment has no speech credential, say so rather than promising a voice it
           cannot deliver — the fallback still works, but the learner should know why it changed. */
        if (typeof TTS !== 'undefined' && TTS.probeOnline) {
          TTS.probeOnline(function (available) {
            var el = $('fiVoiceStatus');
            if (!el || available) return;
            el.innerHTML = '<span style="color:var(--muted);">' + ICONS.svg('info') + ' ' + uiT('set_deviceOnlyStatus') + '</span>';
          });
        }

        var enSel = $('enVoiceSelect');
        enSel.innerHTML = '';
        var cueLang = sourceLang();
        var cueLabel = langName(cueLang);
        var enLabelEl = document.querySelector('label[for="enVoiceSelect"]');
        if (enLabelEl) enLabelEl.textContent = uiT('set_cueVoice', { lang: cueLabel });
        var enVoices = TTS.getVoices(cueLang);
        var bestEn = TTS.getBestVoice(cueLang);
        var savedEn = state.selectedVoices && state.selectedVoices[cueLang];
        var neuralEnList = TTS.getNeuralVoices(cueLang);

        // Microsoft Online Neural Voices first for Teacher Coach & Cue Language
        var enGroupNeural = document.createElement('optgroup');
        enGroupNeural.label = uiT('set_neuralGroup');
        neuralEnList.forEach(function (nv, nvIdx) {
          var opt = el('option', null, nv.name);
          opt.value = nv.id;
          if (savedEn ? (nv.id === savedEn || nv.name === savedEn) : (nvIdx === 0)) {
            opt.selected = true;
          }
          enGroupNeural.appendChild(opt);
        });
        enSel.appendChild(enGroupNeural);

        var enGroupNative = document.createElement('optgroup');
        enGroupNative.label = uiT('set_nativeGroup');

        enVoices.sort(function (a, b) {
          var aRank = TTS.rankDeviceVoice(cueLang, a.name);
          var bRank = TTS.rankDeviceVoice(cueLang, b.name);
          if (aRank !== bRank) return bRank - aRank;
          return a.name.localeCompare(b.name);
        });

        enVoices.forEach(function (v) {
          var rank = TTS.rankDeviceVoice(cueLang, v.name);
          var badge = rank === 2 ? ' ★ ' + uiT('set_badgeDefault') : (rank === 1 ? ' ★ ' + uiT('set_badgeRecommended') : '');
          var label = v.name + badge + ' [' + v.lang + ']';
          var opt = el('option', null, label);
          opt.value = v.name;
          if (savedEn === v.name) {
            opt.selected = true;
          }
          enGroupNative.appendChild(opt);
        });
        enSel.appendChild(enGroupNative);

        $('speechRateRange').value = state.speechRate || 0.95;
        $('speechRateDisplay').textContent = (state.speechRate || 0.95).toFixed(2) + 'x';
        paintVolumeSlider('voiceVolumeRange', 'voiceVolumeDisplay', state.voiceVolume);
        paintVolumeSlider('sfxVolumeRange', 'sfxVolumeDisplay', state.sfxVolume);
        var curPause = state.autoPlaySec || 3.5;
        if ($('autoPlaySpeedRange')) {
          $('autoPlaySpeedRange').value = curPause;
          $('autoPlaySpeedDisplay').textContent = curPause.toFixed(1) + 's';
        }
        paintThinkTime();
        if ($('spokenCoachCheck')) {
          $('spokenCoachCheck').checked = (state.spokenCoach !== false);
        }
        if ($('hapticsCheck')) {
          var hapticsOk = hapticsSupported();
          $('hapticsCheck').checked = hapticsOk && state.haptics !== false;
          $('hapticsCheck').disabled = !hapticsOk;
          $('hapticsCheck').style.cursor = hapticsOk ? 'pointer' : 'not-allowed';
          $('hapticsCheck').style.opacity = hapticsOk ? '1' : '.45';
          if ($('hapticsHint')) {
            $('hapticsHint').textContent = hapticsOk
              ? uiT('set_hapticsOk')
              : uiT('set_hapticsNo');
          }
        }
      }

      /* Kept for existing callers (V key, player "Voice" chip) */
      function openVoiceModal() {
        openSettings('audio');
      }

      function closeVoiceModal() {
        closeSettings();
      }

      $('fiVoiceSelect').addEventListener('change', function () {
        var langCode = contentLang();
        state.selectedVoices[langCode] = this.value;
        /* Choosing from "Device Native Voices" is the app's "never route through the online
           neural voice" choice (02_audio.js routes on `state.preferNativeVoice`); choosing a
           specific Microsoft Neural voice clears it again. The placeholder row a device with
           no native voice shows ("No native ... detected") is not a choice — it must not turn
           the preference on, or every utterance would be forced to a voice that does not
           exist. */
        var chosen = (this.selectedOptions && this.selectedOptions[0]) || null;
        var group = !!(chosen && chosen.parentNode && chosen.parentNode.tagName === 'OPTGROUP');
        if (group) {
          state.preferNativeVoice = chosen.parentNode.getAttribute('data-native') === '1' &&
            chosen.getAttribute('data-none') !== '1';
          save();
        }
        toast(uiT('set_savedVoice', { lang: langName(langCode), voice: this.value }));
      });
      $('enVoiceSelect').addEventListener('change', function () {
        var cueLang = sourceLang();
        state.selectedVoices[cueLang] = this.value;
        save();
        toast(uiT('set_savedVoice', { lang: langName(cueLang), voice: this.value }));
      });
      /* The voice demo: one greeting word in the language's own voice (`TTS.greeting()`, which is
         where a new language registers its word). Short on purpose — a sentence talked over
         whatever the learner touched next, and it is the *voice* being auditioned, not the lesson. */
      /* A window, not a boolean: the facade's end callback can fire before the voice actually
         stops (the native path runs several safety timers), so a "still playing" flag went false
         while the sample was audible and the close below did nothing. The window covers the whole
         one-word sample plus slack, and `onEnd` closes it early when it is accurate. */
      var VOICE_SAMPLE_WINDOW_MS = 1500;
      var voiceSampleUntil = 0;

      function speakVoiceSample(langCode) {
        var lang = langCode || contentLang();
        voiceSampleUntil = Date.now() + VOICE_SAMPLE_WINDOW_MS;
        TTS.speak(TTS.greeting(lang), lang, null, function () { voiceSampleUntil = 0; });
      }

      /* Leaving the sheet, switching tabs or reaching for the other slider ends the demo. Only a
         sample started here — and only inside its window — is stopped, so closing Settings can
         never cut off a lesson prompt that happens to be speaking. */
      function stopVoiceSample() {
        if (!voiceSampleUntil || Date.now() > voiceSampleUntil) return;
        voiceSampleUntil = 0;
        TTS.stop();
      }

      $('testFiVoiceBtn').addEventListener('click', function () { Sfx.play('ui_tap_primary'); speakVoiceSample(targetLang()); });
      $('testEnVoiceBtn').addEventListener('click', function () { Sfx.play('ui_tap_primary'); speakVoiceSample(sourceLang()); });
      $('speechRateRange').addEventListener('input', function (e) {
        state.speechRate = parseFloat(e.target.value);
        $('speechRateDisplay').textContent = state.speechRate.toFixed(2) + 'x';
        save();
      });

      /* `paintVolumeSlider` keeps one rendering rule for both levels: the stored value is 0…1,
         the control speaks percent. */
      function paintVolumeSlider(rangeId, displayId, value) {
        var range = $(rangeId);
        if (!range) return;
        var pct = Math.round((typeof value === 'number' ? value : 1) * 100);
        range.value = pct;
        var display = $(displayId);
        if (display) display.textContent = pct + '%';
      }

      var previewAt = 0;

      function bindVolumeSlider(opt) {
        var range = $(opt.rangeId);
        if (!range) return;
        range.addEventListener('input', function (e) {
          var v = Math.max(0, Math.min(1, parseFloat(e.target.value) / 100));
          state[opt.stateKey] = v;
          if (opt.displayId) $(opt.displayId).textContent = Math.round(v * 100) + '%';
          if (opt.apply) opt.apply(v);
          if (opt.onDrag) opt.onDrag(v);
          save();
        });
        if (opt.onRelease) range.addEventListener('change', function () { opt.onRelease(); });
      }

      /* Interface sounds: apply live and audition the new level on each move, throttled so a drag
         previews the level instead of machine-gunning the click voice (the engine's own repeat
         floor is only 35 ms). */
      bindVolumeSlider({
        rangeId: 'sfxVolumeRange',
        displayId: 'sfxVolumeDisplay',
        stateKey: 'sfxVolume',
        apply: function (v) { if (typeof Sfx !== 'undefined' && Sfx.setVolume) Sfx.setVolume(v); },
        onDrag: function () {
          stopVoiceSample();
          var now = Date.now();
          if (now - previewAt < 180) return;
          previewAt = now;
          if (typeof Sfx !== 'undefined' && Sfx.play) Sfx.play('ui_tap_primary');
        }
      });

      /* Spoken voice: applied on the next utterance, so the sample is what auditions it — speaking
         on every drag frame would queue a dozen overlapping sentences. */
      bindVolumeSlider({
        rangeId: 'voiceVolumeRange',
        displayId: 'voiceVolumeDisplay',
        stateKey: 'voiceVolume',
        onDrag: function () { stopVoiceSample(); },
        onRelease: function () {
          if (typeof TTS !== 'undefined' && TTS.speak) speakVoiceSample();
        }
      });
      $('autoPlaySpeedRange').addEventListener('input', function (e) {
        var val = parseFloat(e.target.value);
        state.autoPlaySec = val;
        autoPlay.sec = val;
        $('autoPlaySpeedDisplay').textContent = val.toFixed(1) + 's';
        save();
        var flowBtn = $('flowSpeedBtn');
        if (flowBtn) {
          var label = val <= 2.2 ? 'Fast (2s)' : (val >= 4.5 ? 'Relaxed (5s)' : 'Flow (3.5s)');
          setChipContent(flowBtn, ICONS.svg(val >= 4.5 ? 'slow' : 'speed'), label);
        }
      });

      function setPresetSpeed(sec, name) {
        Sfx.play('ui_tap_primary');
        state.autoPlaySec = sec;
        autoPlay.sec = sec;
        if ($('autoPlaySpeedRange')) {
          $('autoPlaySpeedRange').value = sec;
          $('autoPlaySpeedDisplay').textContent = sec.toFixed(1) + 's';
        }
        save();
        var flowBtn = $('flowSpeedBtn');
        if (flowBtn) {
          var label = sec <= 2.2 ? 'Fast (2s)' : (sec >= 4.5 ? 'Relaxed (5s)' : 'Flow (3.5s)');
          setChipContent(flowBtn, ICONS.svg(sec >= 4.5 ? 'slow' : 'speed'), label);
        }
        toast('Hands-Free speed: ' + name + ' (' + sec + 's pause)');
      }

      $('presetSpeedFast').addEventListener('click', function () { setPresetSpeed(2.0, 'Fast'); });
      $('presetSpeedNormal').addEventListener('click', function () { setPresetSpeed(3.5, 'Normal'); });
      $('presetSpeedRelaxed').addEventListener('click', function () { setPresetSpeed(5.0, 'Relaxed'); });

      /* Hands-Free thinking time. Painted from state on every Settings open, so a restored
         backup or a fresh boot shows the real preference rather than the last click. */
      function thinkTimeBtn(key) {
        return $('thinkTime' + key.charAt(0).toUpperCase() + key.slice(1));
      }
      function paintThinkTime() {
        var cur = THINK_TIME_LEVELS[state.thinkTime] ? state.thinkTime : 'standard';
        THINK_TIME_KEYS.forEach(function (k) {
          var b = thinkTimeBtn(k);
          if (!b) return;
          b.classList.toggle('active', k === cur);
          b.setAttribute('aria-pressed', k === cur ? 'true' : 'false');
        });
      }
      function setThinkTime(key) {
        var lv = THINK_TIME_LEVELS[key];
        if (!lv) return;
        Sfx.play('ui_tap_primary');
        state.thinkTime = key;
        save();
        paintThinkTime();
        toast('Thinking time: ' + lv.label + ' (' + lv.hint + ' pause)');
        /* Takes effect from the next pause — the current one is already scheduled, and
           restarting its timer would talk over the sentence the learner is still building. */
        if (autoPlay.active) updateAutoPlayStatus();
      }
      THINK_TIME_KEYS.forEach(function (k) {
        var btn = thinkTimeBtn(k);
        if (btn) btn.addEventListener('click', function () { setThinkTime(k); });
      });

      if ($('spokenCoachCheck')) {
        $('spokenCoachCheck').addEventListener('change', function () {
          Sfx.play(this.checked ? 'ui_toggle_on' : 'ui_toggle_off');
          state.spokenCoach = this.checked;
          save();
          var coachBtn = $('coachTipsBtn');
          if (coachBtn) {
            coachBtn.classList.toggle('active', state.spokenCoach);
            setChipContent(coachBtn, ICONS.svg('coach'), state.spokenCoach ? 'Coach: ON' : 'Coach: OFF');
          }
          toast(state.spokenCoach ? 'Spoken Teacher Tips ON' : 'Spoken Teacher Tips OFF', 'coach');
        });
      }

      if ($('hapticsCheck')) {
        $('hapticsCheck').addEventListener('change', function () {
          Sfx.play(this.checked ? 'ui_toggle_on' : 'ui_toggle_off');
          state.haptics = this.checked;
          save();
          if (this.checked) triggerHaptic('click');
          toast(state.haptics ? 'Vibration Feedback ON' : 'Vibration Feedback OFF', 'bolt');
        });
      }

      $('copySyncBtn').addEventListener('click', function () {
        Sfx.play('ui_tap_primary');
        var area = $('syncDataArea');
        area.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(area.value).then(function () {
            toast(uiT('ux_CopiedProgressBackup'), 'clipboard');
          });
        } else {
          document.execCommand('copy');
          toast(uiT('ux_CopiedProgressBackup'), 'clipboard');
        }
      });
      $('applyRestoreBtn').addEventListener('click', applyRestore);

      $('downloadProgressBtn').addEventListener('click', downloadProgressFile);

      /* The picker is a hidden input behind a styled button, so it matches the
         rest of the hub. Clearing `value` afterwards lets the same file be
         chosen twice in a row (a second `change` would not fire otherwise). */
      var progressFileInput = $('progressFileInput');
      if ($('chooseProgressFileBtn') && progressFileInput) {
        $('chooseProgressFileBtn').addEventListener('click', function () { Sfx.play('ui_tap_primary'); progressFileInput.click(); });
        progressFileInput.addEventListener('change', function () {
          var file = this.files && this.files[0];
          this.value = '';
          loadProgressFile(file);
        });
      }

      /* ---------- Touch Gestures (Mobile Swipe) ---------- */
      var touchStartX = 0, touchStartY = 0;
      var touchStartTarget = null;
      document.addEventListener('touchstart', function (e) {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
        touchStartTarget = e.target;
      }, { passive: true });

      var pullIndicator = null;
      document.addEventListener('touchmove', function (e) {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        var st = dstate();
        var isComp = !activeTest && !state.filterHesitated && (P.reviewing !== false && (P.reviewing === true || (P.reviewing === undefined && st.p)));
        if (!isComp || (window.scrollY || 0) > 10) {
          if (pullIndicator) { pullIndicator.remove(); pullIndicator = null; }
          return;
        }
        var curY = e.changedTouches[0].screenY - touchStartY;
        if (curY > 30) {
          if (!pullIndicator) {
            pullIndicator = el('div', 'pull-restart-indicator');
            document.body.appendChild(pullIndicator);
          }
          var ready = curY > 85;
          pullIndicator.innerHTML = ICONS.svg('loop') + ' ' + (ready ? 'Release to restart lesson' : 'Pull down to restart...');
          pullIndicator.classList.toggle('ready', ready);
          pullIndicator.style.transform = 'translate(-50%, ' + Math.min(60, curY * 0.45) + 'px)';
        } else if (pullIndicator) {
          pullIndicator.remove();
          pullIndicator = null;
        }
      }, { passive: true });

      document.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches[0]) return;

        if (pullIndicator) {
          pullIndicator.remove();
          pullIndicator = null;
        }

        // Ignore swipe if any modal, overlay, or mobile drawer is open
        if (document.body.classList.contains('modal-active') ||
          document.body.classList.contains('drawer-active') ||
          !$('searchModal').classList.contains('hidden') ||
          !$('settingsModal').classList.contains('hidden') ||
          ($('confirmModal') && !$('confirmModal').classList.contains('hidden')) ||
          ($('testLauncherModal') && !$('testLauncherModal').classList.contains('hidden')) ||
          ($('scorecardModal') && !$('scorecardModal').classList.contains('hidden')) ||
          ($('reportsModal') && !$('reportsModal').classList.contains('hidden')) ||
          ($('polishModal') && !$('polishModal').classList.contains('hidden')) ||
          ($('downloadModal') && !$('downloadModal').classList.contains('hidden')) ||
          $('lessonCelebrationModal') ||
          ($('appSidebar') && $('appSidebar').classList.contains('drawer-open'))) {
          return;
        }

        /* A test is linear and records its own answers. Without this guard a swipe ran the
           LESSON navigation against test prompts: the first swipe called revealAnswer()
           (showing a written/spoken answer before it was checked), and the next called
           advancePrompt(), which skipped the question with no result recorded — a 12-question
           test could finish as "11 of 11 correct". Match tests were the only ones excluded. */
        if (typeof activeTest !== 'undefined' && activeTest) return;

        // SWIPE MUST BE TARGETED TO THE LESSON PROMPT / DRILL CARD ONLY
        var drillCard = $('drillCard');
        if (!drillCard || !touchStartTarget || !drillCard.contains(touchStartTarget)) {
          return;
        }

        // Helper to check if touch is inside non-swipeable interactive / horizontal scrolling zones
        function isExcludedTouchZone(node) {
          if (!node || !node.closest) return false;
          return !!(
            node.closest('.player-toolbar') ||
            node.closest('.toolbar-actions') ||
            node.closest('.header-actions') ||
            node.closest('.table-wrap') ||
            node.closest('.chips') ||
            node.closest('.block-zone') ||
            node.closest('input') ||
            node.closest('select') ||
            node.closest('textarea')
          );
        }

        if (isExcludedTouchZone(touchStartTarget) || isExcludedTouchZone(e.target)) {
          return;
        }

        var deltaX = e.changedTouches[0].screenX - touchStartX;
        var deltaY = e.changedTouches[0].screenY - touchStartY;

        var d = day();
        if (!d) return;
        var st = dstate();
        var isComp = !activeTest && !state.filterHesitated && (P.reviewing !== false && (P.reviewing === true || (P.reviewing === undefined && st.p)));
        if (isComp) {
          // Pull-down to Restart Lesson (#15)
          if (deltaY > 85 && Math.abs(deltaY) > Math.abs(deltaX) * 1.5 && (window.scrollY || 0) <= 10) {
            triggerHaptic('celebrate');
            Sound.click();
            P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false, streak: 0 };
            resetDrillState();
            save();
            toast(uiT('ux_RestartingLessonFromPrompt'), 'loop');
            requestScrollReset();
            renderPlayer();
          }
          return;
        }
        if (state.mode === 'match' || (activeTest && activeTest.modality === 'match')) return; // Disable swipe gestures during match drill so tile tapping isn't accidentally registered as page navigation
        var prompts = getActivePrompts(d);
        if (!prompts || !prompts.length) return;

        if (Math.abs(deltaX) > 60 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
          if (deltaX < 0) {
            // Swipe left -> Next with directional slide animation
            drillCard.classList.add('card-slide-out-left');
            setTimeout(function () {
              if (P.s === 0) revealAnswer();
              else advancePrompt(P.i === prompts.length - 1, prompts.length);
              var nextCard = $('drillCard');
              if (nextCard) nextCard.classList.add('card-slide-in-right');
            }, 120);
          } else {
            // Swipe right -> Prev with directional slide animation
            if (P.i > 0) {
              drillCard.classList.add('card-slide-out-right');
              setTimeout(function () {
                P.i -= 1; P.s = 0;
                resetDrillState();
                Sound.click();
                renderPlayer();
                var prevCard = $('drillCard');
                if (prevCard) prevCard.classList.add('card-slide-in-left');
              }, 120);
            }
          }
        }
      }, { passive: true });

      /* ---------- Keyboard Shortcuts Handler ---------- */
      document.addEventListener('keydown', function (e) {
        if ($('journeyModal') && !$('journeyModal').classList.contains('hidden')) {
          if (e.key === 'Escape') closeJourneyPanel();
          return;
        }
        // Check if mobile drawer is open
        if ($('appSidebar') && $('appSidebar').classList.contains('drawer-open')) {
          if (e.key === 'Escape') { closeSidebar(); return; }
        }

        // Check if modals are open
        if ($('confirmModal') && !$('confirmModal').classList.contains('hidden')) {
          if (e.key === 'Escape') {
            if ($('confirmModalCloseBtn') && $('confirmModalCloseBtn').onclick) {
              $('confirmModalCloseBtn').onclick();
            } else {
              $('confirmModal').classList.add('hidden');
            }
          }
          return;
        }
        if ($('lessonCelebrationModal')) {
          if (e.key === 'Escape') {
            $('lessonCelebrationModal').remove();
            renderPlayer();
          }
          return;
        }
        if ($('downloadModal') && !$('downloadModal').classList.contains('hidden')) {
          if (e.key === 'Escape' && typeof closeDownloadModal === 'function') closeDownloadModal();
          return;
        }
        if (!$('settingsModal').classList.contains('hidden')) {
          if (e.key === 'Escape') closeSettings();
          return;
        }
        if (!$('searchModal').classList.contains('hidden')) {
          if (e.key === 'Escape') closeSearch();
          return;
        }
        if ($('sprintLauncherModal') && !$('sprintLauncherModal').classList.contains('hidden')) {
          if (e.key === 'Escape') closeSprintLauncher();
          return;
        }
        if ($('testLauncherModal') && !$('testLauncherModal').classList.contains('hidden')) {
          if (e.key === 'Escape') closeTestLauncher();
          return;
        }
        if ($('scorecardModal') && !$('scorecardModal').classList.contains('hidden')) {
          if (e.key === 'Escape') closeScorecard();
          return;
        }
        if ($('reportsModal') && !$('reportsModal').classList.contains('hidden')) {
          if (e.key === 'Escape') {
            if (typeof closeReportsModal === 'function') closeReportsModal();
            else { $('reportsModal').classList.add('hidden'); syncTabbar(); }
          }
          return;
        }
        if ($('polishModal') && !$('polishModal').classList.contains('hidden')) {
          if (e.key === 'Escape') {
            if (typeof closePolishModal === 'function') closePolishModal();
            else { $('polishModal').classList.add('hidden'); syncTabbar(); }
          }
          return;
        }
        // Global search trigger: Cmd+K / Ctrl+K or '/'
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault(); openSearch(); return;
        }
        if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
          e.preventDefault(); openSearch(); return;
        }

        // If typing in input or textarea, don't hijack keys
        if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;

        var focused = document.activeElement;
        if (focused && (focused.isContentEditable || focused.closest('button, select, summary, a, [role=button], [role=tab]'))) return;
        if ($('viewApp').classList.contains('hidden')) return;
        var d = day();
        if (!d) return;
        var prompts = getActivePrompts(d);
        if (!prompts.length) return;

        // A paused hands-free context remains available so the next Space resumes it.
        // Modal, editable-field and native-control guards above keep their usual behavior.
        if (e.key === ' ' && handsFreeTransportVisible()) {
          e.preventDefault();
          if (e.repeat) return;
          Sfx.play(autoPlay.active ? 'ui_toggle_off' : 'ui_toggle_on');
          if (autoPlay.active) stopAutoPlay('user-pause');
          else startAutoPlay();
          return;
        }

        if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          var isMatchActive = (typeof activeTest !== 'undefined' && activeTest) ? (activeTest.modality === 'match' || (prompts[P.i] && prompts[P.i]._assignedModality === 'match')) : (state.mode === 'match');
          if (isMatchActive) {
            if (matchState.boardCompleted) {
              advanceMatchBoard(prompts);
            }
            return;
          }

          if (typeof activeTest !== 'undefined' && activeTest) {
            if (P.s === 0) {
              var spkBtn = $('spokenRevealBtn');
              if (spkBtn) { spkBtn.click(); return; }
              var wrCheck = $('writtenCheckBtn');
              if (wrCheck) { wrCheck.click(); return; }
            } else if (P.s === 1) {
              var nextBtn = $('nextTestBtn');
              if (nextBtn) { nextBtn.click(); return; }
            }
          }
          var isBlockActive = (typeof activeTest !== 'undefined' && activeTest) ? (activeTest.modality === 'block' || (prompts[P.i] && prompts[P.i]._assignedModality === 'block')) : (state.mode === 'block');
          if (isBlockActive && !blockState.trayRevealed && P.s === 0) {
            blockState.trayRevealed = true;
            Sound.click();
            renderPlayer();
            return;
          }
          if (!activeTest) {
            if (P.s === 0) revealAnswer();
            else advancePrompt(P.i === prompts.length - 1, prompts.length);
          }
        }
        /* An assessment owns its controls: reveal/check, rate, next. Everything below is
           lesson navigation: Hands-Free would speak the target answer and walk the cursor
           through the questions without recording a result, ArrowLeft rewinds the question
           without undoing the result already recorded for it (so one prompt gets answered
           twice and the scorecard's total is inflated), and the mode/polish/rating keys
           mutate the lesson underneath the test. Swipes are gated the same way in the
           touchend handler. */
        if (typeof activeTest !== 'undefined' && activeTest) return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          var isMatchActiveLeft = (typeof activeTest !== 'undefined' && activeTest) ? (activeTest.modality === 'match' || (prompts[P.i] && prompts[P.i]._assignedModality === 'match')) : (state.mode === 'match');
          if (isMatchActiveLeft) return;
          if (P.i > 0) {
            P.i -= 1; P.s = 0;
            resetDrillState();
            Sound.click();
            renderPlayer();
          }
        } else if (e.key.toLowerCase() === 'r') {
          e.preventDefault();
          TTS.speak(prompts[P.i].ans, targetLang());
        } else if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          TTS.toggleSlow();
          renderPlayer();
        } else if (e.key.toLowerCase() === 'v') {
          e.preventDefault();
          openVoiceModal();
        } else if (e.key.toLowerCase() === 'l') {
          e.preventDefault();
          if (autoPlay.active) stopAutoPlay();
          if (state.mode === 'spoken') state.mode = 'block';
          else if (state.mode === 'block') state.mode = 'match';
          else if (state.mode === 'match') state.mode = 'written';
          else state.mode = 'spoken';
          resetDrillState();
          save();
          var modeLabel = (state.mode === 'block' ? 'Blocks' : (state.mode === 'match' ? 'Match Drill' : (state.mode === 'written' ? 'Written Typing' : 'Spoken Aloud')));
          var modeIcon = (state.mode === 'block' ? 'block' : (state.mode === 'match' ? 'bolt' : (state.mode === 'written' ? 'written' : 'spoken')));
          toast('Mode: ' + modeLabel, modeIcon);
          if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality(state.mode);
          renderPlayer();
        } else if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          if (autoPlay.active) stopAutoPlay();
          state.mode = 'match';
          resetDrillState();
          save();
          toast(uiT('ux_ModeMatchDrill'), 'bolt');
          if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('match');
          renderPlayer();
        } else if (e.key.toLowerCase() === 'w') {
          e.preventDefault();
          if (autoPlay.active) stopAutoPlay();
          state.mode = 'written';
          resetDrillState();
          save();
          toast(uiT('ux_ModeWrittenTyping'), 'written');
          if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('written');
          renderPlayer();
        } else if (e.key.toLowerCase() === 'h') {
          e.preventDefault();
          if (state.mode === 'match' || state.mode === 'written') {
            toast(uiT('plHfNeedsMode'));
            return;
          }
          if (autoPlay.active) stopAutoPlay();
          else startAutoPlay();
        } else if (e.key.toLowerCase() === 'o') {
          e.preventDefault();
          cycleLoopMode();
          renderPlayer();
        } else if (e.key.toLowerCase() === 'p') {
          e.preventDefault();
          togglePolishMode();
        } else if (e.key.toLowerCase() === 't') {
          e.preventDefault();
          if (state.mode === 'block') {
            state.blockThinkFirst = (state.blockThinkFirst === false);
            Sfx.play(state.blockThinkFirst ? 'ui_toggle_on' : 'ui_toggle_off');
            blockState.trayRevealed = true;
            save();
            toast(state.blockThinkFirst ? 'Think First: Word tiles hidden until revealed' : 'Word tiles visible immediately', state.blockThinkFirst ? 'bulb' : 'block');
            renderPlayer();
          } else {
            state.spokenCoach = (state.spokenCoach === false);
            Sfx.play(state.spokenCoach ? 'ui_toggle_on' : 'ui_toggle_off');
            if ($('spokenCoachCheck')) $('spokenCoachCheck').checked = state.spokenCoach;
            save();
            toast(state.spokenCoach ? 'Spoken Teacher Tips ON' : 'Spoken Teacher Tips OFF', 'coach');
            renderPlayer();
          }
        } else if (e.key === '1' || e.key === '2') {
          e.preventDefault();
          var ratingButton = $(e.key === '1' ? 'practiceNaturalBtn' : 'practiceHesitatedBtn');
          if (ratingButton) ratingButton.click();
        } else if (e.key === '?') {
          e.preventDefault();
          var sm = $('settingsModal');
          if (sm && !sm.classList.contains('hidden')) closeSettings();
          else openSettings('shortcuts');
        } else if (e.key === 'Escape') {
          if (autoPlay.active) stopAutoPlay();
        }
      });

