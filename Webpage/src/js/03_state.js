      /* ---------- App State ---------- */
      var state = {
        lang: null,
        nativeLang: 'en', // speaker / UI language chosen during onboarding ('en' | 'fi' | ...)
        level: null,
        day: 0,
        done: {},        // done[key] = {p:bool, last:int}
        hesitated: {},   // hesitated[key] = [promptIndex, ...] — the polish list is the membership
        polishMeta: {},  // polishMeta["lang|level|day|promptIndex"] = { misses, lastMissed, modality, flagged }
        journeyProgress: {}, // language|route -> stable lesson and prompt-text resume reference
        practiceRatings: {}, // explicit self-ratings; absent means unrated
        positions: {},   // positions[key] = currentPromptIndex (0-indexed)
        lastActive: null,// { lang, level, day, prompt, time } — most recent, derived from the map below
        lastActiveByLang: {}, // lastActiveByLang[langId] = { level, day, prompt, time } — one per language
        mode: 'spoken',  // 'spoken' | 'block' | 'match'
        filterHesitated: false,
        selectedVoices: {},
        /* Set from the Audio & Voice picker when the learner chooses a "Device Native Voices"
           entry; 02_audio.js routes every utterance on it (true = never use the online neural
           voice). It is a real, savable, restorable preference — the audio engine read it
           before anything wrote it, so choosing device voices could never take effect. */
        preferNativeVoice: false,
        speechRate: 0.95,
        loopLesson: false,
        /* What Hands-Free loops when `loopLesson` is on: 'lesson' repeats the one lesson,
           'stage' is Stage Radio — every drillable lesson of the current stage in order, then
           back to the stage's first lesson. Only meaningful while `loopLesson` is true. */
        loopScope: 'lesson',
        autoPlaySec: 3.5,
        /* Hands-free thinking time: how much extra room the sentence-length bonus gets.
           'snappy' scales the computed pause by 0.85, 'standard' is the historic behaviour
           (1.0), 'generous' by 1.3 — see THINK_TIME_LEVELS in 01_constants.js. */
        thinkTime: 'standard',
        haptics: true,    // vibration feedback where the platform exposes navigator.vibrate (see triggerHaptic)
        blockThinkFirst: true,
        spokenCoach: true, // speak Teacher Insights aloud (Coach chip / Settings / shortcut T)
        testMode: false,
        testConfig: { scope: 'short', modality: 'block' },
        testHistory: [],
        certifiedLevels: {},
        activityLog: {},  // { 'YYYY-MM-DD': prompts completed }
        /* Optional daily practice goal, in completed prompts. 0 = off; the UI offers
           15 / 30 / 60. It is a preference, never a gate — nothing is locked or lost
           when it is missed, and no streak penalty is derived from it. */
        dailyGoal: 0,
        /* Streak shield ("grace day"): when true, one missed day inside a streak is
           bridged instead of breaking it. It is a *display* policy only — the activity
           log itself is never altered, so turning the shield off restores the true
           unbroken-day count. */
        graceDays: false,
        /* Display-only accessibility preferences. `focusMode` quiets decorative chrome;
           `readingComfort` widens letter/word spacing and line height so reading is easier.
           Neither changes content, colours, controls or focus visibility. */
        focusMode: false,
        readingComfort: false,
        /* Mid-lesson "Echo Check" flash recall card every 7th prompt in Learn Mode
           (Engaging-Learning-Journey §5.2). Never fires during Hands-Free autoPlay or tests. */
        echoCheck: true,
        sfxMuted: false,  // interface sound preference (see 13_sfx.js)
        sfxVolume: 1,     // 0…1 interface-sound level (applied to the Sfx master gain)
        voiceVolume: 1    // 0…1 spoken-voice level (applied per utterance / audio clip)
      };
      var P = { i: 0, s: 0, reviewing: false, streak: 0 }; // current prompt index, step (0 pause, 1 answer), review screen flag, and natural answer streak
      var blockState = { tray: [], pool: [], trayRevealed: false };
      var matchState = {
        boardPrompts: [],
        leftCards: [],
        rightCards: [],
        selectedLeftId: null,
        selectedRightId: null,
        matchedPairIds: [],
        attempts: 0,
        mistakes: 0,
        perPromptMistakes: {},
        startTime: null,
        boardCompleted: false,
        batchRecorded: false,
        key: null
      };
      var writtenLearnState = {
        lastTyped: '',
        lastEval: null,
        hintLevel: 0
      };
      var echoState = {
        doneForPrompt: {},
        revealed: false,
        targetPrompt: null
      };
      var earTunerState = {
        promptKey: null,
        pair: null,
        mysteryIdx: 0,
        played: false,
        guessedIdx: null
      };

      /* Polish mode drills a filtered list (getActivePrompts), so while it is on `P.i` indexes
         the polish list, not the lesson. Lesson progress — `done[].last`, the saved resume
         position and the completion tick — is recorded in lesson coordinates only, and a
         finished polish pass is never a finished lesson. Before v2026.11.2001 polishing 2 of
         Lesson 1's 58 prompts ticked the lesson complete and rewound its resume point to 2. */
      function inPolishReview() {
        return !!state.filterHesitated && !(typeof activeTest !== 'undefined' && activeTest);
      }
      /* Record that the learner reached prompt P.i of the open lesson (never during a polish pass). */
      function noteLessonReach() {
        if (inPolishReview()) return;
        var ds = dstate();
        if (P.i > (ds.last || 0)) { ds.last = P.i; state.done[dk()] = ds; }
      }

      function resetDrillState() {
        if (typeof SpeechRec !== 'undefined' && SpeechRec.stop) {
          try { SpeechRec.stop(); } catch (e) {}
        }
        P.rated = false;
        blockState.key = null;
        blockState.tray = [];
        blockState.pool = [];
        blockState.trayRevealed = false;
        matchState.key = null;
        matchState.boardPrompts = [];
        matchState.leftCards = [];
        matchState.rightCards = [];
        matchState.selectedLeftId = null;
        matchState.selectedRightId = null;
        matchState.matchedPairIds = [];
        matchState.attempts = 0;
        matchState.mistakes = 0;
        matchState.perPromptMistakes = {};
        matchState.startTime = null;
        matchState.boardCompleted = false;
        matchState.batchRecorded = false;
        writtenLearnState.lastTyped = '';
        writtenLearnState.lastEval = null;
        writtenLearnState.hintLevel = 0;
        echoState.revealed = false;
        echoState.targetPrompt = null;
        earTunerState.promptKey = null;
        earTunerState.pair = null;
        earTunerState.played = false;
        earTunerState.guessedIdx = null;
      }

      /* iOS never exposes vibration to web pages — Safari, Chrome-on-iOS and an installed PWA
         are all WebKit, and none of them implement navigator.vibrate (WebKit formally opposes
         the API), so the call below is a silent no-op there. Chromium on Android does implement
         it. The settings row reads this helper so an iPhone user is told haptics are unavailable
         instead of assuming a bug. */
      function hapticsSupported() {
        return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      }

      function triggerHaptic(type) {
        if (hapticsSupported() && state.haptics !== false) {
          try {
            if (type === 'click' || type === 'tile') navigator.vibrate(12);
            else if (type === 'correct' || type === 'natural') navigator.vibrate(18);
            else if (type === 'milestone') navigator.vibrate([15, 30, 20]);
            else if (type === 'celebrate') navigator.vibrate([25, 40, 25, 40, 30]);
          } catch (e) { }
        }
      }
      /* ---------- Daily activity, streak and optional daily goal ----------
         `activityLog` is the durable record: one entry per local calendar day holding the
         number of prompts the learner completed that day (lesson prompts, plus answered
         assessment questions recorded as their test total). Everything else here is a
         derived view — the log is never rewritten by the streak shield or the goal, so
         changing either preference can never rewrite history.
         The metric is deliberately called "prompts completed", never "sentences spoken":
         it counts a completed prompt in any modality, and the app has no microphone-use
         proof for every one of them. */

      /* The local calendar day key (`YYYY-MM-DD`), used by the log and by Reports. */
      function localDateKey(date) {
        var d = date || new Date();
        var y = d.getFullYear();
        var m = String(d.getMonth() + 1);
        if (m.length < 2) m = '0' + m;
        var day = String(d.getDate());
        if (day.length < 2) day = '0' + day;
        return y + '-' + m + '-' + day;
      }

      /* Keep the log bounded. There is no fixed localStorage quota and the profile grows
         with every lesson ever opened, so retain roughly thirteen months of history — enough
         for the 30-day heatmap, the streak and a year of patterns — instead of forever. */
      var ACTIVITY_LOG_MAX_DAYS = 400;
      function pruneActivityLog(log) {
        var keys = Object.keys(log || {});
        if (keys.length <= ACTIVITY_LOG_MAX_DAYS) return log;
        keys.sort();  // ISO day keys sort chronologically
        var drop = keys.length - ACTIVITY_LOG_MAX_DAYS;
        for (var i = 0; i < drop; i++) delete log[keys[i]];
        return log;
      }

      function recordDailyActivity(count) {
        try {
          state.activityLog = state.activityLog || {};
          var dateKey = localDateKey(new Date());
          state.activityLog[dateKey] = (state.activityLog[dateKey] || 0) + (count || 1);
          pruneActivityLog(state.activityLog);
        } catch (e) { }
      }

      /* Credit completed prompts and announce the moment the optional daily goal is reached.
         Every practice path that finishes a prompt — a manual advance and a Hands-Free prompt
         that has played all three reps — goes through here, so a learner who loops a lesson
         while cooking or walking moves the same counter, streak and goal ring as one who taps.
         The goal chime is the warm `drill_milestone` bowl, which is audible eyes-free; it fires
         once, on the crossing, never again for the rest of the day. Returns true on that
         crossing so the Hands-Free loop can leave room for the chime before the next prompt. */
      function creditPracticeActivity(count) {
        var goal = (state.dailyGoal === 15 || state.dailyGoal === 30 || state.dailyGoal === 60) ? state.dailyGoal : 0;
        var key = localDateKey(new Date());
        var before = Number((state.activityLog || {})[key]) || 0;
        recordDailyActivity(count || 1);
        var after = Number((state.activityLog || {})[key]) || 0;
        if (!goal || before >= goal || after < goal) return false;
        try { if (typeof Sfx !== 'undefined' && Sfx.play) Sfx.play('drill_milestone'); } catch (e) { }
        try { triggerHaptic('celebrate'); } catch (e) { }
        if (typeof toast === 'function') toast(uiT('pr_goalToast', { n: goal }), 'target');
        return true;
      }

      /* A test row's `date` is an ISO timestamp in UTC. Cutting its first ten characters
         gave the UTC day, so a test taken after local midnight east of UTC (Helsinki,
         Kathmandu) landed on the previous day and invented a practice day there. The day is
         read in local time, like every `activityLog` key. */
      function historyLocalDay(date) {
        if (!date) return null;
        var t = new Date(date);
        if (isNaN(t.getTime())) {
          var raw = String(date).slice(0, 10);
          return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
        }
        return localDateKey(t);
      }

      /* Practice evidence for reports and the home strip. A profile saved before real
         per-prompt logging existed has activity only in its test history and its resume
         pointer, so those two are treated as evidence too — the heatmap already labelled
         test days as practice, and the fallback keeps an older profile from showing a bare
         "no streak" after it clearly practised. */
      function activityEvidence() {
        var log = {};
        Object.keys(state.activityLog || {}).forEach(function (k) {
          var n = Number(state.activityLog[k]);
          if (isFinite(n) && n > 0) log[k] = Math.min(100000, Math.floor(n));
        });
        (state.testHistory || []).forEach(function (h) {
          if (!h || !h.date) return;
          var dStr = historyLocalDay(h.date);
          if (dStr && !log[dStr]) log[dStr] = 5;
        });
        if (state.lastActive && state.lastActive.time) {
          var laKey = localDateKey(new Date(state.lastActive.time));
          if (!log[laKey]) log[laKey] = 1;
        }
        return log;
      }

      /* Consecutive active days, walking back from today. A day with no activity today does
         not break the streak until the day is over, so the morning count is not 0. With the
         streak shield on, a single missing day is bridged — two consecutive missed days still
         end the streak. `graceDays` never adds to the count. */
      function computeActivityStreak(log, grace) {
        var d = new Date();
        d.setHours(12, 0, 0, 0);  // midday avoids DST and edge-of-day shifts
        if (!(Number(log[localDateKey(d)]) > 0)) d.setDate(d.getDate() - 1);
        var streak = 0, graceLeft = grace ? 1 : 0, scanned = 0;
        while (scanned < ACTIVITY_LOG_MAX_DAYS) {
          if (Number(log[localDateKey(d)]) > 0) streak++;
          else if (graceLeft > 0) graceLeft--;
          else break;
          d.setDate(d.getDate() - 1);
          scanned++;
        }
        return streak;
      }

      /* One summary for every surface that shows momentum, so the Home strip, Settings and
         Reports cannot disagree about the number. */
      function activitySummary() {
        var log = activityEvidence();
        var today = Number(log[localDateKey(new Date())]) || 0;
        var activeDays = 0, totalPrompts = 0;
        Object.keys(log).forEach(function (k) {
          activeDays++;
          totalPrompts += log[k];
        });
        var goal = (state.dailyGoal === 15 || state.dailyGoal === 30 || state.dailyGoal === 60) ? state.dailyGoal : 0;
        return {
          log: log,
          today: today,
          activeDays: activeDays,
          totalPrompts: totalPrompts,
          goal: goal,
          goalPct: goal > 0 ? Math.min(100, Math.round((today / goal) * 100)) : 0,
          goalMet: goal > 0 && today >= goal,
          streak: computeActivityStreak(log, state.graceDays === true),
          graceDays: state.graceDays === true
        };
      }

      /* ---------- Spaced review (Leitner) over the Polish list ----------
         Membership of `state.hesitated` is still the review list; `polishMeta` gains `box`
         (1–5) and `due` (ms). A miss or a manual flag enters at box 1, due tomorrow; a
         correct recall in a review drill advances one box and reschedules; after box 5 the
         prompt is removed from the review list. The intervals are a proposed policy, not a
         measured optimum, and the activity log is never touched by scheduling. */
      var LEITNER_INTERVALS = [1, 3, 7, 14, 30];   // days for box 1…5
      var POLISH_MAX_BOX = LEITNER_INTERVALS.length;

      function localNoon(ms) {
        var d = new Date(ms || Date.now());
        d.setHours(12, 0, 0, 0);   // noon keeps a "day" stable across DST changes
        return d;
      }

      function polishBoxOf(meta) {
        var b = meta && Number(meta.box);
        if (!isFinite(b) || b < 1) return 1;
        return Math.min(POLISH_MAX_BOX, Math.floor(b));
      }

      /* Next due timestamp for a box: today + its interval, at local noon. */
      function polishDueAt(box) {
        var idx = Math.max(0, Math.min(POLISH_MAX_BOX - 1, (box || 1) - 1));
        var d = localNoon();
        d.setDate(d.getDate() + LEITNER_INTERVALS[idx]);
        return d.getTime();
      }

      /* Un-scheduled legacy entries are due immediately: they were on the list before
         dates existed, and deferring them would hide work the learner can already do. */
      function polishMetaIsDue(meta) {
        if (!meta) return true;
        if (typeof meta.due !== 'number' || !isFinite(meta.due) || meta.due <= 0) return true;
        return meta.due <= Date.now();
      }

      /* Human-readable schedule for the hub row and the Home card. */
      function polishDueLabel(meta) {
        if (!polishMetaIsDue(meta)) {
          var days = Math.ceil((meta.due - Date.now()) / 86400000);
          if (days <= 1) return uiT('ph_dueTomorrow');
          return uiT('ph_dueInDays', { n: days });
        }
        var b = polishBoxOf(meta);
        return b > 1 ? uiT('ph_dueToday') + ' · ' + uiT('ph_box', { b: b, max: POLISH_MAX_BOX }) : uiT('ph_dueToday');
      }

      /* ---------- Screen-reader announcements for dynamic drill state ----------
         Blocks and Match update purely visual state on every tap; without a live region a
         screen-reader user gets no feedback at all. The region is polite and atomic, and
         announcements are debounced so a fast tapper hears the resulting state instead of a
         queue of every intermediate one. Only counts and short statuses are announced (plus
         the target phrase when it is useful), never private progress data. */
      var drillAnnounceTimer = null;
      function announceDrill(message) {
        var region = document.getElementById('drillLive');
        if (!region || !message) return;
        clearTimeout(drillAnnounceTimer);
        drillAnnounceTimer = setTimeout(function () {
          try { region.textContent = message; } catch (e) { }
        }, 60);
      }

      /* Target phrase plus its course reading for any non-Latin script — a screen reader
         must never be handed Devanagari alone (AGENTS §2.15). */
      function announceTargetText(prompt) {
        if (!prompt) return '';
        var reading = (typeof promptTranslit === 'function') ? promptTranslit(prompt) : '';
        return String(prompt.ans || '') + (reading ? ' (' + reading + ')' : '');
      }

      /* ---------- Speech-recognition transcript alignment ----------
         A recogniser returns text, not a pronunciation verdict: it can omit words, substitute
         a homophone, or normalise a dialect for reasons that say nothing about the learner.
         These helpers compare the heard transcript with the target as *tokens* (longest common
         subsequence, so insertions and deletions are handled rather than comparing words at the
         same index) and label each difference in words — match / different word / missing /
         extra — so the feedback is never colour-only and never phrased as "you mispronounced". */
      function transcriptAlignment(heard, target) {
        var h = String(heard || '').trim().split(/\s+/).filter(Boolean);
        var t = String(target || '').trim().split(/\s+/).filter(Boolean);
        function norm(w) {
          try { return cleanTestString(w); } catch (e) { return String(w || '').toLowerCase(); }
        }
        var hn = h.map(norm), tn = t.map(norm);
        var n = hn.length, m = tn.length;
        var dp = [];
        for (var i = 0; i <= n; i++) {
          dp.push([]);
          for (var j = 0; j <= m; j++) dp[i][j] = 0;
        }
        for (i = n - 1; i >= 0; i--) {
          for (j = m - 1; j >= 0; j--) {
            dp[i][j] = (hn[i] === tn[j]) ? (dp[i + 1][j + 1] + 1) : Math.max(dp[i + 1][j], dp[i][j + 1]);
          }
        }
        var ops = [];
        i = 0; j = 0;
        while (i < n && j < m) {
          if (hn[i] === tn[j]) { ops.push({ heard: h[i], target: t[j], status: 'match' }); i++; j++; }
          else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push({ heard: h[i], target: '', status: 'extra' }); i++; }
          else { ops.push({ heard: '', target: t[j], status: 'missing' }); j++; }
        }
        while (i < n) ops.push({ heard: h[i++], target: '', status: 'extra' });
        while (j < m) ops.push({ heard: '', target: t[j++], status: 'missing' });
        /* An extra immediately followed by a missing token is one substitution, which is
           easier to read than two separate chips. */
        var merged = [];
        for (var k = 0; k < ops.length; k++) {
          if (ops[k].status === 'extra' && ops[k + 1] && ops[k + 1].status === 'missing') {
            merged.push({ heard: ops[k].heard, target: ops[k + 1].target, status: 'different' });
            k++;
          } else {
            merged.push(ops[k]);
          }
        }
        return merged;
      }

      /* Render the comparison into a host element. `reading` (the course's word-parallel
         transliteration, when the language has one) is printed above the chips so a non-Latin
         target is never shown bare — the chips themselves are word fragments, which cannot be
         paired one-by-one after recognition. */
      function renderTranscriptAlignment(host, heard, target, reading) {
        if (!host || typeof el !== 'function') return;
        host.innerHTML = '';
        host.appendChild(el('div', 'ta-label', uiT('ux_TheRecognizerHeard')));
        host.appendChild(el('div', 'ta-heard', '"' + String(heard || '').trim() + '"'));
        if (reading) host.appendChild(el('div', 'translit ta-reading', 'Target: ' + target + ' [' + reading + ']'));
        else host.appendChild(el('div', 'ta-target', 'Target: ' + target));
        var align = el('div', 'transcript-align');
        align.setAttribute('role', 'list');
        align.setAttribute('aria-label', 'Comparison of the words the recognizer heard with the target phrase');
        transcriptAlignment(heard, target).forEach(function (op) {
          var chip = el('span', 'ta-chip ta-' + op.status);
          chip.setAttribute('role', 'listitem');
          if (op.status === 'match') {
            chip.appendChild(el('span', 'ta-word', op.target));
          } else if (op.status === 'different') {
            chip.appendChild(el('del', 'ta-word', op.heard));
            chip.appendChild(el('span', 'ta-arrow', ' → '));
            chip.appendChild(el('ins', 'ta-word', op.target));
            chip.appendChild(el('span', 'ta-note', uiT('ux_DifferentWord')));
          } else if (op.status === 'missing') {
            chip.appendChild(el('ins', 'ta-word', op.target));
            chip.appendChild(el('span', 'ta-note', 'missing'));
          } else {
            chip.appendChild(el('del', 'ta-word', op.heard));
            chip.appendChild(el('span', 'ta-note', 'extra'));
          }
          align.appendChild(chip);
        });
        host.appendChild(align);
        host.appendChild(el('div', 'ta-caveat',
          'This is what the speech service returned, not a pronunciation score — recognition can miss or substitute words for many reasons.'));
      }

      /* ---------- Storage health ----------
         `save()` used to swallow every write error, so a full quota, private-mode storage or
         a policy-blocked browser silently stopped persisting progress. Keep the result
         observable instead: callers may ignore it, but Settings ▸ Progress & Backup reports
         the last outcome, the serialized profile size, and offers a retry. The profile is a
         few hundred KB at worst, so the measured size is the honest signal — not a claimed
         quota percentage (browsers do not expose one reliably). */
      var storageHealthState = {
        ok: true,
        failures: 0,
        lastError: '',
        lastAttempt: 0,
        lastSuccess: 0,
        bytes: 0,
        warned: false
      };

      function storageHealth() {
        return {
          ok: storageHealthState.ok,
          failures: storageHealthState.failures,
          lastError: storageHealthState.lastError,
          lastAttempt: storageHealthState.lastAttempt,
          lastSuccess: storageHealthState.lastSuccess,
          bytes: storageHealthState.bytes,
          attempted: storageHealthState.lastAttempt > 0
        };
      }

      /* A save failure is shown once per failure run, not on every keystroke: the first
         failed write raises a toast, and success clears the flag so a later failure can
         raise a new one. The toast is deferred because boot-time code paths may call
         save() before 04_navigation.js has defined toast(). */
      function reportStorageFailure() {
        if (storageHealthState.warned) return;
        storageHealthState.warned = true;
        try {
          setTimeout(function () {
            try {
              if (typeof toast === 'function') {
                toast(uiT('ux_ProgressCouldNotBe'), 'warning');
              }
              if (document.body) document.body.classList.add('storage-warning');
              if (typeof renderStorageHealth === 'function') renderStorageHealth();
            } catch (e) { }
          }, 0);
        } catch (e) { }
      }
      var autoPlay = { active: false, timer: null, coachTimer: null, coachInactivityTimer: null, sec: 3.5, phase: 'idle', currentRep: 0, maxReps: 3 };

      function dk(i) { return state.lang + '|' + state.level + '|' + (i === undefined ? state.day : i); }
      function dstate(i) { var v = state.done[dk(i)]; return v ? v : { p: false, last: 0 }; }
      function dhesitated(i) { return state.hesitated[dk(i)] || []; }

      function course() {
        for (var i = 0; i < COURSE.languages.length; i++) {
          if (COURSE.languages[i].id === state.lang) return COURSE.languages[i];
        }
        return null;
      }
      function level() {
        var c = course(); if (!c) return null;
        for (var i = 0; i < c.levels.length; i++) {
          if (c.levels[i].id === state.level) return c.levels[i];
        }
        return null;
      }
      function day() {
        var l = level();
        return (l && l.days[state.day]) ? l.days[state.day] : null;
      }

      /* ---------- Persistence (Local Cache) ---------- */

      /* The word-block drill was formerly stored under the name "lego". Profiles saved
         before the rename still carry that value in `mode`, `testConfig.modality`,
         `polishMeta[*].modality` and `testHistory[*].modality`; unknown modes fall back to
         Spoken, so translate them once on load. Also accepts the old `legoThinkFirst` key. */
      function migrateLegacyDrillNames(o) {
        function fix(v) { return (v === 'lego') ? 'block' : v; }
        if (o.mode) o.mode = fix(o.mode);
        if (o.testConfig && o.testConfig.modality) o.testConfig.modality = fix(o.testConfig.modality);
        if (o.polishMeta) {
          Object.keys(o.polishMeta).forEach(function (k) {
            var rec = o.polishMeta[k];
            if (rec && rec.modality) rec.modality = fix(rec.modality);
          });
        }
        if (Array.isArray(o.testHistory)) {
          o.testHistory.forEach(function (h) { if (h && h.modality) h.modality = fix(h.modality); });
        }
        if (o.blockThinkFirst === undefined && typeof o.legoThinkFirst === 'boolean') {
          o.blockThinkFirst = o.legoThinkFirst;
        }
        return o;
      }

      /* Course IDs name the pair `<source>-<target>` (any-to-any phase 5, 2026-12-08). The five
         English-taught courses used to be named by their target alone; a profile or a Progress &
         Backup file saved before the rename still says `fi`, `et`, `ne`, `es` or `az`. Every place
         a course id is stored is rewritten once: the active course, every `lang|…` map key, the
         resume pointers and the test history. Language codes are NOT course ids and stay as they
         are — `nativeLang` (the learner's UI language) and `selectedVoices` (keyed by voice
         language). Runs on boot AND in applyRestore() (invariant 9), before sanitizeProfileMaps. */
      var COURSE_ID_RENAMES = { fi: 'en-fi', et: 'en-et', ne: 'en-ne', es: 'en-es', az: 'en-az' };
      function renamedCourseId(id) {
        return (typeof id === 'string' && Object.prototype.hasOwnProperty.call(COURSE_ID_RENAMES, id))
          ? COURSE_ID_RENAMES[id] : id;
      }
      function migrateCourseIds(o) {
        if (!o || typeof o !== 'object') return o;
        function isMap(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
        if (o.lang !== undefined) o.lang = renamedCourseId(o.lang);
        ['done', 'hesitated', 'polishMeta', 'positions', 'certifiedLevels', 'journeyProgress',
         'practiceRatings', 'lastActiveByLang'].forEach(function (name) {
          var map = o[name];
          if (!isMap(map)) return;
          Object.keys(map).forEach(function (k) {
            var bar = k.indexOf('|');
            var head = bar < 0 ? k : k.slice(0, bar);
            var nh = renamedCourseId(head);
            if (nh === head) return;
            var nk = nh + (bar < 0 ? '' : k.slice(bar));
            /* A profile that already holds the new key keeps it: it is the newer record. */
            if (!Object.prototype.hasOwnProperty.call(map, nk)) map[nk] = map[k];
            delete map[k];
          });
        });
        if (isMap(o.lastActive)) o.lastActive.lang = renamedCourseId(o.lastActive.lang);
        if (isMap(o.lastActiveByLang)) {
          Object.keys(o.lastActiveByLang).forEach(function (k) {
            var r = o.lastActiveByLang[k];
            if (isMap(r) && r.lang !== undefined) r.lang = renamedCourseId(r.lang);
          });
        }
        if (Array.isArray(o.testHistory)) {
          o.testHistory.forEach(function (h) {
            if (!isMap(h)) return;
            if (h.lang !== undefined) h.lang = renamedCourseId(h.lang);
            if (isMap(h.sprintConfig) && h.sprintConfig.lang !== undefined) h.sprintConfig.lang = renamedCourseId(h.sprintConfig.lang);
          });
        }
        return o;
      }

      /* A stored profile is untrusted input: localStorage is editable by hand and a
         Progress & Backup file is just a file. The renderers walk every map below and
         save() writes into them, and the whole bundle runs in strict mode — so a wrong
         *type* (a string where a map belongs) throws on the first write, and a non-object
         `positions` makes save() throw silently, freezing all persistence. Coerce what can
         be read and drop what cannot: a lost malformed field costs a little progress, a
         poisoned map breaks the app. Used by boot AND by applyRestore(), so both paths
         accept the same input (invariant 9: a profile migration covers both). */
      function sanitizeProfileMaps(o) {
        function isMap(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
        var MAPS = ['done', 'hesitated', 'polishMeta', 'positions', 'lastActiveByLang',
                    'certifiedLevels', 'activityLog', 'selectedVoices', 'testConfig', 'journeyProgress', 'practiceRatings'];
        MAPS.forEach(function (k) {
          if (o[k] !== undefined && o[k] !== null && !isMap(o[k])) delete o[k];
        });
        if (isMap(o.journeyProgress)) {
          Object.keys(o.journeyProgress).forEach(function (k) {
            var r = o.journeyProgress[k];
            if (!/^[a-z-]+\|everyday_foundations$/.test(k) || !isMap(r) ||
                typeof r.lesson !== 'string' || typeof r.promptKey !== 'string') {
              delete o.journeyProgress[k]; return;
            }
            o.journeyProgress[k] = { lesson: r.lesson.slice(0, 500), promptKey: r.promptKey.slice(0, 2000),
              complete: r.complete === true, continuous: r.continuous !== false };
          });
        }
        if (isMap(o.practiceRatings)) {
          Object.keys(o.practiceRatings).forEach(function (k) {
            if (!/^[a-z-]+\|[a-z_]+\|\d+\|\d+$/.test(k) ||
                ['natural', 'hesitated'].indexOf(o.practiceRatings[k]) < 0) delete o.practiceRatings[k];
          });
        }
        if (isMap(o.done)) {
          Object.keys(o.done).forEach(function (k) {
            var v = o.done[k];
            if (!isMap(v)) { delete o.done[k]; return; }
            v.p = !!v.p;
            v.last = (typeof v.last === 'number' && isFinite(v.last) && v.last >= 0) ? Math.floor(v.last) : 0;
          });
        }
        if (isMap(o.hesitated)) {
          Object.keys(o.hesitated).forEach(function (k) {
            var v = o.hesitated[k];
            if (!Array.isArray(v)) { delete o.hesitated[k]; return; }
            o.hesitated[k] = v.filter(function (n) {
              return typeof n === 'number' && isFinite(n) && n >= 0;
            }).map(function (n) { return Math.floor(n); });
          });
        }
        if (isMap(o.positions)) {
          Object.keys(o.positions).forEach(function (k) {
            var v = o.positions[k];
            if (typeof v !== 'number' || !isFinite(v) || v < 0) delete o.positions[k];
            else o.positions[k] = Math.floor(v);
          });
        }
        if (o.lastActive !== undefined && o.lastActive !== null && !isMap(o.lastActive)) delete o.lastActive;
        if (isMap(o.polishMeta)) {
          Object.keys(o.polishMeta).forEach(function (k) {
            var rec = o.polishMeta[k];
            if (!isMap(rec)) { delete o.polishMeta[k]; return; }
            /* polishReason() does `item.modality.charAt(0)`, so a non-string modality
               (a hand-edited backup) would throw in Reports. */
            if (typeof rec.modality !== 'string') delete rec.modality;
            /* Leitner schedule fields are numeric and bounded; a forged value would put a
               prompt in no queue or an unreachable one. Missing values are fine (legacy). */
            if (rec.box !== undefined) {
              var bx = Number(rec.box);
              if (!isFinite(bx) || bx < 1) delete rec.box;
              else rec.box = Math.min(POLISH_MAX_BOX, Math.floor(bx));
            }
            if (rec.lastReviewed !== undefined) {
              if (typeof rec.lastReviewed !== 'number' || !isFinite(rec.lastReviewed) || rec.lastReviewed < 0) delete rec.lastReviewed;
              else rec.lastReviewed = Math.floor(rec.lastReviewed);
            }
            if (rec.recalled !== undefined && typeof rec.recalled !== 'boolean') delete rec.recalled;
            if (rec.due !== undefined) {
              var du = Number(rec.due);
              if (!isFinite(du) || du < 0) delete rec.due;
              else rec.due = Math.floor(du);
            }
          });
        }
        /* Reports reads the activity map's values as counts (`25 + count`), so a forged
           string value would render NaN in the heatmap; keep only real day counts. */
        if (isMap(o.activityLog)) {
          Object.keys(o.activityLog).forEach(function (k) {
            var v = o.activityLog[k];
            if (typeof v !== 'number' || !isFinite(v) || v < 0) delete o.activityLog[k];
            else o.activityLog[k] = Math.floor(v);
          });
        }
        if (isMap(o.testConfig)) {
          if (typeof o.testConfig.scope !== 'string') delete o.testConfig.scope;
          if (typeof o.testConfig.modality !== 'string') delete o.testConfig.modality;
        }
        /* The daily goal is a UI whitelist, not free text: a forged value would render a
           nonsensical ring. The streak shield is a boolean display policy. */
        if (o.nativeLang !== undefined && (typeof o.nativeLang !== 'string' || !/^[a-z]{2,3}$/.test(o.nativeLang))) {
          delete o.nativeLang;
        }
        if (o.dailyGoal !== undefined && [15, 30, 60].indexOf(o.dailyGoal) < 0) delete o.dailyGoal;
        if (o.dailyGoal !== undefined && typeof o.dailyGoal !== 'number') delete o.dailyGoal;
        if (o.graceDays !== undefined && typeof o.graceDays !== 'boolean') delete o.graceDays;
        if (o.focusMode !== undefined && typeof o.focusMode !== 'boolean') delete o.focusMode;
        if (o.readingComfort !== undefined && typeof o.readingComfort !== 'boolean') delete o.readingComfort;
        if (o.echoCheck !== undefined && typeof o.echoCheck !== 'boolean') delete o.echoCheck;
        if (o.spokenCoach !== undefined && typeof o.spokenCoach !== 'boolean') delete o.spokenCoach;
        if (o.loopScope !== undefined && o.loopScope !== 'lesson' && o.loopScope !== 'stage') delete o.loopScope;
        /* Hands-Free pacing is bounded on both paths, not just the slider's: `autoPlaySec` is a
           1.5–6.0 s control and `thinkTime` is a three-name whitelist. Without this a
           hand-edited profile or backup could store `autoPlaySec: 600`; the 10 s ceiling keeps
           the pause sane but the slider and its label would disagree with the value in use. */
        if (o.autoPlaySec !== undefined) {
          var aps = Number(o.autoPlaySec);
          if (!isFinite(aps)) delete o.autoPlaySec;
          else o.autoPlaySec = Math.max(1.5, Math.min(6.0, aps));
        }
        if (o.thinkTime !== undefined && THINK_TIME_KEYS.indexOf(o.thinkTime) < 0) delete o.thinkTime;
        /* A forged mode/modality value renders as "no mode selected" with a dead player until
           the learner taps a mode; only the names the engines know may survive. */
        var MODES = ['spoken', 'block', 'match', 'written'];
        if (o.mode !== undefined && MODES.indexOf(o.mode) < 0) delete o.mode;
        if (isMap(o.testConfig) && o.testConfig.modality !== undefined &&
            MODES.concat(['mix']).indexOf(o.testConfig.modality) < 0) {
          delete o.testConfig.modality;
        }
        return o;
      }

      function load() {
        try {
          var raw = localStorage.getItem(LS);
          if (raw) {
            var o = sanitizeProfileMaps(migrateCourseIds(migrateLegacyDrillNames(JSON.parse(raw))));
            if (o.lang) state.lang = o.lang;
            if (o.nativeLang) state.nativeLang = o.nativeLang;
            else if (o.lang && typeof sourceLang === 'function') state.nativeLang = sourceLang(o.lang);
            if (o.level) state.level = o.level;
            if (o.done) state.done = o.done;
            if (o.hesitated) state.hesitated = o.hesitated;
            if (o.polishMeta) state.polishMeta = o.polishMeta;
            if (o.positions) state.positions = o.positions;
            if (o.journeyProgress) state.journeyProgress = o.journeyProgress;
            if (o.practiceRatings) state.practiceRatings = o.practiceRatings;
            if (o.lastActive) state.lastActive = o.lastActive;
            if (o.lastActiveByLang) state.lastActiveByLang = o.lastActiveByLang;
            if (o.mode) state.mode = o.mode;
            if (o.selectedVoices) state.selectedVoices = o.selectedVoices;
            if (typeof o.preferNativeVoice === 'boolean') state.preferNativeVoice = o.preferNativeVoice;
            if (typeof o.speechRate === 'number') state.speechRate = o.speechRate;
            if (typeof o.loopLesson === 'boolean') state.loopLesson = o.loopLesson;
            if (o.loopScope === 'lesson' || o.loopScope === 'stage') state.loopScope = o.loopScope;
            if (typeof o.autoPlaySec === 'number') {
              state.autoPlaySec = o.autoPlaySec;
              autoPlay.sec = o.autoPlaySec;
            }
            if (o.thinkTime) state.thinkTime = o.thinkTime;
            if (typeof o.spokenCoach === 'boolean') state.spokenCoach = o.spokenCoach;
            if (typeof o.haptics === 'boolean') state.haptics = o.haptics;
            if (typeof o.blockThinkFirst === 'boolean') state.blockThinkFirst = o.blockThinkFirst;
            if (typeof o.day === 'number' && isFinite(o.day)) state.day = Math.floor(o.day);
            if (o.testConfig) state.testConfig = o.testConfig;
            /* History rows are rendered by Reports and the scorecard, so boot coerces them
               through the same sanitizer the restore path uses — a hand-edited localStorage
               profile must not be able to throw a render (invariant 9: both paths share it). */
            if (Array.isArray(o.testHistory)) state.testHistory = sanitizeRestoredHistory(o.testHistory);
            if (o.certifiedLevels) state.certifiedLevels = o.certifiedLevels;
            if (o.activityLog) state.activityLog = o.activityLog;
            if (o.dailyGoal === 15 || o.dailyGoal === 30 || o.dailyGoal === 60) state.dailyGoal = o.dailyGoal;
            if (typeof o.graceDays === 'boolean') state.graceDays = o.graceDays;
            if (typeof o.focusMode === 'boolean') state.focusMode = o.focusMode;
            if (typeof o.readingComfort === 'boolean') state.readingComfort = o.readingComfort;
            if (typeof o.echoCheck === 'boolean') state.echoCheck = o.echoCheck;
            if (typeof o.sfxMuted === 'boolean') state.sfxMuted = o.sfxMuted;
            if (typeof o.sfxVolume === 'number') state.sfxVolume = Math.max(0, Math.min(1, o.sfxVolume));
            if (typeof o.voiceVolume === 'number') state.voiceVolume = Math.max(0, Math.min(1, o.voiceVolume));
            // Profiles written before per-language pointers existed carry only
            // `lastActive`; adopt it so the learner keeps the card they had.
            adoptLastActive(state.lastActive);
          } else {
            /* First run: no profile yet, so greet the learner in the language their phone or
               browser already speaks, when a course is taught in it. Memory only — nothing is
               saved until the learner chooses. */
            state.nativeLang = browserSpeakerLang();
          }
        } catch (e) { }
      }

      /* The first of the browser's preferred languages (`navigator.languages`, in order) that
         some course is taught in — `az-AZ` → `az` when an Azerbaijani-taught course ships.
         Anything else, or no browser data, falls back to English. */
      function browserSpeakerLang(prefs) {
        var list = prefs;
        if (!list) {
          try {
            list = (navigator.languages && navigator.languages.length) ? navigator.languages
              : (navigator.language ? [navigator.language] : []);
          } catch (e) { list = []; }
        }
        var taught = {};
        try {
          (COURSE.languages || []).forEach(function (l) { taught[l.from || 'en'] = true; });
        } catch (e) { }
        for (var i = 0; i < list.length; i++) {
          var code = String(list[i] || '').toLowerCase().split(/[-_]/)[0];
          if (code && taught[code]) return code;
        }
        return 'en';
      }

      /* ---------- Last-active pointer, one per language ----------
         A learner can follow several courses at once, so a single pointer could only
         ever offer one of them. Positions live per language in `lastActiveByLang`;
         `lastActive` is kept as the *most recent* entry so existing readers (the
         reports history date, the restore validation) need no change. Never write
         `lastActive` directly — always go through setLastActive so the two agree. */
      function setLastActive(langId, entry) {
        if (!langId) return;
        state.lastActiveByLang = state.lastActiveByLang || {};
        state.lastActiveByLang[langId] = entry;
        syncLastActive();
      }

      /* Recompute the derived pointer from the map. Shared by `setLastActive` and by the
         language-removal path, which deletes a map entry outright — `lastActive` must never
         be assigned anywhere else, or it disagrees with the map it summarises. */
      function syncLastActive() {
        var best = null, bestLang = null;
        Object.keys(state.lastActiveByLang || {}).forEach(function (k) {
          var v = state.lastActiveByLang[k];
          if (!v) return;
          if (!best || (v.time || 0) > (best.time || 0)) { best = v; bestLang = k; }
        });
        state.lastActive = best ? {
          lang: bestLang,
          level: best.level,
          day: best.day,
          prompt: best.prompt,
          time: best.time
        } : null;
      }

      /* ---------- Dropping one language from the profile ----------
         A learner who is finished with a course must be able to drop it without wiping the
         others: Settings ▸ Progress & Backup lists every language that holds progress and
         removes exactly its own footprint. Everything language-scoped is either a
         `lang|level|day…` key in one of the maps below or a `lang` field on a history row,
         so one prefix sweep plus the two per-language maps is the whole of it. */
      var LANG_SCOPED_MAPS = ['done', 'hesitated', 'polishMeta', 'positions', 'certifiedLevels', 'journeyProgress', 'practiceRatings'];

      /* Number of stored facts for one language — the membership test the Settings list and
         `forgetLanguage()` share, so a row can never outlive the data it represents. */
      function countLangKeys(langId) {
        var prefix = langId + '|', n = 0;
        LANG_SCOPED_MAPS.forEach(function (name) {
          var map = state[name];
          if (!map) return;
          Object.keys(map).forEach(function (k) { if (k.indexOf(prefix) === 0) n++; });
        });
        return n;
      }

      function langTouched(langId) {
        if (!langId) return false;
        if (state.lastActiveByLang && state.lastActiveByLang[langId]) return true;
        if (state.selectedVoices && state.selectedVoices[targetLang(langId)]) return true;
        if (countLangKeys(langId)) return true;
        return (state.testHistory || []).some(function (h) { return h && h.lang === langId; });
      }

      /* Erase one language's progress in place and return how many records went with it.
         The caller owns what follows: re-saving, re-rendering the list, and leaving the
         course if it was the active one. */
      function forgetLanguage(langId) {
        if (!langId) return 0;
        var prefix = langId + '|', removed = 0;
        LANG_SCOPED_MAPS.forEach(function (name) {
          var map = state[name];
          if (!map) return;
          Object.keys(map).forEach(function (k) {
            if (k.indexOf(prefix) === 0) { delete map[k]; removed++; }
          });
        });
        if (state.lastActiveByLang) delete state.lastActiveByLang[langId];
        if (state.selectedVoices) delete state.selectedVoices[langId];
        if (Array.isArray(state.testHistory)) {
          var before = state.testHistory.length;
          state.testHistory = state.testHistory.filter(function (h) { return !h || h.lang !== langId; });
          removed += before - state.testHistory.length;
        }
        syncLastActive();
        return removed;
      }

      /* Seed the per-language map from a single `lastActive` — the shape every profile
         written before this existed has, and the shape a backup file may still carry. */
      function adoptLastActive(la) {
        state.lastActiveByLang = state.lastActiveByLang || {};
        if (la && la.lang && !state.lastActiveByLang[la.lang]) {
          state.lastActiveByLang[la.lang] = {
            level: la.level,
            day: la.day,
            prompt: la.prompt,
            time: la.time
          };
        }
        if (la && la.lang) setLastActive(la.lang, state.lastActiveByLang[la.lang]);
        else {
          var any = Object.keys(state.lastActiveByLang)[0];
          if (any) setLastActive(any, state.lastActiveByLang[any]);
        }
      }

      /* Persist the profile. Returns true when the write landed; a failure is recorded in
         `storageHealthState` and surfaced once through reportStorageFailure(). Nothing here
         throws — a failed save must not break the drill the learner is in the middle of. */
      function save() {
        try {
          /* A test drives the same `P` cursor as the lesson it was launched from, so persisting
             `P.i` while an assessment runs records the test's question number as the lesson's
             resume point — a test taken from prompt 1 left the sidebar reading "P 12/24" while
             the player was back at prompt 1. Tests record their own history; they must leave
             the lesson position and "continue learning" card where the learner left them. */
          if (typeof saveJourneyCursor === 'function') saveJourneyCursor();
          var inAssessment = (typeof activeTest !== 'undefined' && !!activeTest);
          if (!inAssessment && !inPolishReview() && state.lang && state.level !== null && typeof state.day === 'number') {
            state.positions = state.positions || {};
            state.positions[dk()] = P.i;
            setLastActive(state.lang, {
              level: state.level,
              day: state.day,
              prompt: P.i,
              time: Date.now()
            });
          }
          var serialized = JSON.stringify({
            lang: state.lang,
            nativeLang: state.nativeLang || 'en',
            level: state.level,
            day: state.day,
            done: state.done,
            hesitated: state.hesitated,
            polishMeta: state.polishMeta || {},
            positions: state.positions,
            journeyProgress: state.journeyProgress,
            practiceRatings: state.practiceRatings,
            lastActive: state.lastActive,
            lastActiveByLang: state.lastActiveByLang,
            mode: state.mode,
            selectedVoices: state.selectedVoices,
            preferNativeVoice: !!state.preferNativeVoice,
            speechRate: state.speechRate,
            loopLesson: !!state.loopLesson,
            loopScope: state.loopScope === 'stage' ? 'stage' : 'lesson',
            autoPlaySec: state.autoPlaySec || 3.5,
            thinkTime: THINK_TIME_LEVELS[state.thinkTime] ? state.thinkTime : 'standard',
            haptics: (state.haptics !== false),
            blockThinkFirst: (state.blockThinkFirst !== false),
            spokenCoach: (state.spokenCoach !== false),
            testConfig: state.testConfig,
            testHistory: state.testHistory || [],
            certifiedLevels: state.certifiedLevels || {},
            activityLog: state.activityLog || {},
            dailyGoal: (state.dailyGoal === 15 || state.dailyGoal === 30 || state.dailyGoal === 60) ? state.dailyGoal : 0,
            graceDays: state.graceDays === true,
            focusMode: state.focusMode === true,
            readingComfort: state.readingComfort === true,
            echoCheck: state.echoCheck !== false,
            sfxMuted: !!state.sfxMuted,
            sfxVolume: (typeof state.sfxVolume === 'number') ? state.sfxVolume : 1,
            voiceVolume: (typeof state.voiceVolume === 'number') ? state.voiceVolume : 1
          });
          storageHealthState.lastAttempt = Date.now();
          try {
            localStorage.setItem(LS, serialized);
            storageHealthState.ok = true;
            storageHealthState.failures = 0;
            storageHealthState.lastError = '';
            storageHealthState.lastSuccess = storageHealthState.lastAttempt;
            storageHealthState.bytes = serialized.length;
            if (storageHealthState.warned) {
              storageHealthState.warned = false;
              if (document.body) document.body.classList.remove('storage-warning');
            }
          } catch (writeErr) {
            storageHealthState.ok = false;
            storageHealthState.failures += 1;
            storageHealthState.lastError = (writeErr && writeErr.name ? writeErr.name + ': ' : '') +
              (writeErr && writeErr.message ? writeErr.message : 'write failed');
            storageHealthState.bytes = serialized.length;
            reportStorageFailure();
          }
        } catch (e) {
          /* Serialization itself failing must also be visible, not silent. */
          storageHealthState.ok = false;
          storageHealthState.failures += 1;
          storageHealthState.lastError = (e && e.name ? e.name + ': ' : '') + (e && e.message ? e.message : 'serialization failed');
          reportStorageFailure();
        }
        return storageHealthState.ok;
      }

      /* ---------- Lesson Reset Controllers ---------- */
      function restartLesson(dayIdx) {
        var idx = (dayIdx !== undefined) ? dayIdx : state.day;
        var k = dk(idx);
        state.positions = state.positions || {};
        state.positions[k] = 0;
        Object.keys(state.practiceRatings).forEach(function (rk) {
          if (rk.indexOf(k + '|') === 0) delete state.practiceRatings[rk];
        });
        var st = dstate(idx);
        st.p = false;
        st.last = 0;
        state.done[k] = st;
        if (idx === state.day) {
          P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1 };
          resetDrillState();
          state.filterHesitated = false;
          if (autoPlay.active) stopAutoPlay();
        }
        save();
        Sound.click();
        toast(uiT('ux_LessonResetToStart'));
        renderSidebar();
        /* A restart is fresh content, so the player must open at the top. Without the
           flag, renderPlayer() sees the same lesson key and restores the scroll position
           the learner happened to be at — restarting a long lesson left them parked
           mid-page (see the player scroll contract in .agent/04). 06_player.js defines
           this helper later in the bundle, hence the runtime guard. */
        if (typeof requestScrollReset === 'function') requestScrollReset();
        renderPlayer();
      }

      function showConfirm(options, onConfirm) {
        var modal = $('confirmModal');
        if (!modal) {
          if (confirm(options.message || 'Are you sure?')) onConfirm();
          return;
        }
        $('confirmModalTitle').innerHTML = '';
        if (options.icon && typeof ICONS !== 'undefined') $('confirmModalTitle').appendChild(ICONS.el(options.icon, 'ic-sm'));
        $('confirmModalTitle').appendChild(document.createTextNode(options.title || 'Confirm'));
        $('confirmModalMessage').textContent = options.message || 'Are you sure?';
        var okBtn = $('confirmModalOkBtn');
        okBtn.innerHTML = '';
        if (options.okIcon && typeof ICONS !== 'undefined') okBtn.appendChild(ICONS.el(options.okIcon, 'ic-sm'));
        okBtn.appendChild(document.createTextNode(options.okText || 'Confirm'));
        okBtn.className = 'pill ' + (options.danger ? 'pill-amber' : 'nav-btn primary');
        okBtn.style.fontWeight = '700';

        function close(silent) {
          modal.classList.add('hidden');
          okBtn.onclick = null;
          $('confirmModalCancelBtn').onclick = null;
          $('confirmModalCloseBtn').onclick = null;
          modal.onclick = null;
          /* Confirming plays the action's own sound, so only a dismissal is voiced here. */
          if (!silent) Sfx.play('ui_close_panel');
        }

        okBtn.onclick = function () {
          close(true);
          if (onConfirm) onConfirm();
        };
        $('confirmModalCancelBtn').onclick = function () { close(); };
        $('confirmModalCloseBtn').onclick = function () { close(); };
        modal.onclick = function (e) {
          if (e.target === modal) close();
        };

        Sfx.play('ui_open_panel');
        modal.classList.remove('hidden');
      }

      function restartCurrentLessonConfirm() {
        var d = day();
        var title = d ? d.title : 'this lesson';
        showConfirm({
          title: uiT('ux_ResetLesson'),
          icon: 'reset',
          message: 'Restart "' + title + '" from Prompt 1?\n\nYour progress for this lesson will be rewound to the beginning.',
          okText: uiT('ux_ResetToPrompt1'),
          okIcon: 'reset',
          danger: true
        }, function () {
          restartLesson(state.day);
        });
      }

