      /* ---------- Backup & Sync Modal Controller ---------- */
      /* One source of truth for the backup payload. The copy box, the downloaded
         .json file and the restore box all have to speak the same shape, so a file
         saved on one device can always be pasted back on another and vice versa. */
      function buildBackupPayload() {
        return {
          version: 1,
          savedAt: new Date().toISOString(),
          state: {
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
            speechRate: state.speechRate,
            preferNativeVoice: !!state.preferNativeVoice,
            testHistory: state.testHistory || [],
            certifiedLevels: state.certifiedLevels || {},
            activityLog: state.activityLog || {},
            selectedVoices: state.selectedVoices || {},
            loopLesson: state.loopLesson,
            loopScope: state.loopScope === 'stage' ? 'stage' : 'lesson',
            autoPlaySec: state.autoPlaySec,
            thinkTime: THINK_TIME_LEVELS[state.thinkTime] ? state.thinkTime : 'standard',
            spokenCoach: state.spokenCoach,
            haptics: state.haptics,
            blockThinkFirst: state.blockThinkFirst,
            testConfig: state.testConfig || {},
            sfxMuted: state.sfxMuted,
            sfxVolume: state.sfxVolume,
            voiceVolume: state.voiceVolume,
            dailyGoal: (state.dailyGoal === 15 || state.dailyGoal === 30 || state.dailyGoal === 60) ? state.dailyGoal : 0,
            graceDays: state.graceDays === true,
            focusMode: state.focusMode === true,
            readingComfort: state.readingComfort === true,
            echoCheck: state.echoCheck !== false
          }
        };
      }

      function backupJson() {
        return JSON.stringify(buildBackupPayload(), null, 2);
      }

      /* ---------- Storage health (Settings ▸ Progress & Backup) ----------
         A save that silently fails loses progress. `save()` in 03_state.js records every write
         outcome; this block is the visible half: the last result, the serialized profile size,
         an optional browser quota estimate, and a retry that re-saves the live profile. */
      function formatBytes(n) {
        n = Number(n) || 0;
        if (n < 1024) return n + ' B';
        if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
        if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(2) + ' MB';
        return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
      }

      function renderStorageHealth() {
        var host = $('storageHealthRow');
        if (!host) return;
        var h = (typeof storageHealth === 'function') ? storageHealth() : null;
        if (!h) return;
        host.innerHTML = '';
        var wrap = el('div', 'storage-health ' + (h.ok ? 'ok' : 'bad'));
        var head = el('div', 'storage-health-head');
        var ico = el('span', 'storage-health-ico');
        ico.innerHTML = ICONS.svg(h.ok ? 'check' : 'warning');
        head.appendChild(ico);
        var label = h.ok
          ? (h.attempted
            ? (h.bytes ? uiT('st_savingBytes', { size: formatBytes(h.bytes) }) : uiT('st_saving'))
            : uiT('st_willSave'))
          : (uiT('st_saveFailed') + (h.lastError ? ' (' + h.lastError + ')' : ''));
        head.appendChild(el('span', 'storage-health-text', label));
        wrap.appendChild(head);

        var sub = h.ok
          ? uiT('st_okSub')
          : uiT('st_badSub');
        wrap.appendChild(el('div', 'storage-health-sub', sub));

        if (!h.ok) {
          var retry = el('button', 'pill pill-sm storage-retry', '');
          retry.type = 'button';
          retry.innerHTML = ICONS.svg('reset') + ' ' + uiT('st_retry');
          retry.addEventListener('click', function () {
            Sfx.play('ui_tap_primary');
            var ok = (typeof save === 'function') ? save() : false;
            renderStorageHealth();
            toast(ok ? uiT('st_retryOk') : uiT('st_retryFail'),
              ok ? 'check' : 'warning');
          });
          wrap.appendChild(retry);
        }

        var quota = el('div', 'storage-quota', '');
        quota.id = 'storageQuotaText';
        wrap.appendChild(quota);
        host.appendChild(wrap);

        /* navigator.storage.estimate() is optional and browser-managed; it reports the whole
           origin (the app cache included), so the line is labelled as such and simply omitted
           where the API is missing or the call fails. */
        try {
          if (navigator.storage && navigator.storage.estimate) {
            navigator.storage.estimate().then(function (est) {
              var target = $('storageQuotaText');
              if (!target || !est) return;
              var usage = formatBytes(est.usage || 0);
              var cap = est.quota ? formatBytes(est.quota) : '';
              target.textContent = cap
                ? uiT('st_quota', { used: usage, cap: cap })
                : uiT('st_quotaUsed', { used: usage });
            }).catch(function () { });
          }
        } catch (e) { }
      }

      /* A backup file is untrusted input: it may be hand-edited or sent by someone else, and its
         history rows are rendered in the reports and scorecard views. Coerce every field to the
         type those views expect, so a forged entry can neither inject markup nor crash a render
         (a non-string `modality`, for instance, used to throw on `.toUpperCase()`). */
      function sanitizeRestoredHistory(list) {
        var MODALITIES = ['spoken', 'block', 'written', 'match', 'mix'];
        var num = function (v) { var n = Number(v); return isFinite(n) ? Math.max(0, Math.min(n, 100000)) : 0; };
        var str = function (v, max) { return String(v == null ? '' : v).slice(0, max); };
        var out = [];
        list.slice(0, 200).forEach(function (h) {
          if (!h || typeof h !== 'object') return;
          var when = new Date(h.date);
          var breakdown = Array.isArray(h.conceptBreakdown) ? h.conceptBreakdown.slice(0, 60).map(function (c) {
            if (!c || typeof c !== 'object') return null;
            return {
              id: str(c.id, 40),
              name: str(c.name, 80),
              correct: num(c.correct),
              total: num(c.total),
              pct: num(c.pct)
            };
          }).filter(Boolean) : [];
          var missed = Array.isArray(h.missed) ? h.missed.slice(0, 200).map(function (m) {
            if (!m || typeof m !== 'object') return null;
            var rec = {
              en: str(m.en, 300),
              ans: str(m.ans, 300),
              trans: str(m.trans, 300),
              pron: str(m.pron, 300),
              userTyped: str(m.userTyped, 300),
              conceptName: str(m.conceptName, 80),
              sourceLesson: str(m.sourceLesson, 120)
            };
            /* The prompt's lesson coordinates are what makes the scorecard's "Polish Missed"
               exact — polishItemsFromTest() prefers them and only falls back to matching the
               answer text (ambiguous when a phrase recurs) when they are missing. Dropping
               them here made every restored backup degrade that button silently. */
            if (typeof m.dayIdx === 'number' && isFinite(m.dayIdx)) rec.dayIdx = Math.max(0, Math.floor(m.dayIdx));
            if (typeof m.promptIdx === 'number' && isFinite(m.promptIdx)) rec.promptIdx = Math.max(0, Math.floor(m.promptIdx));
            /* Combined re-study clears a missed prompt only when the gate test passes, marking
               that historical entry resolved. Keep the literal marker and its timestamp so a
               backup round-trip cannot re-open a prompt the learner already cleared; a legacy
               row carries neither field and must stay unresolved, so neither gets a default. */
            if (m.resolved === true) rec.resolved = true;
            if (typeof m.resolvedAt === 'number' && isFinite(m.resolvedAt) && m.resolvedAt > 0) rec.resolvedAt = Math.floor(m.resolvedAt);
            return rec;
          }).filter(Boolean) : [];
          out.push({
            id: str(h.id, 80),
            type: typeof h.type === 'string' ? h.type : '',
            lang: str(h.lang, 12),
            levelId: str(h.levelId, 40),
            stageModule: str(h.stageModule, 120),
            title: str(h.title, 120) || 'Lesson Test',
            scope: h.scope === 'full' ? 'full' : 'short',
            modality: MODALITIES.indexOf(h.modality) !== -1 ? h.modality : 'written',
            score: num(h.score),
            total: num(h.total),
            pct: num(h.pct),
            isPassed: !!h.isPassed,
            date: isNaN(when.getTime()) ? new Date().toISOString() : when.toISOString(),
            conceptBreakdown: breakdown,
            missed: missed
          });
        });
        return out;
      }

      function populateSyncData() {
        $('syncDataArea').value = backupJson();
        $('restoreDataArea').value = '';
      }

      /* ---------- Languages in this profile ----------
         The Settings list is derived on entry, never stored: a language belongs to the
         profile while it holds any saved fact, which is exactly the set `forgetLanguage()`
         removes. Removing one prunes its keys, its resume pointer, its voice choice and its
         saved test results, then re-derives `lastActive` — so the Home cards, the .json box
         and the downloaded file all lose it in the same tick. */
      function languageRowStats(langId) {
        var c = null;
        (COURSE.languages || []).forEach(function (l) { if (l.id === langId) c = l; });
        if (!c) return null;
        var done = 0, total = 0;
        (c.levels || []).forEach(function (lv) {
          (lv.days || []).forEach(function (d, di) {
            total++;
            var k = langId + '|' + lv.id + '|' + di;
            if (state.done && state.done[k] && state.done[k].p) done++;
          });
        });
        var polish = 0;
        Object.keys(state.hesitated || {}).forEach(function (k) {
          if (k.indexOf(langId + '|') === 0) polish += (state.hesitated[k] || []).length;
        });
        var tests = (state.testHistory || []).filter(function (h) { return h && h.lang === langId; }).length;
        return { course: c, done: done, total: total, polish: polish, tests: tests };
      }

      function renderLearningLanguages() {
        var host = $('learningLangsList');
        if (!host) return;
        host.innerHTML = '';
        var rows = [];
        (COURSE.languages || []).forEach(function (c) {
          if (!langTouched(c.id)) return;
          var st = languageRowStats(c.id);
          if (st) rows.push(st);
        });
        if (!rows.length) {
          host.appendChild(el('p', 'learning-langs-empty', uiT('st_noLangs')));
          return;
        }
        rows.forEach(function (st) {
          var row = el('div', 'learning-lang-row');
          var info = el('div', 'learning-lang-info');
          var shownName = langName(st.course.id);
          info.appendChild(el('div', 'learning-lang-name', st.course.flag + ' ' + shownName));
          var bits = [st.total ? uiT('st_lessonsDone', { done: st.done, total: st.total }) : uiT('st_noLessons')];
          if (st.polish) bits.push(uiT('st_toPolish', { n: st.polish }));
          if (st.tests) bits.push(uiT(st.tests === 1 ? 'st_testSaved' : 'st_testsSaved', { n: st.tests }));
          info.appendChild(el('div', 'learning-lang-meta', bits.join(' · ')));
          row.appendChild(info);

          var btn = el('button', 'learning-lang-remove');
          btn.type = 'button';
          btn.innerHTML = ICONS.svg('trash') + ' ' + uiT('st_remove');
          btn.title = uiT('st_removeTitle', { name: shownName });
          btn.setAttribute('aria-label', uiT('st_removeTitle', { name: shownName }));
          btn.addEventListener('click', function () {
            Sfx.play('ui_tap_primary');
            confirmRemoveLanguage(st);
          });
          row.appendChild(btn);
          host.appendChild(row);
        });
      }

      function confirmRemoveLanguage(st) {
        var name = langName(st.course.id);
        var kept = (COURSE.languages || []).filter(function (c) {
          return c.id !== st.course.id && langTouched(c.id);
        }).map(function (c) { return langName(c.id); });
        var keptLine = kept.length
          ? ('\n\n' + uiT(kept.length === 1 ? 'st_keptOne' : 'st_keptMany', { names: kept.join(', ') }))
          : '';
        showConfirm({
          title: uiT('st_removeQ', { name: name }),
          icon: 'trash',
          message: uiT('st_removeMsg', { name: name }) + keptLine + '\n\n' + uiT('st_removeWarn'),
          okText: uiT('st_removeName', { name: name }),
          okIcon: 'trash',
          danger: true
        }, function () { removeLanguageFromProfile(st.course.id, name); });
      }

      function removeLanguageFromProfile(langId, name) {
        var wasActive = (state.lang === langId);
        forgetLanguage(langId);
        if (wasActive) {
          /* The course is gone, so the app must not stay parked in it: drop the cursor, the
             selector and any half-built tray/board, then let the learner pick another card. */
          state.lang = null;
          state.level = null;
          state.day = 0;
          state.filterHesitated = false;
          P = { i: 0, s: 0 };
          resetDrillState();
          if (autoPlay && autoPlay.active) stopAutoPlay();
        }
        save();
        populateSyncData();
        renderLearningLanguages();
        Sound.bowl();
        toast(uiT('st_removed', { name: name }), 'trash');
        if (wasActive) {
          closeSettings();
          showLanding(1);
          return;
        }
        renderHeader();
        renderSidebar();
        /* Home draws one resume card per language, so a removed inactive course has to leave
           that screen now. Step 2 (the level grid) shows neither a card nor the chooser, and
           rebuilding it would bounce the learner back a step — its back link is the tell. */
        if (!$('viewLanding').classList.contains('hidden') && !$('viewLanding').querySelector('.back-link')) {
          showLanding(1);
        }
      }

      /* Save the same JSON as a real .json file, so progress can move between
         devices without copying anything out of the textarea. Same anchor-blob
         technique as downloadOfflineHtml(), blob revoked once the click is done. */
      function downloadProgressFile() {
        var blob = new Blob([backupJson()], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'TongueBlock-Progress.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        if (typeof Stats !== 'undefined' && Stats.track) Stats.track('download', 'progress_json');
        Sound.bowl();
        toast(uiT('bk_savedFile'), 'download');
      }

      /* Load a chosen .json file into the restore box rather than applying it on
         the spot: a wrong pick would otherwise wipe every bit of progress with no
         way back. The learner sees exactly what is about to be restored and presses
         the existing Restore button, so there is still only one restore path. */
      function loadProgressFile(file) {
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var text = String(reader.result || '');
          var parsed = null;
          try { parsed = JSON.parse(text); } catch (e) { }
          var s = parsed && (parsed.state || parsed);
          if (!s || typeof s !== 'object' || !(s.done || s.positions || s.lastActive || s.lang)) {
            alert(uiT('bk_notBackup'));
            return;
          }
          $('restoreDataArea').value = JSON.stringify(parsed, null, 2);
          toast(uiT('bk_loaded', { file: file.name }), 'upload');
        };
        reader.onerror = function () { alert(uiT('bk_readFail')); };
        reader.readAsText(file);
      }

      /* Kept as thin entry points so existing callers (and the old
         sidebar buttons) keep working — the Backup & Sync panel now
         lives inside the unified Settings hub. */
      function openSyncModal() {
        openSettings('backup');
      }

      function closeSyncModal() {
        closeSettings();
      }

      function applyRestore() {
        var text = $('restoreDataArea').value.trim();
        if (!text) {
          toast(uiT('bk_pasteFirst'), 'backup');
          return;
        }
        /* Parse and shape-check BEFORE touching the live profile: the alert below says the
           profile is unchanged, and that promise has to be true. The apply half used to sit in
           the same try as the render, so a render crash reported "nothing was changed" after
           the profile had already been replaced and saved. */
        var parsed, s;
        try {
          parsed = JSON.parse(text);
          s = (parsed && parsed.state) || parsed;
          if (!s || typeof s !== 'object' || Array.isArray(s)) { throw new Error('Invalid format'); }
        } catch (e) {
          alert(uiT('bk_notBackupNoChange') + '\n\n' + uiT('bk_chooseJson'));
          return;
        }
        // A backup exported before the word-block drill was renamed still carries "lego"
        // in `mode`, `polishMeta[*].modality` and `testHistory[*].modality`.
        migrateLegacyDrillNames(s);
        // A backup saved before the course-ID rename names English-taught courses by target alone.
        migrateCourseIds(s);
        /* A backup is a file: every map it carries is walked by the renderers and written by
           save(), so the same coercion the boot path runs applies here too (invariant 9). A
           wrong-typed map (a string `done`, a string `positions`) otherwise throws on the
           first write in strict mode, or makes save() throw silently and freeze persistence. */
        sanitizeProfileMaps(s);
        if (autoPlay.active) stopAutoPlay('restore');
        TTS.stop();
        if (s.done) state.done = s.done;
        if (s.hesitated) state.hesitated = s.hesitated;
        if (s.polishMeta) state.polishMeta = s.polishMeta;
        if (s.positions) state.positions = s.positions;
        state.journeyProgress = s.journeyProgress || {};
        state.practiceRatings = s.practiceRatings || {};
        leaveJourney();
        if (s.lastActive) state.lastActive = s.lastActive;
        if (s.lastActiveByLang) state.lastActiveByLang = s.lastActiveByLang;
        // A backup may carry only the older single pointer; adopt it so the restored
        // profile still shows a resume card.
        adoptLastActive(state.lastActive);
        if (s.lang) state.lang = s.lang;
        if (s.nativeLang) state.nativeLang = s.nativeLang;
        else if (s.lang && typeof sourceLang === 'function') state.nativeLang = sourceLang(s.lang);
        if (s.level) state.level = s.level;
        if (typeof s.day === 'number') state.day = s.day;
        if (s.mode) state.mode = s.mode;
        if (typeof s.speechRate === 'number') state.speechRate = s.speechRate;
        if (typeof s.preferNativeVoice === 'boolean') state.preferNativeVoice = s.preferNativeVoice;
        if (Array.isArray(s.testHistory)) state.testHistory = sanitizeRestoredHistory(s.testHistory);
        if (s.certifiedLevels) state.certifiedLevels = s.certifiedLevels;
        if (s.activityLog && typeof s.activityLog === 'object') state.activityLog = s.activityLog;
        if (s.dailyGoal === 15 || s.dailyGoal === 30 || s.dailyGoal === 60) state.dailyGoal = s.dailyGoal;
        if (typeof s.graceDays === 'boolean') state.graceDays = s.graceDays;
        if (typeof s.focusMode === 'boolean') state.focusMode = s.focusMode;
        if (typeof s.readingComfort === 'boolean') state.readingComfort = s.readingComfort;
        if (typeof s.echoCheck === 'boolean') state.echoCheck = s.echoCheck;
        if (typeof applyDisplayPreferences === 'function') applyDisplayPreferences();
        if (s.selectedVoices && typeof s.selectedVoices === 'object') state.selectedVoices = s.selectedVoices;
        if (typeof s.loopLesson === 'boolean') state.loopLesson = s.loopLesson;
        if (s.loopScope === 'lesson' || s.loopScope === 'stage') state.loopScope = s.loopScope;
        if (typeof s.autoPlaySec === 'number') {
          state.autoPlaySec = s.autoPlaySec;
          autoPlay.sec = s.autoPlaySec;   // the live Hands-Free cadence, as load() does
        }
        if (THINK_TIME_LEVELS[s.thinkTime]) state.thinkTime = s.thinkTime;
        if (typeof s.spokenCoach === 'boolean') state.spokenCoach = s.spokenCoach;
        if (typeof s.haptics === 'boolean') state.haptics = s.haptics;
        if (typeof s.blockThinkFirst === 'boolean') state.blockThinkFirst = s.blockThinkFirst;
        if (s.testConfig && typeof s.testConfig === 'object') state.testConfig = s.testConfig;
        if (typeof s.sfxMuted === 'boolean') {
          state.sfxMuted = s.sfxMuted;
          /* Sound keeps its own `enabled` flag (and paints #soundBtn); `restore` adopts the
             preference without a write, since save() runs below once P is restored. */
          Sound.restore(state.sfxMuted);
        }
        /* Volumes are 0...1 everywhere else (load() clamps them too); a forged backup could
           otherwise put the Sfx master gain or the voice at an arbitrary value. */
        if (typeof s.sfxVolume === 'number') state.sfxVolume = Math.max(0, Math.min(1, s.sfxVolume));
        if (typeof s.voiceVolume === 'number') state.voiceVolume = Math.max(0, Math.min(1, s.voiceVolume));
        /* A stale or forged cursor must land inside the restored course, exactly as the boot
           path clamps the saved day. Without this, a backup naming a removed level leaves the
           app with no lesson at all, and an out-of-range day silently opens none. */
        if (state.lang && !course()) state.lang = null;
        if (!state.level || !level()) { state.level = null; state.day = 0; }
        if (level()) {
          var dayCount = level().days.length;
          if (typeof state.day !== 'number' || !isFinite(state.day) || state.day < 0 || state.day >= dayCount) state.day = 0;
          else state.day = Math.floor(state.day);
        }
        // The restored cursor must reach `P` before this write: save() records
        // positions[dk()] = P.i, so persisting first would overwrite the position just
        // restored with the stale cursor from before the restore (invariant 14).
        var rIdx = 0;
        var rd = day();
        var rMax = (rd && rd.prompts) ? Math.max(0, rd.prompts.length - 1) : 0;
        var rSaved = state.positions && state.positions[dk()];
        if (typeof rSaved === 'number' && isFinite(rSaved)) {
          rIdx = Math.max(0, Math.min(Math.floor(rSaved), rMax));
        }
        P = { i: rIdx, s: 0 };
        resetDrillState();   // the replaced profile's tray/board must not bleed in, as in reset-all
        save();
        closeSyncModal();
        Sound.bowl();
        toast(uiT('bk_restored'), 'check');
        /* The profile is restored and persisted at this point, so a render failure must never
           be reported as "not a backup". Fall back to the Home chooser, where a lesson can be
           picked again, and keep the console error for diagnosis. */
        try {
          if (state.lang && level() && day()) showApp();
          else showLanding(1);
        } catch (renderErr) {
          try { console.error('Restore rendered with an error:', renderErr); } catch (e) { }
          showLanding(1);
        }
      }

      /* ---------- Toast Notification ---------- */
      var toastTimer = null;
      /* msg is plain text; icon optionally names a brand icon rendered before it. */
      function toast(msg, icon) {
        var t = $('toast');
        t.innerHTML = '';
        if (icon && typeof ICONS !== 'undefined') t.appendChild(ICONS.el(icon, 'ic-sm'));
        t.appendChild(document.createTextNode(msg));
        t.classList.remove('hidden');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2200);
      }

      /* ---------- Theme ----------
         Four themes share one token contract: Light (default), Dark, OLED Pure Black and
         Warm Paper / Sepia. The palette lives in 01_theme.css; the same four-value
         whitelist is repeated in the pre-paint bootstrap in template.html, so an unknown
         or retired value can never leave the app with no theme variables. `theme-color`
         (read by mobile browsers for the status bar) is kept in step here. */
      var THEME_COLORS = { light: '#FBFBFA', dark: '#0B0F19', oled: '#000000', sepia: '#FDFBF7' };
      function normaliseTheme(t) {
        return THEME_COLORS[t] ? t : null;
      }
      function applyTheme(t) {
        t = normaliseTheme(t);
        if (!t) {
          try { t = normaliseTheme(localStorage.getItem(THEME_LS)); } catch (e) { }
        }
        if (!t) {
          t = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
        }
        document.documentElement.setAttribute('data-theme', t);
        // Reflect the active mode on every Settings ▸ Appearance choice
        [['themeChoiceLight', 'light'], ['themeChoiceDark', 'dark'],
         ['themeChoiceOled', 'oled'], ['themeChoiceSepia', 'sepia']].forEach(function (pair) {
          var b = $(pair[0]);
          if (!b) return;
          var on = (t === pair[1]);
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        // Sync iOS / Android status-bar colour with the active theme
        var mc = document.querySelector('meta[name="theme-color"]');
        if (mc) mc.setAttribute('content', THEME_COLORS[t] || THEME_COLORS.light);
        try { localStorage.setItem(THEME_LS, t); } catch (e) { }
      }
      if ($('themeChoiceLight')) $('themeChoiceLight').addEventListener('click', function () { Sfx.play('ui_tap_primary'); applyTheme('light'); });
      if ($('themeChoiceDark')) $('themeChoiceDark').addEventListener('click', function () { Sfx.play('ui_tap_primary'); applyTheme('dark'); });
      if ($('themeChoiceOled')) $('themeChoiceOled').addEventListener('click', function () { Sfx.play('ui_tap_primary'); applyTheme('oled'); });
      if ($('themeChoiceSepia')) $('themeChoiceSepia').addEventListener('click', function () { Sfx.play('ui_tap_primary'); applyTheme('sepia'); });
      if ($('soundBtn')) $('soundBtn').addEventListener('click', function () { Sound.toggle(); });
      $('homeBtn').addEventListener('click', function () { Sfx.play('ui_tap_secondary'); stopAutoPlay(); showLanding(1); });
      function clearAllBrowserProgress() {
        try {
          localStorage.removeItem(LS);
          localStorage.removeItem('langdaily.v2');
        } catch (e) { }
        state.lang = null;
        state.level = null;
        state.day = 0;
        state.done = {};
        state.journeyProgress = {};
        state.practiceRatings = {};
        leaveJourney();
        state.hesitated = {};
        state.polishMeta = {};
        state.positions = {};
        state.lastActive = null;
        state.lastActiveByLang = {};
        state.testHistory = [];
        state.certifiedLevels = {};
        /* The daily-activity log is progress too: it feeds Reports' 30-day heatmap and the
           activity dates. It was the one progress map a full reset did not clear, and because
           the reset only removes the storage key (the next save() rewrites the in-memory
           profile), the old history came straight back and the heatmap survived a "fresh"
           start. Preferences (voices, volumes, mode, pace) are deliberately kept. */
        state.activityLog = {};
        state.filterHesitated = false;
        P = { i: 0, s: 0 };
        resetDrillState();
        if (autoPlay && autoPlay.active) stopAutoPlay();
        Sound.bowl();
        toast(uiT('bk_cleared'), 'broom');
        showLanding(1);
      }

      $('resetBtn').addEventListener('click', function () {
        showConfirm({
          title: uiT('bk_resetQ'),
          icon: 'warning',
          message: uiT('bk_resetMsg') + '\n\n' + uiT('bk_cannotUndo'),
          okText: uiT('bk_resetOk'),
          danger: true
        }, function () {
          clearAllBrowserProgress();
        });
      });
      if ($('reportsBtn')) $('reportsBtn').addEventListener('click', function () { openReportsModal(); });

      /* ---------- Offline HTML Download Controller ---------- */
      /* A single-language artifact IS the page, and lives one directory below the
         multi-language root (`Webpage/standalone/TongueBlock_X.html`), so one fixed relative
         path cannot serve both builds: from the root page the artifacts are
         `TongueBlock.html` + `standalone/<lang>.html`, while inside a standalone copy the
         full edition is `../TongueBlock.html` and every standalone is a sibling. Detected
         from the embedded course roster — exactly what build.py filters for the standalone
         targets — never from a hardcoded filename list. */
      function isSingleLanguageBuild() {
        return !!(COURSE && COURSE.languages && COURSE.languages.length === 1);
      }

      /* Stats key for a downloaded file: the course id carried by its generated button, or
         'full' for the complete edition. It replaced a chain of filename substring tests that
         had to list every course by hand — and that would have counted an
         `Azerbaijani_to_Estonian` download as Estonian, since it tested `Estonian` first. */
      function downloadCourseKey(filename) {
        var btns = document.querySelectorAll('#downloadModal [data-dl-file]');
        for (var i = 0; i < btns.length; i++) {
          if (btns[i].getAttribute('data-dl-file') === filename) return btns[i].getAttribute('data-course') || 'full';
        }
        return 'full';
      }

      function offlineDownloadUrl(filename) {
        var isFull = (filename === 'TongueBlock.html');
        if (isSingleLanguageBuild()) return isFull ? '../' + filename : filename;
        return isFull ? filename : 'standalone/' + filename;
      }

      /* The modal markup is authored for the complete edition. In a single-language copy the
         other courses are not bundled, so their buttons would only fail; and the Complete
         Edition blurb must not promise a reachable file. Keep template.html static and adapt
         the copy and the cards here. */
      function adaptDownloadModalForBuild() {
        if (!isSingleLanguageBuild()) return;
        var ownId = (COURSE.languages[0] && COURSE.languages[0].id) || '';
        /* The course's plain name comes from its generated card ("Azerbaijani → English"); the
           standalone file token (`Azerbaijani_to_English`) is a file name, never copy. */
        var ownBtn = document.querySelector('#downloadModal [data-course="' + ownId + '"]');
        var own = (ownBtn && ownBtn.getAttribute('data-course-label')) || (COURSE.languages[0] && COURSE.languages[0].name) || '';
        /* Every course card is generated by build.py with its course id on the button. */
        Array.prototype.forEach.call(document.querySelectorAll('#downloadModal [data-dl-file]'), function (btn) {
          var card = btn.closest ? btn.closest('.download-card') : null;
          if (card) card.style.display = (btn.getAttribute('data-course') === ownId) ? '' : 'none';
        });
        var fullBtn = $('dlFullBtn');
        var fullCard = fullBtn && fullBtn.closest ? fullBtn.closest('.download-card') : null;
        if (fullCard) {
          var meta = fullCard.querySelector('.download-card-meta');
          /* Re-keyed, not just rewritten, so applyUiLocale() keeps this build's wording. */
          if (meta) { meta.setAttribute('data-i18n', 'dl_singleMeta'); meta.textContent = uiT('dl_singleMeta'); }
          var desc = fullCard.querySelector('.download-card-desc');
          if (desc) {
            desc.removeAttribute('data-i18n');
            desc.textContent = uiT('dl_singleDesc', { course: own });
          }
        }
      }

      function openDownloadModal() {
        var m = $('downloadModal');
        if (!m) return;
        adaptDownloadModalForBuild();
        Sfx.play('ui_open_panel');
        m.classList.remove('hidden');
      }

      function closeDownloadModal() {
        var m = $('downloadModal');
        if (m && !m.classList.contains('hidden')) { Sfx.play('ui_close_panel'); m.classList.add('hidden'); }
      }

      function downloadOfflineHtml(filename) {
        var relativeUrl = offlineDownloadUrl(filename);
        /* Acknowledge the tap now, not when the fetch resolves: the network round trip can
           take seconds and fails outright offline, so a silent button reads as dead (AGENTS
           §2.14). The completion chime below is a different moment, not a double-tap. */
        Sfx.play('ui_tap_primary');
        toast(uiT('dl_preparing', { file: filename }), 'hourglass');
        fetch(relativeUrl)
          .then(function (res) {
            if (!res.ok) throw new Error('Status ' + res.status);
            return res.blob();
          })
          .then(function (blob) {
            var blobUrl = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = blobUrl;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 1500);
            if (typeof Stats !== 'undefined' && Stats.track) {
              var dlKey = downloadCourseKey(filename);
              Stats.track('download', dlKey);
            }
            Sound.bowl();
            toast(uiT('dl_done', { file: filename }), 'download');
          })
          .catch(function () {
            /* Fallback: never hand the running document back under a name it does not deserve.
               In the complete edition the loaded DOM REALLY is the complete edition, so that
               export is honest. In a single-language copy the same export produced a file
               labelled "Complete Edition" that held one language — the old fixed paths led
               straight here. Say what happened instead. */
            if (filename === 'TongueBlock.html') {
              if (isSingleLanguageBuild()) {
                Sfx.play('ui_tap_disabled');
                toast(uiT('dl_singleOnly'), 'info');
                return;
              }
              var content = originalPage;
              var blob = new Blob([content], { type: 'text/html;charset=utf-8' });
              var blobUrl = URL.createObjectURL(blob);
              var a = document.createElement('a');
              a.href = blobUrl;
              a.download = filename;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 1500);
              if (typeof Stats !== 'undefined' && Stats.track) Stats.track('download', 'full');
              Sound.bowl();
              toast(uiT('dl_exported', { file: filename }), 'download');
            } else {
              // A complete download can generate a single course even when its
              // sibling files are unavailable. Use the clean pre-boot document.
              var id = downloadCourseKey(filename);
              var selected = COURSE.languages.find(function (item) { return item.id === id; });
              if (!selected) return;
              var result = originalPage;
              if (!isSingleLanguageBuild()) {
                var payload = JSON.stringify({version: COURSE.version, built: COURSE.built, privatePreview: PRIVATE_INTEGRATION, languages: [selected]})
                  .replace(/</g, '\\u003c');
                var start = result.indexOf('var embedded = ');
                var end = result.indexOf(';\n      if (typeof embedded', start);
                if (start < 0 || end < 0) return;
                result = result.slice(0, start) + 'var embedded = ' + payload + result.slice(end);
                result = result.replace(/<title>[^<]*<\/title>/, function () {
                  return '<title>' + selected.title.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</title>';
                });
              }
              var fileUrl = URL.createObjectURL(new Blob([result], {type:'text/html;charset=utf-8'}));
              var link = document.createElement('a');
              link.href = fileUrl;
              link.download = filename;
              document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(function () { URL.revokeObjectURL(fileUrl); }, 1500);
              toast(uiT('dl_exported', { file: filename }), 'download');
            }
          });
      }

      if ($('footerDownloadBtn')) $('footerDownloadBtn').addEventListener('click', openDownloadModal);
      /* Same entry point as the footer's Download pill — the About tab is where a phone learner
         finds it, since the footer band is hidden on small screens and in the installed app. */
      if ($('aboutDownloadBtn')) $('aboutDownloadBtn').addEventListener('click', openDownloadModal);
      if ($('settingsDownloadBtn')) $('settingsDownloadBtn').addEventListener('click', function () { openDownloadModal(); });
      if ($('downloadCloseBtn')) $('downloadCloseBtn').addEventListener('click', closeDownloadModal);
      var dlModal = $('downloadModal');
      if (dlModal) dlModal.addEventListener('click', function (e) { if (e.target === this) closeDownloadModal(); });
      /* The filename IS the download name; the URL is resolved for the build layout inside
         downloadOfflineHtml(), so a standalone copy asks for a sibling/`../` target. */
      if ($('dlFullBtn')) $('dlFullBtn').addEventListener('click', function () { downloadOfflineHtml('TongueBlock.html'); });
      Array.prototype.forEach.call(document.querySelectorAll('#downloadModal [data-dl-file]'), function (btn) {
        btn.addEventListener('click', function () { downloadOfflineHtml(btn.getAttribute('data-dl-file')); });
      });

      /* ---------- Header ---------- */
      function renderHeader() {
        if (typeof applyUiLocale === 'function') applyUiLocale();
        var c = course();
        var lv = level();
        $('headTitle').textContent = c ? c.title : 'TongueBlock';
        // The brand line belongs to the home screen. Inside a lesson the level is the
        // context that matters, and the tagline only eats the space the level needs.
        var onLanding = !$('viewLanding').classList.contains('hidden');
        $('headSub').textContent = onLanding
          ? uiT('brandSub')
          : (lv ? lv.name : '');
        $('headMicro').textContent = c ? c.micro : uiT('microTagline');
        applyTheme(document.documentElement.getAttribute('data-theme'));
      }

      /* ---------- Landing View ---------- */

      /* The saved position for one language, resolved against COURSE so the caller gets
         a ready-to-render target — or null when that language has nothing to resume.
         Every language keeps its own pointer (see `setLastActive` in 03_state.js), which
         is what lets a multi-language learner see one card per course. */
      function resumeTargetForLang(langId) {
        var rec = (state.lastActiveByLang || {})[langId];
        if (!rec || rec.level === null || typeof rec.day !== 'number') return null;
        var c = null;
        for (var i = 0; i < COURSE.languages.length; i++) {
          if (COURSE.languages[i].id === langId) { c = COURSE.languages[i]; break; }
        }
        if (!c) return null;
        var lv = null;
        for (var j = 0; j < (c.levels || []).length; j++) {
          if (c.levels[j].id === rec.level) { lv = c.levels[j]; break; }
        }
        if (!lv) return null;
        var d = lv.days[rec.day];
        if (!d || !d.prompts || !d.prompts.length) return null;
        var key = langId + '|' + rec.level + '|' + rec.day;
        var pos = (state.positions && typeof state.positions[key] === 'number')
          ? state.positions[key]
          : (typeof rec.prompt === 'number' ? rec.prompt : 0);
        /* Finishing a lesson rewinds its cursor to prompt 1 for review, so a finished lesson
           whose cursor is back at the start is not "where the learner is": point the card at the
           next lesson of the level instead (a stage Introduction included — it is read, not
           drilled). Before v2026.11.2001 Home offered the lesson just finished, at 0%. */
        var doneRec = state.done && state.done[key];
        if (doneRec && doneRec.p && pos === 0 && rec.day + 1 < lv.days.length) {
          var nd = lv.days[rec.day + 1];
          return {
            lang: langId,
            level: rec.level,
            day: rec.day + 1,
            pos: 0,
            c: c,
            lv: lv,
            d: nd,
            time: rec.time,
            upNext: true
          };
        }
        return {
          lang: langId,
          level: rec.level,
          day: rec.day,
          pos: Math.min(pos, d.prompts.length - 1),
          c: c,
          lv: lv,
          d: d,
          time: rec.time
        };
      }

      /* One resume card per language. The body is the same markup the
         single-language version rendered; only the container and the per-card
         aria-label differ, so several languages can sit side by side. */
      function renderResumeCard(target) {
        var rc = target.c;
        var rlv = target.lv;
        var rd = target.d;
        var rPos = target.pos;
        var promptTotal = rd.prompts.length;
        var pctDone = promptTotal > 0 ? Math.round((rPos / promptTotal) * 100) : 0;

        function formatTimeAgo(ts) {
          if (!ts) return uiT('rs_autoSaved');
          var sec = Math.floor((Date.now() - ts) / 1000);
          if (sec < 60) return uiT('rs_justNow');
          var min = Math.floor(sec / 60);
          if (min < 60) return uiT('rs_minAgo', { n: min });
          var hr = Math.floor(min / 60);
          if (hr < 24) return uiT('rs_hrAgo', { n: hr });
          return uiT('rs_dayAgo', { n: Math.floor(hr / 24) });
        }

        var resumeCard = el('div', 'card resume-card');
        resumeCard.setAttribute('role', 'region');
        resumeCard.setAttribute('aria-label', uiT('rs_resumeName', { name: langName(rc.id) }));

        var resumeHead = el('div', 'resume-head');
        var rBadge = el('span', 'resume-badge');
        rBadge.innerHTML = ICONS.svg('play') + ' ' + (target.upNext ? uiT('rs_upNext') : uiT('continueLearning'));
        resumeHead.appendChild(rBadge);
        resumeHead.appendChild(el('span', 'resume-time', formatTimeAgo(target.time)));
        resumeCard.appendChild(resumeHead);

        resumeCard.appendChild(el('div', 'resume-title', rc.flag + ' ' + langName(rc.id) + ' · ' + rlv.name));
        resumeCard.appendChild(el('div', 'resume-lesson', rd.title || uiT('rs_lesson')));

        if (target.upNext) {
          resumeCard.appendChild(el('div', 'resume-meta', promptTotal > 0
            ? uiT('rs_prevDonePrompts', { n: promptTotal })
            : uiT('rs_prevDoneReading')));
        } else if (promptTotal > 0) {
          resumeCard.appendChild(el('div', 'resume-meta', uiT('plResumeMeta', { i: rPos + 1, n: promptTotal, p: pctDone })));

          var rPbar = el('div', 'resume-pbar');
          var rPbarFill = el('div', 'resume-pbar-fill');
          rPbarFill.style.width = pctDone + '%';
          rPbar.appendChild(rPbarFill);
          resumeCard.appendChild(rPbar);
        }

        var rActs = el('div', 'resume-actions');
        var resumeBtn = el('button', 'nav-btn primary');
        resumeBtn.type = 'button';
        resumeBtn.innerHTML = ICONS.svg('play') + ' ' + uiT(target.upNext ? (promptTotal > 0 ? 'rs_startNext' : 'rs_readIntro') : 'rs_continueLesson');
        resumeBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_primary');
          state.lang = target.lang;
          state.level = target.level;
          state.day = target.day;
          P = { i: rPos, s: 0, reviewing: false, streak: 0 };
          resetDrillState();
          save();
          showApp();
        });
        rActs.appendChild(resumeBtn);

        /* One-tap Hands-Free (Engaging-Learning-Journey §2.0.1): the learner who opens the app
           to cook or walk gets the lesson playing in a single tap instead of four (open →
           Hands-Free → Loop). It resumes at the saved prompt, switches the loop on (keeping a
           chosen Stage Radio scope) and starts inside this same tap, which is also what lets
           iOS unlock audio playback. Match is a board, not a per-prompt step, so it plays in
           Spoken mode. */
        if (promptTotal > 0) {
          var hfBtn = el('button', 'nav-btn resume-handsfree-btn');
          hfBtn.type = 'button';
          hfBtn.innerHTML = ICONS.svg('handsfree') + ' ' + uiT('rs_hfLoop');
          hfBtn.title = uiT('rs_hfTitle');
          hfBtn.setAttribute('aria-label', uiT('rs_hfAria', { lesson: rd.title || uiT('rs_thisLesson') }));
          hfBtn.addEventListener('click', function (e) {
            e.stopPropagation();
            Sfx.play('ui_toggle_on');
            state.lang = target.lang;
            state.level = target.level;
            state.day = target.day;
            if (state.mode === 'match' || state.mode === 'written') state.mode = 'spoken';
            state.filterHesitated = false;
            if (!state.loopLesson) { state.loopLesson = true; state.loopScope = 'lesson'; }
            P = { i: Math.min(rPos, promptTotal - 1), s: 0, reviewing: false, streak: 0 };
            resetDrillState();
            save();
            showApp();
            if (typeof startAutoPlay === 'function') startAutoPlay();
          });
          rActs.appendChild(hfBtn);
        }

        /* "Start Over" restarts a lesson in progress; the up-next lesson has not been started. */
        if (target.upNext) {
          resumeCard.appendChild(rActs);
          return resumeCard;
        }
        var restartBtn = el('button', 'nav-btn');
        restartBtn.type = 'button';
        restartBtn.innerHTML = ICONS.svg('reset') + ' ' + uiT('rs_startOver');
        restartBtn.title = uiT('rs_restartTitle');
        restartBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          /* Restarting clears this lesson's completion tick, so ask first — the same
             confirmation the landing page uses for its whole-course reset. */
          showConfirm({
            title: uiT('rs_restartQ'),
            icon: 'reset',
            message: uiT('rs_restartMsg', { lesson: (target.d && target.d.title) || uiT('rs_thisLesson') }) + '\n\n' + uiT('rs_restartKept'),
            okText: uiT('rs_restartOk')
          }, function () {
            state.lang = target.lang;
            state.level = target.level;
            state.day = target.day;
            restartLesson(target.day);
            resetDrillState();
            P = { i: 0, s: 0, reviewing: false, streak: 0 };
            save();
            showApp();
          });
        });
        rActs.appendChild(restartBtn);

        resumeCard.appendChild(rActs);
        return resumeCard;
      }
      /* ---------- Settings ▸ About: local diagnostics ----------
         "Measure before optimising": every device can report its own boot cost, the size of
         the embedded course and the profile, and the last storage result. Nothing is uploaded
         and no performance claim is made from it — it exists so a real low-end phone can be
         measured instead of estimated. */
      function renderDiagnostics() {
        var host = $('aboutDiagnostics');
        if (!host) return;
        host.innerHTML = '';
        var perf = (window.TB && window.TB.perf) ? window.TB.perf() : null;
        var h = (typeof storageHealth === 'function') ? storageHealth() : null;
        var rows = [];
        rows.push(['Version', (typeof APP_VERSION !== 'undefined') ? APP_VERSION : '']);
        if (perf) {
          rows.push(['Home screen reached', perf.bootMs + ' ms after page start']);
          if (perf.domContentLoadedMs) rows.push(['DOM ready', perf.domContentLoadedMs + ' ms']);
          if (perf.loadMs) rows.push(['Page load complete', perf.loadMs + ' ms']);
          if (perf.transferKb) rows.push(['Network transfer', perf.transferKb + ' KB']);
          rows.push(['Course data', perf.languages + ' languages · ' + perf.levels + ' levels · ' + perf.lessons + ' lessons']);
          rows.push(['Device', (perf.hardwareConcurrency ? perf.hardwareConcurrency + ' logical cores' : 'cores not exposed') +
            (perf.deviceMemory ? ' · ~' + perf.deviceMemory + ' GB memory' : '') +
            (perf.protocol === 'file:' ? ' · opened from file' : '')]);
        }
        if (h) {
          rows.push(['Profile', h.attempted
            ? (formatBytes(h.bytes) + (h.ok ? ' · last save succeeded' : ' · last save FAILED'))
            : '0 B · no changes saved yet']);
        }
        /* Audio & hands-free health. Screen-off hands-free is the flow that cannot be
           observed on the phone where it fails, so these rows are the observation: the
           keep-alive carrier's playback state, the current voice route and any suspension
           gaps the hands-free heartbeat recorded. The Copy button carries the full event
           ring, not just these summaries. */
        var ah = (window.TB && window.TB.audioHealth) ? window.TB.audioHealth() : null;
        if (ah) {
          var ttsH = ah.tts || {};
          var car = ttsH.carrier || {};
          var hf = ah.handsFree || {};
          rows.push(['Hands-free', hf.active
            ? ('running · ' + hf.phase + ' · prompt ' + (typeof hf.promptIdx === 'number' ? (hf.promptIdx + 1) : '?') + (hf.loop ? ' · loop' : ''))
            : 'idle']);
          rows.push(['Voice route', ttsH.route === 'device'
            ? ('on-device' + (ttsH.networkTrouble ? ' (network fallback)' : ''))
            : (ttsH.route === 'neural' ? 'online neural' : 'not used yet')]);
          rows.push(['Audio session', (ttsH.audioSession || 'unknown') + ' · ' + (ah.online === false ? 'offline' : 'online')]);
          var carText = !car.armed ? 'off' : (!car.exists ? 'missing' : ((car.paused ? 'PAUSED' : 'playing') + (car.readyState != null ? ' · readyState ' + car.readyState : '')));
          if (car.rearmAttempts) carText += ' · ' + car.rearmAttempts + ' re-arms';
          rows.push(['Keep-alive carrier', carText]);
          var alog = (window.TB && window.TB.audioLog) ? window.TB.audioLog() : [];
          var gaps = [];
          for (var gi = 0; gi < alog.length; gi++) {
            if (alog[gi] && alog[gi].e === 'hf-suspend-gap') gaps.push(alog[gi]);
          }
          var lastGap = gaps.length ? Math.round(((gaps[gaps.length - 1].d || {}).gapMs || 0) / 1000) : 0;
          rows.push(['Suspension gaps', gaps.length ? (gaps.length + ' recorded · last ' + lastGap + ' s') : 'none recorded']);
        }

        /* Labels are localised on screen only; the copied report below stays English, because
           it is read by the developer, not by the learner. */
        var DIAG_LABELS = {
          'Version': 'dg_version', 'Home screen reached': 'dg_home', 'DOM ready': 'dg_dom',
          'Page load complete': 'dg_load', 'Network transfer': 'dg_transfer', 'Course data': 'dg_course',
          'Device': 'dg_device', 'Profile': 'dg_profile', 'Hands-free': 'dg_handsFree',
          'Voice route': 'dg_voiceRoute', 'Audio session': 'dg_audioSession',
          'Keep-alive carrier': 'dg_carrier', 'Suspension gaps': 'dg_gaps'
        };
        var list = el('div', 'diag-list');
        rows.forEach(function (pair) {
          var row = el('div', 'diag-row');
          row.appendChild(el('span', 'diag-key', DIAG_LABELS[pair[0]] ? uiT(DIAG_LABELS[pair[0]]) : pair[0]));
          row.appendChild(el('span', 'diag-val', String(pair[1] == null ? '—' : pair[1])));
          list.appendChild(row);
        });
        host.appendChild(list);

        var actions = el('div', 'diag-actions');
        var copy = el('button', 'pill pill-sm');
        copy.type = 'button';
        copy.innerHTML = ICONS.svg('copy') + ' ' + uiT('dg_copy');
        copy.title = uiT('dg_copyTitle');
        copy.addEventListener('click', function () {
          Sfx.play('ui_tap_primary');
          var text = 'TongueBlock diagnostics\n' + rows.map(function (p) { return p[0] + ': ' + p[1]; }).join('\n');
          /* The audio/hands-free event ring is the diagnostic half that a screenshot cannot
             show: carrier re-arms, voice-route changes, visibility transitions and suspension
             gaps. Bounded (160 rows) by the audio module itself. */
          var alogText = (window.TB && window.TB.audioLogText) ? window.TB.audioLogText() : '';
          if (alogText) text += '\n\nAudio / hands-free log (oldest first)\n' + alogText;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(text).then(function () { toast(uiT('dg_copied'), 'check'); })
                .catch(function () { toast(uiT('dg_copyFail'), 'warning'); });
            } else {
              toast(uiT('dg_noClipboard'), 'warning');
            }
          } catch (e) { toast(uiT('dg_copyFail'), 'warning'); }
        });
        actions.appendChild(copy);
        host.appendChild(actions);
        host.appendChild(el('div', 'diag-note', uiT('dg_note')));
      }

      /* ---------- Home momentum strip (streak · today · daily goal) ----------
         The data already existed (activityLog, Reports' streak); this surfaces it where the
         learner actually lands, without turning practice into a debt. Everything is derived
         through activitySummary() so the strip, Settings and Reports show one number. */
      function renderMomentumStrip() {
        if (typeof activitySummary !== 'function' || typeof el !== 'function') return null;
        var a = activitySummary();
        /* A brand-new profile has no momentum to show yet — don't greet a first-time learner
           with three empty counters. It appears from the first completed prompt (or an active
           daily goal) onward. */
        if (!a.activeDays && !a.goal) return null;

        var wrap = el('div', 'momentum-strip');
        wrap.setAttribute('role', 'group');
        wrap.setAttribute('aria-label', uiT('mo_aria'));

        var streakBtn = el('button', 'momentum-item momentum-streak');
        streakBtn.type = 'button';
        streakBtn.title = uiT('mo_streakTitle');
        var sIco = el('span', 'momentum-ico');
        sIco.innerHTML = ICONS.svg('fire');
        streakBtn.appendChild(sIco);
        var sBody = el('span', 'momentum-body');
        sBody.appendChild(el('strong', 'momentum-val', a.streak > 0 ? uiT('mo_streakN', { n: a.streak }) : uiT('mo_startStreak')));
        sBody.appendChild(el('span', 'momentum-lbl', a.streak > 0
          ? (a.graceDays ? uiT('mo_graceLbl') : uiT('mo_consecutive'))
          : uiT('mo_oneStarts')));
        streakBtn.appendChild(sBody);
        streakBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_nav');
          if (typeof openReportsModal === 'function') openReportsModal();
        });
        wrap.appendChild(streakBtn);

        var todayItem = el('div', 'momentum-item');
        var tIco = el('span', 'momentum-ico');
        tIco.innerHTML = ICONS.svg('target');
        todayItem.appendChild(tIco);
        var tBody = el('span', 'momentum-body');
        tBody.appendChild(el('strong', 'momentum-val', uiT(a.today === 1 ? 'mo_prompt1' : 'mo_promptsN', { n: a.today })));
        tBody.appendChild(el('span', 'momentum-lbl', uiT('mo_completedToday')));
        todayItem.appendChild(tBody);
        wrap.appendChild(todayItem);

        if (a.goal) {
          var goalItem = el('div', 'momentum-item momentum-goal' + (a.goalMet ? ' met' : ''));
          var r = 15, circ = 2 * Math.PI * r;
          var offset = circ * (1 - (a.goalPct / 100));
          var stroke = a.goalMet ? 'var(--ok)' : 'var(--accent)';
          var ring = el('span', 'momentum-ring');
          ring.innerHTML = '<svg width="38" height="38" viewBox="0 0 38 38" aria-hidden="true">'
            + '<circle cx="19" cy="19" r="' + r + '" fill="none" stroke="var(--border)" stroke-width="3" />'
            + '<circle cx="19" cy="19" r="' + r + '" fill="none" stroke="' + stroke + '" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '" transform="rotate(-90 19 19)" />'
            + '</svg>';
          if (a.goalMet) {
            var check = el('span', 'momentum-ring-check');
            check.innerHTML = ICONS.svg('check');
            ring.appendChild(check);
          }
          goalItem.appendChild(ring);
          var gBody = el('span', 'momentum-body');
          gBody.appendChild(el('strong', 'momentum-val', a.goalMet ? uiT('mo_goalReached') : a.today + ' / ' + a.goal));
          gBody.appendChild(el('span', 'momentum-lbl', a.goalMet ? uiT('mo_goalDone') : uiT('mo_goal')));
          goalItem.appendChild(gBody);
          wrap.appendChild(goalItem);
        }

        /* 30-day consistency milestone: offer a locally generated card. The threshold is
           deliberately high enough to mean something and is not a permanent badge — it is
           simply the point at which a card is offered. */
        if (a.streak >= 30) {
          var shareItem = el('button', 'momentum-item momentum-share');
          shareItem.type = 'button';
          shareItem.title = uiT('mo_shareTitle');
          var shIco = el('span', 'momentum-ico');
          shIco.innerHTML = ICONS.svg('trophy');
          shareItem.appendChild(shIco);
          var shBody = el('span', 'momentum-body');
          shBody.appendChild(el('strong', 'momentum-val', uiT('mo_shareN', { n: a.streak })));
          shBody.appendChild(el('span', 'momentum-lbl', uiT('mo_makeCard')));
          shareItem.appendChild(shBody);
          shareItem.addEventListener('click', function () {
            if (typeof MilestoneCards === 'undefined' || !MilestoneCards || !MilestoneCards.open) {
              toast(uiT('mo_noCards'), 'warning');
              return;
            }
            var cc = course();
            MilestoneCards.open({
              kind: 'streak',
              title: uiT('mo_cardTitle', { n: a.streak }),
              subtitle: (cc ? langName(cc.id) : 'TongueBlock') + ' · ' + uiT('mo_cardSub'),
              detail: uiT(a.today === 1 ? 'mo_cardDetail1' : 'mo_cardDetailN', { n: a.today }),
              stat: uiT('mo_cardStat', { n: a.streak })
            });
          });
          wrap.appendChild(shareItem);
        }
        return wrap;
      }

      /* ---------- Display preferences (Appearance) ----------
         Two additive accessibility options, applied as classes on <body> so no layout
         branch is duplicated in JS. They are pure presentation: content, contrast,
         controls and focus order are untouched, and both persist through backup/restore. */
      function applyDisplayPreferences() {
        if (!document.body) return;
        document.body.classList.toggle('focus-mode', state.focusMode === true);
        document.body.classList.toggle('reading-comfort', state.readingComfort === true);
      }

      function renderAppearanceSettings() {
        var rc = $('readingComfortCheck');
        if (rc) {
          rc.checked = state.readingComfort === true;
          rc.onclick = function () {
            state.readingComfort = !!this.checked;
            save();
            Sfx.play(this.checked ? 'ui_toggle_on' : 'ui_toggle_off');
            applyDisplayPreferences();
            toast(uiT(this.checked ? 'ap_readingOn' : 'ap_readingOff'), 'reading');
          };
        }
        var fm = $('focusModeCheck');
        if (fm) {
          fm.checked = state.focusMode === true;
          fm.onclick = function () {
            state.focusMode = !!this.checked;
            save();
            Sfx.play(this.checked ? 'ui_toggle_on' : 'ui_toggle_off');
            applyDisplayPreferences();
            toast(uiT(this.checked ? 'ap_focusOn' : 'ap_focusOff'), 'eye');
          };
        }
      }

      /* ---------- Home daily actions: smart review ----------
         The review queue is the Polish list under its Leitner schedule. One tap drills only
         what is due; when nothing is due the card says when the next review arrives and
         opens the hub instead, so the control is never a dead button. */
      function renderDailyActions() {
        if (typeof polishScheduleSummary !== 'function' || typeof polishDueItems !== 'function') return null;
        var sched = polishScheduleSummary();
        /* Sprint availability is derived from reached prompts only (see sprintHomeInfo());
           null means the learner has no learned material yet, so neither card would work. */
        var sprintInfo = (typeof sprintHomeInfo === 'function') ? sprintHomeInfo() : null;
        if (!sched.total && !sprintInfo) return null;

        var wrap = el('div', 'daily-actions');

        /* Smart review — only offered when the review list is not empty. */
        if (sched.total) {
          var card = el('button', 'daily-card daily-review-card' + (sched.due ? '' : ' daily-caught-up'));
          card.type = 'button';
          var ico = el('span', 'daily-card-ico');
          ico.innerHTML = ICONS.svg(sched.due ? 'sprout' : 'check');
          card.appendChild(ico);
          var body = el('span', 'daily-card-body');
          body.appendChild(el('strong', 'daily-card-title', sched.due ? uiT('dc_review') : uiT('dc_upToDate')));
          var nextReview = '';
          if (!sched.due && sched.nextDue) {
            var days = Math.max(1, Math.ceil((sched.nextDue - Date.now()) / 86400000));
            nextReview = days <= 1 ? uiT('dc_nextTomorrow') : uiT('dc_nextInDays', { n: days });
          }
          body.appendChild(el('span', 'daily-card-sub', sched.due
            ? uiT(sched.due === 1 ? 'dc_due1' : 'dc_dueN', { n: sched.due })
            : (nextReview || uiT('dc_nothing'))));
          card.appendChild(body);
          card.addEventListener('click', function () {
            Sfx.play('ui_tap_primary');
            if (sched.due > 0 && typeof startPolishDrillSession === 'function') {
              startPolishDrillSession(polishDueItems());
            } else if (typeof openPolishModal === 'function') {
              openPolishModal();
            }
          });
          wrap.appendChild(card);
        }

        /* Quick 3-Minute Sprint. Opens the Sprint Launcher (language / scope / mode) and
           draws only from prompts the learner has already reached. Below the minimum it stays
           visible but locked, explaining the rule instead of offering unlearned material. */
        if (sprintInfo) {
          var sprint = el('button', 'daily-card daily-sprint-card' + (sprintInfo.canStart ? '' : ' daily-sprint-locked'));
          sprint.type = 'button';
          var sIco = el('span', 'daily-card-ico');
          sIco.innerHTML = ICONS.svg('bolt');
          sprint.appendChild(sIco);
          var sBody = el('span', 'daily-card-body');
          sBody.appendChild(el('strong', 'daily-card-title', uiT('dc_sprint')));
          var display = sprintInfo.best;
          if (display && display.seen < sprintInfo.min) {
            sprintInfo.courses.some(function (x) {
              if (x.seen >= sprintInfo.min) { display = x; return true; }
              return false;
            });
          }
          var sprintSub;
          if (sprintInfo.canStart) {
            sprintSub = (display ? display.flag + ' ' + langName(display.id) + ' · ' : '') +
              uiT(display && display.seen >= 10 ? 'dc_sprint10' : 'dc_sprintUpTo', { n: display ? display.seen : 0 });
          } else {
            sprintSub = uiT('dc_sprintReach', { n: sprintInfo.min });
          }
          sBody.appendChild(el('span', 'daily-card-sub', sprintSub));
          sprint.appendChild(sBody);
          sprint.title = sprintInfo.canStart
            ? uiT('dc_sprintTitle')
            : uiT('dc_sprintLocked');
          sprint.addEventListener('click', function () {
            if (!sprintInfo.canStart) {
              Sfx.play('ui_tap_disabled');
              toast(uiT('dc_sprintToast', { min: sprintInfo.min, n: sprintInfo.totalSeen }), 'bolt');
              return;
            }
            Sfx.play('ui_tap_primary');
            if (typeof openSprintLauncher === 'function') openSprintLauncher();
            else toast(uiT('dc_sprintNA'), 'warning');
          });
          wrap.appendChild(sprint);
        }

        return wrap;
      }

      /* Practice preferences: the optional daily target and the streak shield. Both are
         persisted in the profile (save/load/backup/restore all carry them), both are
         reversible, and neither changes any historical activity data. */
      function renderPracticeSettings() {
        if (typeof activitySummary !== 'function') return;
        var a = activitySummary();
        var GOALS = [['goalOffBtn', 0], ['goal15Btn', 15], ['goal30Btn', 30], ['goal60Btn', 60]];
        GOALS.forEach(function (pair) {
          var b = $(pair[0]);
          if (!b) return;
          var on = ((state.dailyGoal || 0) === pair[1]);
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.onclick = function () {
            if ((state.dailyGoal || 0) === pair[1]) return;
            state.dailyGoal = pair[1];
            save();
            Sfx.play(pair[1] ? 'ui_toggle_on' : 'ui_toggle_off');
            renderPracticeSettings();
            toast(pair[1] ? uiT('pr_goalSet', { n: pair[1] }) : uiT('pr_goalOff'), 'target');
          };
        });
        var grace = $('graceDaysCheck');
        if (grace) {
          grace.checked = state.graceDays === true;
          grace.onclick = function () {
            state.graceDays = !!this.checked;
            save();
            Sfx.play(this.checked ? 'ui_toggle_on' : 'ui_toggle_off');
            renderPracticeSettings();
            toast(uiT(this.checked ? 'pr_shieldOn' : 'pr_shieldOff'), 'sprout');
          };
        }
        var echoToggle = $('echoCheckToggle');
        if (echoToggle) {
          echoToggle.checked = state.echoCheck !== false;
          echoToggle.onclick = function () {
            state.echoCheck = !!this.checked;
            save();
            Sfx.play(this.checked ? 'ui_toggle_on' : 'ui_toggle_off');
            toast(uiT(this.checked ? 'pr_echoOn' : 'pr_echoOff'), 'loop');
          };
        }
        var summary = $('practiceTodaySummary');
        if (summary) {
          var bits = [uiT(a.today === 1 ? 'pr_today1' : 'pr_todayN', { n: a.today })];
          if (a.goal) bits.push(a.goalMet ? uiT('pr_goalReached') : uiT('pr_toGoal', { n: a.goal - a.today }));
          bits.push(a.streak > 0 ? uiT('mo_streakN', { n: a.streak }) : uiT('pr_noStreak'));
          summary.textContent = bits.join(' · ');
        }
      }

      /* ---------- First-Contact 60-Second Hook & Entry Compass (§4.1, §4.2) ---------- */
      function renderFirstSentenceHook() {
        var allLangs = (COURSE && COURSE.languages) || [];
        var activeNative = state.nativeLang || 'en';
        var langs = allLangs.filter(function (l) { return (l.from || 'en') === activeNative; });
        if (!langs.length) langs = allLangs;
        if (!langs.length) return null;
        var chosenLangId = (state.lang && langs.some(function (l) { return l.id === state.lang; })) ? state.lang : langs[0].id;

        function getSampleForLang(lid) { return journeyDemo(lid); }

        var sample = getSampleForLang(chosenLangId);
        if (!sample) return null;

        var card = el('div', 'card hook-demo-card');
        card.setAttribute('role', 'region');
        card.setAttribute('aria-label', uiT('buildFirstSentence'));

        var stepIdx = 0;
        var revealed = false;
        var recalling = false;

        function renderHookBody() {
          card.innerHTML = '';
          sample = getSampleForLang(chosenLangId);
          if (!sample) return;
          var p = sample.prompts[stepIdx];
          var tgtSpeech = targetLang(chosenLangId);

          var head = el('div', 'hook-demo-head');
          var badge = el('span', 'resume-badge');
          badge.innerHTML = ICONS.svg('brick') + ' ' + uiT('buildFirstSentence');
          head.appendChild(badge);

          if (langs.length > 1) {
            var langRow = el('div', 'hook-lang-pills');
            langs.forEach(function (l) {
              var lbl = (uiIsNative() && l.nativeName) ? l.nativeName : l.name;
              var lb = el('button', 'pill pill-sm' + (l.id === chosenLangId ? ' active' : ''), l.flag + ' ' + lbl);
              lb.type = 'button';
              lb.setAttribute('aria-pressed', l.id === chosenLangId ? 'true' : 'false');
              lb.addEventListener('click', function () {
                Sfx.play('ui_tap_nav');
                TTS.stop();
                chosenLangId = l.id;
                stepIdx = 0;
                revealed = false;
                recalling = false;
                renderHookBody();
              });
              langRow.appendChild(lb);
            });
            head.appendChild(langRow);
          }
          card.appendChild(head);

          var stepDots = el('div', 'hook-step-indicator', uiT('brickProgress', {
            i: stepIdx + 1,
            n: sample.prompts.length,
            hint: (stepIdx === sample.prompts.length - 1 ? uiT('brickFinalHint') : uiT('brickPieceHint'))
          }));
          card.appendChild(stepDots);

          var promptBox = el('div', 'hook-prompt-box');
          var enLine = el('div', 'hook-en');
          appendRomanText(enLine, p.en, chosenLangId);
          promptBox.appendChild(enLine);

          if (!revealed) {
            var revBtn = el('button', 'nav-btn primary hook-reveal-btn');
            revBtn.type = 'button';
            revBtn.innerHTML = ICONS.svg('sound_on') + ' ' + (recalling ? uiT('checkMyAnswer') : uiT('listenAndRepeat'));
            revBtn.setAttribute('aria-label', recalling ? uiT('checkMyAnswer') : (uiT('listenAndRepeat') + ' · ' + langName(sample.c.id)));
            revBtn.addEventListener('click', function () {
              revealed = true;
              Sfx.play('drill_reveal');
              TTS.speak(p.ans, tgtSpeech);
              renderHookBody();
            });
            promptBox.appendChild(revBtn);
          } else {
            var ansBox = el('div', 'hook-ans-box');
            var ansMain = el('div', 'hook-ans-main', p.ans);
            ansMain.lang = tgtSpeech;
            ansBox.appendChild(ansMain);
            var rom = (typeof translitOf === 'function' && p.trans) ? translitOf(p.ans, p.trans) : '';
            if (rom) ansBox.appendChild(el('div', 'translit hook-ans-rom', rom));
            if (p.pron) ansBox.appendChild(el('div', 'hook-ans-pron', p.pron));
            promptBox.appendChild(ansBox);

            var actRow = el('div', 'hook-actions');
            var replayBtn = el('button', 'nav-btn');
            replayBtn.type = 'button';
            replayBtn.innerHTML = ICONS.svg('sound_on') + ' ' + uiT('listenAgain');
            replayBtn.addEventListener('click', function () {
              Sfx.play('ui_tap_secondary');
              TTS.speak(p.ans, tgtSpeech);
            });
            actRow.appendChild(replayBtn);

            var nextBtn = el('button', 'nav-btn primary');
            nextBtn.type = 'button';
            if (stepIdx < sample.prompts.length - 1) {
              nextBtn.innerHTML = uiT('nextBrick', { i: stepIdx + 2, n: sample.prompts.length }) + ' ' + ICONS.svg('arrow_right');
              nextBtn.addEventListener('click', function () {
                Sfx.play('ui_tap_primary');
                TTS.stop();
                stepIdx++;
                revealed = false;
                renderHookBody();
              });
            } else {
              if (!recalling) journeyButton(actRow, uiT('tryRecall'), 'target', function () {
                TTS.stop(); recalling = true; revealed = false; renderHookBody();
              });
              journeyButton(actRow, uiT('lesson1'), 'book', function () {
                leaveJourney();
                journeyOpenLesson({ lang: chosenLangId, level: sample.lv.id, day: sample.day }, false, 0);
              });
              nextBtn.innerHTML = ICONS.svg('handsfree') + ' ' + uiT('handsFree');
              nextBtn.title = uiT('handsFree');
              nextBtn.setAttribute('aria-label', uiT('handsFree'));
              nextBtn.addEventListener('click', function () {
                Sfx.play('ui_tap_primary'); leaveJourney();
                journeyOpenLesson({ lang: chosenLangId, level: sample.lv.id, day: sample.day }, true, 0);
              });
            }
            actRow.appendChild(nextBtn);
            promptBox.appendChild(actRow);
          }

          card.appendChild(promptBox);
        }

        renderHookBody();
        return card;
      }

      function showLanding(step) {
        if (typeof applyUiLocale === 'function') applyUiLocale();
        if (autoPlay.active) stopAutoPlay('home');
        TTS.stop();
        leaveJourney();
        closeSidebar();
        /* The landing screen is where the brand and tagline belong, so the drill chrome classes
           come off before the header renders (a drill never renders this view). */
        document.body.classList.remove('drill-active');
        document.body.classList.remove('drill-toolbar');
        document.body.classList.remove('handsfree-visible');
        document.documentElement.style.setProperty('--actionbar-h', '0px');
        $('viewApp').classList.add('hidden');
        $('viewLanding').classList.remove('hidden');
        $('siteHeader').classList.remove('hidden');
        renderHeader();
        syncTabbar();
        var v = $('viewLanding');
        v.innerHTML = '';
        var logo = document.createElement('img');
        logo.src = '__ICON_180__';
        logo.alt = uiT('t_logoAlt');
        logo.className = 'landing-logo';
        logo.width = 96;
        logo.height = 96;
        v.appendChild(logo);
        /* Sync speaker language for single-course standalones automatically. */
        var speakerMap = {};
        var speakers = [];
        (COURSE.languages || []).forEach(function (l) {
          var f = l.from || 'en';
          if (!speakerMap[f]) {
            speakerMap[f] = {
              id: f,
              name: l.fromName || (f === 'fi' ? 'Suomi' : f === 'et' ? 'Eesti' : f === 'es' ? 'Español' : f === 'ne' ? 'नेपाली' : f === 'az' ? 'Azərbaycan' : 'English'),
              flag: l.fromFlag || (f === 'fi' ? '🇫🇮' : f === 'et' ? '🇪🇪' : f === 'es' ? '🇪🇸' : f === 'ne' ? '🇳🇵' : f === 'az' ? '🇦🇿' : '🇬🇧')
            };
            speakers.push(speakerMap[f]);
          }
        });
        if (!speakerMap[state.nativeLang] && speakers.length) {
          state.nativeLang = speakers[0].id;
        }
        v.appendChild(el('h1', 'display', 'TongueBlock'));
        v.appendChild(el('p', 'lead', uiT('tagline')));
        v.appendChild(el('div', 'philosophy', uiT('philosophy')));

        // Quick Resume Cards on Landing Page — one per language that holds a position.
        // A learner may follow several courses at once, so the old single `lastActive`
        // card could only ever offer one of them; `state.lastActiveByLang` drives one
        // card each, and the rest of the home screen is unchanged.
        if (step === 1) {
          var targets = [];
          (COURSE.languages || []).forEach(function (c) {
            var t = resumeTargetForLang(c.id);
            if (t) targets.push(t);
          });
          // Most recently studied first: that is the one "continue" is most likely to mean.
          targets.sort(function (a, b) { return (b.time || 0) - (a.time || 0); });

          // No saved position for the active language yet (a fresh profile, or a language
          // just switched into): still offer the lesson the learner is sitting on, which
          // is what the single-card version did as its fallback.
          if (state.lang && course() && level() && !targets.some(function (t) { return t.lang === state.lang; })) {
            var currD = day();
            if (currD && currD.prompts && currD.prompts.length > 0) {
              var currPos = (state.positions && typeof state.positions[dk()] === 'number') ? state.positions[dk()] : 0;
              targets.push({
                lang: state.lang,
                level: state.level,
                day: state.day,
                pos: Math.min(currPos, currD.prompts.length - 1),
                c: course(),
                lv: level(),
                d: currD,
                time: state.lastActive ? state.lastActive.time : null
              });
            }
          }

          /* Only the most recently studied course gets the full Continue card (Continue /
             Hands-Free Loop / Start Over). Every other course with a saved position is a
             compact row under "Your courses" in the course list below, so the home screen
             stays one screen tall however many courses a learner follows. */
          var heroTarget = targets.length ? targets[0] : null;
          var resumeByLang = {};
          targets.forEach(function (t) { resumeByLang[t.lang] = t; });
          if (heroTarget) {
            var resumeWrap = el('div', 'resume-cards resume-hero');
            resumeWrap.appendChild(renderResumeCard(heroTarget));
            v.appendChild(resumeWrap);
          }

          var journeyHome = renderJourneyHome();
          if (journeyHome) v.insertBefore(journeyHome, resumeWrap || null);
          var momentum = renderMomentumStrip();
          if (momentum) v.appendChild(momentum);
          var daily = renderDailyActions();
          if (daily) v.appendChild(daily);

          if (!state.lastActive) {
            var hookCard = renderFirstSentenceHook();
            if (hookCard) v.appendChild(hookCard);
          }
        }

        if (step === 2 && state.lang) {
          v.appendChild(renderJourneyEntry());
        } else if (step === 3 && state.lang) {
          v.appendChild(el('div', 'step-label', uiT('chooseLevel')));
          var grid = el('div', 'choose');
          var c = course();
          (c.levels || []).forEach(function (lv) {
            var b = el('button', 'choose-btn');
            b.setAttribute('data-level-id', lv.id);
            var isCert = state.certifiedLevels && state.certifiedLevels[state.lang + '|' + lv.id];

            var totalDays = (lv.days || []).length;
            var completedDays = 0;
            for (var di = 0; di < totalDays; di++) {
              var dKey = state.lang + '|' + lv.id + '|' + di;
              if (state.done && state.done[dKey] && state.done[dKey].p) {
                completedDays++;
              }
            }
            var pct = totalDays > 0 ? Math.round((completedDays / totalDays) * 100) : 0;

            var topRow = el('div', 'choose-btn-top');
            var nm = el('span', 'nm');
            nm.innerHTML = (isCert ? ICONS.svg('trophy') + ' ' : '') + lv.name + (isCert ? ' ' + uiT('checkpointPassed') : '');
            topRow.appendChild(nm);

            var ringWrap = el('div', 'level-ring-wrap');
            var r = 16;
            var circ = 2 * Math.PI * r;
            var offset = circ * (1 - (pct / 100));
            var strokeColor = pct === 100 ? 'var(--ok)' : (pct > 0 ? 'var(--accent)' : 'var(--border)');
            var ringInner = '';
            if (pct === 100) {
              ringInner = '<g class="ring-check" transform="translate(13, 13) scale(0.6)">' + ICONS.svg('check') + '</g>';
            } else {
              ringInner = '<text x="20" y="24" text-anchor="middle" font-size="10" font-weight="700">' + pct + '%</text>';
            }
            ringWrap.innerHTML = '<svg class="level-progress-ring" width="40" height="40" viewBox="0 0 40 40">'
              + '<circle cx="20" cy="20" r="' + r + '" fill="none" stroke="var(--border)" stroke-width="3" />'
              + '<circle cx="20" cy="20" r="' + r + '" fill="none" stroke="' + strokeColor + '" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + circ.toFixed(2) + '" stroke-dashoffset="' + offset.toFixed(2) + '" transform="rotate(-90 20 20)" style="transition: stroke-dashoffset .4s ease;" />'
              + ringInner
              + '</svg>';
            topRow.appendChild(ringWrap);
            b.appendChild(topRow);

            var ds = el('span', 'ds', lv.desc);
            var unitWord = lv.moduleCount === 1 ? uiT('stageWord') : uiT('stagesWord');
            var units = lv.moduleCount ? (lv.moduleCount + ' ' + unitWord + ' · ') : '';
            var metaText = units + totalDays + ' ' + uiT('lessonsWord') + ' · ' + lv.promptCount + ' ' + uiT('promptsWord') + (completedDays > 0 ? ' · ' + completedDays + '/' + totalDays + ' ' + uiT('completedWord') : '');
            var meta = el('span', 'meta', metaText);
            b.appendChild(ds); b.appendChild(meta);
            b.addEventListener('click', function () {
              Sfx.play('ui_tap_primary');
              leaveJourney();
              state.level = lv.id; state.day = 0; P = { i: 0, s: 0, reviewing: false }; resetDrillState(); save();
              showApp();
            });
            grid.appendChild(b);
          });
          v.appendChild(grid);
          var back = el('button', 'back-link');
          back.innerHTML = ICONS.svg('arrow_left') + ' ' + uiT('chooseDiffLang');
          back.addEventListener('click', function () { Sfx.play('ui_tap_secondary'); showLanding(1); });
          v.appendChild(back);
        } else {
          /* Two-step bidirectional onboarding: choose your speaker language ("I speak"),
             then choose which language you want to learn ("I want to learn"). */
          var curSpeaker = speakerMap[state.nativeLang || 'en'] || speakers[0];
          if (speakers.length > 1) {
            /* "I speak" is one compact button; the language choices open beneath it. */
            var spWrap = el('div', 'speaker-picker');
            spWrap.setAttribute('role', 'group');
            spWrap.setAttribute('aria-label', uiT('iSpeak'));
            var spToggle = el('button', 'speaker-toggle');
            spToggle.type = 'button';
            spToggle.setAttribute('aria-expanded', 'false');
            spToggle.setAttribute('aria-controls', 'speakerPills');
            spToggle.appendChild(el('span', 'speaker-toggle-label', uiT('iSpeak')));
            spToggle.appendChild(el('span', 'speaker-flag', curSpeaker ? curSpeaker.flag : ''));
            spToggle.appendChild(el('span', 'speaker-name', curSpeaker ? curSpeaker.name : ''));
            var spChev = el('span', 'speaker-chev');
            spChev.innerHTML = ICONS.svg('chevron_down');
            spToggle.appendChild(spChev);
            spWrap.appendChild(spToggle);
            var spRow = el('div', 'speaker-pills');
            spRow.id = 'speakerPills';
            spRow.hidden = true;
            speakers.forEach(function (sp) {
              var on = (state.nativeLang || 'en') === sp.id;
              var sb = el('button', 'speaker-pill' + (on ? ' active' : ''));
              sb.type = 'button';
              sb.setAttribute('data-speaker-lang', sp.id);
              sb.setAttribute('aria-pressed', on ? 'true' : 'false');
              sb.appendChild(el('span', 'speaker-flag', sp.flag));
              sb.appendChild(el('span', 'speaker-name', sp.name));
              sb.addEventListener('click', function () {
                if (state.nativeLang === sp.id) { spToggle.click(); return; }
                Sfx.play('ui_tap_nav');
                state.nativeLang = sp.id;
                save();
                showLanding(1);
              });
              spRow.appendChild(sb);
            });
            spToggle.addEventListener('click', function () {
              var open = spRow.hidden;
              spRow.hidden = !open;
              spToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
              spWrap.classList.toggle('open', open);
              Sfx.play(open ? 'ui_open_panel' : 'ui_close_panel');
            });
            spWrap.appendChild(spRow);
            v.appendChild(spWrap);
          }

          var visibleCourses = COURSE.languages.filter(function (l) {
            return speakers.length <= 1 || (l.from || 'en') === (state.nativeLang || 'en');
          });
          var resumes = (typeof resumeByLang !== 'undefined') ? resumeByLang : {};
          var heroLang = (typeof heroTarget !== 'undefined' && heroTarget) ? heroTarget.lang : null;
          /* "Your courses": every other course with a saved position (from any speaker
             language, so a course is never hidden by the I-speak filter once started).
             "More courses": the rest of the courses for the chosen speaker language. */
          var mine = COURSE.languages.filter(function (l) { return l.id !== heroLang && resumes[l.id]; });
          var more = visibleCourses.filter(function (l) { return l.id !== heroLang && !resumes[l.id]; });

          function courseDisplayName(l) {
            return langName(l.id);
          }
          /* The other half of the course's own title ("TongueBlock Suomi — Finnish" → "Suomi"),
             so each row names the language in both of its forms. */
          function courseSubName(l) {
            var parts = String(l.title || '').replace(/^TongueBlock\s+/, '').split(/\s+—\s+/);
            var shown = courseDisplayName(l);
            for (var i = 0; i < parts.length; i++) {
              if (!parts[i] || parts[i] === shown) continue;
              /* A Devanagari name carries its course-paired reading (AGENTS.md §2.15). */
              if (/[\u0900-\u097F]/.test(parts[i]) && typeof romanAnnotatedText === 'function') {
                try { return romanAnnotatedText(parts[i], 'ne', { bracket: true }); } catch (e) { }
              }
              return parts[i];
            }
            return '';
          }
          function courseProgressPct(l) {
            var tot = 0, dn = 0;
            (l.levels || []).forEach(function (lv) {
              (lv.days || []).forEach(function (d, i) {
                if (!d.prompts || !d.prompts.length) return;
                tot++;
                var r = state.done && state.done[l.id + '|' + lv.id + '|' + i];
                if (r && r.p) dn++;
              });
            });
            return tot ? (dn ? Math.max(1, Math.round((dn / tot) * 100)) : 0) : 0;
          }
          function foldText(t) {
            t = String(t || '').toLowerCase();
            return t.normalize ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t;
          }

          function courseRow(l) {
            var t = resumes[l.id];
            var b = el('button', 'choose-btn course-row' + (t ? ' started' : ''));
            b.type = 'button';
            b.setAttribute('data-course-id', l.id);
            b.setAttribute('data-search', foldText([l.name, l.nativeName, l.title, l.fromName, l.id, courseSubName(l)].join(' ')));
            b.appendChild(el('span', 'flag', l.flag));
            var body = el('span', 'course-row-body');
            body.appendChild(el('span', 'nm', courseDisplayName(l)));
            if (l.heldStages) body.appendChild(el('span', 'ds', uiT('heldStagesExcluded', { n: l.heldStages })));
            if (t) {
              body.appendChild(el('span', 'ds', t.lv.name + ' · ' + (t.d.title || '')));
              var pct = courseProgressPct(l);
              var bar = el('span', 'course-row-bar');
              var fill = el('span', 'course-row-fill');
              fill.style.width = Math.max(pct, 2) + '%';
              bar.appendChild(fill);
              body.appendChild(bar);
              b.appendChild(body);
              b.appendChild(el('span', 'meta', pct + '%'));
            } else {
              var sub = courseSubName(l);
              body.appendChild(el('span', 'ds', (sub ? sub + ' · ' : '') + uiT('levelsShort', { n: l.levels.length })));
              b.appendChild(body);
            }
            var chev = el('span', 'course-row-chev');
            chev.innerHTML = ICONS.svg('chevron_right');
            b.appendChild(chev);
            b.addEventListener('click', function () {
              Sfx.play('ui_tap_primary');
              if (t) {
                /* A started course picks up exactly where it was left. */
                state.lang = t.lang; state.level = t.level; state.day = t.day;
                P = { i: t.pos, s: 0, reviewing: false, streak: 0 };
                resetDrillState(); save(); showApp();
                return;
              }
              state.nativeLang = l.from || 'en';
              state.lang = l.id; state.level = null; state.day = 0; P = { i: 0, s: 0 }; resetDrillState(); save(); showLanding(2);
            });
            return b;
          }

          var picker = el('div', 'course-picker');
          var rowCount = mine.length + more.length;
          var searchInput = null;
          if (rowCount > 3 || (heroLang && rowCount > 2)) {
            var sWrap = el('div', 'course-search');
            var sIcon = el('span', 'course-search-icon');
            sIcon.innerHTML = ICONS.svg('search');
            sWrap.appendChild(sIcon);
            searchInput = el('input', 'course-search-input');
            searchInput.type = 'search';
            searchInput.id = 'courseFilterInput';
            searchInput.placeholder = uiT('findCourse');
            searchInput.setAttribute('aria-label', uiT('findCourse'));
            searchInput.autocomplete = 'off';
            searchInput.spellcheck = false;
            sWrap.appendChild(searchInput);
            picker.appendChild(sWrap);
          }
          var groups = [];
          function addGroup(label, list) {
            if (!list.length) return;
            var g = el('div', 'course-group');
            g.appendChild(el('div', 'step-label', label));
            var rows = el('div', 'choose course-list');
            list.forEach(function (l) { rows.appendChild(courseRow(l)); });
            g.appendChild(rows);
            picker.appendChild(g);
            groups.push(g);
          }
          addGroup(uiT('yourCourses'), mine);
          addGroup(mine.length || heroLang ? uiT('moreCourses') : uiT('iWantToLearn'), more);
          var emptyNote = el('div', 'course-search-empty');
          emptyNote.hidden = true;
          picker.appendChild(emptyNote);
          v.appendChild(picker);

          if (searchInput) {
            searchInput.addEventListener('input', function () {
              keySfx();
              var q = foldText(searchInput.value.trim());
              var any = false;
              groups.forEach(function (g) {
                var shown = 0;
                g.querySelectorAll('.course-row').forEach(function (r) {
                  var hit = !q || r.getAttribute('data-search').indexOf(q) !== -1;
                  r.hidden = !hit;
                  if (hit) shown++;
                });
                g.hidden = !shown;
                if (shown) any = true;
              });
              /* The Continue card steps aside while searching, so matches sit at the top. */
              var hero = v.querySelector('.resume-hero');
              if (hero) hero.hidden = !!q;
              emptyNote.hidden = any;
              emptyNote.textContent = any ? '' : uiT('noCourseMatch', { q: searchInput.value.trim() });
            });
          }
        }

        var homeFoot = el('div', 'landing-footer-actions');
        var dlBtn = el('button', 'landing-download-btn');
        dlBtn.innerHTML = ICONS.svg('download') + ' ' + uiT('downloadOffline');
        dlBtn.id = 'downloadLandingBtn';
        dlBtn.type = 'button';
        dlBtn.title = uiT('dl_fullTitle');
        dlBtn.addEventListener('click', function () {
          openDownloadModal();
        });
        homeFoot.appendChild(dlBtn);

        v.appendChild(homeFoot);
      }

      /* ---------- Mobile Sidebar Drawer Controller ---------- */
      /* While the drawer is off-canvas its 50+ controls must stay out of the
         tab order and out of the accessibility tree. */
      function syncSidebarA11y() {
        var sb = $('appSidebar');
        if (!sb) return;
        var offCanvas = window.matchMedia('(max-width: 920px)').matches;
        if (offCanvas && !sb.classList.contains('drawer-open')) {
          sb.setAttribute('inert', '');
          sb.setAttribute('aria-hidden', 'true');
        } else {
          sb.removeAttribute('inert');
          sb.removeAttribute('aria-hidden');
        }
      }
      window.addEventListener('resize', syncSidebarA11y);
      syncSidebarA11y();

      function openSidebar() {
        closeSettings();
        if (!$('viewLanding').classList.contains('hidden')) {
          if (!state.lang && COURSE.languages.length) state.lang = COURSE.languages[0].id;
          if (!course() || !level()) {
            var c = course() || (COURSE.languages.length ? COURSE.languages[0] : null);
            if (c && c.levels.length) {
              state.lang = c.id;
              state.level = c.levels[0].id;
            }
          }
          showApp();
        }
        var sb = $('appSidebar');
        var bd = $('sidebarBackdrop');
        if (sb) sb.classList.add('drawer-open');
        if (bd) bd.classList.remove('hidden');
        document.body.classList.add('drawer-active');
        syncTabbar();
        syncSidebarA11y();
      }

      function closeSidebar() {
        var sb = $('appSidebar');
        var bd = $('sidebarBackdrop');
        if (sb) sb.classList.remove('drawer-open');
        if (bd) bd.classList.add('hidden');
        document.body.classList.remove('drawer-active');
        syncTabbar();
        syncSidebarA11y();
      }

      function toggleSidebar() {
        var sb = $('appSidebar');
        if (sb && sb.classList.contains('drawer-open')) {
          Sfx.play('ui_drawer_close');
          closeSidebar();
        } else {
          Sfx.play('ui_drawer_open');
          openSidebar();
        }
      }

      /* ---------- Mobile Tab Bar + Unified Settings Hub ----------
         One chrome model holds every cross-cutting control: the tab bar
         swaps in below 920px (see 11_chrome.css) while the Settings hub
         absorbs what used to be three separate modals. */
      var SETTINGS_TABS = ['audio', 'practice', 'appearance', 'backup', 'shortcuts', 'stats', 'about'];

      function showSettingsTab(name) {
        if (SETTINGS_TABS.indexOf(name) < 0) name = 'audio';
        if (typeof stopVoiceSample === 'function') stopVoiceSample();
        /* Complete the tab pattern the markup declares (`role="tablist"` + `role="tab"`): the
           selected tab says so, the inactive ones leave the tab order (roving tabindex, paired
           with the arrow-key handler below), and every panel is named by its own tab. Ids are
           assigned here so template.html needs no change. Half a tab pattern — tabs announced
           as tabs with no selection state and seven tab stops — is worse than none. */
        document.querySelectorAll('[data-settings-tab]').forEach(function (b) {
          var key = b.getAttribute('data-settings-tab');
          var on = (key === name);
          if (!b.id) b.id = 'settingsTab-' + key;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
          b.tabIndex = on ? 0 : -1;
        });
        document.querySelectorAll('[data-settings-panel]').forEach(function (p) {
          var key = p.getAttribute('data-settings-panel');
          if (!p.id) p.id = 'settingsPanel-' + key;
          p.setAttribute('role', 'tabpanel');
          p.setAttribute('aria-labelledby', 'settingsTab-' + key);
          p.classList.toggle('hidden', key !== name);
          if (key === name) p.removeAttribute('aria-hidden');
          else p.setAttribute('aria-hidden', 'true');
        });
        var m = $('settingsModal');
        var body = m && m.querySelector('.modal-body');
        if (body) body.scrollTop = 0;
        revealSettingsTab(m);
        // Panels own their own live values, so refresh them on entry
        if (name === 'audio') renderSettingsAudioTab();
        if (name === 'practice') renderPracticeSettings();
        if (name === 'appearance') renderAppearanceSettings();
        if (name === 'backup') { populateSyncData(); renderLearningLanguages(); renderStorageHealth(); }
        if (name === 'about') renderDiagnostics();
        if (name === 'stats' && typeof Stats !== 'undefined' && Stats.renderTab) Stats.renderTab();
      }

      /* The strip scrolls sideways on narrow sheets, so the selected tab must be brought into
         view — otherwise opening Settings straight onto "About" looks like a blank row. Measured
         after the sheet is visible: a hidden element has no geometry. */
      function revealSettingsTab(m) {
        var strip = m && m.querySelector('.settings-tabs');
        var active = strip && strip.querySelector('.settings-tab-btn.active');
        if (!strip || !active || !strip.clientWidth) return;
        var sRect = strip.getBoundingClientRect();
        var aRect = active.getBoundingClientRect();
        if (aRect.left < sRect.left) strip.scrollLeft -= (sRect.left - aRect.left);
        else if (aRect.right > sRect.right) strip.scrollLeft += (aRect.right - sRect.right);
        markTabStripEdges(strip);
      }

      /* Phones hide the strip's scrollbar, so the strip fades at an edge with more tabs past it
         (`.more-left` / `.more-right`, 12_responsive.css). Kept current on any strip scroll and
         on resize; the Reports strip shares the class and the same handler. */
      function markTabStripEdges(strip) {
        if (!strip) return;
        var max = strip.scrollWidth - strip.clientWidth;
        strip.classList.toggle('more-left', max > 2 && strip.scrollLeft > 2);
        strip.classList.toggle('more-right', max > 2 && strip.scrollLeft < max - 2);
      }
      document.addEventListener('scroll', function (e) {
        var t = e.target;
        if (t && t.classList && t.classList.contains('settings-tabs')) markTabStripEdges(t);
      }, true);
      window.addEventListener('resize', function () {
        document.querySelectorAll('.settings-tabs').forEach(markTabStripEdges);
      });

      function openSettings(tab) {
        closeSidebar();
        var m = $('settingsModal');
        if (!m) return;
        showSettingsTab(tab || 'audio');
        Sfx.play('ui_open_panel');
        m.classList.remove('hidden');
        revealSettingsTab(m);
        syncTabbar();
      }

      function closeSettings() {
        var m = $('settingsModal');
        if (m && !m.classList.contains('hidden')) { Sfx.play('ui_close_panel'); m.classList.add('hidden'); }
        /* The voice demo belongs to the sheet: leaving it must not leave a voice talking. */
        if (typeof stopVoiceSample === 'function') stopVoiceSample();
        syncTabbar();
      }

      /* Reflect the active surface on the mobile tab bar. Cheap enough to
         call after any view/drawer/modal transition. */
      function syncTabbar() {
        var tab = $('appTabbar');
        if (!tab) return;
        var sb = $('appSidebar');
        var drawerOpen = !!(sb && sb.classList.contains('drawer-open'));
        var m = $('settingsModal');
        var settingsOpen = !!(m && !m.classList.contains('hidden'));
        var rm = $('reportsModal');
        var reportsOpen = !!(rm && !rm.classList.contains('hidden'));

        // A tab bar should always anchor on one destination, so Home is the
        // fallback whenever no overlay owns the screen.
        var active = reportsOpen ? 'tabReports' : (settingsOpen ? 'tabSettings' : (drawerOpen ? 'tabRoadmap' : 'tabHome'));
        ['tabHome', 'tabRoadmap', 'tabReports', 'tabSettings'].forEach(function (id) {
          var btn = $(id);
          if (!btn) return;
          var on = (id === active);
          btn.classList.toggle('active', on);
          if (on) btn.setAttribute('aria-current', 'page');
          else btn.removeAttribute('aria-current');
        });
      }

      if ($('settingsBtn')) $('settingsBtn').addEventListener('click', function () { openSettings('audio'); });
      if ($('settingsCloseBtn')) $('settingsCloseBtn').addEventListener('click', closeSettings);
      if ($('settingsModal')) {
        $('settingsModal').addEventListener('click', function (e) { if (e.target === this) closeSettings(); });
      }
      document.querySelectorAll('[data-settings-tab]').forEach(function (b) {
        b.addEventListener('click', function () { Sfx.play('ui_tap_primary'); showSettingsTab(this.getAttribute('data-settings-tab')); });
      });
      /* Roving tabindex makes only the active tab reachable with Tab, so the strip must also
         support the standard arrow-key movement — otherwise a keyboard user can never reach
         the other six sections. */
      if ($('settingsModal')) {
        var settingsTabStrip = $('settingsModal').querySelector('.settings-tabs');
        if (settingsTabStrip) {
          settingsTabStrip.addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
            var tabs = Array.prototype.slice.call(settingsTabStrip.querySelectorAll('[data-settings-tab]'));
            var cur = tabs.indexOf(document.activeElement);
            if (cur === -1) return;
            var next = e.key === 'Home' ? 0
              : e.key === 'End' ? tabs.length - 1
              : (e.key === 'ArrowLeft' ? (cur - 1 + tabs.length) % tabs.length : (cur + 1) % tabs.length);
            e.preventDefault();
            tabs[next].focus();
            showSettingsTab(tabs[next].getAttribute('data-settings-tab'));
          });
        }
      }
      if ($('tabHome')) $('tabHome').addEventListener('click', function () {
        /* Navigation-shaped tap: the other three tabs are voiced inside their openers
           (drawer sound / panel voice), so this one cannot be the silent one. */
        Sfx.play('ui_tap_nav');
        stopAutoPlay();
        showLanding(1);
      });
      if ($('tabRoadmap')) $('tabRoadmap').addEventListener('click', toggleSidebar);
      if ($('tabReports')) $('tabReports').addEventListener('click', function () { openReportsModal(); });
      if ($('tabSettings')) $('tabSettings').addEventListener('click', function () { openSettings(); });

      /* ---------- App Shell View ---------- */
      function showApp() {
        if (typeof applyUiLocale === 'function') applyUiLocale();
        closeSidebar();
        $('viewLanding').classList.add('hidden');
        $('viewApp').classList.remove('hidden');
        $('siteHeader').classList.remove('hidden');
        renderHeader();
        renderSidebar();
        renderPlayer();
        syncTabbar();
      }

      var sidebarStageOpen = {};
      var allStagesForcedOpen = false;
      var sidebarLastDayKey = null;

      function renderSidebar() {
        // When the active lesson changes (lesson click, auto-advance, level/language switch),
        // drop manual fold choices so the stage holding the current lesson is open by default.
        var curDayKey = state.lang + '|' + state.level + '|' + state.day;
        if (curDayKey !== sidebarLastDayKey) {
          sidebarStageOpen = {};
          sidebarLastDayKey = curDayKey;
        }
        /* Course switching lives on the Home screen only. Once a learner is inside a
           course the Roadmap stays on that course: the old Language pill row offered
           only `l.name`, so the two "Learn English" courses (from Finnish and from
           Estonian) rendered as two identical "English" pills, and it never updated
           `state.nativeLang`. The header title and the player's breadcrumb already
           name the active course and offer a way back to the chooser. */
        var ls = $('levelSelect');
        var c = course();
        if (ls && c) {
          ls.innerHTML = '';
          (c.levels || []).forEach(function (lv) {
            var isCert = state.certifiedLevels && state.certifiedLevels[state.lang + '|' + lv.id];
            var opt = document.createElement('option');
            opt.value = lv.id;
            /* <option> can only hold text, so certification is marked in words. */
            opt.textContent = lv.name + (isCert ? ' — ' + uiT('checkpointPassedWord') : '');
            if (lv.id === state.level) opt.selected = true;
            ls.appendChild(opt);
          });
          ls.onchange = function () {
            Sfx.play('ui_tap_nav');
            if (autoPlay.active) stopAutoPlay('level-change');
            TTS.stop(); leaveJourney(); resetDrillState();
            state.level = this.value;
            state.day = 0;
            P = { i: 0, s: 0 };
            save();
            sidebarStageOpen = {};
            allStagesForcedOpen = false;
            renderHeader(); renderSidebar(); renderPlayer();
          };
        }

        var pl = $('planList');
        if (!pl) return;
        pl.innerHTML = '';
        var lv = level();
        if (!lv) return;

        var totalHesitatedInLevel = 0;
        var byModule = {};
        lv.days.forEach(function (d, i) {
          (byModule[d.module] = byModule[d.module] || []).push({ d: d, i: i });
          totalHesitatedInLevel += dhesitated(i).length;
        });

        /* Count exactly what the Polish Hub will list, under its current scope. The badge used to
           total the whole level, so it could read "3 to polish" over a hub showing 2 — the same
           number-vs-list mismatch the hub itself had. `totalHesitatedInLevel` stays as the fallback
           for the first render, before 10_assessment.js has run. */
        var sideBadge = $('hesitateCountSide');
        if (sideBadge) {
          var badgeCount = totalHesitatedInLevel;
          var badgeScope = 'level';
          try {
            if (typeof collectPolishItems === 'function' && typeof polishItemsInScope === 'function' &&
                typeof polishScope !== 'undefined') {
              badgeCount = polishItemsInScope(collectPolishItems(), polishScope).length;
              badgeScope = polishScope;
            }
          } catch (e) { }
          if (badgeCount > 0) {
            sideBadge.textContent = uiT('st_toPolish', { n: badgeCount });
            sideBadge.title = uiT('sb_polishTitle', { n: badgeCount,
              scope: (typeof polishScopeNames === 'function') ? (polishScopeNames()[badgeScope] || uiT('sb_yourList')) : uiT('sb_yourList') });
            sideBadge.classList.remove('hidden');
            sideBadge.onclick = function (e) {
              e.stopPropagation();
              if (typeof openPolishModal === 'function') openPolishModal();
            };
          } else {
            sideBadge.classList.add('hidden');
            sideBadge.onclick = null;
          }
        }

        var modules = Object.keys(byModule);

        /* Short stage label used by the quick-jump pills and the stage test row:
           "Stage 3" (or "A1"/"B2" for the exam level). The full module name is
           deliberately kept out of these compact rows — it is shown on the
           Test Launcher screen (Test Scope / Interaction Mode) and on hover. */
        var STAGE_SHORT_LABELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
        function shortStageLabel(index) {
          if (lv.id === 'exam_certification' && STAGE_SHORT_LABELS[index]) return STAGE_SHORT_LABELS[index];
          return uiT('stageN', { n: index + 1 });
        }

        /* "Level 1: Foundation Blocks" → "Level 1" (keeps "Level 1.1" / "Level 1.2" intact). */
        function shortLevelLabel() {
          return (lv.name.split(':')[0] || lv.name).trim();
        }

        // Level Stage Progress Summary Bar
        var completedDays = 0;
        lv.days.forEach(function (d, i) {
          if (dstate(i).p) completedDays++;
        });
        var pctLevel = lv.days.length ? Math.round((completedDays / lv.days.length) * 100) : 0;

        var progBox = el('div', 'side-level-prog');
        var pLabel = el('div', 'side-prog-label');
        pLabel.innerHTML = '<span>' + uiT('levelCompletion') + '</span><strong>' + uiT('doneOfTotal', { done: completedDays, total: lv.days.length, pct: pctLevel }) + '</strong>';
        progBox.appendChild(pLabel);
        var pTrack = el('div', 'side-prog-track');
        var pFill = el('div', 'side-prog-fill');
        pFill.style.width = pctLevel + '%';
        pTrack.appendChild(pFill);
        progBox.appendChild(pTrack);
        pl.appendChild(progBox);

        // Level Mastery Test Banner
        var isCert = state.certifiedLevels && state.certifiedLevels[state.lang + '|' + lv.id];
        var levelTestBanner = el('div', 'level-mastery-banner' + (isCert ? ' certified' : ''));
        var ltTitle = el('span', 'lm-label');
        ltTitle.innerHTML = ICONS.svg('trophy') + ' ' + shortLevelLabel() + ' ' + (isCert ? uiT('checkpointPassedWord') : uiT('checkpointWord'));
        var ltBtn = el('button', 'pill pill-sm ' + (isCert ? 'pill-green' : 'pill-amber'));
        ltBtn.innerHTML = isCert ? (ICONS.svg('reset') + ' ' + uiT('retake')) : (ICONS.svg('test') + ' ' + uiT('takeTest'));
        ltBtn.title = uiT('sb_levelTestTitle', { level: lv.name });
        ltBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          openTestLauncher('level', { levelId: lv.id });
        });
        levelTestBanner.appendChild(ltTitle);
        levelTestBanner.appendChild(ltBtn);
        pl.appendChild(levelTestBanner);

        // Plan Toggle All Stages Button in Header
        var toggleAllBtn = $('toggleAllStagesBtn');
        if (toggleAllBtn) {
          toggleAllBtn.textContent = allStagesForcedOpen ? uiT('foldAll') : uiT('unfoldAll');
          toggleAllBtn.onclick = function (e) {
            e.stopPropagation();
            Sfx.play('ui_tap_primary');
            allStagesForcedOpen = !allStagesForcedOpen;
            sidebarStageOpen = {};
            renderSidebar();
          };
        }

        // Top Stage Quick Jump Nav Pills
        if (modules && modules.length > 1) {
          var nav = el('div', 'module-nav');
          modules.forEach(function (m, moduleIndex) {
            var label = shortStageLabel(moduleIndex);
            var mRows = byModule[m];
            var mDone = mRows.every(function (r) { return dstate(r.i).p; });
            var mCurrent = mRows.some(function (r) { return r.i === state.day; });
            var b = el('button', 'pill pill-sm' + (mCurrent ? ' active' : '') + (mDone ? ' stage-pill-done' : ''));
            b.innerHTML = label + (mDone ? ' ' + ICONS.svg('check') : '');
            b.title = m;
            // Quick link: open this stage's accordion and scroll to it in the sidebar.
            // Does NOT change the active lesson — the learner picks a lesson from the expanded list.
            b.addEventListener('click', function () {
              Sfx.play('ui_tap_nav');
              modules.forEach(function (other) { sidebarStageOpen[other] = (other === m); });
              allStagesForcedOpen = false;
              renderSidebar();
              try {
                var targetEl = document.querySelector('[data-stage="' + CSS.escape(m) + '"]');
                var listEl = $('planList');
                if (targetEl && listEl) {
                  // Scroll only the Plan list container, never the page behind it.
                  var stickyNav = listEl.querySelector('.module-nav');
                  var navH = stickyNav ? stickyNav.offsetHeight : 0;
                  var delta = targetEl.getBoundingClientRect().top - listEl.getBoundingClientRect().top;
                  listEl.scrollTo({ top: listEl.scrollTop + delta - navH - 4, behavior: 'smooth' });
                }
              } catch (err) {}
            });
            nav.appendChild(b);
          });
          pl.appendChild(nav);
        }

        // Render each Stage Module as a Smart Accordion
        modules.forEach(function (m, moduleIndex) {
          var rows = byModule[m] || [];
          var isCurrentStage = rows.some(function (r) { return r.i === state.day; });
          var isOpen = allStagesForcedOpen || (sidebarStageOpen[m] !== undefined ? sidebarStageOpen[m] : isCurrentStage);

          // Calculate stage progress
          var stageDoneCount = 0;
          rows.forEach(function (r) {
            if (dstate(r.i).p) stageDoneCount++;
          });
          var isStageFullyDone = rows.length > 0 && stageDoneCount === rows.length;

          var acc = el('div', 'stage-accordion' + (isOpen ? ' open' : '') + (isCurrentStage ? ' active-stage' : ''));
          acc.setAttribute('data-stage', m);

          // Accordion Header
          var head = el('div', 'stage-header');
          var main = el('div', 'stage-header-main');
          main.appendChild(el('span', 'stage-chevron')).innerHTML = ICONS.svg('chevron_right');
          main.appendChild(el('span', 'stage-title', m));
          head.appendChild(main);

          var meta = el('div', 'stage-header-meta');
          var badgeClass = 'stage-badge-progress' + (isStageFullyDone ? ' done' : (isCurrentStage ? ' in-prog' : ''));
          var badgeEl = el('span', badgeClass);
          if (isStageFullyDone) {
            badgeEl.innerHTML = stageDoneCount + '/' + rows.length + ' ' + ICONS.svg('check');
          } else if (isCurrentStage) {
            badgeEl.textContent = stageDoneCount + '/' + rows.length + ' · ' + uiT('stageActive');
          } else {
            badgeEl.textContent = stageDoneCount + '/' + rows.length;
          }
          meta.appendChild(badgeEl);
          head.appendChild(meta);

          head.addEventListener('click', function () {
            Sfx.play('ui_tap_primary');
            sidebarStageOpen[m] = !isOpen;
            renderSidebar();
          });
          acc.appendChild(head);

          // Accordion Content (Days + Stage Test)
          var content = el('div', 'stage-content');
          rows.forEach(function (row) {
            var i = row.i, d = row.d;
            var isDone = dstate(i).p;
            var savedP = state.positions && state.positions[dk(i)];
            var hasPartial = !isDone && typeof savedP === 'number' && savedP > 0;

            var r = el('div', 'day-row' + (i === state.day ? ' active' : '') + (isDone ? ' done' : ''));
            var cb = el('input'); cb.type = 'checkbox'; cb.checked = isDone;
            cb.setAttribute('aria-label', uiT('sb_markPractised', { lesson: d.title }));
            cb.addEventListener('click', function (ev) {
              ev.stopPropagation();
              var st = dstate(i); st.p = cb.checked; state.done[dk(i)] = st; save();
              Sfx.play(st.p ? 'ui_toggle_on' : 'ui_toggle_off');
              renderSidebar(); renderPlayer();
            });
            var t = el('button', 'dt', d.title); t.type = 'button';
            t.setAttribute('aria-label', uiT('sb_open', { lesson: d.title }));
            /* The checkbox is 22px; on touch screens its <label> wrapper grows the tap area to 44px
               (see `.cb-hit` in 12_responsive.css). The wrapper must not bubble to the row, or a
               tap meant to tick a lesson would open it instead. */
            var cbHit = el('label', 'cb-hit');
            cbHit.addEventListener('click', function (ev) { ev.stopPropagation(); });
            cbHit.appendChild(cb);
            r.appendChild(cbHit); r.appendChild(t);
            if (dhesitated(i).length > 0) {
              var hdot = el('span', 'hesitate-dot');
              hdot.title = dhesitated(i).length + ' prompts scheduled for review';
              r.appendChild(hdot);
            }
            var cnt;
            if (isDone) {
              cnt = el('span', 'count');
              cnt.innerHTML = ICONS.svg('check') + ' ' + uiT('sb_done');
            } else if (hasPartial && d.prompts.length) {
              cnt = el('span', 'count badge-in-prog', 'P ' + (savedP + 1) + '/' + d.prompts.length);
            } else if (d.prompts.length) {
              cnt = el('span', 'count', d.prompts.length + 'p');
            } else {
              cnt = el('span', 'count');
              cnt.innerHTML = ICONS.svg('book');
              cnt.title = uiT('sb_reading');
            }
            r.appendChild(cnt);
            if (d.prompts.length) {
              var play = el('button', 'lesson-play-btn'); play.type = 'button';
              play.appendChild(ICONS.get('handsfree'));
              play.title = uiT('sb_playHf');
              play.setAttribute('aria-label', uiT('sb_playHfAria', { lesson: d.title }));
              play.addEventListener('click', function (ev) {
                ev.stopPropagation(); Sfx.play('ui_tap_primary');
                leaveJourney();
                var pos = state.positions[c.id + '|' + lv.id + '|' + i] || 0;
                journeyOpenLesson({ lang: c.id, level: lv.id, day: i }, true, Math.min(pos, d.prompts.length - 1));
              });
              r.appendChild(play);
            }

            r.addEventListener('click', function () {
              Sfx.play('ui_tap_nav');
              if (autoPlay.active) stopAutoPlay('lesson-change');
              TTS.stop(); leaveJourney();
              state.day = i;
              var st = dstate(i);
              var pos = state.positions && state.positions[dk(i)];
              var n = (typeof pos === 'number' && !st.p) ? pos : 0;
              n = Math.min(n, Math.max(0, (d.prompts ? d.prompts.length - 1 : 0)));
              P = { i: n, s: 0, cycle: (P.cycle || 0) + 1 };
              resetDrillState();
              save();
              closeSidebar();
              requestScrollReset();
              renderSidebar(); renderPlayer();
            });
            content.appendChild(r);
          });

          // Stage Test row at end of each stage module. A single label — the
          // full module name is redundant here (it is in the tooltip and on the
          // Test Launcher screen). Rendered as a real <button> so the action
          // stays keyboard-reachable now that it has no inner button.
          var stageRow = el('button', 'stage-test-row');
          stageRow.type = 'button';
          stageRow.title = uiT('sb_stageTest', { stage: m });
          stageRow.setAttribute('aria-label', uiT('takeStageTest', { stage: shortStageLabel(moduleIndex) }));
          var sTitle = el('span', 'stage-test-title');
          sTitle.innerHTML = ICONS.svg('test') + ' ' + uiT('takeStageTest', { stage: shortStageLabel(moduleIndex) });
          stageRow.appendChild(sTitle);
          stageRow.addEventListener('click', function (e) {
            e.stopPropagation();
            openTestLauncher('stage', { stageModule: m });
          });
          content.appendChild(stageRow);

          acc.appendChild(content);
          pl.appendChild(acc);
        });
      }


      /* Shared dialog lifecycle, including dynamically created journey/celebration sheets. */
      (function manageDialogs() {
        var stack = [], blocked = [], previousFocus = document.activeElement;
        var lastFocus = previousFocus;
        var selector = '.modal-backdrop:not(.hidden), .celebration-overlay';
        function boxOf(back) { return back.querySelector('[role="dialog"]') || back; }
        function focusBox(back) {
          var box = boxOf(back);
          if (!box.hasAttribute('tabindex')) box.tabIndex = -1;
          try { box.focus({ preventScroll: true }); } catch (e) { box.focus(); }
        }
        function sync() {
          var visible = Array.prototype.slice.call(document.querySelectorAll(selector));
          var closing = stack.filter(function (entry) { return visible.indexOf(entry.back) < 0; });
          closing.forEach(function (entry) { entry.back.style.removeProperty('z-index'); });
          // Restore only inert attributes owned by this manager; keep drawer inertness intact.
          blocked.forEach(function (entry) { if (!entry.wasInert) entry.node.removeAttribute('inert'); });
          blocked = [];
          stack = stack.filter(function (entry) { return visible.indexOf(entry.back) >= 0; });
          visible.forEach(function (back) {
            if (!stack.some(function (entry) { return entry.back === back; })) {
              stack.push({ back: back, opener: back.contains(document.activeElement) ? previousFocus : document.activeElement });
            }
          });
          stack.forEach(function (entry, index) { entry.back.style.zIndex = String(1200 + index); });
          var top = stack.length ? stack[stack.length - 1].back : null;
          Array.prototype.forEach.call(document.body.children, function (node) {
            if (top && node !== top && !node.contains(top) && !/^(SCRIPT|STYLE)$/.test(node.tagName)) {
              blocked.push({ node: node, wasInert: node.hasAttribute('inert') });
              node.setAttribute('inert', '');
            }
          });
          if (closing.length) {
            var target = closing[closing.length - 1].opener;
            if ((!target || !target.isConnected) && !top) {
              target = !$('viewApp').classList.contains('hidden') ? $('player') : $('viewLanding');
              if (target) target.tabIndex = -1;
            }
            if (target && target.isConnected && !target.closest('[inert]') && (!top || top.contains(target))) {
              try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
            }
          }
          if (top && !top.contains(document.activeElement)) focusBox(top);
        }
        new MutationObserver(function (mutations) {
          if (mutations.some(function (m) {
            return m.type === 'childList' || (m.target.matches &&
              m.target.matches('.modal-backdrop, .celebration-overlay'));
          })) sync();
        }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        document.addEventListener('focusin', function () {
          previousFocus = lastFocus; lastFocus = document.activeElement;
          var top = stack.length ? stack[stack.length - 1].back : null;
          if (top && !top.contains(document.activeElement)) focusBox(top);
        });
        document.addEventListener('keydown', function (e) {
          var top = stack.length ? stack[stack.length - 1].back : null;
          if (!top || e.key !== 'Tab') return;
          var items = Array.prototype.slice.call(top.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]'))
            .filter(function (n) { return n.tabIndex >= 0 && !n.disabled && !n.closest('.hidden, [hidden], [inert]') && n.getClientRects().length; });
          if (!items.length) { e.preventDefault(); focusBox(top); return; }
          var first = items[0], last = items[items.length - 1];
          if (e.shiftKey && (document.activeElement === first || items.indexOf(document.activeElement) < 0)) {
            e.preventDefault(); last.focus();
          } else if (!e.shiftKey && (document.activeElement === last || items.indexOf(document.activeElement) < 0)) {
            e.preventDefault(); first.focus();
          }
        }, true);
      })();
