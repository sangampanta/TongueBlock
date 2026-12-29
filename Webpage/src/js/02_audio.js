      /* ---------- Dual-Mode Speech Synthesis (Cloudflare Neural + Native Web Speech) ---------- */
      var TTS = (function () {
        var synth = window.speechSynthesis;
        var voices = [];
        var slow = false;
        var activeUtterance = null;
        var fallbackTimer = null;
        var audioPlayer = null;
        var audioCache = {};
        var audioCacheKeys = [];
        /* Hands-Free speaks four clips per prompt (English call + the answer at three cadences),
           so 150 held only ~37 prompts and a long lesson evicted its own start before the loop
           came back to it. 240 keeps a 60-prompt lesson whole (short clips, a few MB at most). */
        var MAX_AUDIO_CACHE = 240;
        /* ---------- Interim cadence fix for the bilingual Spoken Coach (2026-10-31) ----------
           Every neural clip from /api/tts carries ~0.2 s of leading and ~1 s of trailing
           silence (a one-word clip is padded to a 1.872 s minimum), and the coach used to
           play each clip to its padded end and then wait a fixed 220 ms before the next
           piece. That made every piece boundary a 1.3-1.9 s hole; once the fragment split
           moved boundaries inside a sentence, it became audible. `PIECE_GAP_MS` is the
           deliberate pause between pieces, and `TRIM_MIN_SAVED` is the smallest silence
           saving worth seeking for. See the trim cache below. */
        var PIECE_GAP_MS = 80;
        var TRIM_MIN_SAVED = 0.12;
        var audioTrimCache = {};     // cacheKey -> { start, end } (seconds)
        var audioTrimPending = {};   // cacheKey -> [callbacks] while decoding once
        var audioTrimFailed = {};    // cacheKey -> true after an unrecoverable decode failure
        var trimAudioCtx = null;     // decode-only; no destination is ever connected
        /* Look-ahead requests in flight, keyed like `audioCache`, so a prompt is fetched once. */
        var prefetchInFlight = {};
        var isOnlineTTSAvailable = PRIVATE_INTEGRATION ? false : null;
        /* Set when the deployment answered 503 — a standing condition (no credential, or one the
           provider has rejected). It must survive a Settings probe, or opening the voice picker
           would put the app back on a dead endpoint for the rest of the page session. */
        var sessionTtsFailed = false;
        /* Callers waiting on a capability probe that is already in flight (see probeOnline). */
        var probeWaiters = null;

        /* ---------- Local audio diagnostics (hands-free background health) ----------
           Screen-off hands-free can only be reproduced on a real phone, where there is no
           console attached, so the runtime keeps a bounded in-memory ring of the events that
           decide whether the flow survives: the keep-alive carrier's playback state and
           re-arms, the voice route (online neural ↔ on-device), page visibility changes and
           timers that fired late. A frozen WebContent process shows up as a multi-second
           heartbeat gap and a late timer rather than as an error. Nothing is uploaded;
           Settings ▸ About ▸ Copy diagnostics includes this log, which is how a phone report
           becomes actionable. */
        var AUDIO_DIAG_MAX = 160;
        var audioDiagLog = [];
        function audioLog(event, data) {
          try {
            audioDiagLog.push({ t: new Date().toISOString(), e: String(event), d: (data == null ? null : data) });
            if (audioDiagLog.length > AUDIO_DIAG_MAX) audioDiagLog.shift();
          } catch (e) {}
        }
        function audioDiagLines() {
          return audioDiagLog.map(function (row) {
            return row.t + ' ' + row.e + (row.d ? (' ' + JSON.stringify(row.d)) : '');
          });
        }

        /* ---------- Voice route: online neural voice ↔ on-device voice ----------
           A phone that backgrounds can lose its network without ever firing an `offline`
           event, and one dead `/api/tts` round trip used to cost a 4-second silent gap on
           every single piece. The first network failure therefore switches the whole
           session to the device voice (instant, no repeated timeout), and a lightweight
           recovery probe moves it back to the neural voice when the deployment answers
           again. This is device-agnostic: the same route logic runs on iOS, Android and
           desktop, and the hands-free banner names the fallback. */
        var networkTtsTrouble = false;
        var networkTroubleAt = 0;
        var networkProbeTimer = null;
        var networkProbeInFlight = false;
        var voiceRoute = 'idle';   // 'idle' | 'neural' | 'device'
        function setVoiceRoute(route, reason) {
          if (voiceRoute === route) return;
          voiceRoute = route;
          audioLog('voice-route', { route: route, reason: reason || '' });
        }

        function putAudioCache(key, blobUrl) {
          if (audioCache[key]) return;
          while (audioCacheKeys.length >= MAX_AUDIO_CACHE) {
            var evictKey = audioCacheKeys.shift();
            if (evictKey && audioCache[evictKey]) {
              try { URL.revokeObjectURL(audioCache[evictKey]); } catch (e) {}
              delete audioCache[evictKey];
              delete audioTrimCache[evictKey];
              delete audioTrimFailed[evictKey];
            }
          }
          audioCache[key] = blobUrl;
          audioCacheKeys.push(key);
        }

        var NEURAL_VOICES = {
          'fi': [
            { id: 'fi-FI-NooraNeural', name: 'Microsoft Noora Neural (Finnish, Female) ★ Default', lang: 'fi-FI' },
            { id: 'fi-FI-HarriNeural', name: 'Microsoft Harri Neural (Finnish, Male)', lang: 'fi-FI' }
          ],
          'et': [
            { id: 'et-EE-AnuNeural', name: 'Microsoft Anu Neural (Estonian, Female) ★ Default', lang: 'et-EE' },
            { id: 'et-EE-KertNeural', name: 'Microsoft Kert Neural (Estonian, Male)', lang: 'et-EE' }
          ],
          'en': [
            { id: 'en-GB-RyanNeural', name: 'Microsoft Ryan Neural (UK English, Male) ★ Default', lang: 'en-GB' },
            { id: 'en-US-JennyNeural', name: 'Microsoft Jenny Neural (US English, Female)', lang: 'en-US' }
          ],
          'ne': [
            { id: 'ne-NP-HemkalaNeural', name: 'Microsoft Hemkala Neural (Nepali, Female) ★ Default', lang: 'ne-NP' },
            { id: 'ne-NP-SagarNeural', name: 'Microsoft Sagar Neural (Nepali, Male)', lang: 'ne-NP' }
          ],
          'es': [
            { id: 'es-ES-ElviraNeural', name: 'Microsoft Elvira Neural (Spanish, Spain, Female) ★ Default', lang: 'es-ES' },
            { id: 'es-ES-AlvaroNeural', name: 'Microsoft Álvaro Neural (Spanish, Spain, Male)', lang: 'es-ES' }
          ],
          'az': [
            { id: 'az-AZ-BanuNeural', name: 'Microsoft Banu Neural (Azerbaijani, Female) ★ Default', lang: 'az-AZ' },
            { id: 'az-AZ-BabekNeural', name: 'Microsoft Babek Neural (Azerbaijani, Male)', lang: 'az-AZ' }
          ]
        };

        /* One spoken greeting per language — the sample the Settings voice controls play.
           Deliberately a single word: it exists to demonstrate the voice, and a full sentence
           kept talking after the learner had already closed the sheet or moved to the next
           control. **Registering a new language adds its greeting here** (see the new-language
           checklist in `.agent/08-invariants-and-traps.md`); 'Hello' is the fallback, so a
           language that is not listed still gets an audible sample. */
        var GREETINGS = { fi: 'Hei', et: 'Tere', en: 'Hello', ne: 'नमस्ते', es: 'Hola', az: 'Salam' };

        /* Per-language speech meta: the locale the recognition and the native
           fallback use, plus the name fragments a matching system voice may carry.
           A new language means one row here alongside its NEURAL_VOICES and
           GREETINGS entries — the new-language checklist in
           `.agent/08-invariants-and-traps.md`. `ne.native` exists because Nepali has
           no system voice on any current OS, which is what makes the guard in
           speakNativePiece necessary. */
        var LANG_SPEECH = {
          fi: { locale: 'fi-FI', native: ['finnish', 'suomi'] },
          et: { locale: 'et-EE', native: ['estonian', 'eesti'] },
          ne: { locale: 'ne-NP', native: ['nepali', 'nepal'] },
          es: { locale: 'es-ES', native: ['spanish', 'español', 'espanol'] },
          az: { locale: 'az-AZ', native: ['azerbaijani', 'azərbaycan', 'azeri'] },
          en: { locale: 'en-US', native: ['english'] }
        };

        var nativeVoiceWarned = false;

        /* Which device voice is the fairest default, per language: the name fragments a
           system voice carries when it is the best pick of those installed. Ranked —
           2 = the standard voice for the language, 1 = a good natural one, 0 = anything
           else — so the pickers can sort and badge without knowing any language by name.
           **A new language adds its row here** (new-language checklist,
           `.agent/08-invariants-and-traps.md`): with no row every voice ranks equally and
           the list falls back to name order, which is the honest answer for a language
           whose voices cannot be guessed (Nepali ships none on any current OS). */
        var VOICE_HINTS = {
          fi: { top: ['Noora'], natural: ['Satu', 'Onni', 'Google suomi'] },
          et: { top: ['Anu'], natural: ['Kert'] },
          ne: { top: [], natural: [] },
          es: { top: ['Elvira', 'Álvaro', 'Alvaro'], natural: ['Mónica', 'Monica', 'Jorge', 'Google español'] },
          az: { top: ['Banu', 'Babek'], natural: [] },
          en: { top: ['Ryan', 'Jenny'], natural: ['Daniel', 'Oliver', 'Samantha', 'Karen', 'Google UK', 'Google US'] }
        };

        function rankDeviceVoice(langCode, name) {
          var hints = VOICE_HINTS[langCode] || { top: [], natural: [] };
          var n = String(name || '');
          var has = function (list) {
            return (list || []).some(function (f) { return n.indexOf(f) !== -1; });
          };
          if (has(hints.top)) return 2;
          if (has(hints.natural)) return 1;
          return 0;
        }

        function speechMeta(langCode) {
          return LANG_SPEECH[langCode] || LANG_SPEECH.en;
        }

        function langLocale(langCode) {
          return speechMeta(langCode).locale;
        }

        function isLocalFile() {
          return window.location.protocol === 'file:' || !window.location.host;
        }

        function getAudioPlayer() {
          if (!audioPlayer) {
            audioPlayer = new Audio();
          }
          return audioPlayer;
        }

        /* Spoken-voice level, read from `state` at every playback instead of mirrored in a local,
           so the Settings slider takes effect on the very next utterance. Both routing paths use it:
           the remote neural clip sets it on the shared Audio element, the native fallback sets it on
           the utterance. The interface sounds are deliberately NOT folded in here — they have their
           own level in 13_sfx.js, because neural clips and synthesised chimes need different levels
           to sit at a comfortable balance. */
        function voiceVolume() {
          var v = (typeof state !== 'undefined' && typeof state.voiceVolume === 'number') ? state.voiceVolume : 1;
          return Math.max(0, Math.min(1, v));
        }

        function updateVoices() {
          if (!synth) return;
          var v = (synth.getVoices() || []).filter(function (v) { return !PRIVATE_INTEGRATION || v.localService === true; });
          if (v && v.length > 0) voices = v;
        }
        if (synth) {
          synth.onvoiceschanged = updateVoices;
          updateVoices();
          var tries = 0;
          var vTimer = setInterval(function () {
            updateVoices();
            tries++;
            if (voices.length > 0 || tries > 10) clearInterval(vTimer);
          }, 250);
        }

        function isEnglishLang(code) {
          return String(code || 'en').toLowerCase().indexOf('en') === 0;
        }

        function getVoicesForLang(langCode) {
          updateVoices();
          var meta = speechMeta(langCode);
          var prefix = meta.locale.slice(0, 2).toLowerCase();
          return voices.filter(function (v) {
            var l = (v.lang || '').toLowerCase().replace('_', '-');
            var n = (v.name || '').toLowerCase();
            if (l.indexOf(prefix) === 0) return true;
            for (var i = 0; i < meta.native.length; i++) {
              if (n.indexOf(meta.native[i]) !== -1) return true;
            }
            return false;
          });
        }

        function pickBestNativeVoice(langCode) {
          updateVoices();
          var candidates = getVoicesForLang(langCode);
          if (!candidates.length) return null;

          var savedName = state.selectedVoices && state.selectedVoices[langCode];
          if (savedName) {
            for (var i = 0; i < candidates.length; i++) {
              if (candidates[i].name === savedName) return candidates[i];
            }
          }

          if (langCode === 'fi') {
            for (var n = 0; n < candidates.length; n++) {
              if (candidates[n].name.indexOf('Noora') !== -1) return candidates[n];
            }
            for (var j = 0; j < candidates.length; j++) {
              var nm = candidates[j].name;
              if (nm.indexOf('Satu') !== -1 || nm.indexOf('Onni') !== -1 || nm.indexOf('Google suomi') !== -1 || nm.indexOf('Selma') !== -1 || nm.indexOf('Harri') !== -1 || nm.indexOf('Aino') !== -1) {
                return candidates[j];
              }
            }
            var nonNovelty = candidates.filter(function (c) {
              return !c.name.toLowerCase().match(/\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/);
            });
            if (nonNovelty.length > 0) return nonNovelty[0];
          }

          if (langCode === 'et') {
            for (var e = 0; e < candidates.length; e++) {
              if (candidates[e].name.indexOf('Anu') !== -1) return candidates[e];
            }
            for (var ej = 0; ej < candidates.length; ej++) {
              var etNm = candidates[ej].name;
              if (etNm.indexOf('Kert') !== -1 || etNm.indexOf('Google') !== -1) return candidates[ej];
            }
          }

          if (langCode === 'es') {
            for (var es = 0; es < candidates.length; es++) {
              if (candidates[es].name.indexOf('Elvira') !== -1) return candidates[es];
            }
            for (var esj = 0; esj < candidates.length; esj++) {
              var esNm = candidates[esj].name;
              if (esNm.indexOf('lvaro') !== -1 || esNm.indexOf('nica') !== -1 || esNm.indexOf('Jorge') !== -1 || esNm.indexOf('Google espa') !== -1) return candidates[esj];
            }
          }

          if (langCode === 'en') {
            for (var r = 0; r < candidates.length; r++) {
              if (candidates[r].name.indexOf('Ryan') !== -1) return candidates[r];
            }
            for (var k = 0; k < candidates.length; k++) {
              var enName = candidates[k].name;
              if (enName.indexOf('Daniel') !== -1 || enName.indexOf('Oliver') !== -1 || enName.indexOf('George') !== -1 || enName.indexOf('Samantha') !== -1 || enName.indexOf('Karen') !== -1 || enName.indexOf('Google UK') !== -1 || enName.indexOf('Google US') !== -1) {
                return candidates[k];
              }
            }
          }

          return candidates[0];
        }

        function pickBestNeuralVoice(langCode, voiceIndex) {
          var saved = state.selectedVoices && state.selectedVoices[langCode];
          var list = NEURAL_VOICES[langCode] || [];
          var primaryIdx = 0;
          if (saved) {
            for (var i = 0; i < list.length; i++) {
              if (list[i].id === saved || list[i].name === saved) { primaryIdx = i; break; }
            }
          }
          if (typeof voiceIndex === 'number' && list.length > 1) {
            return list[(primaryIdx + voiceIndex) % list.length].id;
          }
          return list.length > 0 ? list[primaryIdx].id : ((NEURAL_VOICES.en && NEURAL_VOICES.en.length) ? NEURAL_VOICES.en[0].id : 'en-GB-RyanNeural');
        }

        var activeSeqId = 0;
        /* True from `speak()` until the last piece's continuation runs (or a stop cancels it).
           Hands-free's stall watchdog reads this so it only re-drives the cadence when no
           audio is owed: a suspended timer resuming inside a multi-piece utterance must not
           be mistaken for a dead flow. */
        var ttsBusy = false;
        /* The request currently in flight for the utterance of `activeSeqId`. A `stop()` (or a
           newer `speak()`) must cancel it, otherwise the response arrives seconds later and starts
           playing a prompt the learner has already moved past — the network round trip was simply
           not part of the old local-timer cancellation. */
        var pendingFetch = null;

        function stopAll() {
          activeSeqId++;
          ttsBusy = false;
          if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
          activeUtterance = null;
          if (pendingFetch) {
            try { pendingFetch.abort(); } catch (e) {}
            pendingFetch = null;
          }
          if (audioPlayer) {
            try {
              audioPlayer.pause();
              audioPlayer.currentTime = 0;
              audioPlayer.loop = false;
              audioPlayer.onended = null;
              audioPlayer.onerror = null;
            } catch (e) {}
          }
          if (synth) {
            try { synth.cancel(); } catch (e) {}
          }
        }

        /* Every asynchronous step of a playback compares the sequence it was started under with
           the live one, so a cancelled utterance can never resume: the fetch response, the audio
           element and the native fallback all bail out silently after a stop/new speak. */
        function isLiveSeq(seq) {
          return seq === undefined || seq === activeSeqId;
        }

        var silentBlobUrl = null;
        function getSilentBlobUrl() {
          if (!silentBlobUrl) {
            try {
              /* 30 seconds rather than 1: the carrier loops for the whole session, and a
                 one-second file means a loop wrap every second. A long track is the same
                 audio session with 30× fewer boundary events. 8 kHz / 8-bit mono keeps the
                 generated blob at ~240 KB. */
              var sampleRate = 8000;
              var numSamples = sampleRate * 30;
              var buffer = new ArrayBuffer(44 + numSamples);
              var view = new DataView(buffer);
              view.setUint32(0, 0x52494646, false); // "RIFF"
              view.setUint32(4, 36 + numSamples, true);
              view.setUint32(8, 0x57415645, false); // "WAVE"
              view.setUint32(12, 0x666d7420, false); // "fmt "
              view.setUint32(16, 16, true);
              view.setUint16(20, 1, true); // PCM
              view.setUint16(22, 1, true); // Mono
              view.setUint32(24, sampleRate, true);
              view.setUint32(28, sampleRate, true);
              view.setUint16(32, 1, true);
              view.setUint16(34, 8, true);
              view.setUint32(36, 0x64617461, false); // "data"
              view.setUint32(40, numSamples, true);
              var bytes = new Uint8Array(buffer, 44);
              bytes.fill(128); // 8-bit unsigned PCM silence
              var blob = new Blob([buffer], { type: 'audio/wav' });
              silentBlobUrl = URL.createObjectURL(blob);
            } catch (e) {
              silentBlobUrl = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=';
            }
          }
          return silentBlobUrl;
        }

        /* ---------- iOS audio-session category ----------
           `navigator.audioSession.type = 'playback'` tells WebKit this page is a media app,
           which is what keeps a Home-Screen web app running with the screen locked. It is
           claimed as early as possible (WebKit bug 323022: a session that only claims the
           category once playback starts can be left wedged after a backgrounding) and
           re-claimed whenever hands-free starts or the app returns. Browsers without the
           namespace simply ignore it. */
        function setPlaybackAudioSession() {
          try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
        }

        /* WebKit bug 323104: after a session teardown the GPU-side audio session can fall
           back to Ambient while the web process still caches 'playback' — every API reports
           success, the tab renders audio, and the phone emits nothing (Ambient is muted by
           the Ring/Silent switch). Re-asserting the same value is a no-op because of that
           cache, so cycle through a genuinely different category and back: two SetCategory
           round trips repopulate the GPU-side state. Run between utterances and on return
           from the background, never in the middle of a clip. */
        var lastAudioSessionRearm = 0;
        function rearmIOSAudioSession() {
          try {
            if (!navigator.audioSession) return;
            if (Date.now() - lastAudioSessionRearm < 1500) return;
            lastAudioSessionRearm = Date.now();
            audioLog('audio-session-rearm', { from: navigator.audioSession.type });
            navigator.audioSession.type = 'ambient';
            setTimeout(function () { setPlaybackAudioSession(); }, 0);
          } catch (e) {}
        }

        /* ---------- Inaudible keep-alive carrier ----------
           A dedicated element, deliberately NOT `audioPlayer`: that element's `src` is replaced
           with every neural clip (`playAudioUrl`) and `stopAll()` pauses it at the start of every
           utterance, so a carrier sharing it was torn down and rebuilt several times per prompt.
           On iOS that src/pause churn is exactly what let the audio session lapse: backgrounding
           during a silent thinking pause froze the JS timers and the flow never resumed. One
           element, one `src` set once, playing continuously for the whole hands-free session.

           It is the one thing the page must never lose. WebKit keeps the WebContent process
           alive only while an element inside it is *playing audio* (the test is page-level
           element state — `isPlaying() && hasAudio() && !muted() && volume()` — not the
           samples, so a digitally silent WAV at volume 1 qualifies), and restarting audio
           while the app is hidden is unreliable on iOS. Hence the rules below:
             - it stays unmuted with volume 1 (a muted or zero-volume element is classed as
               silent playback and suspended when the page hides);
             - it is attached to the document;
             - any pause/ended/stall/error event re-arms it, with a slow watchdog behind that
               catches a platform pause that fires no event at all;
             - `stopAll()` never touches it — only `stopKeepAlive()` does, when hands-free ends. */
        var keepAliveEl = null;
        var keepAliveArmed = false;
        var keepAliveRearmTimer = null;
        var keepAliveRearmAttempts = 0;
        var keepAliveRecoveries = 0;
        var keepAliveWatchdog = null;

        function makeKeepAliveEl() {
          try {
            var el = new Audio();
            el.setAttribute('data-tb-keepalive', '1');
            el.setAttribute('aria-hidden', 'true');
            el.setAttribute('playsinline', '');
            el.setAttribute('webkit-playsinline', '');
            el.preload = 'auto';
            el.loop = true;
            /* Volume must stay at 1 on an unmuted element: WebKit classifies a `muted` (or
               zero-volume) element as *inaudible* and will not hold the audio session for it.
               The PCM payload is digital silence, so nothing is heard either way. */
            el.volume = 1;
            el.style.cssText = 'position:fixed;left:-2px;top:-2px;width:1px;height:1px;opacity:0;pointer-events:none;';
            el.src = getSilentBlobUrl();
            el.addEventListener('pause', function () {
              if (!keepAliveArmed) return;
              audioLog('carrier-pause', { t: Math.round(el.currentTime * 10) / 10 });
              scheduleCarrierRearm(150);
            });
            el.addEventListener('ended', function () {
              if (!keepAliveArmed) return;
              audioLog('carrier-ended', {});
              scheduleCarrierRearm(50);
            });
            el.addEventListener('stalled', function () {
              if (!keepAliveArmed) return;
              audioLog('carrier-stalled', {});
              scheduleCarrierRearm(800);
            });
            el.addEventListener('error', function () {
              if (!keepAliveArmed) return;
              audioLog('carrier-error', { code: el.error ? el.error.code : 0 });
              keepAliveEl = null; // force a fresh element on the next arm
              scheduleCarrierRearm(800);
            });
            try { if (document.body) document.body.appendChild(el); } catch (e) {}
            return el;
          } catch (e) {
            return null;
          }
        }

        function ensureKeepAliveEl() {
          if (keepAliveEl && !keepAliveEl.error) return keepAliveEl;
          try {
            if (keepAliveEl && keepAliveEl.parentNode) keepAliveEl.parentNode.removeChild(keepAliveEl);
          } catch (e) {}
          keepAliveEl = makeKeepAliveEl();
          return keepAliveEl;
        }

        function scheduleCarrierRearm(delay) {
          if (!keepAliveArmed || keepAliveRearmTimer) return;
          keepAliveRearmTimer = setTimeout(function () {
            keepAliveRearmTimer = null;
            armCarrier('deferred');
          }, typeof delay === 'number' ? delay : 300);
        }

        function armCarrier(reason) {
          if (!keepAliveArmed) return;
          var el = ensureKeepAliveEl();
          if (!el) { scheduleCarrierRearm(1500); return; }
          try {
            el.playbackRate = 1.0;
            el.loop = true;
            el.volume = 1;
            if (!el.paused) return;
            keepAliveRearmAttempts++;
            var p = el.play();
            /* A single then(success, failure) pair on the original promise: `p.then(ok)` followed
               by `p.catch(...)` leaves the derived promise unhandled when play() rejects (the
               classic "play() request was interrupted by a call to pause()"), which surfaces as
               an uncaught promise rejection in a backgrounded page. */
            if (p && p.then) {
              p.then(function () {
                keepAliveRecoveries++;
                audioLog('carrier-rearmed', { n: keepAliveRearmAttempts, reason: reason || '' });
              }, function (err) {
                audioLog('carrier-rearm-failed', { n: keepAliveRearmAttempts, reason: String((err && err.name) || err) });
                scheduleCarrierRearm(1500);
              });
            }
          } catch (err) {
            audioLog('carrier-rearm-failed', { n: keepAliveRearmAttempts, reason: String((err && err.name) || err) });
            scheduleCarrierRearm(1500);
          }
        }

        /* A 3 s watchdog runs for the whole session. While the page is alive it heals a
           carrier the platform paused without firing an event (interruption, route change,
           return from the background); while the page is suspended it is frozen with
           everything else and costs nothing. */
        function ensureCarrierWatchdog() {
          if (keepAliveWatchdog) return;
          keepAliveWatchdog = setInterval(function () {
            if (!keepAliveArmed) return;
            var el = keepAliveEl;
            if (!el) { armCarrier('watchdog-missing'); return; }
            if (el.paused || el.ended) {
              audioLog('carrier-watchdog', { paused: el.paused, ended: el.ended, t: Math.round(el.currentTime * 10) / 10 });
              armCarrier('watchdog');
            }
          }, 3000);
        }

        function carrierHealth() {
          var el = keepAliveEl;
          return {
            armed: keepAliveArmed,
            exists: !!el,
            paused: el ? el.paused : null,
            ended: el ? el.ended : null,
            loop: el ? el.loop : null,
            volume: el ? el.volume : null,
            muted: el ? el.muted : null,
            readyState: el ? el.readyState : null,
            currentTime: el ? Math.round(el.currentTime * 10) / 10 : null,
            rearmAttempts: keepAliveRearmAttempts,
            recoveries: keepAliveRecoveries
          };
        }

        /* Idempotent on purpose: a carrier that is already playing is left strictly alone, so the
           cadence's many `startKeepAlive()` call sites cost nothing and can never restart it. */
        function startKeepAlive() {
          setPlaybackAudioSession();
          var wasArmed = keepAliveArmed;
          keepAliveArmed = true;
          ensureCarrierWatchdog();
          ensureKeepAliveEl();
          armCarrier(wasArmed ? 'already-armed' : 'start');
          if (!wasArmed) audioLog('carrier-start', {});
        }

        function stopKeepAlive() {
          keepAliveArmed = false;
          if (keepAliveRearmTimer) { clearTimeout(keepAliveRearmTimer); keepAliveRearmTimer = null; }
          if (keepAliveEl) {
            try {
              keepAliveEl.pause();
              keepAliveEl.currentTime = 0;
            } catch (e) {}
          }
          audioLog('carrier-stop', {});
        }

        window.__activeTTSUtterances = window.__activeTTSUtterances || [];

        function speakNativePiece(cleanText, langCode, currentRate, onEnd, seq) {
          if (!isLiveSeq(seq)) return;
          if (!synth) { if (onEnd) onEnd(); return; }

          var voice = pickBestNativeVoice(langCode);
          if (!voice && !isEnglishLang(langCode)) {
            /* A target fragment lifted out of English commentary is 1–4 characters
               ("tä", "lle", "ä"). Silence there would cut a word out of the middle of a
               sentence, so the fragment is spoken with the English voice instead — an
               accent is a smaller defect than a hole. Whole sentences keep the silent path
               below, because an English voice reading a Finnish or Devanagari sentence
               teaches the wrong sounds outright. */
            if (/^[^\s]{1,4}$/.test(cleanText)) {
              speakNativePiece(cleanText, 'en', currentRate, onEnd, seq);
              return;
            }
            /* No system voice for this language at all. Speaking anyway would use the system
               default — an English voice reading Devanagari as gibberish, or Estonian with English
               phonetics — which teaches the wrong sounds. Stay silent, say so once, and let the
               phonetic guide carry the drill. English always has a voice, so it never lands here. */
            if (!nativeVoiceWarned) {
              nativeVoiceWarned = true;
              try { toast(uiT('plNoNativeVoice', { lang: langName(langCode) })); } catch (e) { }
            }
            if (onEnd) onEnd();
            return;
          }

          if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
          activeUtterance = null;

          var u = new SpeechSynthesisUtterance(cleanText);
          activeUtterance = u;
          window.__activeTTSUtterances.push(u);
          u.rate = currentRate;
          u.pitch = 1.0;
          u.volume = voiceVolume();

          if (voice) {
            u.voice = voice;
            u.lang = voice.lang || langLocale(langCode);
          } else {
            u.lang = langLocale(langCode);
          }

          var ended = false;
          var keepAliveTimer = null;

          function finish() {
            if (ended) return;
            ended = true;
            if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
            if (keepAliveTimer) { clearInterval(keepAliveTimer); keepAliveTimer = null; }
            var idx = window.__activeTTSUtterances.indexOf(u);
            if (idx !== -1) window.__activeTTSUtterances.splice(idx, 1);
            if (activeUtterance === u) activeUtterance = null;
            /* A cancelled utterance (stop or a newer speak) must not run the caller's
               continuation: that is what advanced a hands-free step after the learner had
               already stopped the audio. */
            if (!isLiveSeq(seq)) return;
            if (onEnd) onEnd();
          }

          u.onend = finish;
          u.onerror = finish;

          var estimatedMs = Math.max(3000, Math.round((cleanText.length / 5) / (currentRate || 1.0) * 1000 + 4000));
          fallbackTimer = setTimeout(finish, estimatedMs);

          // Android Chrome 15s freeze workaround: keeps synthesis active
          keepAliveTimer = setInterval(function () {
            if (!synth.speaking) {
              clearInterval(keepAliveTimer);
              keepAliveTimer = null;
            } else {
              try { synth.pause(); synth.resume(); } catch (e) {}
            }
          }, 8000);

          try {
            if (synth.paused) synth.resume();
            if (!PRIVATE_INTEGRATION || (u.voice && u.voice.localService === true)) synth.speak(u); else finish();
          } catch (e) {
            finish();
          }
        }

        /* ---------- Silence trimming for split coach pieces ----------
           The neural provider returns MP3s padded with ~0.2 s of leading and ~1 s of
           trailing silence (a one-word clip, e.g. the split-created "or", is padded to a
           1.872 s minimum and is ~84 % silence). That was invisible while an utterance
           was one clip, but the bilingual coach plays many clips back to back, so the
           padding turned every piece boundary into a 1.3-1.9 s hole after the fragment
           split. Each neural clip is therefore decoded ONCE — for measurement only, no
           node is connected to a destination — and its audible start/end are cached, so
           a piece begins at its first speech sample and the next piece is advanced at
           its last one. Everything here is best-effort: an unavailable Web Audio
           decoder, a decode error, a silent clip or a failed seek falls straight back to
           the previous whole-clip playback, so no audio can be lost. Device-voice pieces
           are untouched, because speechSynthesis has no clip padding.
           `computeClipTrim` is pure (it takes channel arrays) so the thresholds are
           testable without a browser. */
        function getTrimAudioCtx() {
          if (trimAudioCtx) return trimAudioCtx;
          try {
            var Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            trimAudioCtx = new Ctx();
          } catch (e) { trimAudioCtx = null; }
          return trimAudioCtx;
        }

        /* channels: array of Float32Array; returns {start,end} seconds or null. */
        function computeClipTrim(channels, sampleRate, duration) {
          if (!channels || !channels.length || !sampleRate || !duration) return null;
          var peak = 0, i, c, v, d;
          for (c = 0; c < channels.length; c++) {
            d = channels[c];
            for (i = 0; i < d.length; i++) { v = d[i]; if (v < 0) v = -v; if (v > peak) peak = v; }
          }
          if (!(peak > 0.0001)) return null;
          var threshold = peak * 0.02;
          var first = -1, last = -1;
          for (i = 0; i < channels[0].length; i++) {
            var loud = false;
            for (c = 0; c < channels.length; c++) {
              v = channels[c][i];
              if (v < 0) v = -v;
              if (v > threshold) { loud = true; break; }
            }
            if (loud) { if (first < 0) first = i; last = i; }
          }
          if (first < 0) return null;
          /* Keep a 20 ms pre-roll and 60 ms post-roll so a soft onset or a final
             consonant decay is never clipped by a frame-quantised MP3 seek. */
          var start = Math.max(0, (first / sampleRate) - 0.02);
          var end = Math.min(duration, (last / sampleRate) + 0.06);
          if (!(end > start)) return null;
          if ((duration - (end - start)) < TRIM_MIN_SAVED) return null;
          return { start: start, end: end };
        }

        /* Decode at most once per cached clip and share the result with every waiter.
           On any failure the cacheKey is remembered as failed and callers get null,
           which means "play the whole clip" — never "stay silent". */
        function ensureClipTrim(cacheKey, blobUrl, cb) {
          if (!cacheKey) { if (cb) cb(null); return; }
          if (audioTrimCache[cacheKey]) { if (cb) cb(audioTrimCache[cacheKey]); return; }
          if (audioTrimFailed[cacheKey]) { if (cb) cb(null); return; }
          if (audioTrimPending[cacheKey]) { audioTrimPending[cacheKey].push(cb); return; }
          audioTrimPending[cacheKey] = cb ? [cb] : [];
          var finished = false;
          function finish(trim) {
            if (finished) return;
            finished = true;
            if (trim) audioTrimCache[cacheKey] = trim; else audioTrimFailed[cacheKey] = true;
            var waiters = audioTrimPending[cacheKey] || [];
            delete audioTrimPending[cacheKey];
            for (var w = 0; w < waiters.length; w++) {
              try { if (waiters[w]) waiters[w](trim || null); } catch (e) {}
            }
          }
          function measure(audioBuffer) {
            if (!audioBuffer || finished) return;
            var channels = [];
            for (var ch = 0; ch < audioBuffer.numberOfChannels; ch++) channels.push(audioBuffer.getChannelData(ch));
            finish(computeClipTrim(channels, audioBuffer.sampleRate, audioBuffer.duration));
          }
          try {
            var ctx = getTrimAudioCtx();
            if (!ctx || !ctx.decodeAudioData) { finish(null); return; }
            fetch(blobUrl).then(function (response) { return response.arrayBuffer(); }).then(function (buffer) {
              /* Legacy browsers take callbacks; modern ones return a promise. The
                 `finished` guard makes the double fulfilment harmless. */
              var maybe = ctx.decodeAudioData(buffer, measure, function () { finish(null); });
              if (maybe && maybe.then) maybe.then(measure, function () { finish(null); });
            })['catch'](function () { finish(null); });
          } catch (e) { finish(null); }
        }

        function playAudioUrl(url, currentRate, onEnd, onFail, seq, trimKey) {
          if (!isLiveSeq(seq)) return;
          var player = getAudioPlayer();
          player.loop = false;
          var ended = false;
          var playFailed = false;
          var trimTimer = null;
          var metadataTimer = null;
          function finish() {
            if (ended) return;
            ended = true;
            if (trimTimer) { clearTimeout(trimTimer); trimTimer = null; }
            if (metadataTimer) { clearTimeout(metadataTimer); metadataTimer = null; }
            if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
            player.onended = null;
            player.onerror = null;
            if (!isLiveSeq(seq)) return;
            if (onEnd) onEnd();
          }
          function fail(err) {
            if (ended || playFailed || !isLiveSeq(seq)) return;
            playFailed = true;
            /* A rejected play() hands the piece to the device-voice fallback; the
               trim-stop timer must not survive it, or it would fire on the fallback
               piece and call onEnd a second time. */
            if (trimTimer) { clearTimeout(trimTimer); trimTimer = null; }
            if (metadataTimer) { clearTimeout(metadataTimer); metadataTimer = null; }
            console.warn('Audio play error, falling back:', err);
            if (onFail) onFail(); else finish();
          }

          player.onended = finish;
          player.onerror = function () {
            if (ended || playFailed) return;
            playFailed = true;
            if (trimTimer) { clearTimeout(trimTimer); trimTimer = null; }
            if (metadataTimer) { clearTimeout(metadataTimer); metadataTimer = null; }
            ended = true;
            if (!isLiveSeq(seq)) return;
            if (onFail) onFail(); else finish();
          };

          // Estimate fallback safety timeout
          if (fallbackTimer) clearTimeout(fallbackTimer);
          fallbackTimer = setTimeout(finish, 32000);

          player.playbackRate = 1.0;
          player.volume = voiceVolume();
          player.src = url;

          function beginPlay(trim) {
            if (ended || playFailed || !isLiveSeq(seq)) return;
            var startAt = trim ? trim.start : 0;
            var endAt = trim ? trim.end : 0;
            var started = false;
            function startPlayback() {
              if (started || ended || playFailed || !isLiveSeq(seq)) return;
              started = true;
              if (metadataTimer) { clearTimeout(metadataTimer); metadataTimer = null; }
              if (startAt > 0.03) {
                try { player.currentTime = startAt; } catch (e) {}
              }
              /* Read the position back: if the seek was refused the element is still at
                 0, and the stop time must then be computed from the real position. */
              var actualStart = player.currentTime || 0;
              var p = player.play();
              if (p && p.catch) p.catch(function (err) { fail(err); });
              if (endAt > actualStart + 0.05) {
                trimTimer = setTimeout(function () {
                  trimTimer = null;
                  if (ended || playFailed || !isLiveSeq(seq)) return;
                  try { player.pause(); } catch (e) {}
                  finish();
                }, Math.round((endAt - actualStart) * 1000) + 40);
              }
            }
            if (startAt > 0.03 && player.readyState < 1) {
              /* currentTime cannot be set before metadata is known; the blob is local,
                 so this waits a few milliseconds. A timer guards a missing event. */
              var onMeta = function () {
                try { player.removeEventListener('loadedmetadata', onMeta); } catch (e) {}
                startPlayback();
              };
              try { player.addEventListener('loadedmetadata', onMeta); } catch (e) {}
              metadataTimer = setTimeout(startPlayback, 1200);
            } else {
              startPlayback();
            }
          }

          if (trimKey) {
            ensureClipTrim(trimKey, url, function (trim) {
              if (ended || playFailed || !isLiveSeq(seq)) return;
              beginPlay(trim);
            });
          } else {
            beginPlay(null);
          }
        }

        function getTtsEndpoint() {
          if (window.location.host && !window.location.host.includes('localhost') && !window.location.host.includes('127.0.0.1')) {
            return '/api/tts';
          }
          return 'https://tongueblock.pages.dev/api/tts';
        }

        /* Recovery probe for a transient voice-route failure. `?probe=1` is the cheap
           capability check the Settings picker already uses; here it is a liveness ping.
           A phone that lost its network while backgrounded often reconnects silently, so
           the probe is what moves hands-free back from the device voice to the neural one
           without the learner touching anything. */
        function scheduleNetworkProbe(delay) {
          if (networkProbeTimer) return;
          networkProbeTimer = setTimeout(function () {
            networkProbeTimer = null;
            probeNetworkRecovery();
          }, typeof delay === 'number' ? delay : 12000);
        }

        function clearNetworkTrouble(reason) {
          if (!networkTtsTrouble) return;
          networkTtsTrouble = false;
          audioLog('voice-network-restored', { reason: reason || '', afterMs: networkTroubleAt ? (Date.now() - networkTroubleAt) : 0 });
          networkTroubleAt = 0;
        }

        function markNetworkTrouble(reason) {
          var was = networkTtsTrouble;
          networkTtsTrouble = true;
          if (!networkTroubleAt) networkTroubleAt = Date.now();
          if (!was) {
            audioLog('voice-network-lost', { reason: reason || '' });
            scheduleNetworkProbe(6000);
          }
        }

        function probeNetworkRecovery() {
          if (networkProbeInFlight) return;
          if (navigator && navigator.onLine === false) {
            scheduleNetworkProbe(8000);
            return;
          }
          networkProbeInFlight = true;
          var settled = false;
          function done(ok) {
            if (settled) return;
            settled = true;
            networkProbeInFlight = false;
            if (ok) clearNetworkTrouble('probe');
            else if (networkTtsTrouble) scheduleNetworkProbe(12000);
          }
          try {
            var controller = new AbortController();
            var probeTimeout = setTimeout(function () { try { controller.abort(); } catch (e) {} }, 4000);
            fetch(getTtsEndpoint() + '?probe=1', { cache: 'no-store', signal: controller.signal })
              .then(function (r) {
                clearTimeout(probeTimeout);
                done(!!(r && r.ok));
              })
              .catch(function () {
                clearTimeout(probeTimeout);
                done(false);
              });
          } catch (e) {
            done(false);
          }
        }

        /* `allowTrim` is set only by the multi-segment coach path: single-prompt clips
           keep their previous whole-clip playback (and therefore their timing), while a
           split coach sentence is paced from the speech itself. */
        function speakRemotePiece(cleanText, langCode, currentRate, onEnd, seq, voiceIdOverride, allowTrim) {
          if (!isLiveSeq(seq)) return;
          var voiceId = voiceIdOverride || pickBestNeuralVoice(langCode);
          var rateStr = currentRate.toFixed(2);
          var cacheKey = voiceId + '_' + rateStr + '_' + cleanText;

          if (audioCache[cacheKey]) {
            playAudioUrl(audioCache[cacheKey], currentRate, onEnd, function () {
              speakNativePiece(cleanText, langCode, currentRate, onEnd, seq);
            }, seq, allowTrim ? cacheKey : null);
            return;
          }

          var ttsUrl = getTtsEndpoint() + '?text=' + encodeURIComponent(cleanText) +
                       '&voice=' + encodeURIComponent(voiceId) +
                       '&lang=' + encodeURIComponent(langCode) +
                       '&speed=' + encodeURIComponent(rateStr);

          var controller = new AbortController();
          pendingFetch = controller;
          var fetchTimeout = setTimeout(function () { controller.abort(); }, 4000);

          fetch(ttsUrl, { signal: controller.signal })
            .then(function (res) {
              clearTimeout(fetchTimeout);
              if (pendingFetch === controller) pendingFetch = null;
              if (!isLiveSeq(seq)) return null;
              if (!res.ok) {
                /* 404: endpoint absent; 503: the deployment has no speech credential. Both are
                   standing conditions, so stop asking for the rest of the session — otherwise
                   every single prompt fires a request that cannot succeed. 5xx stays retryable. */
                if (res.status === 404 || res.status === 503) { isOnlineTTSAvailable = false; sessionTtsFailed = true; }
                throw new Error('TTS server status ' + res.status);
              }
              isOnlineTTSAvailable = true;
              clearNetworkTrouble('speech-ok');
              return res.blob();
            })
            .then(function (blob) {
              if (!blob || !isLiveSeq(seq)) return;
              var blobUrl = URL.createObjectURL(blob);
              putAudioCache(cacheKey, blobUrl);
              playAudioUrl(blobUrl, currentRate, onEnd, function () {
                speakNativePiece(cleanText, langCode, currentRate, onEnd, seq);
              }, seq, allowTrim ? cacheKey : null);
            })
            .catch(function (err) {
              clearTimeout(fetchTimeout);
              if (pendingFetch === controller) pendingFetch = null;
              /* A cancelled utterance also aborts its request: that rejection must stay silent
                 instead of falling back to a device voice for a prompt the learner stopped. */
              if (!isLiveSeq(seq)) return;
              /* A network failure is a *transient* condition, unlike the 404/503 standing
                 ones: retry it through the probe, and let the next pieces use the device
                 voice immediately instead of each waiting out another 4 s fetch timeout. */
              if (isOnlineTTSAvailable !== false) markNetworkTrouble(err && (err.name || err.message));
              console.warn('Online Neural TTS fallback to native speech:', err.message || err);
              speakNativePiece(cleanText, langCode, currentRate, onEnd, seq);
            });
        }

        function playSinglePiece(cleanText, langCode, currentRate, onEnd, seq, voiceIdOverride, allowTrim) {
          if (!isLiveSeq(seq)) return;
          var prefersNative = state.preferNativeVoice === true;
          var offlineNow = !!(navigator && navigator.onLine === false);
          /* Short target fragments get the DEVICE voice even when the neural route is up.
             Measured 2026-10-29 on `fi-FI-NooraNeural`: the same token "ta" that a Finnish
             device voice says in **0.11 s** (a syllable) takes **0.55 s** from the neural voice,
             identical to an explicitly spelled "t a" — i.e. the neural voice reads a bare
             two-letter fragment as initials, whatever case, punctuation or joining character
             it is sent with (ten variants probed, plus both neural Finnish voices). A device
             voice reads it as the learner expects. This is a per-piece exception for 1-2
             letters only; words and sentences keep the neural voice. */
          var shortFragment = !isEnglishLang(langCode) &&
            /^[A-Za-zäöüõšžåÄÖÜÕŠŽÅ]{1,2}$/.test(cleanText) &&
            !!pickBestNativeVoice(langCode);
          if (prefersNative || shortFragment || isOnlineTTSAvailable === false || networkTtsTrouble || offlineNow) {
            setVoiceRoute('device', prefersNative ? 'preference' :
              (shortFragment ? 'fragment' : (offlineNow ? 'offline' : 'network-fallback')));
            speakNativePiece(cleanText, langCode, currentRate, onEnd, seq);
          } else {
            setVoiceRoute('neural', 'online');
            speakRemotePiece(cleanText, langCode, currentRate, onEnd, seq, voiceIdOverride, allowTrim);
          }
        }

        /* Look-ahead warm-up (Engaging-Learning-Journey §2.0.3). Fetches the neural clip that a
           later `speak(text, langCode, rate)` will ask for and parks it in `audioCache`, so the
           answer plays the instant the thinking pause ends instead of waiting on a mobile
           network — and a looped lesson replays entirely from memory. The key is computed
           exactly as `speak` → `speakRemotePiece` computes it (same text cleaning, same `slow`
           multiplier, same voice and rate rounding), otherwise the warm clip is never found.
           It never plays, never touches the active sequence and is silent on every failure;
           device voices, offline and a dead endpoint skip it entirely. */
        function cleanSpeechText(s) {
          return String(s || '')
            .replace(/[`*_$]+/g, '')
            .replace(/\[.*?\]/g, '')
            /* Separate parenthetical hints with natural spoken pauses so TTS never runs
               "es (hablando de una cosa)" together as one unbroken phrase. */
            .replace(/([.!?…;:])\s*\(([^()]+)\)/g, '$1 $2')
            .replace(/\s*\(([^()]+)\)\s*([.!?,;:])/g, ', $1$2')
            .replace(/\s*\(([^()]+)\)\s*/g, function (match, inner, offset, full) {
              var before = full.slice(0, offset).trim();
              var after = full.slice(offset + match.length).trim();
              var t = inner.trim();
              if (!before) return t + (after ? ', ' : '');
              return ', ' + t + (after ? ', ' : '');
            })
            .replace(/[()]/g, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
        }

        function prefetchPiece(text, langCode, rate, voiceIndex) {
          try {
            if (state.preferNativeVoice === true || isOnlineTTSAvailable === false || networkTtsTrouble) return;
            if (navigator && navigator.onLine === false) return;
            var clean = cleanSpeechText(text);
            if (!clean) return;
            /* A 1-2 letter target fragment will be spoken by the DEVICE voice (see
               playSinglePiece), so warming a neural clip for it would spend a request on audio
               that is never played. */
            if (!isEnglishLang(langCode) && /^[A-Za-zäöüõšžåÄÖÜÕŠŽÅ]{1,2}$/.test(clean) &&
                pickBestNativeVoice(langCode)) return;
            var lc = langCode || state.lang || 'en';
            var r = rate || (state.speechRate || 0.95);
            if (slow) r = r * 0.78;
            var vId = pickBestNeuralVoice(lc, voiceIndex);
            var rStr = r.toFixed(2);
            var key = vId + '_' + rStr + '_' + clean;
            if (audioCache[key] || prefetchInFlight[key]) return;
            prefetchInFlight[key] = true;
            var url = getTtsEndpoint() + '?text=' + encodeURIComponent(clean) +
                      '&voice=' + encodeURIComponent(vId) +
                      '&lang=' + encodeURIComponent(lc) +
                      '&speed=' + encodeURIComponent(rStr);
            fetch(url)
              .then(function (res) { return (res && res.ok) ? res.blob() : null; })
              .then(function (blob) { if (blob && !audioCache[key]) putAudioCache(key, URL.createObjectURL(blob)); })
              .catch(function () {})
              .then(function () { delete prefetchInFlight[key]; });
          } catch (e) { }
        }

        /* Boot-time audio-session claim. WebKit can leave a tab's category wedged after a
           backgrounding if the override only starts once playback begins (WebKit bug
           323022); claiming it as soon as the bundle is evaluated costs nothing and is
           ignored by browsers without the Audio Session API. The connectivity listeners
           keep the voice route honest on every platform: a reconnect restores the neural
           voice without waiting for the next scheduled probe, and a loss switches to the
           device voice immediately. */
        setPlaybackAudioSession();
        try {
          window.addEventListener('online', function () {
            audioLog('browser-online', {});
            if (networkTtsTrouble) clearNetworkTrouble('browser-online');
            else scheduleNetworkProbe(1500);
          });
          window.addEventListener('offline', function () {
            audioLog('browser-offline', {});
            markNetworkTrouble('browser-offline');
          });
        } catch (e) {}

        return {
          getVoices: getVoicesForLang,
          getAllVoices: function () { updateVoices(); return voices; },
          getBestVoice: pickBestNativeVoice,
          getNeuralVoices: function (langCode) { return NEURAL_VOICES[langCode] || []; },
          rankDeviceVoice: rankDeviceVoice,
          isOnlineAvailable: function () { return isOnlineTTSAvailable !== false; },
          /* Ask the deployment whether it can actually synthesise. The Settings picker uses this
             so it never advertises a neural voice the deployment cannot deliver.
             The answer is asked for once: the Audio tab renderer runs twice per open (and again
             on every tab switch), which used to fire a duplicate GET /api/tts?probe=1 each time.
             A known answer is reused; concurrent asks share one in-flight request. */
          probeOnline: function (done) {
            if (isOnlineTTSAvailable !== null) {
              if (done) done(isOnlineTTSAvailable !== false);
              return;
            }
            if (probeWaiters) { probeWaiters.push(done); return; }
            probeWaiters = [done];
            function settle(available) {
              var waiters = probeWaiters || [];
              probeWaiters = null;
              for (var i = 0; i < waiters.length; i++) { if (waiters[i]) waiters[i](available); }
            }
            try {
              fetch(getTtsEndpoint() + '?probe=1', { cache: 'no-store' })
                .then(function (r) {
                  /* A probe that answers 404/503 is a deployment that *cannot* deliver — the same
                     standing conditions `speakRemotePiece` records. Treating a non-OK probe as
                     "unknown" left the Audio tab promising a neural voice on a host with no
                     `/api/tts` at all. Other statuses stay inconclusive. */
                  if (r.status === 404 || r.status === 503) {
                    isOnlineTTSAvailable = false;
                    sessionTtsFailed = true;
                    return null;
                  }
                  return r.ok ? r.json() : null;
                })
                .then(function (d) {
                  if (d && typeof d.configured === 'boolean') {
                    isOnlineTTSAvailable = d.configured && !sessionTtsFailed;
                  }
                  settle(isOnlineTTSAvailable !== false);
                })
                .catch(function () { settle(true); });
            } catch (e) { settle(true); }
          },
          isLocal: isLocalFile,
          speak: function (input, langCode, customRate, onEnd, onProgress) {
            stopAll();
            var thisSeq = activeSeqId;
            ttsBusy = true;

            // Multi-segment bilingual sequential playback (e.g. English teacher with target language examples)
            if (Array.isArray(input)) {
              var segs = input.filter(function (s) { return s && s.text && s.text.trim(); });
              /* Lift target fragments out of English commentary before anything is
                 prefetched or cached, so "-ta"/"ä"/Devanagari are voiced by the target
                 voice instead of the English one (see expandVoiceSegments in 01_constants). */
              segs = expandVoiceSegments(segs, langCode);
              if (!segs.length) { ttsBusy = false; if (onEnd) onEnd(); return; }

              // Non-blocking parallel pre-fetch of all parts into memory cache so subsequent parts play instantly
              if (state.preferNativeVoice !== true && isOnlineTTSAvailable !== false && !networkTtsTrouble && (!navigator || navigator.onLine !== false)) {
                segs.forEach(function (seg) {
                  var rawText = cleanSpeechText(seg.text || '');
                  if (!rawText) return;
                  var segLang = seg.lang || langCode || 'en';
                  /* Same skip as prefetchPiece(): a 1-2 letter target fragment is
                     spoken by the DEVICE voice (unless this device has none), so a
                     neural clip warmed for it would be an unused request. */
                  if (!isEnglishLang(segLang) && /^[A-Za-zäöüõšžåÄÖÜÕŠŽÅ]{1,2}$/.test(rawText) &&
                      pickBestNativeVoice(segLang)) return;
                  var segRate = seg.rate || customRate || (segLang === 'en' ? 0.88 : 0.86);
                  if (slow) segRate = segRate * 0.78;
                  var vId = seg.voiceId || pickBestNeuralVoice(segLang, seg.voiceIndex);
                  var rStr = segRate.toFixed(2);
                  var cKey = vId + '_' + rStr + '_' + rawText;
                  if (!audioCache[cKey]) {
                    var url = getTtsEndpoint() + '?text=' + encodeURIComponent(rawText) +
                              '&voice=' + encodeURIComponent(vId) +
                              '&lang=' + encodeURIComponent(segLang) +
                              '&speed=' + encodeURIComponent(rStr);
                    fetch(url)
                      .then(function (res) { if (res.ok) return res.blob(); })
                      .then(function (blob) {
                        /* Through `putAudioCache`, never straight into `audioCache`: the bounded
                           FIFO bookkeeping lives there, and a direct write left prefetched clips
                           out of `audioCacheKeys`, so they were never evicted or revoked and a
                           long hands-free coach session grew without limit. */
                        if (blob && !audioCache[cKey]) putAudioCache(cKey, URL.createObjectURL(blob));
                      })
                      .catch(function () {});
                  }
                });
              }

              var sIdx = 0;
              function playNext() {
                if (thisSeq !== activeSeqId) return;
                if (sIdx >= segs.length) {
                  ttsBusy = false;
                  if (onEnd) onEnd();
                  return;
                }
                var curIdx = sIdx;
                var seg = segs[sIdx++];
                var raw = seg.text || '';
                var clean = cleanSpeechText(raw);
                if (!clean) { playNext(); return; }
                var sLang = seg.lang || langCode || 'en';
                var sRate = seg.rate || customRate || (sLang === 'en' ? 0.88 : 0.86);
                if (slow) sRate = sRate * 0.78;
                var segVoiceId = seg.voiceId || (typeof seg.voiceIndex === 'number' ? pickBestNeuralVoice(sLang, seg.voiceIndex) : null);

                if (onProgress) onProgress(curIdx, segs.length, seg);

                playSinglePiece(clean, sLang, sRate, function () {
                  if (thisSeq !== activeSeqId) return;
                  if (onProgress) onProgress(curIdx + 1, segs.length, null);
                  setTimeout(function () {
                    if (thisSeq === activeSeqId) playNext();
                  }, PIECE_GAP_MS);
                }, thisSeq, segVoiceId, true);
              }
              playNext();
              return;
            }

            var text = (typeof input === 'string') ? input : (input && input.text ? input.text : '');
            var cleanText = cleanSpeechText(text);
            if (!cleanText) { ttsBusy = false; if (onEnd) onEnd(); return; }

            var currentRate = customRate || (state.speechRate || 0.95);
            if (slow) currentRate = currentRate * 0.78;
            var singleVoiceId = (input && typeof input === 'object' && !Array.isArray(input))
              ? (input.voiceId || (typeof input.voiceIndex === 'number' ? pickBestNeuralVoice(langCode || state.lang || 'en', input.voiceIndex) : null))
              : null;

            if (onProgress) onProgress(0, 1, { text: cleanText, lang: langCode || state.lang || 'en' });
            playSinglePiece(cleanText, langCode || state.lang || 'en', currentRate, function () {
              ttsBusy = false;
              if (thisSeq !== activeSeqId) return;
              if (onProgress) onProgress(1, 1, null);
              if (onEnd) onEnd();
            }, thisSeq, singleVoiceId);
          },
          stop: stopAll,
          prefetch: prefetchPiece,
          startKeepAlive: startKeepAlive,
          stopKeepAlive: stopKeepAlive,
          toggleSlow: function () { slow = !slow; toast(slow ? 'Audio: Slow (0.75x)' : 'Audio: Natural (1.0x)'); return slow; },
          isSlow: function () { return slow; },
          /* ---------- Read-only audio health (Settings ▸ About, hands-free stall recovery) ----------
             Everything here is local and observational: the carrier's playback state, the route
             the voice is taking and the ring of events that led there. It exists so a phone that
             cannot attach a console can still report what happened. */
          isBusy: function () { return ttsBusy; },
          carrierHealth: carrierHealth,
          audioHealth: function () {
            var session = 'unknown';
            try { session = navigator.audioSession ? navigator.audioSession.type : 'unsupported'; } catch (e) {}
            return {
              carrier: carrierHealth(),
              route: voiceRoute,
              networkTrouble: networkTtsTrouble,
              online: navigator ? navigator.onLine !== false : null,
              audioSession: session,
              cachedClips: audioCacheKeys.length,
              trimmedClips: Object.keys(audioTrimCache).length,
              diagEntries: audioDiagLog.length
            };
          },
          /* `audioLog()` is the read accessor; `logEvent()` is the writer other modules use.
             They must stay separate: a single `audioLog(event, data)` name for both was the
             bug that made the first version of this log silently empty (the caller stored
             arguments that the reader ignored, so the ring never grew). */
          logEvent: audioLog,
          audioLog: function () { return audioDiagLog.slice(); },
          audioLogLines: audioDiagLines,
          audioDiagClear: function () { audioDiagLog = []; },
          networkRoute: function () { return voiceRoute; },
          rearmAudioSession: rearmIOSAudioSession,
          /* Called by hands-free when the app returns to the foreground: probe the endpoint
             immediately instead of waiting out the next scheduled recovery attempt. */
          probeNow: function () { if (networkTtsTrouble) probeNetworkRecovery(); },
          /* Spoken sample word for a language — see GREETINGS above. */
          greeting: function (langCode) { return GREETINGS[langCode] || GREETINGS.en; },
          /* The BCP-47 locale for a language, from the same LANG_SPEECH table every voice
             path uses. Exposed because SpeechRec is a separate closure and used to call the
             private `langLocale()` by name — a ReferenceError that made every recognition
             session fail to start while the UI only said "microphone not available". */
          localeFor: function (langCode) { return langLocale(langCode); }
        };
      })();

      /* ---------- Voice Recognition (Microphone) ---------- */
      var SpeechRec = (function () {
        var rec = null;
        var isListening = false;
        var Speech = PRIVATE_INTEGRATION ? null : (window.SpeechRecognition || window.webkitSpeechRecognition);

        function stopRec() {
          isListening = false;
          if (rec) {
            var r = rec;
            rec = null;
            try { r.abort(); } catch (e) {}
            try { r.stop(); } catch (e) {}
            r.onstart = null;
            r.onresult = null;
            r.onerror = null;
            r.onend = null;
          }
        }

        return {
          isSupported: function () { return !!Speech; },
          isListening: function () { return isListening; },
          start: function (targetAnswer, langCode, onResult, onEnd) {
            if (!Speech) return;
            stopRec();
            try {
              rec = new Speech();
              rec.lang = TTS.localeFor(langCode);
              rec.interimResults = false;
              rec.maxAlternatives = 1;
              rec.continuous = false;
              rec.onstart = function () { isListening = true; };
              rec.onresult = function (e) {
                var transcript = '';
                if (e && e.results) {
                  for (var i = 0; i < e.results.length; i++) {
                    var res = e.results[i];
                    if (res && res[0] && res[0].transcript) {
                      var chunk = res[0].transcript.trim();
                      if (chunk) {
                        transcript = transcript ? (transcript + ' ' + chunk) : chunk;
                      }
                    }
                  }
                }
                if (onResult && transcript) onResult(transcript);
              };
              rec.onerror = function (err) {
                try { console.warn('Speech recognition error:', err && (err.error || err.message) ? (err.error || err.message) : err); } catch (e) { }
                stopRec();
                if (onEnd) onEnd(err);
              };
              rec.onend = function () {
                stopRec();
                if (onEnd) onEnd();
              };
              rec.start();
            } catch (err) {
              /* A missing device/API is normal, but the reason must be visible to a developer
                 (and to automated device tests) instead of only turning into user-facing text. */
              try { console.warn('Speech recognition could not start:', err && err.message ? err.message : err); } catch (e) { }
              stopRec();
              if (onEnd) onEnd(err);
            }
          },
          stop: stopRec
        };
      })();

