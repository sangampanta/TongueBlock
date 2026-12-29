      /* ---------- Screen Wake Lock Controller ---------- */
      var wakeLockSentinel = null;
      var wakeVideo = null;

      function acquireWakeLock() {
        // 1. Try modern native Screen Wake Lock API (iOS 16.4+, Android Chrome, Desktop)
        if ('wakeLock' in navigator && navigator.wakeLock && navigator.wakeLock.request) {
          navigator.wakeLock.request('screen').then(function (sentinel) {
            wakeLockSentinel = sentinel;
            wakeLockSentinel.addEventListener('release', function () {
              wakeLockSentinel = null;
            });
            updateAutoPlayStatus();
          }).catch(function () {
            // Fallback to video wake lock if native request is denied or unsupported
            startVideoWakeLock();
          });
        } else {
          startVideoWakeLock();
        }
      }

      function releaseWakeLock() {
        if (wakeLockSentinel) {
          try { wakeLockSentinel.release(); } catch (e) {}
          wakeLockSentinel = null;
        }
        stopVideoWakeLock();
      }

      function startVideoWakeLock() {
        if (!wakeVideo) {
          try {
            var canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            var ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#000000';
              ctx.fillRect(0, 0, 1, 1);
            }
            if (canvas.captureStream) {
              var stream = canvas.captureStream(1);
              wakeVideo = document.createElement('video');
              wakeVideo.setAttribute('playsinline', '');
              wakeVideo.setAttribute('webkit-playsinline', '');
              wakeVideo.muted = true;
              wakeVideo.srcObject = stream;
              wakeVideo.style.cssText = 'position:fixed; opacity:0.001; pointer-events:none; width:1px; height:1px; top:-10px; left:-10px; z-index:-1;';
              document.body.appendChild(wakeVideo);
              wakeVideo.play().catch(function () {});
            }
          } catch (e) {}
        } else {
          try { wakeVideo.play().catch(function () {}); } catch (e) {}
        }
      }

      function stopVideoWakeLock() {
        if (wakeVideo) {
          try {
            wakeVideo.pause();
            if (wakeVideo.parentNode) wakeVideo.parentNode.removeChild(wakeVideo);
          } catch (e) {}
          wakeVideo = null;
        }
      }

      /* ---------- Hands-free background telemetry & self-recovery ----------
         Screen-off hands-free is the one flow exercised where nothing can be inspected: the
         phone is in a pocket with the screen locked. Two cheap timers make its health
         observable and self-healing:
           - a 20 s heartbeat records phase, prompt, carrier state and voice route, so a
             frozen WebContent process later shows up as a gap between heartbeats;
           - a 10 s stall watchdog re-drives the cadence when hands-free is active but no
             timer is pending, no audio is owed and the phase has not changed for 25 s.
         While the process is genuinely suspended both timers freeze with it (nothing can run
         there); the gap they leave behind is the evidence that the fix has to explain. */
      var hfLastHeartbeat = 0;
      var hfLastRoute = '';
      var hfLastSessionRearm = 0;
      var hfSig = '';
      function hfDiag(event, data) {
        try { if (typeof TTS !== 'undefined' && TTS.logEvent) TTS.logEvent(event, data); } catch (e) {}
      }
      function hfCarrierState() {
        try {
          if (typeof TTS === 'undefined' || !TTS.carrierHealth) return 'unknown';
          var h = TTS.carrierHealth();
          if (!h.armed) return 'off';
          if (!h.exists) return 'missing';
          return h.paused ? 'paused' : 'playing';
        } catch (e) { return 'unknown'; }
      }
      function hfTick() {
        if (!autoPlay.active) { hfSig = ''; return; }
        var sig = autoPlay.phase + '|' + P.i + '|' + autoPlay.currentRep;
        if (sig !== hfSig) { hfSig = sig; autoPlay.lastProgressAt = Date.now(); }
      }
      function hfAnnounceRoute() {
        var route = '';
        try { route = (typeof TTS !== 'undefined' && TTS.networkRoute) ? TTS.networkRoute() : ''; } catch (e) {}
        if (!route || route === 'idle' || route === hfLastRoute) return;
        var prev = hfLastRoute;
        hfLastRoute = route;
        if (prev && prev !== 'idle') {
          if (route === 'device') toast(uiT('plNetLost'), 'sound_off');
          else toast(uiT('plNetBack'), 'check');
        }
        updateAutoPlayStatus();
      }
      var hfHeartbeatTimer = setInterval(function () {
        if (!autoPlay.active) return;
        hfTick();
        hfLastHeartbeat = Date.now();
        hfAnnounceRoute();
        hfDiag('hf-heartbeat', {
          phase: autoPlay.phase,
          rep: autoPlay.currentRep,
          i: P.i,
          hidden: document.visibilityState === 'hidden',
          carrier: hfCarrierState(),
          route: (function () { try { return TTS.networkRoute ? TTS.networkRoute() : ''; } catch (e) { return ''; } })(),
          /* 'ambient' here after a backgrounding is the WebKit audio-session wedge
             (bug 323104) that silences a tab which still reports success. */
          session: (function () { try { return navigator.audioSession ? navigator.audioSession.type : 'unsupported'; } catch (e) { return 'unknown'; } })()
        });
        /* Periodic audio-session re-cycle while hidden: WebKit can wedge a background tab's
           session into Ambient (bug 323104), which silences a page that still believes it is
           playing. Cycling the category between utterances repopulates it; once per 10 min is
           enough insurance and never lands in the middle of a clip. */
        if (document.visibilityState === 'hidden' &&
            !(typeof TTS !== 'undefined' && TTS.isBusy && TTS.isBusy()) &&
            Date.now() - hfLastSessionRearm > 600000 &&
            typeof TTS.rearmAudioSession === 'function') {
          hfLastSessionRearm = Date.now();
          TTS.rearmAudioSession();
        }
      }, 20000);
      var hfStallTimer = setInterval(function () {
        if (!autoPlay.active) return;
        hfTick();
        if (autoPlay.timer || autoPlay.coachTimer || autoPlay.coachInactivityTimer) return;
        if (typeof TTS !== 'undefined' && TTS.isBusy && TTS.isBusy()) return;
        if (Date.now() - (autoPlay.lastProgressAt || 0) < 25000) return;
        hfDiag('hf-stall-recover', { phase: autoPlay.phase, i: P.i, carrier: hfCarrierState() });
        autoPlay.lastProgressAt = Date.now();
        if (typeof TTS !== 'undefined' && TTS.startKeepAlive) TTS.startKeepAlive();
        runAutoPlayStep();
      }, 10000);

      // Re-acquire the wake lock on return and re-arm the audio carrier in BOTH directions:
      // hiding the app is the exact moment the platform decides whether the audio session — and
      // with it our timers — survives, so it must never be the one moment no carrier is playing.
      // Coming back is also the one moment a suspended session can be re-claimed safely: re-cycle
      // the iOS audio-session category (WebKit bug 323104), probe a dead voice endpoint and
      // compare the heartbeat clock with wall time to record a suspension gap.
      document.addEventListener('visibilitychange', function () {
        var hidden = document.visibilityState === 'hidden';
        if (hidden) {
          hfDiag('page-hidden', { phase: autoPlay.phase, i: P.i });
          if (autoPlay.active) TTS.startKeepAlive();
          return;
        }
        var gap = hfLastHeartbeat ? (Date.now() - hfLastHeartbeat) : 0;
        hfDiag('page-visible', { phase: autoPlay.phase, i: P.i, heartbeatGapMs: gap });
        if (!autoPlay.active) return;
        if (gap > 45000) hfDiag('hf-suspend-gap', { gapMs: gap, i: P.i, phase: autoPlay.phase });
        acquireWakeLock();
        if (typeof TTS.rearmAudioSession === 'function') TTS.rearmAudioSession();
        if (typeof TTS.probeNow === 'function') TTS.probeNow();
        TTS.startKeepAlive();
      });

      /* ---------- Media Session & Lock-Screen Controller ---------- */
      var _tbArtwork = null;
      function getTongueBlockArtwork() {
        return [{ src: '__ICON_256__', sizes: '256x256', type: 'image/png' }];
      }
      function getTongueBlockArtworkLegacy() {
        if (!_tbArtwork) {
          try {
            var c = document.createElement('canvas');
            c.width = 512;
            c.height = 512;
            var ctx = c.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#2563eb';
              if (ctx.roundRect) {
                ctx.beginPath();
                ctx.roundRect(0, 0, 512, 512, 128);
                ctx.fill();
              } else {
                ctx.fillRect(0, 0, 512, 512);
              }
              // White Block-style brick bars
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(140, 150, 232, 44);
              ctx.fillRect(140, 234, 150, 44);
              ctx.fillRect(140, 318, 232, 44);
              _tbArtwork = c.toDataURL('image/png');
            }
          } catch (e) {}
        }
        return _tbArtwork ? [
          { src: _tbArtwork, sizes: '512x512', type: 'image/png' }
        ] : [];
      }

      function updateMediaSession(p, phase) {
        if (!('mediaSession' in navigator)) return;
        try {
          var d = day();
          var prompts = getActivePrompts(d);
          var total = prompts ? prompts.length : 0;
          var curNum = (P.i + 1);
          var langLabel = langName();
          /* COURSE days carry `title` and `module` (never `name`), so the old fallback
             printed the 0-based lesson number on the lock screen ("Lesson 0"). */
          var trackName = (d && (d.title || d.module)) ? String(d.title || d.module).trim() : ('Lesson ' + (state.day + 1));
          /* A combined re-study session spans lessons, so its own title is the truthful
             lock-screen line rather than the first prompt's lesson. */
          if (activeTest && activeTest.type === 'recap') trackName = activeTest.title || 'Re-study';

          if (!p || phase === 'idle') {
            navigator.mediaSession.playbackState = 'paused';
            return;
          }

          var title = (p.en || 'TongueBlock').replace(/[`*_$]+/g, '');
          var artist = langLabel + ' · ' + trackName + ' · ' + curNum + '/' + total;

          if (phase === 'target' && p.ans) {
            title = p.ans.replace(/[`*_$]+/g, '');
            artist = langLabel + ' · ' + (p.en || '') + ' · ' + curNum + '/' + total;
          } else if (phase === 'coach') {
            title = uiT('plTeacherInsight');
            artist = langLabel + ' · ' + (p.en || '') + ' · ' + curNum + '/' + total;
          } else if (phase === 'pause') {
            artist = uiT('plSayAloudIn', { lang: langLabel }) + ' · ' + curNum + '/' + total;
          }

          navigator.mediaSession.metadata = new MediaMetadata({
            title: title,
            artist: artist,
            album: 'TongueBlock — The Building-Block Method',
            artwork: getTongueBlockArtwork()
          });
          navigator.mediaSession.playbackState = autoPlay.active ? 'playing' : 'paused';
        } catch (e) {}
      }

      var mediaSessionHandlersBound = false;
      function setupMediaSessionHandlers() {
        if (!('mediaSession' in navigator) || mediaSessionHandlersBound) return;
        try {
          navigator.mediaSession.setActionHandler('play', function () {
            if (!autoPlay.active) {
              startAutoPlay();
            }
          });
          navigator.mediaSession.setActionHandler('pause', function () {
            if (autoPlay.active) {
              stopAutoPlay('media-session-pause');
            }
          });
          navigator.mediaSession.setActionHandler('nexttrack', function () {
            skipAutoPlayPrompt(1);
          });
          navigator.mediaSession.setActionHandler('previoustrack', function () {
            skipAutoPlayPrompt(-1);
          });
          mediaSessionHandlersBound = true;
        } catch (e) {}
      }

      function skipAutoPlayPrompt(delta) {
        if (!autoPlay.active) return;
        var d = day();
        var prompts = getActivePrompts(d);
        if (!prompts.length) return;
        var nxt = P.i + delta;
        if (nxt < 0) nxt = 0;
        if (autoPlay.timer) { clearTimeout(autoPlay.timer); autoPlay.timer = null; }
        if (autoPlay.coachTimer) { clearTimeout(autoPlay.coachTimer); autoPlay.coachTimer = null; }
        if (autoPlay.coachInactivityTimer) { clearTimeout(autoPlay.coachInactivityTimer); autoPlay.coachInactivityTimer = null; }
        TTS.stop();
        if (nxt >= prompts.length) {
          handleAutoPlayComplete(prompts);
          return;
        }
        P.i = nxt;
        P.s = 0;
        save();
        renderSidebar();
        renderPlayer();
        runAutoPlayStep();
      }

      /* ---------- Hands-Free Auto-Play Controller ---------- */
      /* The pause is sized for PRODUCTION, not comprehension: the learner has to say the target
         sentence, which is usually longer than the English cue ("Mitä kuuluu?" is 2 words,
         "Minulle kuuluu hyvää, kiitos." is 5). Scaling on the English cue alone therefore
         under-served exactly the prompts that needed the most time, so the target answer drives
         the count and the English cue stays a floor — nothing that was already long shrinks. */
      function calculateDynamicPause(prompt, baseSec) {
        var p = prompt || {};
        function words(txt) { return String(txt || '').trim().split(/\s+/).filter(Boolean).length; }
        var enWords = words(p.en);
        /* A target answer counts for 0.8 of an English word: the learner reads the cue in their
           own language and builds in the target one, but does not re-invent the content. */
        var ansWords = words(p.ans) * 0.8;
        var effWords = Math.max(enWords, ansWords);
        var extra = Math.min(4.5, Math.max(0, (effWords - 3) * 0.35));
        var mult = thinkTimeMult();
        /* Ceiling scales WITH the multiplier (see THINK_TIME_LEVELS in 01_constants.js), so the
           three levels differ only in height, never in shape. */
        return Math.min(10.0 * mult, (baseSec + extra) * mult);
      }

      /* Playback controls share the existing audio engine. The context is transient:
         ordinary lesson positions and playlist progress remain the persistence owners. */
      var handsFreeContext = null;
      var playerChromeObserver = null;
      function handsFreeContextKey() {
        return activeTest ? 'test:' + activeTest.id + ':' + (activeTest.recapPhase || '')
          : dk() + (state.filterHesitated ? ':review' : ':lesson');
      }
      function handsFreeTransportVisible() {
        var allowed = activeTest ? activeTest.type === 'recap' && activeTest.recapPhase === 'study'
          : state.mode === 'spoken' || state.mode === 'block';
        return allowed && handsFreeContext === handsFreeContextKey() && !!day() && !P.reviewing;
      }
      function handsFreeStatusText() {
        if (!autoPlay.active) return uiT('plPaused');
        var labels = { en: uiT('plListenPrompt'), target: uiT('plListenAnswer', { lang: langName() }),
          coach: uiT('plTeacherTip'),
          transition: uiT('plMovingNext'), idle: uiT('plPreparingAudio') };
        var text = autoPlay.phase === 'pause' ? uiT('plYourTurn') : (labels[autoPlay.phase] || uiT('plPlaying'));
        try {
          if (TTS.audioHealth && TTS.audioHealth().networkTrouble) text += ' · ' + uiT('plDeviceVoice');
        } catch (e) {}
        return text;
      }
      function renderHandsFreeTransport(parent, prompts) {
        if (!handsFreeTransportVisible() || !prompts.length) return;
        var dock = el('section', 'hf-transport');
        dock.id = 'handsFreeTransport';
        dock.setAttribute('role', 'region');
        dock.setAttribute('aria-label', langName() + ' hands-free playback');
        var head = el('div', 'hf-head');
        var title = el('div', 'hf-title');
        appendRomanText(title, journeyIsCurrent() ? 'Everyday foundations' : (activeTest ? activeTest.title : day().title), state.lang);
        head.appendChild(title);
        var exit = el('button', 'hf-close'); exit.type = 'button';
        exit.id = 'hfTransportExit'; exit.title = uiT('plExitHf');
        exit.setAttribute('aria-label', uiT('plExitHfAria'));
        exit.appendChild(ICONS.get('close'));
        exit.addEventListener('click', function () {
          Sfx.play('ui_close_panel');
          stopAutoPlay('manual-practice');
          var card = $('drillCard');
          if (card) { card.tabIndex = -1; try { card.focus({ preventScroll: true }); } catch (e) { card.focus(); } }
        });
        head.appendChild(exit); dock.appendChild(head);
        var meta = uiT('plDockMeta', { lang: langName(), i: P.i + 1, n: prompts.length });
        if (journeyIsCurrent()) {
          var route = journeyRoute(state.lang);
          var pos = route.entries.map(function (entry) { return entry.id; }).indexOf(day().id);
          meta = 'Lesson ' + (pos + 1) + ' of ' + route.entries.length + ' · ' + meta;
        }
        dock.appendChild(el('div', 'hf-meta', meta));
        var status = el('div', 'hf-status', handsFreeStatusText()); status.id = 'hfTransportStatus';
        dock.appendChild(status);
        var controls = el('div', 'hf-controls');
        function transportButton(id, icon, label, action, primary) {
          var b = el('button', 'hf-button' + (primary ? ' hf-primary' : ''));
          b.id = id; b.type = 'button'; b.title = label;
          b.setAttribute('aria-label', label + ' in hands-free playback');
          b.appendChild(ICONS.get(icon)); b.appendChild(el('span', 'hf-button-label', label));
          b.addEventListener('click', function () { Sfx.play(primary ? 'ui_tap_primary' : 'ui_tap_nav'); action(); });
          controls.appendChild(b); return b;
        }
        function move(delta) {
          if (autoPlay.active) { skipAutoPlayPrompt(delta); return; }
          TTS.stop();
          P.i = Math.max(0, Math.min(prompts.length - 1, P.i + delta));
          P.s = 0; resetDrillState(); save(); renderPlayer();
        }
        var previous = transportButton('hfTransportPrevious', 'arrow_left', 'Previous', function () { move(-1); });
        previous.disabled = P.i === 0;
        transportButton('hfTransportToggle', autoPlay.active ? 'pause' : 'play', autoPlay.active ? 'Pause' : 'Resume', function () {
          if (autoPlay.active) stopAutoPlay('user-pause'); else startAutoPlay();
        }, true);
        transportButton('hfTransportReplay', 'reset', 'Replay', function () {
          if (autoPlay.active) skipAutoPlayPrompt(0); else startAutoPlay();
        }).title = uiT('plReplayHf');
        var next = transportButton('hfTransportNext', 'arrow_right', 'Next', function () { move(1); });
        next.disabled = !autoPlay.active && P.i === prompts.length - 1;
        dock.appendChild(controls); parent.appendChild(dock);
      }
      function measurePlayerChrome() {
        var inApp = !$('viewApp').classList.contains('hidden');
        var mobile = window.matchMedia('(max-width: 920px)').matches;
        var bar = inApp && (mobile && $('handsFreeTransport') || (!handsFreeTransportVisible() && document.querySelector('#drillCard .player-nav')));
        var height = bar ? Math.ceil(bar.getBoundingClientRect().height) : 0;
        document.documentElement.style.setProperty('--actionbar-h', height + 'px');
        if (playerChromeObserver) playerChromeObserver.disconnect();
        if (bar && typeof ResizeObserver !== 'undefined') {
          playerChromeObserver = new ResizeObserver(function () {
            document.documentElement.style.setProperty('--actionbar-h', Math.ceil(bar.getBoundingClientRect().height) + 'px');
          });
          playerChromeObserver.observe(bar);
        }
      }

      function updateAutoPlayStatus() {
        var transportStatus = $('hfTransportStatus');
        if (transportStatus) transportStatus.textContent = handsFreeStatusText();
        var banner = $('autoPlayBanner');
        if (banner) {
          var langLabel = langName();
          var statusText = '';
          var statusIcon = 'handsfree';
          var pairNum = autoPlay.currentRep || 1;
          var cadenceLabel = (pairNum === 1) ? uiT('plCadNatural') : (pairNum === 2 ? uiT('plCadArticulated') : uiT('plCadFluency'));
          /* The combined re-study study pass runs one call/pause/answer cycle per prompt through
             this same engine, so its banner names the pass instead of a "Pair n/3" lesson rep. */
          var recapStudy = !!(activeTest && activeTest.type === 'recap' && activeTest.recapPhase === 'study');
          var repPrefix = recapStudy ? '' : (uiT('plPair', { n: pairNum, m: autoPlay.maxReps }) + ' · ');
          if (autoPlay.phase === 'en') {
            statusText = repPrefix + uiT('plSpeakingPrompt');
          } else if (autoPlay.phase === 'pause') {
            var pDur = autoPlay.currentPause ? (' (' + autoPlay.currentPause.toFixed(1) + 's)') : '';
            statusIcon = 'hourglass';
            statusText = repPrefix + uiT('plSayItIn', { lang: langLabel, dur: pDur });
          } else if (autoPlay.phase === 'target') {
            statusIcon = 'sound_on';
            statusText = recapStudy
              ? uiT('plResponse', { lang: langLabel })
              : (uiT('plPair', { n: pairNum, m: autoPlay.maxReps }) + ' (' + cadenceLabel + ') · ' + uiT('plResponse', { lang: langLabel }));
          } else if (autoPlay.phase === 'coach') {
            statusIcon = 'bulb';
            statusText = uiT('plCoachStatus');
          }
          var statusExtra = '';
          if (recapStudy) {
            statusExtra += ' · ' + ICONS.svg('book') + ' ' + escapeHTML(uiT('plRestudyPass'));
          } else {
            if (state.filterHesitated) {
              statusExtra += ' · ' + ICONS.svg('sprout') + ' ' + escapeHTML(uiT('plPolishMode'));
            }
            if (journeyIsCurrent()) {
              statusExtra += ' · ' + ICONS.svg('handsfree') + ' ' + escapeHTML(uiT('everydayFoundations'));
            } else if (state.loopLesson) {
              statusExtra += ' · ' + ICONS.svg(stageRadioActive() ? 'radio_wave' : 'loop') + ' ' + escapeHTML(stageRadioActive() ? uiT('stageRadio') : uiT('plLooping'));
            }
          }
          /* The voice route is a session-level decision, and the learner deserves to know when
             the phone's own voice has taken over because the network went away. */
          try {
            if (TTS.networkRoute && TTS.audioHealth && TTS.networkRoute() === 'device' && TTS.audioHealth().networkTrouble) {
              statusExtra += ' · ' + ICONS.svg('sound_off') + ' ' + escapeHTML(uiT('plOfflineVoice'));
            }
          } catch (e) {}
          /* No "Screen Awake" chip: the carrier element keeps the session (and the flow) alive
             with the screen off, so advertising a held wake lock was both noise and a promise
             the app does not need to make. The wake lock itself is unchanged. */
          banner.innerHTML = '<span class="autoplay-pulse"></span>' + ICONS.svg(statusIcon) + '<span>' + statusText + statusExtra + '</span>';
        }
        var repBadge = $('autoRepBadge');
        if (repBadge) {
          if (autoPlay.active && autoPlay.currentRep > 0) {
            var pairNum2 = autoPlay.currentRep;
            var cLabel = (pairNum2 === 1) ? 'Natural' : (pairNum2 === 2 ? '0.78x Articulated' : '1.06x Fluency');
            repBadge.style.display = 'inline-block';
            repBadge.textContent = uiT('plPair', { n: pairNum2, m: autoPlay.maxReps }) + ' · ' + cLabel;
          } else {
            repBadge.style.display = 'none';
          }
        }
      }

      function stopAutoPlay(reason) {
        if (reason && reason !== 'user-pause' && reason !== 'media-session-pause') handsFreeContext = null;
        hfDiag('hf-stop', { reason: reason || 'user', phase: autoPlay.phase, i: P.i, carrier: hfCarrierState() });
        if (autoPlay.timer) { clearTimeout(autoPlay.timer); autoPlay.timer = null; }
        if (autoPlay.coachTimer) { clearTimeout(autoPlay.coachTimer); autoPlay.coachTimer = null; }
        if (autoPlay.coachInactivityTimer) { clearTimeout(autoPlay.coachInactivityTimer); autoPlay.coachInactivityTimer = null; }
        autoPlay.active = false;
        autoPlay.phase = 'idle';
        if (!activeTest) save();
        autoPlay.currentRep = 0;
        autoPlay.lastProgressAt = 0;
        hfSig = '';
        TTS.stop();
        TTS.stopKeepAlive();
        releaseWakeLock();
        updateMediaSession(null, 'idle');
        renderPlayer();
      }

      function startAutoPlay() {
        /* A combined re-study session only drives this cadence during its study phase. In the
           gate test and on the study-complete card the player must not start hands-free playback
           over the assessment — a lock-screen Play press reaches this same function. */
        var recapTest = !!(activeTest && activeTest.type === 'recap');
        if (recapTest && activeTest.recapPhase !== 'study') return;
        handsFreeContext = handsFreeContextKey();
        if (autoPlay.timer) { clearTimeout(autoPlay.timer); autoPlay.timer = null; }
        if (autoPlay.coachTimer) { clearTimeout(autoPlay.coachTimer); autoPlay.coachTimer = null; }
        if (autoPlay.coachInactivityTimer) { clearTimeout(autoPlay.coachInactivityTimer); autoPlay.coachInactivityTimer = null; }
        /* The study pass replays each prompt once (call -> think -> answer); the three-repetition
           cadence belongs to ordinary Hands-Free lessons. */
        autoPlay.maxReps = recapTest ? 1 : 3;
        autoPlay.active = true;
        autoPlay.phase = 'en';
        autoPlay.currentRep = 0;
        autoPlay.counted = false;   // one lesson_complete per Hands-Free session, loops included
        P.reviewing = false;
        if (P.i === 0) {
          spokenCoachSpokenKeys = {};
        }
        if (P.s !== 0) {
          P.s = 0;
        }
        acquireWakeLock();
        setupMediaSessionHandlers();
        TTS.startKeepAlive();
        hfLastHeartbeat = Date.now();
        autoPlay.lastProgressAt = Date.now();
        hfSig = '';
        hfDiag('hf-start', {
          lang: state.lang || '',
          day: state.day,
          loop: (typeof state.loopLesson === 'boolean' ? state.loopLesson : ''),
          loopScope: state.loopScope || 'lesson',
          mode: state.mode || 'spoken',
          sec: autoPlay.sec,
          i: P.i,
          total: (function () { try { var pr = getActivePrompts(day()); return pr ? pr.length : 0; } catch (e) { return 0; } })()
        });
        if (typeof TTS.rearmAudioSession === 'function') TTS.rearmAudioSession();
        renderPlayer();
        var modeLabel = state.filterHesitated ? ' (' + uiT('plPolishMode') + ')' : (state.loopLesson ? (stageRadioActive() ? ' (' + uiT('stageRadio') + ')' : ' (' + uiT('plContinuousLoop') + ')') : '');
        if (recapTest) toast(uiT('plStudyFlow'), 'book');
        else toast(uiT('plHfStarted') + modeLabel, 'handsfree');
        runAutoPlayStep();
      }

      function handleAutoPlayComplete(prompts) {
        /* A combined re-study study pass has a custom prompt list, not a lesson: completing it must
           not mark the first lesson complete, count a lesson_complete, or loop. Hand the end of the
           pass to the recap session, which offers the gate test. */
        if (activeTest && activeTest.type === 'recap' && activeTest.recapPhase === 'study') {
          if (typeof recapOnStudyComplete === 'function') recapOnStudyComplete();
          return;
        }
        /* A polish pass plays a few flagged prompts: it never ticks the lesson complete, counts a
           lesson, advances a journey or hands over to Stage Radio. */
        var polishPass = inPolishReview();
        if (!polishPass) {
          var ds = dstate();
          ds.p = true;
          ds.last = prompts.length;
          state.done[dk()] = ds;
          save();
          renderSidebar();
          if (!autoPlay.counted) {
            autoPlay.counted = true;
            trackLessonComplete();
          }
          if (advanceJourney()) return;
        }
        if (state.loopLesson) {
          var radioNext = polishPass ? null : stageRadioNextDay();
          if (radioNext !== null && radioNext !== state.day) {
            advanceStageRadio(radioNext);
            return;
          }
          Sfx.play('drill_loop_restart');
          var loopMsg = state.filterHesitated ? uiT('plPolishLoopDone') : uiT('plLessonLoopDone');
          toast(loopMsg, 'loop');
          hfDiag('hf-loop-restart', { i: 0, loopScope: state.loopScope || 'lesson' });
          spokenCoachSpokenKeys = {}; // Reset coach memory so teacher explanations replay in every loop!
          P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false };
          resetDrillState();
          requestScrollReset();
          renderPlayer();
          TTS.startKeepAlive();
          autoPlay.timer = setTimeout(function () {
            if (autoPlay.active) runAutoPlayStep();
          }, 2000);
        } else {
          hfDiag('hf-complete', { i: P.i, loop: false });
          stopAutoPlay('lesson-complete');
          if (polishPass) { finishPolishReview(prompts.length); return; }
          Sound.bowl();
          P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: true };
          resetDrillState();
          requestScrollReset();
          renderPlayer();
          var finishMsg = state.filterHesitated ? uiT('plReviewPlayDone') : uiT('plLessonListened');
          toast(finishMsg, 'sparkle');
        }
      }

      /* ---------- Hands-Free cadence + look-ahead audio (Engaging-Learning-Journey §2.0.3) ----------
         The answer is spoken at three tempi; the rate is shared by the speaker and the warm-up
         below so both compute the same cache key in `02_audio.js`. */
      function handsFreeTargetRate(repNum) {
        var baseRate = state.speechRate || 0.95;
        if (repNum === 1) return baseRate * 1.0;                 // 1.0x Natural comprehension pace
        if (repNum === 2) return Math.max(0.65, baseRate * 0.78); // 0.78x Distinct micro-pronunciation breakdown
        return Math.min(1.25, baseRate * 1.06);                   // 1.06x Native conversational fluency & rhythm
      }

      /* While the learner is thinking during rep 1, fetch everything the next ~20 seconds will
         say: this answer at all three tempi and the next prompt's English call + first answer.
         On a walk with patchy data the answer then plays the instant the pause ends, and by the
         end of the first pass the whole lesson is in memory, so every later loop is gapless. */
      function warmHandsFreeAudio(prompts, idx) {
        if (!TTS.prefetch || !prompts || !prompts[idx]) return;
        var cur = prompts[idx];
        var tgtL = targetLang();
        var srcL = sourceLang();
        var curV = isDialogueLesson(null, idx, prompts.length) ? (idx % 2) : 0;
        for (var r = 1; r <= (autoPlay.maxReps || 3); r++) TTS.prefetch(cur.ans, tgtL, handsFreeTargetRate(r), curV);
        var nxt = prompts[idx + 1];
        if (nxt) {
          var nxtV = isDialogueLesson(null, idx + 1, prompts.length) ? ((idx + 1) % 2) : 0;
          TTS.prefetch(nxt.en, srcL, 1.0);
          TTS.prefetch(nxt.ans, tgtL, handsFreeTargetRate(1), nxtV);
        }
      }

      /* ---------- Dialogue Theater Mode & Folklore Character Arcs (Engaging-Learning-Journey §3.3, §6.1, §6.3) ----------
         Level 5 (Real-World Scenarios), Level 6 (Master Dialogues / Folklore), lessons with
         dialogue/conversation/roleplay in the title, AND the final 4 prompts of any lesson with
         >= 8 prompts (the End-of-Lesson Mini-Conversation Finale, §3.3) activate two-speaker
         Dialogue Theater: alternating between the language's two neural voices and showing the
         recent 2 turns above the active card. */
      function isMiniFinaleTurn(promptIdx, totalPrompts) {
        return typeof promptIdx === 'number' && typeof totalPrompts === 'number' &&
               totalPrompts >= 8 && promptIdx >= totalPrompts - 4;
      }

      function isDialogueLesson(dOverride, promptIdx, totalPrompts) {
        if (activeTest) return false;
        var lv = level();
        var lid = lv ? lv.id : state.level;
        if (lid === 'real_world_scenarios' || lid === 'master_dialogues') return true;
        var dNow = dOverride || day();
        var t = (dNow && dNow.title) ? dNow.title.toLowerCase() : '';
        if (t.indexOf('dialogue') !== -1 || t.indexOf('conversation') !== -1 || t.indexOf('roleplay') !== -1) return true;
        var tot = (typeof totalPrompts === 'number') ? totalPrompts : ((dNow && dNow.prompts) ? dNow.prompts.length : 0);
        var pIdx = (typeof promptIdx === 'number') ? promptIdx : P.i;
        return isMiniFinaleTurn(pIdx, tot);
      }

      function detectFolklorePersonas(dOverride) {
        var dNow = dOverride || day();
        var blob = ((dNow && dNow.title ? dNow.title : '') + ' ' + (dNow && dNow.module ? dNow.module : '')).toLowerCase();
        if (contentLang() === 'fi') {
          if (blob.indexOf('karhu') !== -1 || blob.indexOf('kettu') !== -1 || blob.indexOf('otso') !== -1 || blob.indexOf('folklore') !== -1) {
            return ['Otso Karhu', 'Viekas Kettu'];
          }
          if (blob.indexOf('sampo') !== -1 || blob.indexOf('kalevala') !== -1 || blob.indexOf('väinämöinen') !== -1 || blob.indexOf('louhi') !== -1) {
            return ['Väinämöinen', 'Louhi'];
          }
        } else if (contentLang() === 'et') {
          if (blob.indexOf('rebane') !== -1 || blob.indexOf('hunt') !== -1 || blob.indexOf('reinuvader') !== -1 || blob.indexOf('kriimsilm') !== -1 || blob.indexOf('karu') !== -1 || blob.indexOf('folklore') !== -1) {
            return ['Reinuvader Rebane', 'Hunt Kriimsilm'];
          }
        } else if (contentLang() === 'ne') {
          if (blob.indexOf('स्याल') !== -1 || blob.indexOf('बाघ') !== -1 || blob.indexOf('jackal') !== -1 || blob.indexOf('tiger') !== -1 || blob.indexOf('पञ्चतन्त्र') !== -1 || blob.indexOf('panchatantra') !== -1) {
            return ['Syāl (Jackal)', 'Bāgh (Tiger)'];
          }
          if (blob.indexOf('चखुँचा') !== -1 || blob.indexOf('भँगेरा') !== -1 || blob.indexOf('sparrow') !== -1) {
            return ['Chakhunchā (Sparrow)', 'Teller'];
          }
          if (blob.indexOf('गुरुमापा') !== -1 || blob.indexOf('gurumapa') !== -1 || blob.indexOf('केशचन्द्र') !== -1) {
            return ['Keshchandra', 'Gurumāpā'];
          }
          if (blob.indexOf('चोलेचा') !== -1 || blob.indexOf('cholecha') !== -1 || blob.indexOf('बाख्रा') !== -1) {
            return ['Dhon Cholechā', 'Child'];
          }
          if (blob.indexOf('गोल्मा') !== -1 || blob.indexOf('golma') !== -1 || blob.indexOf('रैछाकुले') !== -1 || blob.indexOf('kirat') !== -1) {
            return ['Golmā Rājā', 'Golmā Rānī'];
          }
        } else if (contentLang() === 'es') {
          if (blob.indexOf('zorra') !== -1 || blob.indexOf('lobo') !== -1) return ['La Zorra', 'El Lobo'];
          if (blob.indexOf('medio pollito') !== -1 || blob.indexOf('half-chick') !== -1) return ['Medio Pollito', 'El Agua'];
          if (blob.indexOf('ratita') !== -1) return ['La Ratita', 'El Gallo'];
          if (blob.indexOf('sin miedo') !== -1) return ['Juan sin Miedo', 'El Rey'];
          if (blob.indexOf('urdemalas') !== -1) return ['Pedro Urdemalas', 'El Rico'];
          if (blob.indexOf('ratoncito') !== -1 || blob.indexOf('tooth mouse') !== -1) return ['Ratón Pérez', 'El Rey Niño'];
        } else if (contentLang() === 'az') {
          if (blob.indexOf('cırtdan') !== -1 || blob.indexOf('cirtdan') !== -1 || blob.indexOf('div') !== -1) return ['Cırtdan', 'Div'];
          if (blob.indexOf('tülkü') !== -1 || blob.indexOf('qurd') !== -1 || blob.indexOf('fox') !== -1) return ['Tülkü', 'Qurd'];
          if (blob.indexOf('nəsrəddin') !== -1 || blob.indexOf('nasreddin') !== -1 || blob.indexOf('molla') !== -1) return ['Molla Nəsrəddin', 'Neighbor'];
          if (blob.indexOf('tıq-tıq') !== -1 || blob.indexOf('tiq-tiq') !== -1 || blob.indexOf('şaiq') !== -1) return ['Tıq-tıq xanım', 'Siçan bəy'];
        } else if (targetLang() === 'en') {
          if (blob.indexOf('robin') !== -1 || blob.indexOf('sherwood') !== -1) {
            return ['Robin Hood', 'Little John'];
          }
          if (blob.indexOf('arthur') !== -1 || blob.indexOf('merlin') !== -1 || blob.indexOf('excalibur') !== -1) {
            return ['Arthur', 'Merlin'];
          }
          if (blob.indexOf('jack') !== -1 || blob.indexOf('beanstalk') !== -1 || blob.indexOf('pavunvarsi') !== -1) {
            return ['Jack', 'Mother'];
          }
          if (blob.indexOf('whittington') !== -1) {
            return ['Dick Whittington', 'Merchant'];
          }
        }
        return null;
      }

      function dialogueSpeakerMeta(turnIdx, dOverride, promptIdx, totalPrompts) {
        var isB = (turnIdx % 2 === 1);
        var vList = (typeof TTS !== 'undefined' && TTS.getNeuralVoices) ? TTS.getNeuralVoices(targetLang()) : [];
        var rawName = (vList[isB ? 1 : 0] && vList[isB ? 1 : 0].name) ? vList[isB ? 1 : 0].name : '';
        var m = rawName.match(/Microsoft\s+([A-Za-z]+)\s+Neural/);
        var shortVoice = m ? m[1] : (isB ? 'Partner B' : 'Speaker A');
        var personas = detectFolklorePersonas(dOverride);
        var dNow = dOverride || day();
        var tot = (typeof totalPrompts === 'number') ? totalPrompts : ((dNow && dNow.prompts) ? dNow.prompts.length : 0);
        var pIdx = (typeof promptIdx === 'number') ? promptIdx : turnIdx;
        var lv = level();
        var lid = lv ? lv.id : state.level;
        var isFullScene = (lid === 'real_world_scenarios' || lid === 'master_dialogues');
        var roleName = personas ? personas[isB ? 1 : 0] : (isFullScene ? (isB ? 'Speaker B' : 'Speaker A') : ('Mini-Finale ' + (isB ? 'B' : 'A')));
        return {
          voiceIndex: isB ? 1 : 0,
          badge: isB ? 'B' : 'A',
          color: isB ? '#0D9488' : '#2563EB',
          label: roleName + ' · ' + shortVoice,
          isMiniFinale: !isFullScene && isMiniFinaleTurn(pIdx, tot)
        };
      }

      function speakPromptAnswer(p, turnIdx, customRate, onEnd) {
        if (!p) { if (onEnd) onEnd(); return; }
        var dNow = day();
        var tot = (dNow && dNow.prompts) ? dNow.prompts.length : 0;
        if (isDialogueLesson(dNow, turnIdx, tot) && typeof turnIdx === 'number') {
          TTS.speak({ text: p.ans, voiceIndex: turnIdx % 2 }, targetLang(), customRate, onEnd);
        } else {
          TTS.speak(p.ans, targetLang(), customRate, onEnd);
        }
      }

      /* ---------- Stage Radio (Engaging-Learning-Journey §2.0.2) ----------
         With the loop set to Stage, finishing a lesson moves on to the next drillable lesson of
         the same stage (reading-only lessons with no prompts are skipped) and, after the last,
         wraps to the stage's first — a 45-minute walk plays the whole stage without a tap.
         Polish mode and tests stay single-lesson: their prompt list is not the lesson's. */
      function stageRadioActive() {
        return !journeyIsCurrent() && !!state.loopLesson && state.loopScope === 'stage' && !state.filterHesitated && !activeTest;
      }

      /* The loop chip (and the `O` shortcut) cycle three states — Off → Loop Lesson → Stage
         Radio → Off — stored as the existing `loopLesson` boolean plus `loopScope`, so a
         profile saved before Stage Radio existed keeps meaning exactly what it meant. */
      function loopModeLabel() {
        if (journeyIsCurrent()) return journeyRecord(state.lang).continuous !== false ? uiT('plPlaylistCont') : uiT('plPlaylistOne');
        if (!state.loopLesson) return uiT('loopOff');
        return state.loopScope === 'stage' ? uiT('stageRadio') : uiT('loopLesson');
      }

      function loopModeIcon() {
        return (state.loopLesson && state.loopScope === 'stage') ? 'radio_wave' : 'loop';
      }

      function cycleLoopMode() {
        if (journeyIsCurrent()) {
          var rec = journeyRecord(state.lang); rec.continuous = rec.continuous === false;
          Sfx.play(rec.continuous ? 'ui_toggle_on' : 'ui_toggle_off');
          save(); renderPlayer(); return;
        }
        if (!state.loopLesson) {
          state.loopLesson = true;
          state.loopScope = 'lesson';
          Sfx.play('ui_toggle_on');
          toast(uiT('plLoopOnToast'), 'loop');
        } else if (state.loopScope !== 'stage') {
          state.loopScope = 'stage';
          Sfx.play('ui_toggle_on');
          var n = stageRadioLessons().length;
          toast(n === 1 ? uiT('plStageRadioToastOne') : uiT('plStageRadioToast', { n: n }), 'radio_wave');
        } else {
          state.loopLesson = false;
          state.loopScope = 'lesson';
          Sfx.play('ui_toggle_off');
          toast(uiT('plLoopOffToast'), 'loop');
        }
        save();
        if (autoPlay.active) updateAutoPlayStatus();
      }

      function stageRadioLessons() {
        var lv = level();
        var cur = day();
        if (!lv || !cur) return [];
        var out = [];
        lv.days.forEach(function (d, i) {
          if (d.module === cur.module && d.prompts && d.prompts.length) out.push(i);
        });
        return out;
      }

      function stageRadioNextDay() {
        if (!stageRadioActive()) return null;
        var list = stageRadioLessons();
        if (list.length < 2) return null;
        var pos = list.indexOf(state.day);
        return list[(pos + 1) % list.length];
      }

      function advanceStageRadio(nextDay) {
        var list = stageRadioLessons();
        var wrapped = list.indexOf(nextDay) === 0;
        var nextPos = list.indexOf(nextDay) + 1;
        state.day = nextDay;
        handsFreeContext = handsFreeContextKey();
        P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false };
        spokenCoachSpokenKeys = {};
        autoPlay.counted = false;   // a different lesson: its completion counts once too
        resetDrillState();
        save();
        requestScrollReset();
        renderSidebar();
        renderPlayer();
        hfDiag('hf-stage-advance', { day: nextDay, wrapped: wrapped, lesson: nextPos, total: list.length });
        Sfx.play('drill_loop_restart');
        toast(wrapped ? uiT('stageRadioRestartToast') : uiT('stageRadioLessonToast', { i: nextPos, n: list.length }), 'loop');
        /* The handover is spoken so a learner with the phone in a pocket knows where they are.
           It names numbers, never the lesson title: titles of non-Latin languages carry native
           script, which the English voice cannot read. */
        var line = wrapped
          ? uiT('stageRadioRestartSpeech', null, spokenUiLang())
          : uiT('stageRadioNextSpeech', { i: nextPos, n: list.length }, spokenUiLang());
        TTS.startKeepAlive();
        autoPlay.phase = 'idle';
        autoPlay.timer = setTimeout(function () {
          if (!autoPlay.active) return;
          TTS.speak(line, spokenUiLang(), 1.0, function () {
            if (!autoPlay.active) return;
            TTS.startKeepAlive();
            autoPlay.timer = setTimeout(function () {
              if (autoPlay.active) runAutoPlayStep();
            }, 900);
          });
        }, 900);
      }

      function runAutoPlayStep() {
        if (!autoPlay.active) return;
        autoPlay.lastProgressAt = Date.now();
        var d = day();
        var prompts = getActivePrompts(d);
        /* A combined re-study study pass drives this engine over activeTest.prompts, so the
           lesson-progress write below would mark the FIRST lesson's prompts complete. The reveal
           still happens; only the progress write is skipped. */
        var recapStudy = !!(activeTest && activeTest.type === 'recap' && activeTest.recapPhase === 'study');
        if (!prompts.length || P.i >= prompts.length) {
          handleAutoPlayComplete(prompts);
          return;
        }
        var p = prompts[P.i];
        var prevP = (P.i > 0) ? prompts[P.i - 1] : null;

        // Dynamic pause: base setting + sentence-length bonus (answer-aware), tier-scaled
        var baseSetting = state.autoPlaySec || autoPlay.sec || 3.5;
        var scaledBase = calculateDynamicPause(p, baseSetting);
        var _ttMult = thinkTimeMult();

        function playPair(repNum) {
          if (!autoPlay.active) return;
          autoPlay.currentRep = repNum;

          // Repetition pause scaling. The floors scale with the thinking-time level too, or a
          // very short prompt at Snappy would hit an absolute floor and stop differentiating.
          var repFloor2 = Math.round(1.8 * _ttMult * 10) / 10;
          var repFloor3 = Math.round(1.5 * _ttMult * 10) / 10;
          var currentPause;
          if (repNum === 1) {
            currentPause = scaledBase;
          } else if (repNum === 2) {
            currentPause = Math.max(repFloor2, Math.round(scaledBase * 0.65 * 10) / 10);
          } else {
            currentPause = Math.max(repFloor3, Math.round(scaledBase * 0.55 * 10) / 10);
          }
          autoPlay.currentPause = currentPause;

          // Repetition target language speech tempo (Rhythm & Articulation 3-Phase Cadence)
          var targetRate = handsFreeTargetRate(repNum);

          // 1. Speak prompt cue in source language (Call)
          autoPlay.phase = 'en';
          updateAutoPlayStatus();
          updateMediaSession(p, 'en');

          TTS.speak(p.en, sourceLang(), 1.0, function () {
            if (!autoPlay.active) return;

            // 2. Pause for learner to formulate & speak answer aloud
            autoPlay.phase = 'pause';
            updateAutoPlayStatus();
            updateMediaSession(p, 'pause');
            TTS.startKeepAlive();
            Sfx.play('drill_your_turn');
            if (repNum === 1) warmHandsFreeAudio(prompts, P.i);

            var timerBar = $('autoTimerBar');
            if (timerBar) {
              timerBar.style.transition = 'none';
              timerBar.style.width = '0%';
              void timerBar.offsetWidth; // Force layout reflow
              timerBar.style.transition = 'width ' + currentPause + 's linear';
              timerBar.style.width = '100%';
            }

            autoPlay.timer = setTimeout(function () {
              if (!autoPlay.active) return;

              // Reveal answer on pair 1 if still covered
              if (P.s === 0) {
                P.s = 1;
                if (!recapStudy) {
                  noteLessonReach();
                  save();
                  renderSidebar();
                }
                renderPlayer();
                Sound.click();
              }

              // 3. Speak target language (Response)
              autoPlay.phase = 'target';
              updateAutoPlayStatus();
              updateMediaSession(p, 'target');

              speakPromptAnswer(p, P.i, targetRate, function () {
                if (!autoPlay.active) return;

                if (repNum < autoPlay.maxReps) {
                  // Pause 850ms before starting next English-Finnish pair
                  TTS.startKeepAlive();
                  updateMediaSession(p, 'pause');
                  autoPlay.timer = setTimeout(function () {
                    playPair(repNum + 1);
                  }, 850);
                } else {
                  // All 3 pairs completed!
                  // Check if Spoken Teacher Pitfall Coach is enabled and has a milestone grammar tip
                  var insightObj = (state.spokenCoach !== false) ? getSpecificGrammarInsight(p.ans, p.en, prevP ? prevP.ans : null, prevP ? prevP.en : null, p.id) : null;
                  var shouldSpeakCoach = false;
                  if (insightObj && insightObj.key && !spokenCoachSpokenKeys[insightObj.key]
                      && coachExamplesAreReady(insightObj, p)) {
                    spokenCoachSpokenKeys[insightObj.key] = true;
                    shouldSpeakCoach = true;
                  }

                  if (shouldSpeakCoach && insightObj && insightObj.text) {
                    autoPlay.phase = 'coach';
                    updateAutoPlayStatus();
                    updateMediaSession(p, 'coach');
                    TTS.startKeepAlive();
                    autoPlay.timer = setTimeout(function () {
                      if (!autoPlay.active) return;
                      var coachHandled = false;
                      function onCoachFinished() {
                        if (coachHandled) return;
                        coachHandled = true;
                        if (autoPlay.coachTimer) { clearTimeout(autoPlay.coachTimer); autoPlay.coachTimer = null; }
                        if (autoPlay.coachInactivityTimer) { clearTimeout(autoPlay.coachInactivityTimer); autoPlay.coachInactivityTimer = null; }
                        if (!autoPlay.active) return;
                        TTS.startKeepAlive();
                        autoPlay.timer = setTimeout(function () {
                          advanceOrComplete();
                        }, 1200);
                      }

                      // Inactivity watchdog: as long as speech makes progress across pieces, timer resets!
                      function resetInactivityWatchdog() {
                        if (autoPlay.coachInactivityTimer) clearTimeout(autoPlay.coachInactivityTimer);
                        autoPlay.coachInactivityTimer = setTimeout(onCoachFinished, 25000);
                      }
                      resetInactivityWatchdog();

                      // Absolute ceiling fallback (3 minutes) in case browser audio engine completely dies
                      autoPlay.coachTimer = setTimeout(onCoachFinished, 180000);

                      TTS.speak(insightObj.parts || insightObj.text, sourceLang(), 0.88, onCoachFinished, function () {
                        resetInactivityWatchdog();
                      });
                    }, 600);
                  } else {
                    TTS.startKeepAlive();
                    autoPlay.timer = setTimeout(function () {
                      advanceOrComplete();
                    }, 1400);
                  }
                }
              });
            }, currentPause * 1000);
          });
        }

        function advanceOrComplete() {
          if (!autoPlay.active) return;
          /* The prompt has played all three reps: credit it like a manual advance, so a
             Hands-Free session moves the daily counter, streak and goal ring (§2.0.4). When
             this prompt reaches the daily goal the bowl chime plays, and the next English call
             waits until it has rung out instead of talking over it. */
          var goalJustMet = (typeof creditPracticeActivity === 'function') ? creditPracticeActivity(1) : false;
          if (goalJustMet) {
            autoPlay.timer = setTimeout(continueAfterCredit, 1900);
          } else {
            continueAfterCredit();
          }
        }

        function continueAfterCredit() {
          if (!autoPlay.active) return;
          if (P.i + 1 < prompts.length) {
            P.i += 1;
            P.s = 0;
            save();
            renderPlayer();
            runAutoPlayStep();
          } else {
            handleAutoPlayComplete(prompts);
          }
        }

        playPair(1);
      }

      function getActivePrompts(d) {
        if (activeTest && activeTest.prompts) return activeTest.prompts;
        if (!d) return [];
        d.prompts.forEach(function (p, idx) { p._idx = idx; });
        if (!state.filterHesitated) return d.prompts;
        var hes = dhesitated();
        if (!hes.length) return d.prompts;
        return d.prompts.filter(function (p) { return hes.indexOf(p._idx) !== -1; });
      }

      /* ---------- Key-pattern chips ----------
         A lesson's chips come from backticked target-language terms in its own notes, so a lesson
         authored without those marks rendered "Key patterns today" as a bare heading — 325 of the
         479 prompt lessons had no chips at all, which is why the section looked like it appeared
         and vanished lesson to lesson. When a lesson has none, its own prompts supply the preview
         instead: the shortest distinct answers, which are exactly the building blocks being drilled
         (and the same 2-28 chars / 1-3 words bounds `build.py` applies to authored chips). The pick
         is deterministic — shortest first, ties broken by text — so a lesson keeps the same chips on
         every render instead of reshuffling under the learner's hands.

         Chips leave here as `{ t: native, r: reading }` pairs because a non-Roman script needs its
         Romanised reading next to it (AGENTS.md §2.15). For the Latin-script languages `r` is ''
         and nothing extra is drawn. Authored chips are plain strings lifted from the notes, so the
         reading is looked up in the lesson's own prompt table rather than authored twice; a chip
         written as `native [reading]` carries it inline. */
      function lessonPatternFallback(d) {
        var seen = {};
        var out = [];
        ((d && d.prompts) || []).forEach(function (p) {
          var ans = (p && p.ans ? p.ans : '').trim().replace(/\s+/g, ' ');
          if (!ans || ans.length > 28 || ans.split(' ').length > 3) return;
          var key = ans.toLowerCase();
          if (seen[key]) return;
          seen[key] = 1;
          out.push({ t: ans, r: promptTranslit(p) });
        });
        out.sort(function (a, b) {
          var aw = a.t.split(' ').length, bw = b.t.split(' ').length;
          if (aw !== bw) return aw - bw;
          if (a.t.length !== b.t.length) return a.t.length - b.t.length;
          return a.t < b.t ? -1 : (a.t > b.t ? 1 : 0);
        });
        return out.slice(0, 6);
      }

      function chipReading(d, native) {
        var want = cleanTestString(native);
        if (!want) return '';
        var hit = '';
        ((d && d.prompts) || []).forEach(function (p) {
          if (hit) return;
          if (cleanTestString(p.ans) === want) hit = promptTranslit(p);
        });
        return hit;
      }

      function patternChipsFor(d) {
        if (!d || !d.chips || !d.chips.length) return lessonPatternFallback(d);
        return d.chips.map(function (c) {
          var raw = String(c).trim();
          var m = raw.match(/^(.*?)\s*\[(.+)\]$/);
          var native = m ? m[1].trim() : raw;
          return { t: native, r: m ? m[2].trim() : chipReading(d, native) };
        });
      }

      /* ---------- New Brick Unlocked helper (Engaging-Learning-Journey §5.1) ----------
         Detects when `prompts[idx]` introduces a lesson chip (`patternChipsFor(d)`) or a root
         word for the first time at `idx >= 1`. Returns `{ t: native, r: reading }` so a non-Roman
         script is always paired with its Romanised reading (AGENTS.md §2.15). */
      function detectNewBrickForPrompt(d, prompts, idx) {
        if (!d || !prompts || !prompts[idx] || idx <= 0) return null;
        var curP = prompts[idx];
        var curClean = ' ' + cleanTestString(curP.ans) + ' ';
        if (curClean.trim().length < 2) return null;

        // 1. Check if a lesson pattern chip appears for the very first time in this prompt
        var chips = patternChipsFor(d);
        for (var ci = 0; ci < chips.length; ci++) {
          var ch = chips[ci];
          var chClean = cleanTestString(ch.t);
          if (!chClean || chClean.length < 2) continue;
          if (curClean.indexOf(' ' + chClean + ' ') === -1) continue;
          var seenEarlier = false;
          for (var j = 0; j < idx; j++) {
            var prevClean = ' ' + cleanTestString(prompts[j].ans) + ' ';
            if (prevClean.indexOf(' ' + chClean + ' ') !== -1) {
              seenEarlier = true;
              break;
            }
          }
          if (!seenEarlier) {
            return { t: ch.t, r: ch.r || chipReading(d, ch.t) };
          }
        }

        // 2. Fallback: check if a new word (paired with its Roman token when applicable) enters
        var rawWords = String(curP.ans || '').trim().split(/\s+/).filter(Boolean);
        var romanWords = promptRomanWords(curP);
        var priorWords = {};
        for (var k = 0; k < idx; k++) {
          var pw = cleanTestString(prompts[k].ans).split(/\s+/);
          for (var w = 0; w < pw.length; w++) {
            if (pw[w]) priorWords[pw[w]] = 1;
          }
        }
        for (var wi = 0; wi < rawWords.length; wi++) {
          var stripped = rawWords[wi].replace(/[.,!?:;«»"“”'’()—–\-_\u0964\u0965]/g, '').trim();
          var normW = cleanTestString(stripped);
          if (!normW || normW.length < 2 || priorWords[normW]) continue;
          var rWord = (romanWords && romanWords[wi]) ? translitOf(stripped, romanWords[wi].replace(/[.,!?:;«»"“”'’()—–\-_]/g, '')) : '';
          if (hasNonLatinText(stripped) && !rWord) continue; // never render an unpaired non-Roman word (AGENTS.md §2.15)
          return { t: stripped, r: rWord };
        }
        return null;
      }

      /* ---------- First-appearance tracker for the merged Notes panel ----------
         The "New pattern" badge must be stable across re-renders of the same prompt (reveal,
         resize, mode switch), so it is derived from the lesson rather than from a mutable
         "seen" set: the first prompt in this lesson whose answer triggers the same insight key
         owns the badge. Cached per lesson, computed at most once. */
      var insightFirstIndexCache = new WeakMap();
      function insightFirstOfLesson(d, prompts, idx, key) {
        if (!key || !prompts || !prompts.length || idx == null) return false;
        var map = insightFirstIndexCache.get(d);
        if (!map) {
          map = {};
          for (var i = 0; i < prompts.length; i++) {
            var prev = i > 0 ? prompts[i - 1] : null;
            var ins = getSpecificGrammarInsight(prompts[i].ans, prompts[i].en, prev ? prev.ans : null, prev ? prev.en : null, prompts[i].id);
            if (ins && ins.key && map[ins.key] === undefined) map[ins.key] = i;
          }
          insightFirstIndexCache.set(d, map);
        }
        return map[key] === idx;
      }

      /* ---------- Cold-Trap Pre-Prompt Bridge Helper (Engaging-Learning-Journey §3.1) ----------
         When a prompt triggers a specific grammar insight (`insightObj.key`) for the VERY FIRST
         time in the current lesson — OR on the first transformation step (`idx === 1`) using the
         lesson's own authored Teacher Insight analogy — surface a compact "New Pattern Shift Ahead"
         preview BEFORE the learner is asked to produce the sentence, so no morphological or case
         shift ever ambushes the learner cold. */
      function extractLessonGuideChildAnalogy(d) {
        if (!d || !Array.isArray(d.guide)) return null;
        for (var gi = 0; gi < d.guide.length; gi++) {
          var item = d.guide[gi];
          if (!item || item.type !== 'callout' || !item.text) continue;
          var txt = String(item.text);
          /* The callout heading is written in the learner's language ("Teacher Insight",
             "Müəllim məsləhəti", …); the 🧸 child-analogy marker is the same in all of them. */
          if (txt.indexOf('Teacher Insight') === -1 && txt.indexOf('🧸') === -1) continue;
          var lines = txt.split(/\n+/);
          var inChild = false;
          for (var li = 0; li < lines.length; li++) {
            var ln = lines[li].trim();
            if (/Simple (Child|Picture)/i.test(ln) || ln.indexOf('🧸') !== -1) {
              inChild = true;
              var afterColon = ln.replace(/^.*?(?:Simple (?:Child \/ Foreigner (?:Explanation|Analogy)|Picture)[^:]*:|🧸[^:]*:)\s*/i, '').trim();
              if (afterColon && afterColon !== ln && afterColon.length > 15) {
                return afterColon.replace(/^[-*•]\s*/, '');
              }
              continue;
            }
            if (inChild && ln) {
              if (/^(?:✨|Paired Contrast|Concrete Paired|Grammar Rule)/i.test(ln)) break;
              var cleaned = ln.replace(/^[-*•]\s*/, '').trim();
              if (cleaned.length > 12) return cleaned;
            }
          }
        }
        return null;
      }

      function detectColdTrapInsight(d, prompts, idx) {
        if (!prompts || !prompts[idx] || idx <= 0) return null;
        if (typeof getSpecificGrammarInsight === 'function') {
          var curP = prompts[idx];
          var prevP = prompts[idx - 1];
          var curIns = getSpecificGrammarInsight(curP.ans, curP.en, prevP ? prevP.ans : null, prevP ? prevP.en : null, curP.id);
          if (curIns && curIns.key && curIns.child) {
            var seenEarlier = false;
            for (var j = 0; j < idx; j++) {
              var pj = prompts[j];
              var prevJ = j > 0 ? prompts[j - 1] : null;
              var earlier = getSpecificGrammarInsight(pj.ans, pj.en, prevJ ? prevJ.ans : null, prevJ ? prevJ.en : null, pj.id);
              if (earlier && earlier.key === curIns.key) {
                seenEarlier = true;
                break;
              }
            }
            if (!seenEarlier) return curIns;
          }
        }
        // Fallback on the first pattern shift of the lesson (idx === 1): surface the lesson's own authored child analogy
        if (idx === 1) {
          var guideAnalogy = extractLessonGuideChildAnalogy(d);
          if (guideAnalogy) {
            return { key: 'lesson_guide_bridge', child: guideAnalogy };
          }
        }
        return null;
      }

      /* ---------- Mid-Lesson "Echo Check" Every 7 Prompts (Engaging-Learning-Journey §5.2) ----------
         Every 7th prompt in manual Learn Mode (`!autoPlay.active && !activeTest`), briefly ask the
         learner to recall an earlier brick (`prompts[P.i - 4]`) before continuing. */
      function renderEchoCheckBanner(card, d, prompts) {
        if (autoPlay.active || activeTest || state.filterHesitated || state.echoCheck === false) return;
        if (P.i < 7 || P.i % 7 !== 0 || P.s !== 0) return;
        var echoKey = dk() + ':' + P.i + ':' + (P.cycle || 0);
        if (echoState.doneForPrompt && echoState.doneForPrompt[echoKey]) return;
        var echoIdx = Math.max(0, P.i - 4);
        var echoP = prompts[echoIdx];
        if (!echoP) return;

        var box = el('div', 'echo-check-card');
        box.setAttribute('role', 'region');
        box.setAttribute('aria-label', uiT('plEchoAria'));

        var head = el('div', 'echo-check-head');
        var badge = el('span', 'echo-check-badge');
        badge.innerHTML = ICONS.svg('loop') + ' ' + escapeHTML(uiT('plEchoBadge'));
        head.appendChild(badge);

        var skipBtn = el('button', 'pill pill-sm echo-skip-btn', uiT('plSkip'));
        skipBtn.type = 'button';
        skipBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_secondary');
          echoState.doneForPrompt[echoKey] = true;
          echoState.revealed = false;
          renderPlayer();
        });
        head.appendChild(skipBtn);
        box.appendChild(head);

        var enLine = el('div', 'echo-check-en');
        appendRomanText(enLine, echoP.en);
        box.appendChild(enLine);

        if (!echoState.revealed) {
          var revBtn = el('button', 'nav-btn primary echo-reveal-btn');
          revBtn.type = 'button';
          revBtn.innerHTML = ICONS.svg('sound_on') + ' ' + escapeHTML(uiT('plEchoReveal'));
          revBtn.addEventListener('click', function () {
            Sfx.play('drill_reveal');
            echoState.revealed = true;
            speakPromptAnswer(echoP, echoIdx);
            renderPlayer();
          });
          box.appendChild(revBtn);
        } else {
          var ansBox = el('div', 'echo-check-ans-wrap');
          var ansMain = el('div', 'echo-check-ans', echoP.ans);
          ansBox.appendChild(ansMain);
          var rom = promptTranslit(echoP);
          if (rom) ansBox.appendChild(el('div', 'translit echo-check-rom', rom));
          if (echoP.pron) ansBox.appendChild(el('div', 'echo-check-pron', echoP.pron));
          box.appendChild(ansBox);

          var actRow = el('div', 'echo-check-actions');
          var gotBtn = el('button', 'rate-btn active-ok');
          gotBtn.type = 'button';
          gotBtn.innerHTML = ICONS.svg('sparkle') + ' ' + escapeHTML(uiT('plStillGotIt'));
          gotBtn.addEventListener('click', function () {
            Sfx.play('drill_streak_up');
            echoState.doneForPrompt[echoKey] = true;
            echoState.revealed = false;
            renderPlayer();
          });
          actRow.appendChild(gotBtn);

          var polishBtn = el('button', 'rate-btn active-hesitate');
          polishBtn.type = 'button';
          polishBtn.innerHTML = ICONS.svg('sprout') + ' ' + escapeHTML(uiT('plAddPolish'));
          polishBtn.addEventListener('click', function () {
            markHesitated(echoIdx, true);
            Sfx.play('drill_hesitate');
            echoState.doneForPrompt[echoKey] = true;
            echoState.revealed = false;
            toast(uiT('plSavedPolish'), 'sprout');
            renderPlayer();
          });
          actRow.appendChild(polishBtn);
          box.appendChild(actRow);
        }

        card.appendChild(box);
      }

      /* ---------- Interactive Minimal Pair Ear-Tuner (Engaging-Learning-Journey §5.4) ----------
         Trains acoustic discrimination of vowel/consonant length, aspiration, retroflexion, and
         inflectional neighbours by playing one of two confusable words blind and letting the
         learner tap which one they heard. Non-Roman scripts always carry their Roman reading
         (AGENTS.md §2.15). */
      var ACOUSTIC_MINIMAL_PAIRS = {
        fi: [
          [{ n: 'tuli', r: '' }, { n: 'tuuli', r: '' }],
          [{ n: 'tuli', r: '' }, { n: 'tulli', r: '' }],
          [{ n: 'kuka', r: '' }, { n: 'kukka', r: '' }],
          [{ n: 'mato', r: '' }, { n: 'matto', r: '' }],
          [{ n: 'sata', r: '' }, { n: 'saada', r: '' }],
          [{ n: 'pala', r: '' }, { n: 'palla', r: '' }]
        ],
        et: [
          [{ n: 'koli', r: '' }, { n: 'kooli', r: '' }],
          [{ n: 'lina', r: '' }, { n: 'linna', r: '' }],
          [{ n: 'vere', r: '' }, { n: 'veere', r: '' }],
          [{ n: 'sada', r: '' }, { n: 'saada', r: '' }],
          [{ n: 'kabi', r: '' }, { n: 'kapi', r: '' }]
        ],
        ne: [
          [{ n: 'पल', r: 'pal' }, { n: 'फल', r: 'phal' }],
          [{ n: 'ताल', r: 'taal' }, { n: 'थाल', r: 'thaal' }],
          [{ n: 'दान', r: 'daan' }, { n: 'धान', r: 'dhaan' }],
          [{ n: 'दिन', r: 'din' }, { n: 'दीन', r: 'deen' }],
          [{ n: 'फुल', r: 'phul' }, { n: 'फूल', r: 'phool' }],
          [{ n: 'मन', r: 'man' }, { n: 'मान', r: 'maan' }],
          [{ n: 'दर', r: 'dar' }, { n: 'डर', r: 'dar (retroflex)' }],
          [{ n: 'छ', r: 'chha' }, { n: 'छु', r: 'chhu' }],
          [{ n: 'हो', r: 'ho' }, { n: 'होइन', r: 'hoina' }]
        ],
        en: [
          [{ n: 'ship', r: '' }, { n: 'sheep', r: '' }],
          [{ n: 'live', r: '' }, { n: 'leave', r: '' }],
          [{ n: 'think', r: '' }, { n: 'sink', r: '' }],
          [{ n: 'vest', r: '' }, { n: 'west', r: '' }],
          [{ n: 'bad', r: '' }, { n: 'bed', r: '' }],
          [{ n: 'full', r: '' }, { n: 'fool', r: '' }],
          [{ n: 'pat', r: '' }, { n: 'bat', r: '' }],
          [{ n: 'coat', r: '' }, { n: 'goat', r: '' }]
        ]
      };

      /* Words the learner has already met before prompt `upto` of this lesson: every answer in the
         level's earlier lessons plus this lesson's answers up to and including the current one.
         Nepali compares by its romanised reading, matching the cluster tables. Cached per spot. */
      var taughtTokenCache = { key: null, set: null };
      function taughtTokensUpTo(d, upto) {
        var lv = level();
        var key = state.lang + '|' + state.level + '|' + state.day + '|' + upto;
        if (taughtTokenCache.key === key) return taughtTokenCache.set;
        var set = {};
        function addPrompt(pr) {
          if (!pr || !pr.ans) return;
          var rom = (contentLang() === 'ne') ? (promptRomanWords(pr) || []) : null;
          var toks = (rom && rom.length) ? rom : cleanTestString(pr.ans).split(/\s+/);
          toks.forEach(function (w) { var t = cleanTestString(w); if (t) set[t] = 1; });
        }
        if (lv) for (var di = 0; di < state.day && di < lv.days.length; di++) (lv.days[di].prompts || []).forEach(addPrompt);
        var own = (d && d.prompts) || [];
        for (var pi = 0; pi <= upto && pi < own.length; pi++) addPrompt(own[pi]);
        taughtTokenCache = { key: key, set: set };
        return set;
      }

      function findEarTunerPair(p, d) {
        if (!p || !p.ans) return null;
        var lid = level() ? level().id : state.level;
        var ansClean = cleanTestString(p.ans);
        var words = ansClean.split(/\s+/).filter(Boolean);
        var romWords = promptRomanWords(p) || [];

        // 1. Check acoustic minimal pairs first (especially in Level 1.1 Sound & Numbers)
        var tgtL = targetLang();
        var acoustic = ACOUSTIC_MINIMAL_PAIRS[tgtL] || [];
        for (var a = 0; a < acoustic.length; a++) {
          var pair = acoustic[a];
          var w0 = cleanTestString(pair[0].n), w1 = cleanTestString(pair[1].n);
          if (words.indexOf(w0) !== -1 || words.indexOf(w1) !== -1) {
            return pair;
          }
        }

        // 2. Check CONFUSABLE_CLUSTERS for a sibling word in the same morphological/phonetic family
        var clusters = (typeof CONFUSABLE_CLUSTERS !== 'undefined' && CONFUSABLE_CLUSTERS[tgtL]) || [];
        var checkTokens = (tgtL === 'ne' && romWords.length) ? romWords.map(function (w) { return cleanTestString(w); }) : words;
        for (var ti = 0; ti < checkTokens.length; ti++) {
          var tok = checkTokens[ti];
          if (!tok || tok.length < 2) continue;
          for (var ci = 0; ci < clusters.length; ci++) {
            var cl = clusters[ci];
            var pos = cl.indexOf(tok);
            if (pos !== -1 && cl.length >= 2) {
              var sib = cl[(pos + 1) % cl.length];
              if (sib === tok) continue;
              /* Never contrast with a form the course has not taught yet: on Lesson 1's first
                 prompt (`se on`) the tuner used to offer `sen`, an object form met much later. */
              var upto = (typeof p._idx === 'number') ? p._idx : P.i;
              if (!taughtTokensUpTo(d, upto)[sib]) continue;
              if (contentLang() === 'ne') {
                var rawNatWords = String(p.ans || '').trim().split(/\s+/).filter(Boolean);
                var nat0 = (rawNatWords[ti] || '').replace(/[.,!?:;«»"“”'’()—–\-_\u0964\u0965]/g, '');
                var nat1 = (typeof nativeForRoman === 'function') ? nativeForRoman(sib, state.lang) : '';
                if (!nat0 || !nat1) continue; // never show unpaired Devanagari (AGENTS.md §2.15)
                return [
                  { n: nat0, r: translitOf(nat0, tok) || tok },
                  { n: nat1, r: translitOf(nat1, sib) || sib }
                ];
              }
              return [
                { n: tok, r: '' },
                { n: sib, r: '' }
              ];
            }
          }
        }

        // 3. In Level 1.1 Sound & Numbers, always offer an acoustic minimal pair from the language
        if (lid === 'sound_and_numbers' && acoustic.length) {
          return acoustic[P.i % acoustic.length];
        }
        return null;
      }

      function renderEarTunerWidget(host, p, d) {
        if (activeTest || autoPlay.active) return;
        var pair = findEarTunerPair(p, d);
        if (!pair || pair.length < 2) return;

        var pKey = dk() + ':' + P.i;
        if (earTunerState.promptKey !== pKey) {
          earTunerState.promptKey = pKey;
          earTunerState.pair = pair;
          earTunerState.mysteryIdx = (P.i + (P.cycle || 0)) % 2;
          earTunerState.played = false;
          earTunerState.guessedIdx = null;
        } else {
          pair = earTunerState.pair || pair;
        }

        var box = el('div', 'ear-tuner-box');
        var head = el('div', 'ear-tuner-head');
        var title = el('span', 'ear-tuner-title');
        title.innerHTML = ICONS.svg('sound_on') + ' ' + escapeHTML(uiT('plEarTunerTitle'));
        head.appendChild(title);

        var playBtn = el('button', 'pill pill-sm ear-tuner-play');
        playBtn.type = 'button';
        playBtn.innerHTML = ICONS.svg('play') + ' ' + escapeHTML(earTunerState.played ? uiT('plReplayMystery') : uiT('plPlayMystery'));
        playBtn.addEventListener('click', function () {
          if (earTunerState.guessedIdx !== null) {
            // Pick a fresh mystery side if re-playing after a guess
            earTunerState.mysteryIdx = Math.random() < 0.5 ? 0 : 1;
            earTunerState.guessedIdx = null;
          }
          earTunerState.played = true;
          var targetWord = pair[earTunerState.mysteryIdx].n;
          Sfx.play('ui_tap_primary');
          TTS.speak(targetWord, targetLang());
          renderPlayer();
        });
        head.appendChild(playBtn);
        box.appendChild(head);

        var choices = el('div', 'ear-tuner-choices');
        pair.forEach(function (item, idx) {
          var isGuessed = (earTunerState.guessedIdx !== null);
          var isCorrectChoice = (idx === earTunerState.mysteryIdx);
          var cls = 'ear-tuner-choice';
          if (isGuessed) {
            if (isCorrectChoice) cls += ' ear-correct';
            else if (earTunerState.guessedIdx === idx) cls += ' ear-wrong';
          }
          var btn = el('button', cls);
          btn.type = 'button';
          var wordSpan = el('strong', 'ear-word', item.n);
          btn.appendChild(wordSpan);
          if (item.r) {
            btn.appendChild(el('span', 'translit ear-roman', '[' + item.r + ']'));
          }
          btn.addEventListener('click', function () {
            if (!earTunerState.played) {
              // First tap plays the mystery sound if they haven't pressed Play yet
              earTunerState.played = true;
              earTunerState.guessedIdx = idx;
            } else {
              earTunerState.guessedIdx = idx;
            }
            if (idx === earTunerState.mysteryIdx) {
              Sound.correct();
            } else {
              Sound.error();
            }
            TTS.speak(item.n, targetLang());
            renderPlayer();
          });
          choices.appendChild(btn);
        });
        box.appendChild(choices);

        if (earTunerState.guessedIdx !== null) {
          var won = (earTunerState.guessedIdx === earTunerState.mysteryIdx);
          var AnsItem = pair[earTunerState.mysteryIdx];
          var fb = el('div', 'ear-tuner-feedback ' + (won ? 'ok' : 'miss'));
          fb.innerHTML = won ? (ICONS.svg('check') + ' ') : '';
          fb.appendChild(document.createTextNode(uiT(won ? 'plEarWon' : 'plEarMiss',
            { w: AnsItem.n + (AnsItem.r ? ' [' + AnsItem.r + ']' : '') })
          ));
          box.appendChild(fb);
        }
        host.appendChild(box);
      }

      /* ---------- Register Flip-Cards ("Register Lens", Engaging-Learning-Journey §6.2) ----------
         Side-by-side Standard Book Form vs. Spoken Street Form with instant audio comparison. */
      function detectRegisterPair(p, d, prompts, idx) {
        if (!p || !p.ans) return null;
        var lv = level();
        var lid = lv ? lv.id : state.level;
        var modTitle = (d && d.module) ? d.module.toLowerCase() : '';
        var inRegisterContext = (lid === 'register') || (lid === 'master_dialogues' && modTitle.indexOf('register') !== -1);

        // 1. Check if adjacent prompt in the lesson is the explicit paired register twin
        var prevP = (idx > 0 && prompts) ? prompts[idx - 1] : null;
        var nextP = (prompts && idx + 1 < prompts.length) ? prompts[idx + 1] : null;
        var curEn = String(p.en || '');
        var isCurSpoken = /\((spoken|street|colloquial|casual|chat|sms|puhekieli|kõnekeel|coloquial|contracción|informal|familiar|बोलचाल|छोटो रूप|अनौपचारिक)\)/i.test(curEn);
        var isCurStd = /\((standard|written|formal|book|literary|kirjakieli|kirjakeel|estándar|respectful|मानक|औपचारिक)\)/i.test(curEn);

        if (isCurSpoken && prevP && cleanTestString(prevP.ans) !== cleanTestString(p.ans)) {
          return {
            std: prevP.ans,
            stdRom: promptTranslit(prevP),
            spk: p.ans,
            spkRom: promptTranslit(p)
          };
        }
        if (isCurStd && nextP && cleanTestString(nextP.ans) !== cleanTestString(p.ans)) {
          return {
            std: p.ans,
            stdRom: promptTranslit(p),
            spk: nextP.ans,
            spkRom: promptTranslit(nextP)
          };
        }

        // 2. Algorithmic Register Lens transformation for Finnish, Estonian, and Nepali
        var ans = String(p.ans || '');
        if (contentLang() === 'fi' && (inRegisterContext || isCurSpoken || isCurStd || /\b(Minä|Sinä|Mä|Sä|oon|oot|meen|tuun)\b/.test(ans))) {
          var toSpk = ans
            .replace(/\bMinä olen\b/g, 'Mä oon').replace(/\bminä olen\b/g, 'mä oon')
            .replace(/\bSinä olet\b/g, 'Sä oot').replace(/\bsinä olet\b/g, 'sä oot')
            .replace(/\bMinä en ole\b/g, 'Mä en oo').replace(/\bSinä et ole\b/g, 'Sä et oo')
            .replace(/\bMinä\b/g, 'Mä').replace(/\bminä\b/g, 'mä')
            .replace(/\bSinä\b/g, 'Sä').replace(/\bsinä\b/g, 'sä')
            .replace(/\bHän\b/g, 'Se').replace(/\bhän\b/g, 'se')
            .replace(/\bHe ovat\b/g, 'Ne on').replace(/\bhe ovat\b/g, 'ne on')
            .replace(/\bolen\b/g, 'oon').replace(/\bolet\b/g, 'oot')
            .replace(/\bmenen\b/g, 'meen').replace(/\btulen\b/g, 'tuun')
            .replace(/\bMinulla on\b/g, 'Mulla on').replace(/\bSinulla on\b/g, 'Sulla on');
          var toStd = ans
            .replace(/\bMä oon\b/g, 'Minä olen').replace(/\bmä oon\b/g, 'minä olen')
            .replace(/\bSä oot\b/g, 'Sinä olet').replace(/\bsä oot\b/g, 'sinä olet')
            .replace(/\bMä en oo\b/g, 'Minä en ole').replace(/\bSä et oo\b/g, 'Sinä et ole')
            .replace(/\bMä\b/g, 'Minä').replace(/\bmä\b/g, 'minä')
            .replace(/\bSä\b/g, 'Sinä').replace(/\bsä\b/g, 'sinä')
            .replace(/\boon\b/g, 'olen').replace(/\boot\b/g, 'olet')
            .replace(/\bmeen\b/g, 'menen').replace(/\btuun\b/g, 'tulen')
            .replace(/\bMulla on\b/g, 'Minulla on').replace(/\bSulla on\b/g, 'Sinulla on');
          if (cleanTestString(toSpk) !== cleanTestString(toStd)) {
            return { std: toStd, stdRom: '', spk: toSpk, spkRom: '' };
          }
        } else if (contentLang() === 'et' && (inRegisterContext || isCurSpoken || isCurStd || /\b(olnd|teind|läind|tulnd|näind|saand|polnd|oon|lähme|kakskend|kolmkend|viiskend)\b/.test(ans))) {
          var etSpk = ans
            .replace(/\bolnud\b/g, 'olnd').replace(/\bteinud\b/g, 'teind')
            .replace(/\bläinud\b/g, 'läind').replace(/\btulnud\b/g, 'tulnd')
            .replace(/\bnäinud\b/g, 'näind').replace(/\bsaanud\b/g, 'saand')
            .replace(/\bkuulnud\b/g, 'kuulnd').replace(/\bsöönud\b/g, 'söönd')
            .replace(/\bpolnud\b/g, 'polnd').replace(/\bei olnud\b/g, 'polnd')
            .replace(/\bei ole\b/g, 'pole')
            .replace(/\bläheme\b/g, 'lähme')
            .replace(/\boleksin\b/g, 'oleks').replace(/\boleksid\b/g, 'oleks').replace(/\boleksime\b/g, 'oleks')
            .replace(/\btahaksin\b/g, 'tahaks').replace(/\btahaksid\b/g, 'tahaks').replace(/\btahaksime\b/g, 'tahaks')
            .replace(/\bteeksin\b/g, 'teeks').replace(/\bteeksid\b/g, 'teeks').replace(/\bteeksime\b/g, 'teeks')
            .replace(/\bsaaksin\b/g, 'saaks').replace(/\bsaaksid\b/g, 'saaks')
            .replace(/\bkakskümmend\b/g, 'kakskend').replace(/\bkolmkümmend\b/g, 'kolmkend')
            .replace(/\bnelikümmend\b/g, 'nelikend').replace(/\bviiskümmend\b/g, 'viiskend');
          var etStd = ans
            .replace(/\bolnd\b/g, 'olnud').replace(/\bteind\b/g, 'teinud')
            .replace(/\bläind\b/g, 'läinud').replace(/\btulnd\b/g, 'tulnud')
            .replace(/\bnäind\b/g, 'näinud').replace(/\bsaand\b/g, 'saanud')
            .replace(/\bkuulnd\b/g, 'kuulnud').replace(/\bsöönd\b/g, 'söönud')
            .replace(/\bpolnd\b/g, 'ei olnud')
            .replace(/\bkakskend\b/g, 'kakskümmend').replace(/\bkolmkend\b/g, 'kolmkümmend')
            .replace(/\bnelikend\b/g, 'nelikümmend').replace(/\bviiskend\b/g, 'viiskümmend');
          if (cleanTestString(etSpk) !== cleanTestString(etStd)) {
            return { std: etStd, stdRom: '', spk: etSpk, spkRom: '' };
          }
        } else if (targetLang() === 'en' && (inRegisterContext || isCurSpoken || isCurStd || /\b(going to|gonna|want to|wanna|have got to|gotta|kind of|kinda|do not|don't|cannot|can't|I am not|I'm not)\b/i.test(ans))) {
          var enSpk = ans
            .replace(/\bgoing to\b/g, 'gonna').replace(/\bwant to\b/g, 'wanna')
            .replace(/\bhave got to\b/g, 'gotta').replace(/\bkind of\b/g, 'kinda')
            .replace(/\bI am not\b/g, "I'm not").replace(/\bI am\b/g, "I'm")
            .replace(/\bdo not\b/g, "don't").replace(/\bdoes not\b/g, "doesn't")
            .replace(/\bcannot\b/g, "can't").replace(/\bwill not\b/g, "won't");
          var enStd = ans
            .replace(/\bgonna\b/g, 'going to').replace(/\bwanna\b/g, 'want to')
            .replace(/\bgotta\b/g, 'have got to').replace(/\bkinda\b/g, 'kind of')
            .replace(/\bI'm not\b/g, 'I am not').replace(/\bI'm\b/g, 'I am')
            .replace(/\bdon't\b/g, 'do not').replace(/\bdoesn't\b/g, 'does not')
            .replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not');
          if (cleanTestString(enSpk) !== cleanTestString(enStd)) {
            return { std: enStd, stdRom: '', spk: enSpk, spkRom: '' };
          }
        }
        return null;
      }

      function renderRegisterLensWidget(host, p, d, prompts, idx) {
        if (activeTest) return;
        var pair = detectRegisterPair(p, d, prompts, idx);
        if (!pair) return;
        var tgtL = targetLang();

        var box = el('div', 'register-lens-box');
        var head = el('div', 'register-lens-head');
        var title = el('span', 'register-lens-title');
        title.innerHTML = ICONS.svg('globe') + ' ' + escapeHTML(uiT('plRegisterTitle'));
        head.appendChild(title);

        var bothBtn = el('button', 'pill pill-sm register-both-btn');
        bothBtn.type = 'button';
        bothBtn.innerHTML = ICONS.svg('play') + ' ' + escapeHTML(uiT('plHearBoth'));
        bothBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_primary');
          TTS.speak([
            { text: pair.std, lang: tgtL, rate: state.speechRate || 0.95, voiceIndex: 0 },
            { text: pair.spk, lang: tgtL, rate: Math.min(1.2, (state.speechRate || 0.95) * 1.05), voiceIndex: 1 }
          ], tgtL);
        });
        head.appendChild(bothBtn);
        box.appendChild(head);

        var grid = el('div', 'register-lens-grid');

        var stdCard = el('button', 'register-card register-card-std');
        stdCard.type = 'button';
        stdCard.title = uiT('plHearStd');
        var stdTag = el('span', 'register-card-tag');
        stdTag.innerHTML = ICONS.svg('book') + ' ' + uiT('ux_StandardFormal');
        stdCard.appendChild(stdTag);
        stdCard.appendChild(el('strong', 'register-card-ans', pair.std));
        if (pair.stdRom) stdCard.appendChild(el('span', 'translit register-card-rom', pair.stdRom));
        stdCard.addEventListener('click', function () {
          Sfx.play('ui_tap_secondary');
          TTS.speak({ text: pair.std, voiceIndex: 0 }, tgtL);
        });
        grid.appendChild(stdCard);

        var spkCard = el('button', 'register-card register-card-spk');
        spkCard.type = 'button';
        spkCard.title = uiT('plHearSpk');
        var spkTag = el('span', 'register-card-tag');
        spkTag.innerHTML = ICONS.svg('spoken') + ' ' + uiT('ux_SpokenStreet');
        spkCard.appendChild(spkTag);
        spkCard.appendChild(el('strong', 'register-card-ans', pair.spk));
        if (pair.spkRom) spkCard.appendChild(el('span', 'translit register-card-rom', pair.spkRom));
        spkCard.addEventListener('click', function () {
          Sfx.play('ui_tap_secondary');
          TTS.speak({ text: pair.spk, voiceIndex: 1 }, tgtL, Math.min(1.2, (state.speechRate || 0.95) * 1.05));
        });
        grid.appendChild(spkCard);

        box.appendChild(grid);
        host.appendChild(box);
      }

      /* ---------- Main Player Renderer ---------- */
      var lastLessonKey = null;

      /* One delegated handler closes any open toolbar overflow menu —
         the toolbar itself is rebuilt on every renderPlayer(). */
      document.addEventListener('click', function (e) {
        var inMenu = e.target && e.target.closest && e.target.closest('.toolbar-more');
        document.querySelectorAll('.toolbar-more-menu').forEach(function (m) {
          if (!inMenu) m.classList.add('hidden');
        });
        document.querySelectorAll('.toolbar-more > .action-chip').forEach(function (b) {
          if (!inMenu) b.classList.remove('active');
        });
      });

      /* Toolbar chips are built from an icon plus a word. The word is hidden
         on small screens (11_chrome.css) so the two parts live in their own
         elements and are addressed by element rather than by rewriting
         textContent, which would wipe the icon along with the label.
         ico may be a plain string OR an SVG string — innerHTML handles both. */
      function setChipContent(btn, ico, label) {
        if (!btn) return;
        var i = btn.querySelector('.chip-ico');
        var l = btn.querySelector('.chip-label');
        if (i) i.innerHTML = ico;
        if (l) l.textContent = label;
        if (label) btn.setAttribute('aria-label', label);
      }

      function buildChip(id, priority, ico, label, title, kbdHint) {
        var b = el('button', 'action-chip');
        b.type = 'button';
        if (id) b.id = id;
        if (title) b.title = title;
        b.setAttribute('data-chip', priority);
        var icoSpan = el('span', 'chip-ico');
        icoSpan.innerHTML = ico;   // supports both SVG strings and plain text
        b.appendChild(icoSpan);
        b.appendChild(el('span', 'chip-label', label));
        b.appendChild(el('span', 'chip-badge hidden'));
        if (kbdHint) {
          var kbdEl = el('kbd', 'chip-kbd', kbdHint);
          kbdEl.title = uiT('plShortcut', { k: kbdHint });
          b.appendChild(kbdEl);
        }
        b.setAttribute('aria-label', label);
        return b;
      }

      /* ---------- Progressive Toolbar Fit ----------
         Every lesson control carries a data-chip priority. On each render the
         chips are laid out in that order and any that do not fit the row are
         moved into the overflow menu, so the toolbar shows as many controls as
         the screen actually allows and the ⋯ holds exactly the remainder. The
         currently-visible word/badge styling is stylistic only; the DOM is
         re-sorted from data-chip on every pass, so the chip nodes can be moved
         back and forth freely. */
      function fitToolbarChips() {
        var bar = document.querySelector('.player-toolbar .toolbar-actions');
        var more = document.querySelector('.player-toolbar .toolbar-more');
        if (!bar || !more) return;
        var menu = more.querySelector('.toolbar-more-menu');
        var trigger = more.querySelector('.action-chip');
        if (!menu || !trigger) return;

        var all = Array.prototype.slice.call(document.querySelectorAll('.player-toolbar [data-chip]'));
        if (!all.length) return;
        all.sort(function (a, b) {
          return (parseInt(a.getAttribute('data-chip'), 10) || 0) - (parseInt(b.getAttribute('data-chip'), 10) || 0);
        });

        trigger.classList.remove('hidden');
        all.forEach(function (c) { bar.appendChild(c); });
        menu.innerHTML = '';

        /* The search chip deliberately carries no `data-chip`: it must never be pushed into the
           overflow menu. Re-appending the priority chips above would therefore strand it mid-row,
           so it goes back to the end of the cluster — immediately beside the ⋯ trigger. */
        var searchChip = document.querySelector('.player-toolbar .toolbar-search');
        if (searchChip && searchChip.parentNode === bar) bar.appendChild(searchChip);

        // Not laid out yet (landing view, or the toolbar is hidden): leave the
        // full set inline so the next pass can measure a real width.
        if (!bar.clientWidth) return;

        var gap = 6;
        /* That same chip shares the row while being absent from `all`, so its width is reserved
           here — otherwise the row overflows by exactly one chip on a narrow phone. */
        var reserve = (searchChip && searchChip.offsetParent !== null)
          ? searchChip.getBoundingClientRect().width + gap
          : 0;
        function fits(list) {
          var w = reserve;
          for (var k = 0; k < list.length; k++) w += list[k].getBoundingClientRect().width;
          return w + gap * Math.max(0, list.length - 1) <= bar.clientWidth + 1;
        }
        for (var i = all.length - 1; i >= 0; i--) {
          if (fits(all.slice(0, i + 1))) break;
          menu.insertBefore(all[i], menu.firstChild);
        }

        var overflowed = menu.children.length > 0;
        trigger.classList.toggle('hidden', !overflowed);
        if (!overflowed) {
          menu.classList.add('hidden');
          trigger.classList.remove('active');
          var strayBd = document.querySelector('.toolbar-more-backdrop');
          if (strayBd && strayBd.parentNode) strayBd.remove();
        }
      }

      var toolbarFitBound = false;
      function bindToolbarFit() {
        if (toolbarFitBound) return;
        toolbarFitBound = true;
        window.addEventListener('resize', function () {
          if (window.innerWidth > 640) {
            var strayBd = document.querySelector('.toolbar-more-backdrop');
            if (strayBd && strayBd.parentNode) strayBd.remove();
          }
          fitToolbarChips();
        });
        window.addEventListener('orientationchange', function () {
          setTimeout(function () { fitToolbarChips(); }, 150);
        });
      }

      function renderPlayerSkeleton() {
        var pb = $('player');
        if (!pb) return;
        pb.innerHTML = ''
          + '<div class="player-skeleton-wrap">'
          + '  <div class="skeleton-shimmer skeleton-pbar"></div>'
          + '  <div class="skeleton-header-row">'
          + '    <div class="skeleton-shimmer skeleton-pill-sm"></div>'
          + '    <div class="skeleton-shimmer skeleton-counter"></div>'
          + '  </div>'
          + '  <div class="skeleton-card-box">'
          + '    <div class="skeleton-shimmer skeleton-line skeleton-line-title"></div>'
          + '    <div class="skeleton-shimmer skeleton-line skeleton-line-sub"></div>'
          + '    <div class="skeleton-shimmer skeleton-bubble-box"></div>'
          + '  </div>'
          + '  <div class="skeleton-actions-row">'
          + '    <div class="skeleton-shimmer skeleton-btn"></div>'
          + '    <div class="skeleton-shimmer skeleton-btn"></div>'
          + '  </div>'
          + '</div>';
      }

      /* Prompt-to-prompt navigation keeps the learner's scroll position (native app feel),
         but fresh content — a new Match board, a restarted lesson, a finished one — must
         open at the top. Asking for that through this flag rather than a window.scrollTo()
         after renderPlayer() matters: the restore at the end of the render is deferred by
         one frame, so a plain scrollTo is silently undone the moment the render settles.
         Call it immediately before the renderPlayer() it applies to; that render consumes it. */
      var scrollResetPending = false;
      function requestScrollReset() { scrollResetPending = true; }

      function renderPlayer() {
        var focusedTransportId = document.activeElement && /^hfTransport/.test(document.activeElement.id || '') ? document.activeElement.id : '';
        var oldMoreBd = document.querySelector('.toolbar-more-backdrop');
        if (oldMoreBd && oldMoreBd.parentNode) oldMoreBd.remove();
        var d = day();
        var currentKey = d ? (state.lang + ':' + state.level + ':' + state.day) : null;
        var isSameLesson = (currentKey === lastLessonKey);
        lastLessonKey = currentKey;

        var resetScroll = scrollResetPending;
        scrollResetPending = false;

        // Remember user's scrolled position across prompts within the active lesson (native app feel)
        var savedWindowScroll = (isSameLesson && !resetScroll && typeof window !== 'undefined') ? (window.scrollY || document.documentElement.scrollTop || 0) : 0;

        var pb = $('player');
        if (pb && isSameLesson && savedWindowScroll > 0) {
          var prevHeight = pb.offsetHeight;
          if (prevHeight > 0) pb.style.minHeight = prevHeight + 'px';
        }
        pb.innerHTML = '';
        if (activeJourney && !activeTest && !journeyIsCurrent()) leaveJourney();
        if (!d) {
          showLanding(1);
          return;
        }

        renderJourneyPlayback(pb);
        var prompts = getActivePrompts(d);
        var total = prompts.length;

        /* Anything that shows prompts is a drill — a lesson or a test — and while one is on
           screen the site header drops its brand text (the lesson line and counter below it
           already say what is being practised). A reading lesson has no prompts and keeps the
           header, and so does the landing view, which renderPlayer can repaint from behind. */
        var inAppView = !$('viewApp').classList.contains('hidden');
        document.body.classList.toggle('handsfree-visible', inAppView && handsFreeTransportVisible() && total > 0);
        document.body.classList.toggle('drill-active', inAppView && total > 0);
        /* The lesson toolbar (modes + tools) is the drill's own chrome, so where it exists a phone
           can drop the whole header band and let the toolbar take the top of the screen — that is
           what moves the modes and the tool chips up. A test has no toolbar (it carries the test
           banner instead), so it keeps the header and the search button in it. */
        document.body.classList.toggle('drill-toolbar', inAppView && total > 0 && !activeTest);
        /* Clamp the cursor into the active prompt list before anything dereferences
           prompts[P.i]: the drill renderer indexes the array unguarded (prompts[P.i].en), so
           an out-of-range cursor throws mid-render and leaves the player blank. Two sources
           are real: a stale index after a lesson shrank between builds, and a restored
           backup / hand-edited localStorage carrying a negative position. */
        if (total > 0) {
          var safeP = (typeof P.i === 'number' && isFinite(P.i)) ? Math.floor(P.i) : 0;
          safeP = Math.max(0, Math.min(safeP, total - 1));
          if (safeP !== P.i) { P.i = safeP; P.s = 0; }
        } else if (P.i !== 0) {
          P.i = 0;
          P.s = 0;
        }
        var st = dstate();
        var isDayComplete = !activeTest && !state.filterHesitated && (P.reviewing !== false && (P.reviewing === true || (P.reviewing === undefined && st.p)));

        // Breadcrumbs Rail (#1)
        var c = course();
        var lv = level();
        if (c && lv && d && !activeTest) {
          var breadcrumbs = el('nav', 'player-breadcrumbs');
          breadcrumbs.setAttribute('aria-label', uiT('plCourseHierarchy'));

          var bLang = el('button', 'crumb-btn crumb-lang', c.flag + ' ' + langName(c.id));
          bLang.type = 'button';
          bLang.title = uiT('plSwitchLanguage');
          bLang.addEventListener('click', function () { Sfx.play('ui_tap_secondary'); showLanding(1); });
          breadcrumbs.appendChild(bLang);

          var sep1 = el('span', 'crumb-sep', '›');
          breadcrumbs.appendChild(sep1);

          var bLevel = el('button', 'crumb-btn crumb-level', lv.name);
          bLevel.type = 'button';
          bLevel.title = uiT('plSwitchLevel');
          bLevel.addEventListener('click', function () { Sfx.play('ui_tap_secondary'); showLanding(3); });
          breadcrumbs.appendChild(bLevel);

          if (d.module) {
            var sep2 = el('span', 'crumb-sep', '›');
            breadcrumbs.appendChild(sep2);

            var bStage = el('button', 'crumb-btn crumb-stage', d.module);
            bStage.type = 'button';
            bStage.title = uiT('plOpenSyllabus', { m: d.module });
            bStage.addEventListener('click', function () { Sfx.play('ui_tap_secondary'); openSidebar(); });
            breadcrumbs.appendChild(bStage);
          }

          var sep3 = el('span', 'crumb-sep', '›');
          breadcrumbs.appendChild(sep3);

          var curLesson = el('span', 'crumb-current', d.title);
          breadcrumbs.appendChild(curLesson);

          pb.appendChild(breadcrumbs);
        }

        // Toolbar (only in Learn Mode — Active Assessment uses the dedicated test-session-banner)
        if (!activeTest) {
          var tb = el('div', 'player-toolbar');
          var acts = el('div', 'toolbar-actions');
          var moreWrap = null;

          if (total > 0) {
            var modeSwitch = el('div', 'mode-switch');
            function buildModeBtn(mode, ico, label, name, title) {
              var b = el('button', 'mode-btn' + (state.mode === mode ? ' active' : ''));
              b.type = 'button';
              b.title = title;
              b.setAttribute('aria-label', name);
              b.setAttribute('aria-pressed', state.mode === mode ? 'true' : 'false');
              var icoSpan = el('span', 'mode-ico');
              icoSpan.innerHTML = ico;   // supports SVG strings
              b.appendChild(icoSpan);
              b.appendChild(el('span', 'mode-label', label));
              return b;
            }
            var mSpoken = buildModeBtn('spoken', ICONS.svg('spoken'), uiT('modeSpoken'), uiT('plModeSpokenAria'), uiT('plModeSpokenTip'));
            mSpoken.addEventListener('click', function () {
              Sfx.play('ui_tap_nav');
              state.mode = 'spoken'; resetDrillState(); save(); renderPlayer();
              if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('spoken');
            });
            var mBlock = buildModeBtn('block', ICONS.svg('block'), uiT('modeBlocks'), uiT('plModeBlockAria'), uiT('plModeBlockTip'));
            mBlock.addEventListener('click', function () {
              Sfx.play('ui_tap_nav');
              state.mode = 'block'; resetDrillState(); save(); renderPlayer();
              if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('block');
            });
            var mMatch = buildModeBtn('match', ICONS.svg('match'), uiT('modeMatch'), uiT('plModeMatchAria'), uiT('plModeMatchTip'));
            mMatch.addEventListener('click', function () {
              if (autoPlay.active) stopAutoPlay();
              Sfx.play('ui_tap_nav');
              state.mode = 'match'; resetDrillState(); save(); renderPlayer();
              if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('match');
            });
            var mWritten = buildModeBtn('written', ICONS.svg('written'), uiT('modeWritten'), uiT('plModeWrittenAria'), uiT('plModeWrittenTip'));
            mWritten.addEventListener('click', function () {
              if (autoPlay.active) stopAutoPlay();
              Sfx.play('ui_tap_nav');
              state.mode = 'written'; resetDrillState(); save(); renderPlayer();
              if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('written');
            });
            modeSwitch.appendChild(mSpoken); modeSwitch.appendChild(mBlock); modeSwitch.appendChild(mMatch); modeSwitch.appendChild(mWritten);
            tb.appendChild(modeSwitch);

            var _icoHF  = ICONS.svg('handsfree');
            var _icoStop = ICONS.svg('stop');
            var autoBtn = buildChip('autoPlayBtn', 1, autoPlay.active ? _icoStop : _icoHF, autoPlay.active ? uiT('stopFlow') : uiT('handsFree'), uiT('plHfTip'), 'H');
            autoBtn.classList.toggle('active', autoPlay.active);
            autoBtn.addEventListener('click', function () {
              if (autoPlay.active) {
                stopAutoPlay();
                Sfx.play('ui_toggle_off');
                this.classList.remove('active');
                setChipContent(this, ICONS.svg('handsfree'), uiT('handsFree'));
              } else {
                if (state.mode === 'match' || state.mode === 'written') {
                  toast(uiT('plHfNeedsMode'));
                  return;
                }
                startAutoPlay();
                Sfx.play('ui_toggle_on');
                this.classList.add('active');
                setChipContent(this, ICONS.svg('stop'), uiT('stopFlow'));
              }
            });
            acts.appendChild(autoBtn);

            var loopBtn = buildChip('loopLessonBtn', 2, ICONS.svg(loopModeIcon()), loopModeLabel(), uiT('plLoopTip'), 'O');
            loopBtn.classList.toggle('active', !!state.loopLesson);
            loopBtn.addEventListener('click', function () {
              cycleLoopMode();
              this.classList.toggle('active', !!state.loopLesson);
              setChipContent(this, ICONS.svg(loopModeIcon()), loopModeLabel());
            });
            acts.appendChild(loopBtn);

            // Secondary lesson controls live in an overflow menu so the
            // primary row stays to modality + the two session toggles.
            moreWrap = el('div', 'toolbar-more');
            var moreMenu = el('div', 'toolbar-more-menu hidden');
            var moreBtn = el('button', 'action-chip action-chip-icon');
            moreBtn.innerHTML = ICONS.svg('more');
            moreBtn.type = 'button';
            moreBtn.title = uiT('plMoreTip');
            moreBtn.setAttribute('aria-label', uiT('plMoreAria'));

            var moreBackdrop = null;
            function closeMoreMenu() {
              var wasOpen = !moreMenu.classList.contains('hidden');
              moreMenu.classList.add('hidden');
              moreBtn.classList.remove('active');
              if (moreBackdrop && moreBackdrop.parentNode) {
                moreBackdrop.remove();
                moreBackdrop = null;
              }
              var stray = document.querySelector('.toolbar-more-backdrop');
              if (stray && stray.parentNode) stray.remove();
              document.removeEventListener('click', onOutsideClick);
              if (wasOpen) Sfx.play('ui_close_panel');
            }
            function openMoreMenu() {
              Sfx.play('ui_open_panel');
              moreMenu.classList.remove('hidden');
              moreBtn.classList.add('active');
              if (window.innerWidth <= 640) {
                var prevBd = document.querySelector('.toolbar-more-backdrop');
                if (prevBd && prevBd.parentNode) prevBd.remove();
                moreBackdrop = el('div', 'toolbar-more-backdrop');
                moreBackdrop.addEventListener('click', closeMoreMenu);
                document.body.appendChild(moreBackdrop);
              }
              setTimeout(function () {
                document.addEventListener('click', onOutsideClick);
              }, 10);
            }
            function onOutsideClick(ev) {
              if (!moreMenu.contains(ev.target) && !moreBtn.contains(ev.target)) {
                closeMoreMenu();
              }
            }

            moreBtn.addEventListener('click', function (e) {
              e.stopPropagation();
              var isOpen = !moreMenu.classList.contains('hidden');
              if (isOpen) closeMoreMenu();
              else openMoreMenu();
            });
            moreWrap.appendChild(moreBtn);
            moreWrap.appendChild(moreMenu);

            // Chips are declared in priority order via data-chip and laid out
            // by fitToolbarChips(); anything that does not fit is moved into
            // the overflow menu above.
            var curSec = state.autoPlaySec || 3.5;
            var speedLabel = curSec <= 2.2 ? uiT('flowFast') : (curSec >= 4.5 ? uiT('flowRelaxed') : uiT('flowNormal'));
            var _speedIco = curSec >= 4.5 ? ICONS.svg('slow') : ICONS.svg('speed');
            var speedBtn = buildChip('flowSpeedBtn', 5, _speedIco, speedLabel, uiT('plSpeedTip'));
            speedBtn.addEventListener('click', function () {
              Sfx.play('ui_tap_primary');
              var c = state.autoPlaySec || 3.5;
              var nxt = (c <= 2.2) ? 3.5 : (c <= 3.8 ? 5.0 : 2.0);
              state.autoPlaySec = nxt;
              autoPlay.sec = nxt;
              save();
              var nxtLabel = (nxt <= 2.2) ? uiT('flowFast') : (nxt >= 4.5 ? uiT('flowRelaxed') : uiT('flowNormal'));
              setChipContent(this, nxt >= 4.5 ? ICONS.svg('slow') : ICONS.svg('speed'), nxtLabel);
              toast(uiT('plSpeedToast', { s: nxtLabel }));
              if ($('autoPlaySpeedRange')) {
                $('autoPlaySpeedRange').value = nxt;
                $('autoPlaySpeedDisplay').textContent = nxt.toFixed(1) + 's';
              }
              if (autoPlay.active) updateAutoPlayStatus();
            });
            acts.appendChild(speedBtn);

            // Polish carries how many prompts are waiting, which the bare icon
            // alone could not convey once the label is hidden on small screens.
            var hesCount = dhesitated().length;
            var polishLabel = state.filterHesitated ? uiT('polishOn') : uiT('polish');
            var polishBtn = buildChip('polishModeBtn', 3, ICONS.svg('polish'), polishLabel, uiT('plPolishTip'), 'P');
            if (state.filterHesitated) polishBtn.classList.add('active-hesitate');
            if (hesCount > 0 && !state.filterHesitated) {
              polishBtn.querySelector('.chip-badge').textContent = hesCount;
              polishBtn.querySelector('.chip-badge').classList.remove('hidden');
              polishBtn.setAttribute('aria-label', uiT('plPolishAria', { n: hesCount }));
            }
            polishBtn.addEventListener('click', togglePolishMode);
            acts.appendChild(polishBtn);

            var coachBtn = buildChip('coachTipsBtn', 7, ICONS.svg('coach'), (state.spokenCoach !== false) ? uiT('plCoachOn') : uiT('plCoachOff'), uiT('plCoachTip'), 'T');
            coachBtn.classList.toggle('active', state.spokenCoach !== false);
            coachBtn.addEventListener('click', function () {
              state.spokenCoach = (state.spokenCoach === false);
              Sfx.play(state.spokenCoach ? 'ui_toggle_on' : 'ui_toggle_off');
              save();
              this.classList.toggle('active', state.spokenCoach);
              setChipContent(this, ICONS.svg('coach'), state.spokenCoach ? 'Coach: ON' : 'Coach: OFF');
              toast(state.spokenCoach ? uiT('plTipsOn') : uiT('plTipsOff'));
              if ($('spokenCoachCheck')) $('spokenCoachCheck').checked = state.spokenCoach;
            });
            acts.appendChild(coachBtn);

            var slowBtn = buildChip(null, 6, TTS.isSlow() ? ICONS.svg('slow') : ICONS.svg('fast'), TTS.isSlow() ? uiT('plSlow') : uiT('plNatural'), uiT('plSlowTip'), 'S');
            slowBtn.classList.toggle('active', TTS.isSlow());
            slowBtn.addEventListener('click', function () {
              TTS.toggleSlow();
              this.classList.toggle('active', TTS.isSlow());
              setChipContent(this, TTS.isSlow() ? ICONS.svg('slow') : ICONS.svg('fast'), TTS.isSlow() ? 'Slow (0.75x)' : 'Natural (1.0x)');
            });
            acts.appendChild(slowBtn);

            var testLessonBtn = buildChip('toolbarTestLessonBtn', 4, ICONS.svg('test'), uiT('testLesson'), uiT('plTestTip'));
            testLessonBtn.addEventListener('click', function () {
              /* The overflow menu is `position: fixed; z-index: 1100` — above every modal backdrop
                 (900) — so a menu item that opens a sheet must close the menu first, or it hangs in
                 front of the dialog and swallows taps meant for it. */
              closeMoreMenu();
              openTestLauncher('lesson');
            });
            acts.appendChild(testLessonBtn);

            // Destructive, so it sits last in priority and surfaces last.
            var resetLessonBtn = buildChip('resetLessonBtn', 8, ICONS.svg('reset'), uiT('plResetLesson'), uiT('plResetTip'));
            resetLessonBtn.addEventListener('click', function () {
              closeMoreMenu();          // same reason as Test Lesson: it opens a confirm dialog
              restartCurrentLessonConfirm();
            });
            acts.appendChild(resetLessonBtn);

            /* Help, not a control: the gestures and the keyboard map in one tap, for a phone user
               who has never seen the Settings ▸ Shortcuts tab. Priority 9 keeps it last in the
               overflow order, so it rides the ⋯ menu on a phone and only reaches the row when there
               is room to spare. */
            var shortcutsBtn = buildChip('toolbarShortcutsBtn', 9, ICONS.svg('shortcuts'), uiT('plShortcuts'), uiT('plShortcutsTip'));
            shortcutsBtn.addEventListener('click', function () {
              closeMoreMenu();          // the Settings sheet would otherwise open behind the menu
              openSettings('shortcuts');
            });
            acts.appendChild(shortcutsBtn);

            /* Search entry point for phones, where the header band stands down (body.drill-toolbar)
               and this row becomes the top of the screen — so the chip lands beside the … menu, at
               the end of the tool cluster. It calls the same `openSearch()` as the header button,
               and CSS keeps exactly one of the two on screen at a time. No `data-chip`, so
               fitToolbarChips() never moves it into the overflow menu. */
            var searchChip = el('button', 'action-chip action-chip-icon toolbar-search');
            searchChip.type = 'button';
            searchChip.title = uiT('plSearchTip');
            searchChip.setAttribute('aria-label', uiT('plSearchAria'));
            searchChip.innerHTML = ICONS.svg('search');
            searchChip.addEventListener('click', function () {
              Sfx.play('ui_tap_nav');
              openSearch();
            });
            acts.appendChild(searchChip);
          } else {
            var readBadge = el('div', 'mode-btn active');
            readBadge.innerHTML = ICONS.svg('reading') + ' <span class="mode-label">' + escapeHTML(uiT('plReadingGuide')) + '</span>';
            tb.appendChild(readBadge);
          }

          tb.appendChild(acts);
          if (moreWrap) tb.appendChild(moreWrap);
          pb.appendChild(tb);
        }

        // Test Banner when activeTest
        if (activeTest) {
          var curPrompt = prompts[P.i];
          var curMod = (curPrompt && curPrompt._assignedModality) ? curPrompt._assignedModality : activeTest.modality;
          var modIcon = curMod === 'written' ? 'written' : (curMod === 'spoken' ? 'spoken' : (curMod === 'match' ? 'bolt' : 'block'));
          var modLabel = curMod === 'written' ? uiT('plModWritten') : (curMod === 'spoken' ? uiT('plModSpoken') : (curMod === 'match' ? uiT('plModMatch') : uiT('plModBlocks')));
          var isRecap = (activeTest.type === 'recap');
          var recapPhase = isRecap ? activeTest.recapPhase : '';
          if (isRecap) {
            /* A combined re-study is a two-phase practice session, not an assessment: name the
               phase so the learner always knows whether they are studying or being tested. */
            modIcon = recapPhase === 'gate' ? 'target' : 'handsfree';
            modLabel = recapPhase === 'gate' ? uiT('plGateTest') : (recapPhase === 'study-complete' ? uiT('plStudyComplete') : uiT('plStudyPass'));
          }

          var testBanner = el('div', 'test-session-banner');
          var sInfo = el('div', 'test-session-info');
          sInfo.appendChild(el('span', 'test-badge', isRecap
            ? (recapPhase === 'gate' ? uiT('plRestudyTest') : uiT('plRestudySession'))
            : uiT('plActiveAssessment')));
          var metaText = el('span', 'test-meta-text');
          metaText.innerHTML = activeTest.title + (isRecap
            ? (' · ' + ICONS.svg(modIcon) + ' ' + modLabel + ' · ' + Math.min(P.i + 1, total) + '/' + total)
            : (' · ' + ICONS.svg(modIcon) + ' ' + modLabel + ' (' + (P.i + 1) + '/' + total + ')'));
          sInfo.appendChild(metaText);
          testBanner.appendChild(sInfo);

          var sQuit = el('button', 'test-quit-btn');
          sQuit.innerHTML = ICONS.svg('close') + ' ' + escapeHTML(isRecap && recapPhase !== 'gate' ? uiT('plEndSession') : uiT('plQuitTest'));
          sQuit.addEventListener('click', function () { quitTestSession(true); });
          testBanner.appendChild(sQuit);

          pb.appendChild(testBanner);
        }

        renderHandsFreeTransport(pb, prompts);

        // Player Header Card
        var head = el('div', 'card' + (total && !isDayComplete ? ' player-head-card-active' : ''));
        var modLabelEl = el('div', 'mod-label');
        if (activeTest) modLabelEl.innerHTML = ICONS.svg('target') + ' ' + activeTest.title;
        else modLabelEl.textContent = d.module;
        head.appendChild(modLabelEl);
        var row = el('div', 'player-head');
        row.appendChild(el('h2', 'day-title', activeTest ? (activeTest.stageModule || activeTest.title) : d.title));
        var activeCurMod = (activeTest && prompts[P.i] && prompts[P.i]._assignedModality) ? prompts[P.i]._assignedModality : (activeTest ? activeTest.modality : state.mode);
        var matchPairsCount = (activeCurMod === 'match' && matchState.matchedPairIds) ? matchState.matchedPairIds.length : 0;
        var displayPromptNum = (activeCurMod === 'match') ? Math.min(total, P.i + matchPairsCount) : (P.i + 1);
        // Match mode tracks pair progress per board; a running mis-click
        // warning is appended only once there is one to report, since the
        // board header that used to show it has been removed. The board size
        // is read from the live board, falling back to the shared sizing
        // helper because this counter is computed before the board is built.
        var boardSize = (matchState.boardPrompts && matchState.boardPrompts.length)
          || (typeof window.getBoardChunkSize === 'function' ? window.getBoardChunkSize(total, P.i) : 5);
        var counterLabel = (activeCurMod === 'match')
          ? (uiT('plMatchCounter', { p: matchPairsCount, b: boardSize, i: displayPromptNum, n: total })
            + (matchState.mistakes > 0 ? ' · ' + ICONS.svg('warning') + ' ' + matchState.mistakes : ''))
          : uiT((activeTest && activeTest.type !== 'recap') ? 'plCounterQ' : 'plCounter', { i: P.i + 1, n: total });

        var cbox = el('div', 'counter-box');
        var counterEl = el('span', 'counter');
        if (!total) counterEl.textContent = uiT('readingLesson');
        else if (activeCurMod === 'match') counterEl.innerHTML = counterLabel;
        else counterEl.textContent = counterLabel;
        cbox.appendChild(counterEl);
        if (!activeTest && P.streak && P.streak >= 2) {
          var streakBadge = el('span', 'streak-badge');
          streakBadge.title = uiT('plStreakTip', { n: P.streak });
          streakBadge.innerHTML = ICONS.svg('fire') + ' <span>' + P.streak + ' streak</span>';
          cbox.appendChild(streakBadge);
        }
        var hesCount = dhesitated().length;
        if (!activeTest && hesCount > 0) {
          var hb = el('button', 'hesitated-badge', hesCount + ' to polish');
          hb.title = uiT('plPolishDrillTip');
          hb.style.cursor = 'pointer';
          hb.addEventListener('click', togglePolishMode);
          cbox.appendChild(hb);
        }
        row.appendChild(cbox);
        head.appendChild(row);

        if (total && !activeTest) {
          var focus = el('div', 'lesson-focus');
          focus.appendChild(el('div', 'eyebrow', uiT('plPrinciple')));
          focus.appendChild(el('strong', null, uiT('plPrincipleStrong')));
          focus.appendChild(el('p', null, uiT('plPrincipleP')));
          head.appendChild(focus);
        }

        var matchProgress = (activeCurMod === 'match') ? (P.i + matchPairsCount) : (P.i + (P.s > 0 ? 1 : 0));
        var pct = isDayComplete ? 100 : (total ? Math.round((matchProgress / total) * 100) : 0);
        var isStreakCelebration = (!activeTest && P.streak && P.streak >= 5);
        var bar = el('div', 'pbar' + (autoPlay.active ? ' auto-active' : '') + (isStreakCelebration ? ' streak-celebrate' : ''));
        var fill = el('div'); fill.style.width = pct + '%'; bar.appendChild(fill);

        pb.appendChild(head);

        // Sticky Progress Bar for active drills: stays pinned at top of mobile screen
        if (total && !isDayComplete) {
          var progWrap = el('div', 'drill-progress-sticky');
          progWrap.id = 'drillProgressSticky';

          // Compact stage header row integrated into sticky top bar on mobile
          var headRow = el('div', 'sticky-head-row');
          var sTitle = el('div', 'sticky-title', activeTest ? activeTest.title : (d.title || ''));
          var sMeta = el('div', 'sticky-meta');
          // Match mode's label embeds the mis-click warning icon as markup, so it
          // must go in as HTML — as text it would print the raw <svg> source.
          var sCounter = el('span', 'sticky-counter');
          if (activeCurMod === 'match') sCounter.innerHTML = counterLabel;
          else sCounter.textContent = counterLabel;
          sMeta.appendChild(sCounter);
          if (!activeTest && P.streak && P.streak >= 2) {
            var sStreak = el('span', 'streak-badge streak-badge-sm');
            sStreak.title = P.streak + ' streak';
            sStreak.innerHTML = ICONS.svg('fire') + ' <span>' + P.streak + '</span>';
            sMeta.appendChild(sStreak);
          }
          if (!activeTest && hesCount > 0) {
            var sHb = el('button', 'hesitated-badge', hesCount + ' to polish');
            sHb.title = uiT('plPolishDrillTip');
            sHb.style.cursor = 'pointer';
            sHb.addEventListener('click', togglePolishMode);
            sMeta.appendChild(sHb);
          }
          headRow.appendChild(sTitle);
          headRow.appendChild(sMeta);
          progWrap.appendChild(headRow);

          progWrap.appendChild(bar);
          if (autoPlay.active) {
            var timerBar = el('div', 'auto-timer-bar');
            timerBar.id = 'autoTimerBar';
            progWrap.appendChild(timerBar);
          }
          pb.appendChild(progWrap);
        } else {
          head.appendChild(bar);
        }

        // Filter Notice Banner
        if (state.filterHesitated) {
          var hBanner = el('div', 'hesitated-banner');
          hBanner.appendChild(el('span')).innerHTML = ICONS.svg('sprout') + ' ' + escapeHTML(uiT('plPolishBanner', { n: total }));
          var bActions = el('div');
          bActions.style.display = 'inline-flex';
          bActions.style.gap = '6px';

          var clearAllH = el('button', 'pill pill-sm', uiT('plClearAll'));
          clearAllH.title = uiT('plClearAllTip');
          clearAllH.addEventListener('click', function () {
            showConfirm({
              title: uiT('plClearTitle'),
              message: uiT('plClearMsg', { n: total }),
              okText: uiT('plClearOk'),
              danger: false
            }, function () {
              /* The schedule sidecar lives only while its prompt is on the list, so clearing the
                 list drops this lesson's records too — otherwise a later re-hesitation would
                 inherit stale box/due/misses counters. */
              var metaPrefix = dk() + '|';
              Object.keys(state.polishMeta || {}).forEach(function (k) {
                if (k.indexOf(metaPrefix) === 0) delete state.polishMeta[k];
              });
              state.hesitated[dk()] = [];
              state.filterHesitated = false;
              P = { i: 0, s: 0 };
              /* The prompt list just changed (polish filter removed), so the tray/board built
                 for the filtered prompt must not survive onto the unfiltered one (AGENTS
                 invariant 1). */
              resetDrillState();
              save();
              Sound.bowl();
              toast(uiT('plClearedToast'), 'sparkle');
              renderSidebar();
              renderPlayer();
              if (autoPlay.active) runAutoPlayStep();   // continue Hands-Free on the full lesson
            });
          });
          bActions.appendChild(clearAllH);

          var exitH = el('button', 'pill pill-sm', uiT('plExitReview'));
          exitH.addEventListener('click', function () {
            /* Leaving review is exactly the Polish toggle's exit path (08_block.js): it resets
               the drill state, saves, plays ui_toggle_off and re-syncs Hands-Free. */
            if (state.filterHesitated) togglePolishMode();
          });
          bActions.appendChild(exitH);
          hBanner.appendChild(bActions);
          pb.appendChild(hBanner);
        }

        // Completion Banner
        if (isDayComplete) {
          var banner = el('div', 'lesson-end-banner');
          var endTitle = el('div', 'lesson-end-title');
          endTitle.innerHTML = total ? (ICONS.svg('sparkle') + ' ' + escapeHTML(uiT('plLessonComplete'))) : (ICONS.svg('book') + ' ' + escapeHTML(uiT('plReadingComplete')));
          banner.appendChild(endTitle);
          banner.appendChild(el('div', 'lesson-end-sub', total ? uiT('plEndSub') : uiT('plEndSubRead')));

          var bActions = el('div', 'lesson-end-actions');

          if (total > 0) {
            var loopBtn = el('button', 'block-btn block-btn-secondary');
            loopBtn.innerHTML = ICONS.svg('loop') + ' ' + escapeHTML(uiT('plLoopPractice'));
            loopBtn.title = uiT('plLoopPracticeTip');
            loopBtn.addEventListener('click', function () {
              P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false };
              resetDrillState();
              Sound.click();
              toast(uiT('plStartingFrom1'), 'loop');
              requestScrollReset();
              renderPlayer();
            });
            bActions.appendChild(loopBtn);

            var testBtn = el('button', 'block-btn block-btn-primary');
            testBtn.innerHTML = ICONS.svg('target') + ' ' + escapeHTML(uiT('plTestThisLesson'));
            testBtn.title = uiT('plTestThisTip');
            testBtn.addEventListener('click', function () {
              openTestLauncher('lesson');
            });
            bActions.appendChild(testBtn);
          }

          var hasNext = (state.day + 1 < level().days.length);
          var nextBtn = el('button', 'block-btn ' + (total > 0 ? 'block-btn-secondary' : 'block-btn-primary'));
          nextBtn.innerHTML = hasNext ? (uiT('nextLesson') + ' ' + ICONS.svg('arrow_right')) : (uiT('replayStage') + ' ' + ICONS.svg('reset'));
          nextBtn.addEventListener('click', function () {
            if (hasNext) {
              state.day += 1; P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false, streak: 0 }; resetDrillState(); save();
              requestScrollReset();
              renderSidebar(); renderPlayer();
            } else {
              P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false, streak: 0 }; resetDrillState(); requestScrollReset(); renderPlayer();
            }
          });
          bActions.appendChild(nextBtn);

          banner.appendChild(bActions);
          pb.appendChild(banner);
        }

        // Body Card
        var body = el('div', 'card' + (!isSameLesson ? ' player-enter' : ''));
        body.id = 'drillCard';
        if (!total) {
          if ((d.guide || []).length) renderLessonGuide(body, d, true);
          else body.appendChild(el('p', null, uiT('plNoPrompts')));

          var introActions = el('div', 'intro-footer-actions');
          var hasNextDay = (state.day + 1 < level().days.length);
          if (hasNextDay) {
            var nxtBtn = el('button', 'block-btn block-btn-primary');
            nxtBtn.innerHTML = uiT('startLessonBtn') + ' ' + ICONS.svg('arrow_right');
            nxtBtn.title = uiT('plIntroDoneTip');
            nxtBtn.addEventListener('click', function () {
              var st = dstate();
              st.p = true;
              state.done[dk()] = st;
              state.day += 1;
              P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1 };
              resetDrillState();
              save();
              Sound.bowl();
              requestScrollReset();
              renderSidebar();
              renderPlayer();
            });
            introActions.appendChild(nxtBtn);
          }
          body.appendChild(introActions);
        } else if (isDayComplete) {
          renderLessonGuide(body, d, true);
          renderLessonReview(body, d);
        } else {
          // Interactive drill rendered first so active prompts appear immediately on mobile
          renderInteractiveDrill(body, d, prompts);
          /* One merged study panel carries the per-prompt Teacher Insight the drill just built
             plus the lesson's compiled guide blocks. Lesson notes are study material, not test
             material: during an assessment the card competes with the question for the screen and
             every hint it holds is a spoiler, so the panel is a lesson-mode affordance only. */
          if (!activeTest) renderLessonNotesPanel(body, d);
        }
        pb.appendChild(body);

        // Pattern chips
        var patternChips = patternChipsFor(d);
        /* A combined re-study list spans lessons, so the first prompt's lesson chips would be
           mislabelled study material for this session. */
        if (patternChips.length && !(activeTest && activeTest.type === 'recap')) {
          var chips = el('div', 'chips');
          chips.appendChild(el('h3', null, uiT('plKeyPatterns')));
          var crow = el('div', 'row');
          patternChips.forEach(function (c) {
            var ch = el('span', 'chip');
            ch.lang = langOf();
            ch.innerHTML = ICONS.svg('sound_on');
            var body = el('span', 'chip-body');
            body.appendChild(el('span', 'chip-text', c.t));
            if (c.r) body.appendChild(el('span', 'translit', c.r));
            ch.appendChild(body);
            ch.title = uiT('plListenTo', { t: c.t });
            ch.addEventListener('click', function () {
              TTS.speak(c.t, targetLang());
              Sound.click();
            });
            crow.appendChild(ch);
          });
          chips.appendChild(crow);
          pb.appendChild(chips);
        }

        // Restore window scroll position seamlessly without jumping or height collapse
        if (isSameLesson && savedWindowScroll > 0) {
          window.scrollTo(0, savedWindowScroll);
          requestAnimationFrame(function () {
            if (pb) pb.style.minHeight = '';
            window.scrollTo(0, savedWindowScroll);
          });
        } else if (pb) {
          pb.style.minHeight = '';
          if (resetScroll) {
            requestAnimationFrame(function () {
              var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
            });
          } else if (!isSameLesson && typeof window !== 'undefined' && window.innerWidth <= 640 && total > 0 && !isDayComplete) {
            requestAnimationFrame(function () {
              var progEl = $('drillProgressSticky') || $('drillCard');
              if (progEl) {
                progEl.scrollIntoView({ behavior: 'instant', block: 'start' });
              }
            });
          }
        }

        // The toolbar is in the DOM now, so its real width is known.
        bindToolbarFit();
        fitToolbarChips();
        measurePlayerChrome();
        if (focusedTransportId && $(focusedTransportId)) {
          try { $(focusedTransportId).focus({ preventScroll: true }); } catch (e) { $(focusedTransportId).focus(); }
        }

        // The prompt card is attached by now, so the written answer field can finally be focused —
        // and the phone keyboard raised — while the click that caused this render is still in
        // flight. Doing it earlier, or from a timer, silently fails on mobile.
        flushWrittenAutofocus();
      }

      /* ---------- Interactive Drill Renderer ---------- */
      function renderInteractiveDrill(card, d, prompts) {
        var p = prompts[P.i];
        var prevP = (P.i > 0) ? prompts[P.i - 1] : null;

        /* The combined re-study study-complete step replaces the prompt card outright: its content
           (spoken test offer + Skip) is built in 10_assessment.js; the player only places it. */
        if (activeTest && activeTest.type === 'recap' && activeTest.recapPhase === 'study-complete') {
          renderRecapComplete(card);
          return;
        }

        // Dispatch Match Drill directly to dedicated board renderer
        var curMod = (activeTest && p && p._assignedModality) ? p._assignedModality : (activeTest ? activeTest.modality : state.mode);
        if (curMod === 'match') {
          renderMatchBoard(card, prompts);
          return;
        }

        if (autoPlay.active) {
          var flowBanner = el('div', 'autoplay-status-banner');
          flowBanner.id = 'autoPlayBanner';
          card.appendChild(flowBanner);
          updateAutoPlayStatus();
        }

        // Building blocks preview on prompt 0
        if (!activeTest && P.i === 0 && P.s === 0) {
          card.appendChild(el('div', 'section-label', uiT('plTodaysBlocks')));
          var blocks = el('div', 'building-blocks');
          prompts.slice(0, 3).forEach(function (item) {
            var block = el('button', 'building-block');
            block.type = 'button';
            block.title = uiT('plListenTo', { t: item.ans });
            var codeEl = el('code');
            codeEl.innerHTML = ICONS.svg('sound_on') + ' ';
            codeEl.appendChild(document.createTextNode(item.ans));
            block.appendChild(codeEl);
            var reading = promptTranslit(item);
            if (reading) block.appendChild(el('div', 'translit', reading));
            block.appendChild(el('span', null, item.en));
            block.addEventListener('click', function () {
              TTS.speak(item.ans, targetLang());
              Sound.click();
            });
            blocks.appendChild(block);
          });
          card.appendChild(blocks);
        }

        // Mid-lesson Echo Check every 7 prompts in manual Learn Mode (§5.2)
        renderEchoCheckBanner(card, d, prompts);

        // Drill Cue & Diff indicator
        var cue = el('div', 'drill-cue');
        if (activeTest) {
          var curMod = (p && p._assignedModality) ? p._assignedModality : activeTest.modality;
          var cueIcon = curMod === 'written' ? 'written' : (curMod === 'spoken' ? 'spoken' : (curMod === 'match' ? 'bolt' : 'block'));
          var cueLabel = curMod === 'written' ? uiT('plCueWritten', { lang: langName() }) : (curMod === 'spoken' ? uiT('plCueSpoken') : (curMod === 'match' ? uiT('plCueMatch') : uiT('plCueBlocks')));
          if (activeTest.type === 'recap') {
            cueIcon = activeTest.recapPhase === 'gate' ? 'target' : 'handsfree';
            cueLabel = activeTest.recapPhase === 'gate'
              ? uiT('plCueGate')
              : uiT('plCueStudy');
          }
          var cueEl = el('div', 'section-label');
          cueEl.innerHTML = ICONS.svg(cueIcon) + ' ' + escapeHTML(cueLabel);
          cue.appendChild(cueEl);
        } else {
          cue.appendChild(el('div', 'section-label', P.i === 0 ? uiT('plBuildAloud') : uiT('plChangeOne')));
          if (P.i > 0) {
            var newBrick = (P.s >= 1) ? detectNewBrickForPrompt(d, prompts, P.i) : null;
            if (newBrick) {
              var brickBtn = el('button', 'new-brick-pill');
              brickBtn.type = 'button';
              brickBtn.title = uiT('plNewBrickTip', { t: newBrick.t });
              brickBtn.innerHTML = ICONS.svg('brick') + ' <span class="new-brick-lbl">' + escapeHTML(uiT('plNewBrick')) + '</span> ';
              var brickCode = el('strong', 'new-brick-word', newBrick.t);
              brickBtn.appendChild(brickCode);
              if (newBrick.r) {
                brickBtn.appendChild(el('span', 'translit new-brick-roman', '[' + newBrick.r + ']'));
              }
              brickBtn.appendChild(ICONS.el('sound_on', 'new-brick-snd'));
              brickBtn.addEventListener('click', function () {
                Sfx.play('ui_tap_primary');
                TTS.speak(newBrick.t, targetLang());
              });
              cue.appendChild(brickBtn);
            } else {
              var diffTag = el('span', 'diff-notice');
              diffTag.innerHTML = ICONS.svg('bolt') + ' ' + escapeHTML(uiT('plOneChanges'));
              cue.appendChild(diffTag);
            }
          }
        }
        card.appendChild(cue);

        var inDialogue = isDialogueLesson(d, P.i, prompts.length);
        var spkMeta = inDialogue ? dialogueSpeakerMeta(P.i, d, P.i, prompts.length) : null;

        // Scrolling 2-turn conversation context thread in Dialogue Theater mode (§6.1)
        if (inDialogue && P.i > 0) {
          var thread = el('div', 'dialogue-thread');
          thread.setAttribute('aria-label', uiT('plPrevTurns'));
          var startTurn = Math.max(0, P.i - 2);
          for (var ti = startTurn; ti < P.i; ti++) {
            var tp = prompts[ti];
            if (!tp) continue;
            var tMeta = dialogueSpeakerMeta(ti, d, ti, prompts.length);
            var row = el('div', 'dialogue-turn-row');
            var tAva = el('span', 'dialogue-turn-ava', tMeta.badge);
            tAva.style.background = tMeta.color;
            row.appendChild(tAva);
            var tBody = el('div', 'dialogue-turn-body');
            var tAns = el('div', 'dialogue-turn-ans', tp.ans);
            tBody.appendChild(tAns);
            var tRom = promptTranslit(tp);
            if (tRom) tBody.appendChild(el('div', 'translit dialogue-turn-rom', tRom));
            var tEn = el('div', 'dialogue-turn-en');
            appendRomanText(tEn, tp.en);
            tBody.appendChild(tEn);
            row.appendChild(tBody);
            (function (turnPrompt, turnIndex) {
              var replayBtn = el('button', 'icon-btn pill-sm dialogue-turn-play');
              replayBtn.type = 'button';
              replayBtn.innerHTML = ICONS.svg('sound_on');
              replayBtn.title = uiT('plListenTurn');
              replayBtn.addEventListener('click', function () {
                Sfx.play('ui_tap_secondary');
                speakPromptAnswer(turnPrompt, turnIndex);
              });
              row.appendChild(replayBtn);
            })(tp, ti);
            thread.appendChild(row);
          }
          card.appendChild(thread);
        }

        // 1. Teacher Prompt Bubble
        var t = el('div', 'bubble');
        var ta = el('div', 'ava');
        ta.style.background = spkMeta ? spkMeta.color : '#2563EB';
        ta.textContent = spkMeta ? spkMeta.badge : 'T';
        var tb = el('div', 'body');
        var bhead = el('div', 'bubble-head');
        bhead.appendChild(el('div', 'who', spkMeta ? uiT('plWhoPrompt', { who: spkMeta.label }) : uiT('plTeacherPrompt')));
        var btools = el('div', 'bubble-tools');
        var listenEn = el('button', 'icon-btn pill-sm');
        listenEn.innerHTML = ICONS.svg('sound_on') + ' ' + uiT('listenCue');
        listenEn.title = uiT('hearCue');
        listenEn.addEventListener('click', function () { TTS.speak(p.en, sourceLang()); });
        btools.appendChild(listenEn);
        bhead.appendChild(btools);
        tb.appendChild(bhead);
        appendRomanText(tb.appendChild(el('div', 'en')), p.en);
        t.appendChild(ta); t.appendChild(tb);
        card.appendChild(t);

        // Pre-prompt Cold-Trap Bridge Hint when a new grammar shift enters for the first time (§3.1)
        if (!activeTest && P.s === 0 && P.i > 0) {
          var coldTrapIns = detectColdTrapInsight(d, prompts, P.i);
          if (coldTrapIns) {
            var bridgeBox = el('div', 'cold-trap-bridge');
            var bridgeHead = el('div', 'cold-trap-head');
            bridgeHead.innerHTML = ICONS.svg('bulb') + ' <strong>' + escapeHTML(uiT('plBridgeHead')) + '</strong>';
            bridgeBox.appendChild(bridgeHead);
            var bridgeBody = el('p', 'cold-trap-body');
            bridgeBody.appendChild(el('strong', null, '🧸 '));
            appendRomanText(bridgeBody, coldTrapIns.child, state.lang, { bracket: true });
            bridgeBox.appendChild(bridgeBody);
            card.appendChild(bridgeBox);
          }
        }

        // 2. Pause / Construction Zone
        var curMod = (activeTest && p._assignedModality) ? p._assignedModality : (activeTest ? activeTest.modality : state.mode);
        if (curMod === 'written') {
          renderWrittenZone(card, p);
          if (P.s === 0) return;
        } else if (P.s === 0) {
          if (activeTest && activeTest.type === 'recap' && activeTest.recapPhase === 'study') {
            renderRecapStudyZone(card, p, prompts);
            return;
          } else if (curMod === 'spoken' && activeTest) {
            renderSpokenTestZone(card, p);
            return;
          } else if (curMod === 'block') {
            renderBlockBuilder(card, p);
            return;
          } else {
            var pwrap = el('div', 'pause-btn-wrap');
            var pause = el('button', 'pause-btn');
            pause.appendChild(el('span', null, course().pause));
            /* A non-Roman pause strip is unreadable to a beginner: the reading is authored
               per language in build.py (`pause_roman`) and printed as its own quiet line. */
            if (course().pause_roman) pause.appendChild(el('span', 'pause-roman', course().pause_roman));
            pause.appendChild(el('span', 'sub-text', uiT('pauseRevealHint')));
            pause.appendChild(el('kbd', null, 'Space'));
            pause.addEventListener('click', function () {
              revealAnswer();
            });
            pwrap.appendChild(pause);
            card.appendChild(pwrap);

            // Voice recognition check
            if (SpeechRec.isSupported()) {
              var vwrap = el('div', 'voice-check-wrap');
              var vbtn = el('button', 'voice-check-btn');
              vbtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('testWithVoice');
              var vfeed = el('div', 'voice-feedback');
              vbtn.addEventListener('click', function () {
                if (typeof SpeechRec !== 'undefined' && SpeechRec.isListening()) {
                  SpeechRec.stop();
                  vbtn.classList.remove('listening');
                  vbtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('testWithVoice');
                  return;
                }
                vbtn.classList.add('listening');
                vbtn.textContent = uiT('plListening');
                vfeed.textContent = '';
                Sfx.play('speech_listen_start');
                SpeechRec.start(p.ans, targetLang(), function (spoken) {
                  var isMatch = spokenMatchesAnswer(spoken, p.ans);
                  /* Recognisers often return `don't` for a spoken "do not" (and the reverse). */
                  if (!isMatch && promptAllowsContractionTolerance(p)) {
                    isMatch = englishContractionEquivalent(spoken, p.ans);
                  }
                  /* A recogniser returns the language's own orthography, but a device
                     without that locale may hand back Latin letters instead — accept
                     either authored tier of the prompt, tolerantly for the Roman one. */
                  if (!isMatch && p.trans) {
                    var normSpoken = romanNorm(spoken);
                    var normTrans = romanNorm(p.trans);
                    isMatch = (normSpoken === normTrans || normSpoken.indexOf(normTrans) !== -1);
                  }
                  if (isMatch) {
                    SpeechRec.stop();
                    vbtn.classList.remove('listening');
                    vbtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('testWithVoice');
                    vfeed.textContent = uiT('plHeardGreat', { s: spoken });
                    vfeed.insertAdjacentHTML('afterbegin', ICONS.svg('check') + ' ');
                    Sfx.play('speech_success');
                    setTimeout(revealAnswer, 800);
                  } else {
                    /* Say what the recognizer returned, word by word, without calling it a
                       mispronunciation — and keep the target/reading visible so the learner
                       can compare by eye. */
                    if (typeof renderTranscriptAlignment === 'function' && typeof promptTranslit === 'function') {
                      renderTranscriptAlignment(vfeed, spoken, p.ans, promptTranslit(p));
                    } else {
                      vfeed.textContent = uiT('plHeardTry', { s: spoken });
                    }
                    Sfx.play('speech_mismatch');
                  }
                }, function (err) {
                  vbtn.classList.remove('listening');
                  vbtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('testWithVoice');
                  /* Without this the button simply snapped back to its label when the
                     recogniser could not start (no microphone permission, no speech service
                     on the device), which reads as a dead control. Say what happened. */
                  if (err) {
                    vfeed.textContent = uiT('plMicFail');
                  } else if (!vfeed.textContent) {
                    vfeed.textContent = uiT('plNoSpeech');
                  }
                });
              });
              vwrap.appendChild(vbtn);
              card.appendChild(vwrap);
              card.appendChild(vfeed);
            }
            return;
          }
        }

        // 3. Exact Teacher Answer & Breakdown
        if (P.s >= 1) {
          var c = el('div', 'bubble correction');
          var ca = el('div', 'ava');
          ca.style.background = spkMeta ? spkMeta.color : '#2563EB';
          ca.textContent = spkMeta ? spkMeta.badge : 'T';
          var cbody = el('div', 'body');

          var chead = el('div', 'bubble-head');
          var whoDiv = el('div', 'who', spkMeta ? spkMeta.label : uiT('plTargetStructure'));
          var repBadge = el('span', 'rep-badge', uiT('plRepetition', { n: autoPlay.currentRep || 1, m: autoPlay.maxReps }));
          repBadge.id = 'autoRepBadge';
          if (!autoPlay.active || !autoPlay.currentRep || (activeTest && activeTest.type === 'recap')) {
            repBadge.style.display = 'none';
          }
          whoDiv.appendChild(repBadge);
          chead.appendChild(whoDiv);
          var ctools = el('div', 'bubble-tools');
          var listenBtn = el('button', 'icon-btn pill-sm');
          listenBtn.innerHTML = ICONS.svg('sound_on') + ' ' + uiT('listenCue');
          listenBtn.addEventListener('click', function () {
            speakPromptAnswer(p, P.i);
            Sound.click();
          });
          ctools.appendChild(listenBtn);

          var voiceCogBtn = el('button', 'icon-btn pill-sm');
          voiceCogBtn.innerHTML = ICONS.svg('settings') + ' ' + escapeHTML(uiT('plVoice'));
          voiceCogBtn.title = uiT('plVoiceTip');
          voiceCogBtn.addEventListener('click', function () {
            openVoiceModal();
          });
          ctools.appendChild(voiceCogBtn);

          chead.appendChild(ctools);
          cbody.appendChild(chead);

          var ansWrap = el('div', 'ans-wrap');
          var ansSpan = el('span', 'ans');
          ansSpan.lang = langOf();
          ansSpan.appendChild(renderDiffedAnswer(p.ans, prevP ? prevP.ans : null));
          ansWrap.appendChild(ansSpan);
          /* Tier 2 — the Romanised line, shown only when the language has one. It
             sits directly under the native answer so a learner who cannot read the
             script can still say the sentence; it carries no `lang` attribute,
             because it is Latin text. */
          var ansReading = promptTranslit(p);
          if (ansReading) ansWrap.appendChild(el('span', 'ans-roman', ansReading));
          cbody.appendChild(ansWrap);

          if (p.pron) cbody.appendChild(el('div', 'pron', uiT('pronounceLabel') + ' ' + p.pron));
          cbody.appendChild(el('div', 'natural-cue', uiT('plNaturalCue')));

          // Teacher Insight Box (Dual Grammar + Child / Foreigner Explanation)
          if (!activeTest) {
            /* Interactive listening warm-up sits ABOVE the written insight block:
               the Ear-Tuner asks the learner to hear a distinction before the
               Teacher Insight explains it. */
            renderEarTunerWidget(cbody, p, d);

            var insightObj = getSpecificGrammarInsight(p.ans, p.en, prevP ? prevP.ans : null, prevP ? prevP.en : null, p.id);
            /* The insight is a flat section, not an accordion of its own: it is adopted into the
               merged "Lesson Notes, Guide & Insights" panel (09_shortcuts.js), which owns the only
               collapse control. Staying a plain node is what lets the panel move it with
               appendChild, so the Listen-Coach listener survives the move. */
            var ibox = el('div', 'insight-box insight-section');
            ibox.id = 'promptInsightBox';

            var ititleRow = el('div', 'insight-title insight-section-head');

            var ititleText = el('span', 'insight-title-text');
            ititleText.innerHTML = ICONS.svg('bulb') + ' ' + escapeHTML(uiT('insightBoxTitle'));
            ititleRow.appendChild(ititleText);

            var ititleControls = el('div', 'insight-title-controls');

            /* A deterministic "first appearance in this lesson" flag — derived from the lesson
               itself so it never flickers on re-render, and never from the speech memory
               (`spokenCoachSpokenKeys`), which the learner can switch off with the Coach chip. */
            var insightIsNew = !!(insightObj && insightObj.key && insightFirstOfLesson(d, prompts, P.i, insightObj.key));
            if (insightIsNew) {
              ititleControls.appendChild(el('span', 'insight-new-badge', uiT('insightNewPattern')));
              /* Open the merged panel on a pattern's first appearance, but only in manual lesson
                 mode: hands-free keeps the screen quiet and a test stays spoiler-free. */
              if (!autoPlay.active && !activeTest) notesAutoOpen = true;
            }

            if (insightObj && (insightObj.parts || insightObj.text)) {
              var coachBtn = el('button', 'coach-listen-btn');
              coachBtn.type = 'button';
              coachBtn.innerHTML = ICONS.svg('sound_on') + ' ' + escapeHTML(uiT('coachListen'));

              var isCoachPlaying = false;
              coachBtn.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                if (isCoachPlaying) {
                  TTS.stop();
                  isCoachPlaying = false;
                  coachBtn.innerHTML = ICONS.svg('sound_on') + ' ' + escapeHTML(uiT('coachListen'));
                } else {
                  isCoachPlaying = true;
                  coachBtn.innerHTML = ICONS.svg('stop') + ' ' + escapeHTML(uiT('coachStop'));
                  Sound.click();
                  TTS.speak(insightObj.parts || insightObj.text, sourceLang(), 0.88, function () {
                    isCoachPlaying = false;
                    coachBtn.innerHTML = ICONS.svg('sound_on') + ' ' + escapeHTML(uiT('coachListen'));
                  });
                }
              });
              ititleControls.appendChild(coachBtn);
            }
            ititleRow.appendChild(ititleControls);
            ibox.appendChild(ititleRow);

            var icontent = el('div', 'insight-content');
            var insightEmpty = false;

            if (insightObj && insightObj.grammar && insightObj.child) {
              var gPara = el('p', null, null);
              var gTag = el('strong', null, uiT('insightGrammarLabel'));
              gTag.style.color = 'var(--accent-ink)';
              gPara.appendChild(gTag);
              /* Tier-2: insight prose is English that quotes target-script words ("Aspiration
                 (क/ख) and retroflexion (त/ट)"). Route it through the reading helper so an
                 unreadable fragment is paired from the course's own ans/trans pairs; `bracket`
                 draws `[ka]` because the prose already owns parentheses. Latin-script output
                 is byte-identical (the helper returns no segments for Latin text), and an
                 unpaired word stays bare rather than being guessed. TTS feeds on
                 insightObj.text/.parts and must keep the raw strings. */
              appendRomanText(gPara, insightObj.grammar, state.lang, { bracket: true });
              icontent.appendChild(gPara);

              var cPara = el('p', null, null);
              cPara.style.marginTop = '6px';
              var cTag = el('strong', null, uiT('insightChildLabel'));
              cTag.style.color = 'var(--accent-ink)';
              cPara.appendChild(cTag);
              appendRomanText(cPara, insightObj.child, state.lang, { bracket: true });
              icontent.appendChild(cPara);

              if (insightObj.examples && insightObj.examples.length) {
                var exBox = el('div', 'insight-examples');
                var exTitle = el('div', 'insight-ex-title', uiT('insightExamplesLabel'));
                exBox.appendChild(exTitle);
                insightObj.examples.forEach(function (ex) {
                  var row = el('div', 'insight-ex-row');
                  var strongTarget = el('strong', null, ex.target);
                  row.appendChild(strongTarget);
                  if (ex.pron) {
                    var pronSpan = el('span', null, ' (' + ex.pron + ')');
                    pronSpan.style.opacity = '0.75';
                    pronSpan.style.fontSize = '0.78rem';
                    row.appendChild(pronSpan);
                  }
                  row.appendChild(document.createTextNode(' — '));
                  var emEn = el('em', null, ex.en);
                  row.appendChild(emEn);
                  exBox.appendChild(row);
                });
                icontent.appendChild(exBox);
              }
            } else {
              var defaultText = getTeacherInsight(p.ans, p.en, prevP ? prevP.ans : null, prevP ? prevP.en : null, p.id);
              if (defaultText) icontent.appendChild(el('p', null, defaultText));
              else insightEmpty = true;
            }
            ibox.appendChild(icontent);
            /* A cross pair with no insight and no fallback tip of its own has nothing to say:
               no empty insight box (see getTeacherInsight in 05_coach.js). */
            if (!insightEmpty) cbody.appendChild(ibox);
            renderRegisterLensWidget(cbody, p, d, prompts, P.i);
          }

          if (activeTest && activeTest.type === 'recap' && activeTest.recapPhase === 'study') {
            /* The study pass is not scored: the shared correction bubble above shows the answer,
               its reading and pronunciation, then the study footer offers the next prompt. */
            renderRecapStudyFooter(cbody);
          } else if (activeTest) {
            var curMod = p._assignedModality || activeTest.modality;
            if (curMod === 'spoken') {
              if (activeTest && activeTest._lastSpoken) {
                var heardBox = el('div', 'spoken-heard-card');
                var heardLabel = el('span', 'label');
                heardLabel.innerHTML = ICONS.svg('spoken') + ' ' + escapeHTML(uiT('plMicHeard')) + ' ';
                var heardText = el('strong', null, '"' + activeTest._lastSpoken + '"');
                heardBox.appendChild(heardLabel);
                heardBox.appendChild(heardText);
                cbody.appendChild(heardBox);
              }

              var confBar = el('div', 'confidence-bar');
              confBar.appendChild(el('span', 'cue', uiT('plSaidIn7')));
              var confActs = el('div', 'confidence-actions');

              var passBtn = el('button', 'rate-btn active-ok');
              passBtn.innerHTML = ICONS.svg('check') + ' ' + escapeHTML(uiT('plGotItRight'));
              passBtn.addEventListener('click', function () {
                var userSpoken = (activeTest && activeTest._lastSpoken) ? activeTest._lastSpoken : '';
                recordAndAdvanceTestPrompt(true, userSpoken);
              });

              var failBtn = el('button', 'rate-btn active-hesitate');
              failBtn.innerHTML = ICONS.svg('close') + ' ' + uiT('missedHesitated');
              failBtn.addEventListener('click', function () {
                var userSpoken = (activeTest && activeTest._lastSpoken) ? activeTest._lastSpoken : '';
                recordAndAdvanceTestPrompt(false, userSpoken);
              });

              confActs.appendChild(passBtn);
              confActs.appendChild(failBtn);
              confBar.appendChild(confActs);
              cbody.appendChild(confBar);
            } else if (curMod === 'written') {
              var isLast = (P.i >= prompts.length - 1);
              var nextTestBtn = el('button', 'block-btn block-btn-primary');
              nextTestBtn.innerHTML = (isLast ? uiT('finishTest') : uiT('nextPrompt')) + ' ' + ICONS.svg('arrow_right');
              nextTestBtn.id = 'nextTestBtn';
              nextTestBtn.style.marginTop = '14px';
              nextTestBtn.addEventListener('click', function () {
                var evalRes = (activeTest && activeTest._lastEval) ? activeTest._lastEval : null;
                var isMatch = evalRes ? evalRes.isMatch : false;
                var userTyped = evalRes ? evalRes.userTyped : (activeTest ? (activeTest._lastTyped || '') : '');
                recordAndAdvanceTestPrompt(isMatch, userTyped);
              });
              cbody.appendChild(nextTestBtn);
            } else {
              var nextTestBtn = el('button', 'block-btn block-btn-primary');
              nextTestBtn.innerHTML = ((P.i >= prompts.length - 1) ? uiT('finishTest') : uiT('nextPrompt')) + ' ' + ICONS.svg('arrow_right');
              nextTestBtn.id = 'nextTestBtn';
              nextTestBtn.style.marginTop = '14px';
              nextTestBtn.addEventListener('click', function () {
                recordAndAdvanceTestPrompt(true);
              });
              cbody.appendChild(nextTestBtn);
            }
          } else {
            // Confidence Rating Bar
            var confBar = el('div', 'confidence-bar');
            confBar.appendChild(el('span', 'cue', uiT('plHowFelt')));
            var confActs = el('div', 'confidence-actions');
            var promptRealIdx = (p._idx !== undefined) ? p._idx : P.i;

            var rating = state.practiceRatings[dk() + '|' + promptRealIdx];
            var naturalBtn = el('button', 'rate-btn' + (rating === 'natural' ? ' active-ok' : ''));
            naturalBtn.id = 'practiceNaturalBtn';
            naturalBtn.setAttribute('aria-pressed', rating === 'natural' ? 'true' : 'false');
            naturalBtn.innerHTML = ICONS.svg('sparkle') + ' ' + uiT('feltNatural') + ' ';
            naturalBtn.appendChild(el('kbd', null, '1'));
            naturalBtn.addEventListener('click', function () {
              ratePracticePrompt(promptRealIdx, true);
              renderPlayer();
            });

            var hesitateBtn = el('button', 'rate-btn' + (rating === 'hesitated' ? ' active-hesitate' : ''));
            hesitateBtn.id = 'practiceHesitatedBtn';
            hesitateBtn.setAttribute('aria-pressed', rating === 'hesitated' ? 'true' : 'false');
            hesitateBtn.innerHTML = ICONS.svg('sprout') + ' ' + uiT('hesitated') + ' ';
            hesitateBtn.appendChild(el('kbd', null, '2'));
            hesitateBtn.addEventListener('click', function () {
              ratePracticePrompt(promptRealIdx, false);
              renderPlayer();
            });

            confActs.appendChild(naturalBtn);
            confActs.appendChild(hesitateBtn);
            confBar.appendChild(confActs);
            cbody.appendChild(confBar);
          }

          c.appendChild(ca); c.appendChild(cbody);
          card.appendChild(c);

          // Navigation Buttons (only for Learn Mode)
          if (!activeTest) {
            var isLast = (P.i === prompts.length - 1);
            var pnav = el('div', 'player-nav');
            if (P.i > 0) {
              var prevBtn = el('button', 'nav-btn');
              prevBtn.type = 'button';
              prevBtn.setAttribute('aria-label', uiT('plPrevPrompt'));
              prevBtn.appendChild(el('span', 'nav-btn-label', uiT('plPrevious')));
              prevBtn.appendChild(el('kbd', null, '←'));
              // Small screens drop the word and keep the bare direction
              var arrowL = el('span', 'nav-btn-arrow');
              arrowL.innerHTML = ICONS.svg('arrow_left');
              prevBtn.appendChild(arrowL);
              prevBtn.addEventListener('click', function () {
                P.i -= 1; P.s = 0;
                resetDrillState();
                Sound.click();
                renderPlayer();
              });
              pnav.appendChild(prevBtn);
            }

            var nextBtn = el('button', 'nav-btn primary');
            nextBtn.type = 'button';
            if (isLast) {
              nextBtn.innerHTML = ICONS.svg('check') + ' ' + escapeHTML(uiT('plFinishLesson'));
              nextBtn.setAttribute('aria-label', uiT('plFinishLessonAria'));
            } else {
              nextBtn.setAttribute('aria-label', uiT('plNextPrompt'));
              nextBtn.appendChild(el('span', 'nav-btn-label', uiT('plNext')));
              nextBtn.appendChild(el('kbd', null, '→'));
              var arrowR = el('span', 'nav-btn-arrow');
              arrowR.innerHTML = ICONS.svg('arrow_right');
              nextBtn.appendChild(arrowR);
            }
            nextBtn.addEventListener('click', function () {
              advancePrompt(isLast, prompts.length);
            });
            pnav.appendChild(nextBtn);
            card.appendChild(pnav);
          }
        }
      }

      /* ---------- Drill Card View Helper ---------- */
      function scrollDrillIntoView() {
        var drill = $('drillCard');
        if (!drill) return;
        var rect = drill.getBoundingClientRect();
        // Only bring back into view if the drill card has been completely scrolled off-screen
        if (rect.bottom < 80 || rect.top > window.innerHeight) {
          drill.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }

      /* One place that counts a finished lesson, so every way of finishing one is counted
         (spoken/blocks via advancePrompt, Match via advanceMatchBoard, Hands-Free via
         handleAutoPlayComplete) instead of only the first. */
      function trackLessonComplete() {
        if (typeof Stats !== 'undefined' && Stats.track) {
          Stats.track('milestone', 'lesson_complete');
        }
      }

      /* ---------- Lesson Completion Celebration Screen (#20) ---------- */
      function showLessonCelebration(total, sessionRatings) {
        var d = day();
        if (!d) return;

        trackLessonComplete();

        var prev = $('lessonCelebrationModal');
        if (prev) prev.remove();

        var overlay = el('div', 'celebration-overlay');
        overlay.id = 'lessonCelebrationModal';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', uiT('plPracticeComplete'));

        // Confetti pieces
        var confetti = el('div', 'celebration-confetti');
        var colors = ['#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#06b6d4'];
        for (var i = 0; i < 28; i++) {
          var p = el('div', 'confetti-piece');
          p.style.left = (Math.random() * 100) + '%';
          p.style.animationDelay = (Math.random() * 0.7) + 's';
          p.style.animationDuration = (1.4 + Math.random() * 1.4) + 's';
          p.style.background = colors[i % colors.length];
          confetti.appendChild(p);
        }
        overlay.appendChild(confetti);

        var box = el('div', 'celebration-box');

        /* Stage Checkpoint Bridge (Engaging-Learning-Journey §7.2). The last lesson of a stage
           — the next lesson belongs to another module, or the level ends here — is a bigger
           moment than a lesson: it names the stage, recaps the bricks the stage taught and
           offers the short stage test right here. Nothing is locked; "Continue" still moves on. */
        var lvC = level();
        var nextDayObj = (lvC && state.day + 1 < lvC.days.length) ? lvC.days[state.day + 1] : null;
        var isStageEnd = !!(d.module && (!nextDayObj || nextDayObj.module !== d.module));
        var stagePromptCount = 0;
        if (isStageEnd && lvC) {
          lvC.days.forEach(function (sd) { if (sd.module === d.module) stagePromptCount += (sd.prompts || []).length; });
          if (stagePromptCount < 4) isStageEnd = false;   // a reading-only stage has nothing to test
        }

        var badge = el('div', 'celebration-badge');
        badge.innerHTML = ICONS.svg(isStageEnd ? 'flag' : 'trophy');
        box.appendChild(badge);

        box.appendChild(el('h2', 'celebration-title', isStageEnd ? uiT('plStageComplete') : uiT('plLessonCompleted')));
        box.appendChild(el('p', 'celebration-sub', isStageEnd ? d.module : (d.title || uiT('plLessonMastered'))));

        if (isStageEnd) {
          var stageBricks = [];
          var seenBrick = {};
          lvC.days.forEach(function (sd) {
            if (sd.module !== d.module || stageBricks.length >= 4) return;
            var chips = patternChipsFor(sd);
            for (var ci = 0; ci < chips.length; ci++) {
              var bk = cleanTestString(chips[ci].t);
              if (!bk || seenBrick[bk]) continue;
              seenBrick[bk] = 1;
              stageBricks.push(chips[ci]);
              break;   // one brick per lesson, so the recap spans the whole stage
            }
          });
          if (stageBricks.length) {
            var recap = el('div', 'celebration-bricks');
            recap.appendChild(el('div', 'celebration-bricks-label', uiT('plBricksBuilt')));
            var recapRow = el('div', 'celebration-bricks-row');
            stageBricks.forEach(function (bkc) {
              var chipBtn = el('button', 'celebration-brick');
              chipBtn.type = 'button';
              chipBtn.title = uiT('plListenTo', { t: bkc.t });
              chipBtn.appendChild(ICONS.get('sound_on'));
              chipBtn.appendChild(el('span', 'celebration-brick-t', bkc.t));
              if (bkc.r) chipBtn.appendChild(el('span', 'translit celebration-brick-r', bkc.r));
              chipBtn.addEventListener('click', function () {
                Sfx.play('ui_tap_primary');
                TTS.speak(bkc.t, targetLang());
              });
              recapRow.appendChild(chipBtn);
            });
            recap.appendChild(recapRow);
            box.appendChild(recap);
          }
        }

        /* Counts describe THIS run: the self-ratings given since the lesson was opened (the
           saved `practiceRatings` keep every run's ratings, which inflated "Self-rated natural"
           on a replay). "To Polish" is the lesson's current polish list, which is what the
           Polish button will drill. */
        var runRatings = sessionRatings || P.sessionRatings || {};
        var naturalCount = 0;
        Object.keys(runRatings).forEach(function (k) { if (runRatings[k] === 'natural') naturalCount++; });
        var hesCount = dhesitated().length;

        var statsRow = el('div', 'celebration-stats');
        var s1 = el('div', 'celebration-stat');
        s1.appendChild(el('span', 'stat-num', String(total)));
        s1.appendChild(el('span', 'stat-lbl', uiT('plPromptsDone')));
        statsRow.appendChild(s1);

        var s2 = el('div', 'celebration-stat');
        s2.appendChild(el('span', 'stat-num', String(naturalCount)));
        s2.appendChild(el('span', 'stat-lbl', uiT('plSelfNatural')));
        statsRow.appendChild(s2);

        if (hesCount > 0) {
          var s3 = el('div', 'celebration-stat');
          s3.appendChild(el('span', 'stat-num', String(hesCount)));
          s3.appendChild(el('span', 'stat-lbl', uiT('plToPolish')));
          statsRow.appendChild(s3);
        }
        box.appendChild(statsRow);

        var acts = el('div', 'celebration-actions');
        var lv = level();
        var hasNext = (lv && state.day + 1 < lv.days.length);

        if (isStageEnd) {
          var checkBtn = el('button', 'nav-btn primary celebration-btn celebration-checkpoint-btn');
          checkBtn.type = 'button';
          checkBtn.innerHTML = ICONS.svg('target') + ' ' + escapeHTML(uiT('plStageCheckpoint'));
          checkBtn.title = uiT('plStageCheckTip');
          checkBtn.addEventListener('click', function () {
            closeCelebration();
            /* The launcher's own open helper raises the panel voice. */
            if (typeof openTestLauncher === 'function') openTestLauncher('stage', { stageModule: d.module });
          });
          acts.appendChild(checkBtn);
        }

        var nextBtn = el('button', 'nav-btn celebration-btn' + (isStageEnd ? '' : ' primary'));
        nextBtn.innerHTML = hasNext
          ? (escapeHTML(isStageEnd ? uiT('plNextStage') : uiT('plNextLesson')) + ' ' + ICONS.svg('arrow_right'))
          : (escapeHTML(uiT('plReviewLesson')) + ' ' + ICONS.svg('check'));
        nextBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_primary');
          closeCelebration();
          if (hasNext) {
            state.day += 1;
            P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1, reviewing: false, streak: 0 };
            resetDrillState();
            save();
            requestScrollReset();
            renderSidebar();
            renderPlayer();
          } else {
            renderPlayer();
          }
        });
        acts.appendChild(nextBtn);

        var revBtn = el('button', 'nav-btn celebration-btn');
        revBtn.innerHTML = ICONS.svg('reading') + ' ' + escapeHTML(uiT('plReviewCards'));
        revBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_primary');
          closeCelebration();
          renderPlayer();
        });
        acts.appendChild(revBtn);

        /* Optional local milestone card (Update-Ideas §4.1). The card is generated on the
           device from the text below — no progress data, no identifiers, no network — and
           carries the licence notice itself. The celebration overlay sits above the sheet
           layer, so it is dismissed first; the card sheet then owns the screen. */
        var shareBtn = el('button', 'nav-btn celebration-btn celebration-share-btn');
        shareBtn.innerHTML = ICONS.svg('trophy') + ' ' + escapeHTML(uiT('plShareCard'));
        shareBtn.title = uiT('plShareTip');
        shareBtn.setAttribute('aria-label', uiT('plShareAria'));
        shareBtn.addEventListener('click', function () {
          var c = course();
          var lvNow = level();
          closeCelebration();
          if (typeof MilestoneCards === 'undefined' || !MilestoneCards || !MilestoneCards.open) {
            toast(uiT('plNoShare'), 'warning');
            return;
          }
          MilestoneCards.open({
            kind: 'lesson',
            title: uiT('plLessonCompleted'),
            subtitle: (c ? langName(c.id) : 'TongueBlock') + (lvNow ? ' · ' + lvNow.name.split(':')[0].trim() : '') + ' · ' + (d.title || uiT('rs_lesson')),
            detail: uiT('plPromptsPractised', { n: total }),
            stat: null
          });
        });
        acts.appendChild(shareBtn);

        box.appendChild(acts);
        overlay.appendChild(box);
        document.body.appendChild(overlay);

        function closeCelebration() {
          if (overlay && overlay.parentNode) overlay.remove();
        }

        if (autoPlay && autoPlay.active) {
          setTimeout(function () { closeCelebration(); }, 4000);
        }
      }
      window.showLessonCelebration = showLessonCelebration;


