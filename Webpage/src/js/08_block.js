      /* ---------- Blocks Mode Logic ---------- */
      function renderBlockBuilder(card, p) {
        var zone = el('div', 'block-zone');
        var zLabel = el('div', 'block-label');
        zLabel.appendChild(el('span')).innerHTML = ICONS.svg('block') + ' ' + uiT('ux_SentenceBlockTray');

        var thinkToggle = el('button', 'block-toggle-chip' + (state.blockThinkFirst !== false ? ' active' : ''));
        thinkToggle.innerHTML = ICONS.svg('bulb') + (state.blockThinkFirst !== false ? ' Think First: ON' : ' Think First: OFF');
        thinkToggle.title = uiT('ux_WhenOnHideWord');
        thinkToggle.addEventListener('click', function () {
          state.blockThinkFirst = (state.blockThinkFirst === false);
          Sfx.play(state.blockThinkFirst ? 'ui_toggle_on' : 'ui_toggle_off');
          blockState.trayRevealed = true;
          save();
          toast(state.blockThinkFirst ? 'Think First: Word tiles hidden until revealed' : 'Word tiles visible immediately', state.blockThinkFirst ? 'bulb' : 'block');
          renderPlayer();
        });
        zLabel.appendChild(thinkToggle);
        zone.appendChild(zLabel);

        function cleanWord(w) {
          return tileWord(w);
        }

        /* Languages written in another script (Nepali) play the tray in their
           Romanised tier: a beginner cannot read Devanagari tiles, and a tray that
           mixes two scripts — or `Ma` and `ma` — is unplayable. **Every** tile then
           carries the native word as a sub-label, so the learner sees what `baschhu`
           looks like written. Every tile, because a label on the target words only
           would mark the answer: pick the two-line tiles and the tray is solved
           without reading it. The words of this prompt are paired from its own
           `ans`/`trans`; a distractor is paired from the course-wide index, and the
           distractor pool never offers a word that index cannot pair. */
        var traySource = p.trans ? p.trans.toLowerCase() : p.ans;
        var romanLabels = {};
        var nativeWords = promptRomanWords(p);
        if (nativeWords) {
          var nativeSplit = String(p.ans || '').trim().split(/\s+/);
          for (var nw = 0; nw < nativeWords.length; nw++) {
            var nKey = cleanWord(nativeWords[nw]).toLowerCase();
            if (nKey && !romanLabels[nKey]) romanLabels[nKey] = cleanWord(nativeSplit[nw] || '');
          }
        }
        function nativeLabelFor(word) {
          var key = cleanWord(word).toLowerCase();
          return romanLabels[key] || nativeForRoman(key);
        }
        function decorateTile(tile, word) {
          var label = nativeLabelFor(word);
          if (label) tile.appendChild(el('span', 'tile-roman', label));
          return tile;
        }

        // Split target words and strip punctuation so endings aren't telegraphed
        var targetWords = String(traySource).split(/\s+/).map(function (w) {
          return cleanWord(w);
        }).filter(Boolean);

        // Initialize pool if empty, target changed, or fresh prompt cycle
        var promptKey = state.lang + ':' + state.level + ':' + state.day + ':' + P.i + ':' + (P.cycle || 0) + (activeTest ? (':' + activeTest.id) : '');
        if (!blockState.key || blockState.key !== promptKey) {
          blockState.key = promptKey;
          blockState.tray = [];
          blockState.trayRevealed = (state.blockThinkFirst === false || P.s === 1);
          var pool = targetWords.slice();

          // Add smart confusable distractors and future pre-recognition words
          var distractors = getBlockDistractors(targetWords, state.day);
          distractors.forEach(function (dw) {
            if (pool.indexOf(dw) === -1) pool.push(dw);
          });

          // Shuffle pool
          for (var i = pool.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var temp = pool[i]; pool[i] = pool[j]; pool[j] = temp;
          }
          blockState.pool = pool;
        }

        var isTrayHidden = (!blockState.trayRevealed && P.s === 0);

        if (isTrayHidden) {
          // Think First: Hide Tray block
          var thinkBox = el('div', 'block-think-box');
          thinkBox.appendChild(el('div', 'block-think-icon')).innerHTML = ICONS.svg('bulb');
          thinkBox.appendChild(el('div', 'block-think-title', uiT('ux_ThinkConstructFirst')));
          thinkBox.appendChild(el('div', 'block-think-sub', uiT('ux_FormulateTheSentenceAloud')));

          var revBtn = el('button', 'block-reveal-btn');
          revBtn.id = 'blockRevealBtn';
          revBtn.innerHTML = ICONS.svg('eye') + ' ' + uiT('ux_RevealWordPiecesSpan');
          revBtn.addEventListener('click', function () {
            blockState.trayRevealed = true;
            Sound.click();
            renderPlayer();
          });
          thinkBox.appendChild(revBtn);
          zone.appendChild(thinkBox);

          // Minimal controls when hidden
          var ctrlHidden = el('div', 'block-controls');
          ctrlHidden.appendChild(el('span', 'block-tray-empty', uiT('ux_WordPiecesHiddenTo')));
          if (!activeTest) {
            var revealDirectBtn = el('button', 'block-btn block-btn-primary', uiT('showAnswer'));
            revealDirectBtn.addEventListener('click', function () {
              revealAnswer();
            });
            ctrlHidden.appendChild(revealDirectBtn);
          }
          zone.appendChild(ctrlHidden);
        } else {
          // Tray
          var tray = el('div', 'block-tray');
          function checkBlockAssembly() {
            var assembled = foldCase(blockState.tray.join(' ')).replace(/[\u0964\u0965]|[.,!?:;«»"“”'’()—–\-_/\\`…¿¡]/g, '').replace(/\s+/g, ' ').trim();
            var targetNorm = foldCase(String(traySource)).replace(/[\u0964\u0965]|[.,!?:;«»"“”'’()—–\-_/\\`…¿¡]/g, '').replace(/\s+/g, ' ').trim();
            if (assembled === targetNorm) {
              Sfx.play('block_sentence_complete');
              triggerHaptic('correct');
              if (typeof announceDrill === 'function') announceDrill('Sentence complete. Answer revealed.');
              setTimeout(revealAnswer, 400);
            } else if (blockState.pool.length === 0) {
              Sfx.play('block_shake');
              triggerHaptic('click');
              if (typeof announceDrill === 'function') announceDrill('That does not match the target yet. Remove a word or clear the tray and try again.');
              renderPlayer();
              var currentTray = document.querySelector('.block-tray');
              if (currentTray) {
                currentTray.classList.add('tray-mismatch');
                setTimeout(function () {
                  if (currentTray) currentTray.classList.remove('tray-mismatch');
                }, 450);
              }
            } else {
              renderPlayer();
            }
          }

          if (blockState.tray.length === 0) {
            /* Empty-tray docking guides (Update-Ideas §2.1): faint dashed "mortar slots"
               show where the next word block lands. Decorative only — aria-hidden, so the
               real instruction line below stays the accessible text. */
            tray.classList.add('tray-empty');
            var ghosts = el('div', 'tray-ghosts');
            ghosts.setAttribute('aria-hidden', 'true');
            for (var gi = 0; gi < 3; gi++) ghosts.appendChild(el('span', 'tray-ghost'));
            tray.appendChild(ghosts);
            tray.appendChild(el('span', 'block-tray-empty', uiT('ux_TapWordTilesBelow')));
          } else {
            blockState.tray.forEach(function (word, idx) {
              var tile = el('button', 'block-tile tray-tile', word);
              decorateTile(tile, word);
            tile.lang = langOf();
              tile.title = uiT('ux_DragOrSwipeTo');
              tile.setAttribute('draggable', 'true');

              // Drag and drop handlers
              tile.addEventListener('dragstart', function (e) {
                e.dataTransfer.setData('text/plain', String(idx));
                e.dataTransfer.effectAllowed = 'move';
                tile.classList.add('dragging');
              });
              tile.addEventListener('dragend', function () {
                tile.classList.remove('dragging');
                document.querySelectorAll('.tray-tile').forEach(function (t) {
                  t.classList.remove('drag-over');
                });
              });
              tile.addEventListener('dragover', function (e) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                tile.classList.add('drag-over');
              });
              tile.addEventListener('dragleave', function () {
                tile.classList.remove('drag-over');
              });
              tile.addEventListener('drop', function (e) {
                e.preventDefault();
                tile.classList.remove('drag-over');
                var fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
                var toIdx = idx;
                if (!isNaN(fromIdx) && fromIdx !== toIdx) {
                  var moved = blockState.tray.splice(fromIdx, 1)[0];
                  blockState.tray.splice(toIdx, 0, moved);
                  Sfx.play('block_tile_drop');
                  triggerHaptic('tile');
                  checkBlockAssembly();
                }
              });

              // Touch swipe reorder
              var touchStartX = 0;
              var isTouchReordering = false;
              tile.addEventListener('touchstart', function (e) {
                if (e.touches.length === 1) {
                  touchStartX = e.touches[0].clientX;
                  isTouchReordering = false;
                }
              }, { passive: true });
              tile.addEventListener('touchmove', function (e) {
                if (e.touches.length === 1) {
                  var diffX = e.touches[0].clientX - touchStartX;
                  if (Math.abs(diffX) > 28) {
                    isTouchReordering = true;
                  }
                }
              }, { passive: true });
              tile.addEventListener('touchend', function (e) {
                if (isTouchReordering) {
                  var diffX = e.changedTouches[0].clientX - touchStartX;
                  if (diffX > 32 && idx < blockState.tray.length - 1) {
                    var movedR = blockState.tray.splice(idx, 1)[0];
                    blockState.tray.splice(idx + 1, 0, movedR);
                    Sfx.play('block_tile_drop');
                    triggerHaptic('tile');
                    checkBlockAssembly();
                  } else if (diffX < -32 && idx > 0) {
                    var movedL = blockState.tray.splice(idx, 1)[0];
                    blockState.tray.splice(idx - 1, 0, movedL);
                    Sfx.play('block_tile_drop');
                    triggerHaptic('tile');
                    checkBlockAssembly();
                  }
                }
              });

              tile.addEventListener('click', function () {
                if (isTouchReordering) {
                  isTouchReordering = false;
                  return;
                }
                blockState.tray.splice(idx, 1);
                blockState.pool.push(word);
                Sfx.play('block_tile_lift');
                triggerHaptic('tile');
                if (typeof announceDrill === 'function') {
                  announceDrill('Word removed. ' + blockState.tray.length + ' of ' + targetWords.length + ' words in the sentence.');
                }
                renderPlayer();
              });
              tray.appendChild(tile);
            });
          }
          zone.appendChild(tray);

          // Pool
          var poolEl = el('div', 'block-pool');
          blockState.pool.forEach(function (word, idx) {
            var tile = el('button', 'block-tile', word);
            decorateTile(tile, word);
            tile.lang = langOf();
            tile.addEventListener('click', function () {
              blockState.pool.splice(idx, 1);
              blockState.tray.push(word);
              Sfx.play('block_tile_snap', { step: blockState.tray.length });
              triggerHaptic('tile');
              /* Concise, state-based announcement: the tray is re-rendered, so repeating the
                 whole sentence would be verbose and would move nothing useful. */
              if (typeof announceDrill === 'function') {
                announceDrill('Word added. ' + blockState.tray.length + ' of ' + targetWords.length + ' words in the sentence.');
              }
              checkBlockAssembly();
            });
            poolEl.appendChild(tile);
          });
          zone.appendChild(poolEl);

          // Controls
          var ctrl = el('div', 'block-controls');
          var leftBtns = el('div', 'action-pair');
          var clearBtn = el('button', 'block-btn', uiT('ux_ClearTray'));
          clearBtn.addEventListener('click', function () {
            blockState.pool = blockState.pool.concat(blockState.tray);
            blockState.tray = [];
            Sound.click();
            if (typeof announceDrill === 'function') announceDrill('Tray cleared. No words in the sentence.');
            renderPlayer();
          });
          var shuffleBtn = el('button', 'block-btn');
          shuffleBtn.innerHTML = ICONS.svg('shuffle') + ' ' + uiT('ux_Reshuffle');
          shuffleBtn.title = uiT('ux_GetFreshRandomExtra');
          shuffleBtn.addEventListener('click', function () {
            P.cycle = (P.cycle || 0) + 1;
            resetDrillState();
            Sound.click();
            renderPlayer();
          });
          var hideBtn = el('button', 'block-btn');
          hideBtn.innerHTML = ICONS.svg('eye_off') + ' ' + uiT('ux_HidePieces');
          hideBtn.title = uiT('ux_HideWordPiecesTo');
          hideBtn.addEventListener('click', function () {
            blockState.trayRevealed = false;
            Sound.click();
            renderPlayer();
          });
          leftBtns.appendChild(clearBtn);
          leftBtns.appendChild(shuffleBtn);
          if (P.s === 0) leftBtns.appendChild(hideBtn);
          ctrl.appendChild(leftBtns);

          var revealBtn = el('button', 'block-btn block-btn-primary', activeTest ? 'Check Answer' : 'Show Answer');
          revealBtn.addEventListener('click', function () {
            if (activeTest) {
              if (blockState.tray.length === 0) {
                toast(uiT('ux_TapWordsBelowInto'));
                return;
              }
              var userStr = blockState.tray.map(cleanWord).join(' ').trim();
              var targetStr = targetWords.join(' ').trim();
              var isMatch = (foldCase(userStr) === foldCase(targetStr));
              TTS.speak(p.ans, targetLang());
              recordAndAdvanceTestPrompt(isMatch, userStr);
            } else {
              revealAnswer();
            }
          });
          ctrl.appendChild(revealBtn);
          zone.appendChild(ctrl);
        }

        card.appendChild(zone);
      }

      function revealAnswer() {
        if (typeof SpeechRec !== 'undefined' && SpeechRec.stop) {
          try { SpeechRec.stop(); } catch (e) {}
        }
        if (autoPlay.active) stopAutoPlay();
        Sfx.play(blockState.tray.length ? 'block_reveal' : 'drill_reveal');
        P.s = 1;
        noteLessonReach();
        save();
        triggerHaptic('natural');
        renderPlayer();
        var curPr = getActivePrompts(day())[P.i];
        if (typeof speakPromptAnswer === 'function') speakPromptAnswer(curPr, P.i);
        else TTS.speak(curPr.ans, targetLang());
      }

      function advancePrompt(isLast, total) {
        if (autoPlay.active) stopAutoPlay();
        if (typeof creditPracticeActivity === 'function') creditPracticeActivity(1);
        else if (typeof recordDailyActivity === 'function') recordDailyActivity(1);
        if (isLast && inPolishReview()) {
          finishPolishReview(total);
        } else if (isLast) {
          var ds = dstate(); ds.p = true; ds.last = total; state.done[dk()] = ds; save();
          /* This pass's own self-ratings, captured before P is replaced: the celebration reports
             what the learner rated in this run, not every rating the lesson ever received. */
          var sessionRatings = P.sessionRatings || {};
          P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: true, streak: 0 };
          resetDrillState();
          Sfx.play('drill_lesson_complete');
          triggerHaptic('celebrate');
          if (typeof showLessonCelebration === 'function') {
            showLessonCelebration(total, sessionRatings);
          }
          requestScrollReset();
          renderPlayer();
          renderSidebar();
        } else {
          P.i += 1; P.s = 0;
          resetDrillState();
          noteLessonReach();
          save();
          Sound.click();
          renderPlayer();
        }
      }

      /* The end of a polish pass (manual, Hands-Free or Match). It reviews a few flagged prompts,
         so it never ticks the lesson complete or moves its resume point: it switches Polish
         off and returns the learner to the full lesson at the prompt they had reached. */
      /* The full-lesson prompt the learner had reached, from the saved resume position. */
      function savedLessonPosition() {
        var d = day();
        var full = (d && d.prompts) ? d.prompts.length : 0;
        var back = (state.positions && typeof state.positions[dk()] === 'number') ? state.positions[dk()] : 0;
        return Math.max(0, Math.min(back, full - 1));
      }

      function finishPolishReview(reviewed) {
        state.filterHesitated = false;
        P = { i: savedLessonPosition(), s: 0, cycle: (P.cycle || 0) + 1, reviewing: false, streak: 0 };
        resetDrillState();
        save();
        Sfx.play('drill_lesson_complete');
        triggerHaptic('celebrate');
        toast('Polish review complete — ' + reviewed + ' prompt' + (reviewed === 1 ? '' : 's') + ' reviewed. Back to the full lesson.', 'sparkle');
        requestScrollReset();
        renderPlayer();
        renderSidebar();
      }

      function togglePolishMode() {
        var hesCount = dhesitated().length;
        if (!state.filterHesitated) {
          if (hesCount === 0) {
            var totalHes = 0;
            var l = level();
            if (l) {
              for (var i = 0; i < l.days.length; i++) {
                totalHes += (state.hesitated[dk(i)] || []).length;
              }
            }
            Sfx.play('ui_tap_disabled');
            if (totalHes > 0) {
              toast('No hesitated prompts in this lesson (' + totalHes + ' in this stage). Press [2] to add prompts here.', 'sprout');
            } else {
              toast(uiT('ux_PolishListIsEmpty'), 'sprout');
            }
            return;
          }
          state.filterHesitated = true;
          P = { i: 0, s: 0 };
          /* Polish mode drills a DIFFERENT prompt list (dhesitated() filters the lesson), so the
             Blocks tray / Match board cached for prompt 0 of the full lesson no longer describe
             the prompt on screen. Without this reset the first polish prompt rendered with the
             previous prompt's tiles and distractors (AGENTS invariant 1). */
          resetDrillState();
          save();
          Sfx.play('ui_toggle_on');
          toast('Polish Mode ON: Focusing on ' + hesCount + ' hesitated prompts.', 'sprout');
          renderPlayer();
          if (autoPlay.active) {
            runAutoPlayStep();
          }
        } else {
          state.filterHesitated = false;
          P = { i: savedLessonPosition(), s: 0 };
          /* Same cache invalidation on the way out: leaving review puts the full lesson back on
             screen, so a tray/board built from the filtered prompt must not survive. */
          resetDrillState();
          save();
          Sfx.play('ui_toggle_off');
          toast(uiT('ux_FullLessonModeAll'), 'roadmap');
          renderPlayer();
          if (autoPlay.active) {
            runAutoPlayStep();
          }
        }
      }

      // An explicit self-rating is evidence; an unflagged prompt is merely unrated.
      function ratePracticePrompt(promptIndex, natural) {
        if (P.s < 1 || activeTest) return;
        var key = dk() + '|' + promptIndex;
        var value = natural ? 'natural' : 'hesitated';
        if (P.rated === value) { Sfx.play('ui_tap_disabled'); return; }
        var firstRating = !P.rated;
        P.rated = value;
        P.sessionRatings = P.sessionRatings || {};
        P.sessionRatings[promptIndex] = value;
        state.practiceRatings[key] = value;
        if (natural) {
          if (firstRating) P.streak = (P.streak || 0) + 1;
          var rec = polishMetaFor(state.lang, state.level, state.day, promptIndex);
          if (dhesitated().indexOf(promptIndex) !== -1 && rec) {
            // Repeated same-day practice must not race through all five spacing boxes.
            if (!rec.lastReviewed || new Date(rec.lastReviewed).toDateString() !== new Date().toDateString()) {
              advancePolishReview(state.day, promptIndex, state.lang, state.level);
            }
          } else {
            // Successful material also gets a later recall opportunity. No mastery is inferred.
            markHesitatedInLesson(state.day, promptIndex, true, { recalled: true });
          }
          Sfx.play('drill_streak_up', { step: P.streak || 0 });
          toast(uiT('ux_SelfRatedNaturalScheduled'), 'sprout');
        } else {
          markHesitated(promptIndex, true);
          notePolishStruggle(state.day, promptIndex, { practiceMiss: true });
          P.streak = 0;
          Sfx.play('drill_hesitate');
          toast(uiT('ux_SavedForReview'), 'sprout');
        }
        save(); renderSidebar();
      }

      function markHesitated(promptIndex, hesitated) {
        var key = dk();
        var list = state.hesitated[key] || [];
        var pos = list.indexOf(promptIndex);
        if (hesitated && pos === -1) {
          list.push(promptIndex);
        } else if (!hesitated && pos !== -1) {
          list.splice(pos, 1);
        }
        state.hesitated[key] = list;
        // Manual flags are recorded too, so the hub can say "Flagged by you" rather than
        // implying a test miss the learner never made.
        if (typeof notePolishStruggle === 'function') {
          if (hesitated) notePolishStruggle(state.day, promptIndex, { flagged: true });
          else if (typeof dropPolishMeta === 'function') dropPolishMeta(state.lang, state.level, state.day, promptIndex);
        }
        save();
        renderSidebar();

        if (!hesitated && state.filterHesitated && list.length === 0) {
          state.filterHesitated = false;
          P = { i: savedLessonPosition(), s: 0 };
          /* Mastered the last prompt, so the full lesson is back on screen: invalidate the
             drill caches or the prompt that replaces it keeps the filtered prompt's tray. */
          resetDrillState();
          Sound.bowl();
          toast(uiT('ux_AllHesitatedPromptsIn'), 'sparkle');
        }
      }

