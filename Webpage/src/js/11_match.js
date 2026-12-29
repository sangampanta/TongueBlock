/* ---------- Match-Making Drill Engine (Modality 5) ---------- */

(function () {
  'use strict';

  /* One lesson_complete per lesson per page session: a looping Match lesson must not
     inflate the counter on every pass, but finishing a different lesson still counts. */
  var lessonCountedFor = null;

  function shuffleArray(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function getBoardChunkSize(totalPrompts, currentIdx) {
    var remaining = totalPrompts - currentIdx;
    if (remaining <= 0) return 0;
    if (remaining <= 5) return remaining;
    if (remaining === 6) return 6; // Avoid single-item trailing board
    return 5;
  }

  // Exposed so the player's progress counter can size the board before the
  // board itself has been built (it renders first, and used to read "Pair 0/0").
  window.getBoardChunkSize = getBoardChunkSize;

  window.recordMatchResult = function (test, boardPrompts, perPromptMistakes) {
    if (!test || !boardPrompts || !boardPrompts.length) return;
    perPromptMistakes = perPromptMistakes || {};

    boardPrompts.forEach(function (p, idx) {
      var mistakes = perPromptMistakes[idx] || 0;
      var isCorrect = (mistakes === 0);

      test.results.push({
        prompt: p,
        isCorrect: isCorrect,
        userTyped: isCorrect ? 'Match cleared (1st attempt)' : ('Match cleared with ' + mistakes + ' mis-click' + (mistakes > 1 ? 's' : '')),
        modality: 'match',
        concept: p._concept
      });

      /* Same outcome contract as every other test answer (10_assessment.js): misses keep the
         prompt's own `_langId`/`_levelId`, and a correct Polish/Re-study pair advances the
         Leitner box instead of dropping the prompt after a single clean match. */
      if (typeof applyTestPromptOutcome === 'function') {
        applyTestPromptOutcome(test, p, isCorrect, 'match');
      }
    });
  };

  window.advanceMatchBoard = function (prompts) {
    if (!prompts) return;
    var boardSize = (matchState.boardPrompts && matchState.boardPrompts.length) ? matchState.boardPrompts.length : 5;

    if (activeTest) {
      if (!matchState.batchRecorded) {
        recordMatchResult(activeTest, matchState.boardPrompts, matchState.perPromptMistakes);
        matchState.batchRecorded = true;
      }
      var nextIdx = P.i + boardSize;
      if (nextIdx >= prompts.length) {
        finishTestSession();
      } else {
        P.i = nextIdx;
        P.s = 0;
        resetDrillState();
        Sound.click();
        requestScrollReset();
        renderPlayer();
      }
    } else {
      var total = prompts.length;
      var nextIdxLearn = P.i + boardSize;
      if (nextIdxLearn >= total && inPolishReview() && !state.loopLesson) {
        /* A finished polish board is a review pass, never a finished lesson. */
        finishPolishReview(total);
      } else if (nextIdxLearn >= total && inPolishReview()) {
        Sfx.play('drill_loop_restart');
        toast(uiT('plPolishLoopDone'), 'loop');
        P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false };
        resetDrillState();
        requestScrollReset();
        renderPlayer();
      } else if (nextIdxLearn >= total) {
        var ds = dstate();
        ds.p = true;
        ds.last = total;
        state.done[dk()] = ds;
        save();
        if (lessonCountedFor !== dk()) {
          lessonCountedFor = dk();
          if (typeof trackLessonComplete === 'function') trackLessonComplete();
        }

        if (state.loopLesson) {
          Sfx.play('drill_loop_restart');
          var loopMsg = state.filterHesitated ? 'Polish list completed! Looping...' : 'Lesson complete! Looping back to prompt 1...';
          toast(loopMsg, 'loop');
          P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false };
        } else {
          Sound.bowl();
          P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: true };
          var finishMsg = state.filterHesitated ? 'All hesitated prompts in review completed!' : 'Lesson complete!';
          toast(finishMsg, 'sparkle');
        }
        resetDrillState();
        requestScrollReset();
        renderPlayer();
        renderSidebar();
      } else {
        P.i = nextIdxLearn;
        P.s = 0;
        noteLessonReach();
        save();
        resetDrillState();
        Sound.click();
        requestScrollReset();
        renderPlayer();
      }
    }
  };

  function sameCardText(a, b) {
    var ca = cleanTestString(a || ''), cb = cleanTestString(b || '');
    return !!ca && ca === cb;
  }

  function swapCardIdentity(a, b) {
    var tmpIdx = a.pairIdx, tmpPrompt = a.prompt, tmpPron = a.pron;
    a.pairIdx = b.pairIdx; a.prompt = b.prompt; a.pron = b.pron;
    b.pairIdx = tmpIdx; b.prompt = tmpPrompt; b.pron = tmpPron;
  }

  function findCard(cards, pairIdx) {
    for (var i = 0; i < cards.length; i++) if (cards[i].pairIdx === pairIdx) return cards[i];
    return null;
  }

  /* Neither chosen card is matched yet (guarded by the caller), so the true partners
     found here are unmatched too. Swap only when the twin reads exactly the same. */
  function resolveTwinCards(leftCard, rightCard) {
    var trueRight = findCard(matchState.rightCards, leftCard.pairIdx);
    if (trueRight && trueRight !== rightCard && sameCardText(trueRight.text, rightCard.text)) {
      swapCardIdentity(trueRight, rightCard);
      return;
    }
    var trueLeft = findCard(matchState.leftCards, rightCard.pairIdx);
    if (trueLeft && trueLeft !== leftCard && sameCardText(trueLeft.text, leftCard.text)) {
      swapCardIdentity(trueLeft, leftCard);
    }
  }

  window.handleMatchCardClick = function (side, card, prompts) {
    if (matchState.busy || matchState.boardCompleted) return;
    if (matchState.matchedPairIds.indexOf(card.pairIdx) !== -1) return;

    if (side === 'left') {
      if (matchState.selectedLeftId === card.id) {
        matchState.selectedLeftId = null;
      } else {
        matchState.selectedLeftId = card.id;
        Sound.click();
      }
    } else {
      if (matchState.selectedRightId === card.id) {
        matchState.selectedRightId = null;
      } else {
        matchState.selectedRightId = card.id;
        Sound.click();
      }
    }

    // Check if both sides have a selection
    if (matchState.selectedLeftId && matchState.selectedRightId) {
      matchState.attempts++;

      var leftCard = null;
      for (var l = 0; l < matchState.leftCards.length; l++) {
        if (matchState.leftCards[l].id === matchState.selectedLeftId) {
          leftCard = matchState.leftCards[l];
          break;
        }
      }

      var rightCard = null;
      for (var r = 0; r < matchState.rightCards.length; r++) {
        if (matchState.rightCards[r].id === matchState.selectedRightId) {
          rightCard = matchState.rightCards[r];
          break;
        }
      }

      /* Twin cards: two prompts on one board can share an answer (`He is at home` /
         `She is at home` → one gender-neutral sentence) or a cue. The learner cannot tell
         such twins apart, so pairing with either is correct: swap the twins' identities
         so the chosen card becomes the true partner, and score it as a match. */
      if (leftCard && rightCard && leftCard.pairIdx !== rightCard.pairIdx) {
        resolveTwinCards(leftCard, rightCard);
      }

      if (leftCard && rightCard) {
        if (leftCard.pairIdx === rightCard.pairIdx) {
          // MATCH!
          matchState.busy = true;
          var lElMatch = document.querySelector('[data-card-id="' + leftCard.id + '"]');
          var rElMatch = document.querySelector('[data-card-id="' + rightCard.id + '"]');
          if (lElMatch) lElMatch.classList.add('match-connected');
          if (rElMatch) rElMatch.classList.add('match-connected');

          triggerHaptic('correct');
          Sfx.play('match_connect', { step: matchState.matchedPairIds.length + 1 });
          TTS.speak(rightCard.prompt.ans, targetLang());

          // Retrieve teacher insight child analogy if available
          if (typeof getSpecificGrammarInsight === 'function') {
            var ins = getSpecificGrammarInsight(rightCard.prompt.ans, rightCard.prompt.en, null, null, rightCard.prompt.id);
            if (ins && ins.child) {
              matchState.lastMatchedInsight = ins.child;
            }
          }

          setTimeout(function () {
            matchState.matchedPairIds.push(leftCard.pairIdx);
            matchState.selectedLeftId = null;
            matchState.selectedRightId = null;
            matchState.busy = false;

            /* Announce the completed pair and what is left, without moving focus — the next
               tile is still keyboard-reachable where the learner left it. */
            if (typeof announceDrill === 'function') {
              var leftPairs = Math.max(0, matchState.boardPrompts.length - matchState.matchedPairIds.length);
              announceDrill('Matched: ' + announceTargetText(rightCard.prompt) + '. ' +
                (leftPairs === 0 ? 'Board cleared.' : leftPairs + (leftPairs === 1 ? ' pair left.' : ' pairs left.')));
            }

            // Check if board complete
            if (matchState.matchedPairIds.length >= matchState.boardPrompts.length) {
              matchState.boardCompleted = true;
              Sfx.play('match_board_clear');
              triggerHaptic('celebrate');

              if (activeTest && !matchState.batchRecorded) {
                recordMatchResult(activeTest, matchState.boardPrompts, matchState.perPromptMistakes);
                matchState.batchRecorded = true;
              }
            }

            renderPlayer();

            // A cleared board plus the stats card pushes the "Next Board"
            // action below the fold on a phone, so bring the card into view.
            requestAnimationFrame(function () {
              var doneCard = document.querySelector('.match-complete-card');
              if (!doneCard || doneCard.getBoundingClientRect().bottom <= window.innerHeight) return;
              var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              doneCard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
            });
          }, 320);
        } else {
          // MISMATCH!
          if (typeof announceDrill === 'function') announceDrill('Not a match. Try again.');
          matchState.mistakes++;
          matchState.perPromptMistakes[leftCard.pairIdx] = (matchState.perPromptMistakes[leftCard.pairIdx] || 0) + 1;
          matchState.perPromptMistakes[rightCard.pairIdx] = (matchState.perPromptMistakes[rightCard.pairIdx] || 0) + 1;
          triggerHaptic('click');
          Sfx.play('match_miss');

          matchState.busy = true;

          // Add mismatch animation classes to tiles
          var lEl = document.querySelector('[data-card-id="' + leftCard.id + '"]');
          var rEl = document.querySelector('[data-card-id="' + rightCard.id + '"]');
          if (lEl) lEl.classList.add('mismatch');
          if (rEl) rEl.classList.add('mismatch');

          setTimeout(function () {
            matchState.selectedLeftId = null;
            matchState.selectedRightId = null;
            matchState.busy = false;
            renderPlayer();
          }, 450);
        }
      }
    } else {
      renderPlayer();
    }
  };

  window.renderMatchBoard = function (card, prompts) {
    if (!card || !prompts || !prompts.length) return;

    var currentChunkSize = getBoardChunkSize(prompts.length, P.i);
    if (currentChunkSize <= 0) return;

    var boardKey = dk() + ':' + P.i + ':' + (P.cycle || 0) + (activeTest ? (':' + activeTest.startTime) : '');

    if (matchState.key !== boardKey) {
      var slice = prompts.slice(P.i, P.i + currentChunkSize);

      var leftArr = [];
      var rightArr = [];

      slice.forEach(function (p, idx) {
        p._pairIdx = idx;
        leftArr.push({
          id: 'L_' + idx,
          pairIdx: idx,
          text: p.en,
          prompt: p
        });
        rightArr.push({
          id: 'R_' + idx,
          pairIdx: idx,
          text: p.ans,
          pron: p.pron,
          prompt: p
        });
      });

      matchState.key = boardKey;
      matchState.boardPrompts = slice;
      matchState.leftCards = shuffleArray(leftArr);
      matchState.rightCards = shuffleArray(rightArr);
      matchState.selectedLeftId = null;
      matchState.selectedRightId = null;
      matchState.matchedPairIds = [];
      matchState.attempts = 0;
      matchState.mistakes = 0;
      matchState.perPromptMistakes = {};
      matchState.startTime = Date.now();
      matchState.boardCompleted = false;
      matchState.batchRecorded = false;
      matchState.lastMatchedInsight = null;
      matchState.busy = false;
    }

    var zone = el('div', 'match-zone');

    // No board header: the progress row already shows the pair/total count
    // and the board-complete card reports the final tally, so the strip was
    // 80px of duplicated numbers above every board.

    // Board Grid
    var grid = el('div', 'match-board-grid');

    // Left Column (English prompts) — no column header: the two sides are
    // self-evident once you start matching.
    var leftCol = el('div', 'match-column match-col-left');

    matchState.leftCards.forEach(function (item) {
      var tile = el('button', 'match-tile');
      tile.setAttribute('data-card-id', item.id);
      var isMatched = (matchState.matchedPairIds.indexOf(item.pairIdx) !== -1);
      var isSelected = (matchState.selectedLeftId === item.id);

      if (isMatched) tile.classList.add('matched');
      if (isSelected) tile.classList.add('selected');

      var textSpan = appendRomanText(el('div', 'match-tile-text'), item.text);
      tile.appendChild(textSpan);

      tile.addEventListener('click', function () {
        handleMatchCardClick('left', item, prompts);
      });

      leftCol.appendChild(tile);
    });
    grid.appendChild(leftCol);

    // Right Column (Target Language) — header intentionally omitted
    var rightCol = el('div', 'match-column match-col-right');

    matchState.rightCards.forEach(function (item) {
      var tile = el('button', 'match-tile');
      tile.setAttribute('data-card-id', item.id);
      var isMatched = (matchState.matchedPairIds.indexOf(item.pairIdx) !== -1);
      var isSelected = (matchState.selectedRightId === item.id);

      if (isMatched) tile.classList.add('matched');
      if (isSelected) tile.classList.add('selected');

      var textSpan = el('div', 'match-tile-text', item.text);
      textSpan.lang = langOf();
      tile.appendChild(textSpan);

      /* Tier 2 — the Romanised line, when the language has one, so a learner can
         read the target and still meet the script above it. */
      var matchReading = promptTranslit(item.prompt);
      if (matchReading) {
        tile.appendChild(el('div', 'match-tile-roman', matchReading));
      }

      if (item.pron) {
        var pronSpan = el('div', 'match-tile-pron', item.pron);
        tile.appendChild(pronSpan);
      }

      tile.addEventListener('click', function () {
        handleMatchCardClick('right', item, prompts);
      });

      rightCol.appendChild(tile);
    });
    grid.appendChild(rightCol);

    zone.appendChild(grid);

    // Teacher insight strip (if available from latest correct match).
    // Deferred until after the completion card so that, once a board is
    // cleared, "Board Cleared" + "Next Board" sit directly under the grid
    // instead of being pushed below the insight strip.
    var insStrip = null;
    if (matchState.lastMatchedInsight) {
      insStrip = el('div', 'match-insight-strip');
      insStrip.innerHTML = ICONS.svg('bulb') + ' <strong>Teacher Insight</strong>: ' + matchState.lastMatchedInsight;
    }

    // Board Completion Card
    if (matchState.boardCompleted) {
      var compCard = el('div', 'match-complete-card');
      var compBadge = el('div', 'match-complete-badge');
      compBadge.innerHTML = ICONS.svg('sparkle');
      var compTitle = el('div', 'match-complete-title', uiT('ux_BoardCleared'));
      var isLastBoard = (P.i + matchState.boardPrompts.length >= prompts.length);
      var compSub = el('div', 'match-complete-sub', isLastBoard ? (activeTest ? 'All test boards completed!' : 'All lesson boards cleared!') : 'Great rhythm. Ready for the next set of building blocks?');

      compCard.appendChild(compBadge);
      compCard.appendChild(compTitle);
      compCard.appendChild(compSub);

      var statsRow = el('div', 'match-complete-stats');
      var statPairs = el('div', 'match-stat-item');
      statPairs.appendChild(el('div', 'match-stat-val', matchState.boardPrompts.length + '/' + matchState.boardPrompts.length));
      statPairs.appendChild(el('div', 'match-stat-lbl', uiT('ux_Pairs')));
      statsRow.appendChild(statPairs);

      var statMistakes = el('div', 'match-stat-item');
      statMistakes.appendChild(el('div', 'match-stat-val', '' + matchState.mistakes));
      statMistakes.appendChild(el('div', 'match-stat-lbl', uiT('ux_MisClicks')));
      statsRow.appendChild(statMistakes);

      var accuracy = Math.round((matchState.boardPrompts.length / Math.max(matchState.boardPrompts.length, matchState.attempts)) * 100);
      var statAcc = el('div', 'match-stat-item');
      statAcc.appendChild(el('div', 'match-stat-val', accuracy + '%'));
      statAcc.appendChild(el('div', 'match-stat-lbl', uiT('ux_Accuracy')));
      statsRow.appendChild(statAcc);

      var elapsedSec = ((Date.now() - (matchState.startTime || Date.now())) / 1000).toFixed(1);
      var statTime = el('div', 'match-stat-item');
      statTime.appendChild(el('div', 'match-stat-val', elapsedSec + 's'));
      statTime.appendChild(el('div', 'match-stat-lbl', uiT('ux_Speed')));
      statsRow.appendChild(statTime);

      compCard.appendChild(statsRow);

      var acts = el('div', 'match-complete-actions');
      var nextBtnLabel = isLastBoard ? (activeTest ? 'Finish Test & See Scorecard ' : 'Complete Lesson ') : 'Next Board ';
      var nextBtn = el('button', 'block-btn block-btn-primary');
      nextBtn.innerHTML = nextBtnLabel + ICONS.svg(isLastBoard && !activeTest ? 'sparkle' : 'arrow_right');
      nextBtn.style.padding = '12px 24px';
      nextBtn.style.fontSize = '1rem';
      nextBtn.addEventListener('click', function () {
        advanceMatchBoard(prompts);
      });
      acts.appendChild(nextBtn);
      compCard.appendChild(acts);

      zone.appendChild(compCard);
    }

    if (insStrip) zone.appendChild(insStrip);

    card.appendChild(zone);
  };

})();
