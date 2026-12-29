      /* ---------- Modal Scroll-Bleed Prevention (iOS) ----------
         Native apps never let the page behind a modal scroll.
         A MutationObserver watches all .modal-backdrop elements:
         when any becomes visible → lock body; when all hidden → unlock.
         Works with the body.modal-active CSS in 09_native.css.        */
      (function () {
        var modals = document.querySelectorAll('.modal-backdrop');
        if (!modals.length) return;
        function sync() {
          var anyOpen = false;
          document.querySelectorAll('.modal-backdrop, .celebration-overlay').forEach(function (m) { if (!m.classList.contains('hidden')) anyOpen = true; });
          if (anyOpen) {
            if (!document.body.classList.contains('modal-active')) {
              document.body.style.setProperty('--scroll-y', window.scrollY + 'px');
              document.body.classList.add('modal-active');
            }
          } else {
            if (document.body.classList.contains('modal-active')) {
              document.body.classList.remove('modal-active');
              var sy = parseInt(document.body.style.getPropertyValue('--scroll-y') || '0', 10);
              document.body.style.removeProperty('--scroll-y');
              window.scrollTo(0, sy);
            }
          }
        }
        var obs = new MutationObserver(sync);
        obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      })();

      /* ---------- iOS PWA Lock-Screen Scroll-Freeze Workaround ----------
         iOS WebKit has a compositing bug where standalone PWAs lose their
         scroll layer after the device screen is locked and then unlocked.
         We listen for the page becoming visible again and force a micro
         reflow of the overflow property, which re-establishes the scroll
         compositor layer without any visible flicker.                      */
      (function () {
        if (!window.navigator.standalone && !window.matchMedia('(display-mode: standalone)').matches) return;
        document.addEventListener('visibilitychange', function () {
          if (document.visibilityState !== 'visible') return;
          // Clean up any orphaned drawer state if returning while drawer isn't actually open
          if (document.body.classList.contains('drawer-active')) {
            var sb = $('appSidebar');
            var vApp = $('viewApp');
            if (!sb || !sb.classList.contains('drawer-open') || (vApp && vApp.classList.contains('hidden'))) {
              if (typeof closeSidebar === 'function') closeSidebar();
              else document.body.classList.remove('drawer-active');
            }
          }
          // Skip if a modal scroll-lock is active (body is position:fixed)
          if (document.body.classList.contains('modal-active')) return;
          var el = document.scrollingElement || document.documentElement;
          var prev = el.style.overflow;
          el.style.overflow = 'hidden';
          // Force layout recalc — reading offsetHeight after a style change
          // compels WebKit to rebuild the compositing layer tree
          void el.offsetHeight;
          el.style.overflow = prev;
        });
      })();

      /* ---------- Course-title readings (AGENTS.md §2.15) ----------
         Lesson titles and stage names are course data printed as plain text by the roadmap,
         stage headers, breadcrumbs, ⌘K results, report rows and the celebration — so a Nepali
         title such as `Lesson 4 — Saying no: होइन and छैन` used to reach the learner as bare
         Devanagari. Annotate exactly those two fields once, at boot, from the same course-paired
         readings every other surface uses (never a guess: a word the course has never paired
         stays bare). Because the fields become plain strings, every renderer — and the search
         index — carries the reading without a per-surface edit. The check is text-driven, so a
         Latin-script course skips the whole path. The language is passed explicitly: a learner
         may have Finnish active while a Nepali title is being annotated. */
      (function annotateCourseTitles() {
        try {
          var langs = (typeof COURSE !== 'undefined' && COURSE.languages) || [];
          langs.forEach(function (lang) {
            if (!languageHasRomanTier(lang.id)) return;
            (lang.levels || []).forEach(function (lv) {
              (lv.days || []).forEach(function (d) {
                if (d.title) d.title = romanAnnotatedText(d.title, lang.id, { bracket: true });
                if (d.module) d.module = romanAnnotatedText(d.module, lang.id, { bracket: true });
              });
            });
          });
        } catch (e) { }
      })();

      // BEGIN RESPONSIVE VIEWPORT
      // No persistence: these values describe this window and its on-screen keyboard only.
      var responsiveViewportBaseline = 0;
      var responsiveViewportWidth = 0;
      var responsiveViewportQueued = false;
      function syncResponsiveViewport() {
        var root = document.documentElement, vv = window.visualViewport;
        var active = document.activeElement;
        var editable = !!(active && (active.isContentEditable ||
          (/^(INPUT|TEXTAREA)$/.test(active.tagName) && !active.readOnly && !active.disabled &&
          !/^(checkbox|radio|range|button|submit|reset|file|color|hidden)$/.test(active.type || 'text'))));
        var height = vv ? vv.height : window.innerHeight;
        var width = vv ? vv.width : window.innerWidth;
        var zoomed = vv && Math.abs(vv.scale - 1) > 0.05;
        if (zoomed) {
          root.style.removeProperty('--viewport-height');
          root.style.setProperty('--keyboard-inset', '0px');
          root.style.setProperty('--viewport-offset-top', '0px');
          document.body.classList.remove('keyboard-open');
          return;
        }
        if (!editable || Math.abs(width - responsiveViewportWidth) > 80) responsiveViewportBaseline = height;
        responsiveViewportWidth = width;
        var top = vv ? vv.offsetTop : 0;
        var layoutHeight = Math.max(window.innerHeight || 0, root.clientHeight || 0);
        var inset = vv ? Math.max(0, layoutHeight - height - top) : 0;
        var keyboard = editable && (responsiveViewportBaseline - height > 120 || inset > 120);
        root.style.setProperty('--viewport-height', Math.round(height) + 'px');
        root.style.setProperty('--viewport-offset-top', Math.round(top) + 'px');
        root.style.setProperty('--keyboard-inset', keyboard ? Math.round(inset) + 'px' : '0px');
        document.body.classList.toggle('keyboard-open', keyboard);
        if (typeof measurePlayerChrome === 'function') measurePlayerChrome();
      }
      function initResponsiveViewport() {
        function schedule() {
          if (responsiveViewportQueued) return;
          responsiveViewportQueued = true;
          requestAnimationFrame(function () { responsiveViewportQueued = false; syncResponsiveViewport(); });
        }
        window.addEventListener('resize', schedule);
        document.addEventListener('focusin', schedule);
        document.addEventListener('focusout', schedule);
        if (window.visualViewport) {
          window.visualViewport.addEventListener('resize', schedule);
          window.visualViewport.addEventListener('scroll', schedule);
        }
        syncResponsiveViewport();
      }
      // END RESPONSIVE VIEWPORT

      /* ---------- Boot ---------- */
      load();
      applyTheme();
      /* Additive display preferences are classes on <body>, so they can be applied right
         after the profile is hydrated — before the first view renders. */
      if (typeof applyDisplayPreferences === 'function') applyDisplayPreferences();
      // Fills the `[data-icon]` placeholders in template.html from the icon library,
      // so static chrome draws from 00_icons.js instead of pasting its own <svg>.
      ICONS.hydrate();
      // `restore`, not `setEnabled`: this must adopt the stored mute preference without
      // persisting, because a write here would land before `P` is restored below and
      // reset the saved prompt position for the active lesson.
      Sound.restore(state.sfxMuted);
      if (level() && state.day >= level().days.length) state.day = 0;
      var savedPos = state.positions && state.positions[dk()];
      var d = day();
      var maxP = (d && d.prompts) ? Math.max(0, d.prompts.length - 1) : 0;
      var restoreIdx = (typeof savedPos === 'number') ? Math.min(savedPos, maxP) : 0;
      P = { i: restoreIdx, s: 0 };
      showLanding(1);
      initResponsiveViewport();

      /* Local boot timing: from the earliest inline script to the moment the Home screen is
         rendered. Used only by Settings ▸ About; it makes the "measure before optimising"
         step of the perf work reproducible on any device, and it is never sent anywhere. */
      var bootTimingMs = 0;
      try {
        if (window.performance && performance.now && typeof window.__TB_BOOT_T0 === 'number') {
          bootTimingMs = Math.max(0, performance.now() - window.__TB_BOOT_T0);
        }
      } catch (e) { }

      /* ---------- Read-only diagnostics ----------
         Support, automated tests and the "measure before optimising" work need the same
         numbers the UI derives, without mutating anything. This exposes summaries only:
         achievement counts, the review schedule (already visible in the Polish Hub) and the
         storage health from the last save. No prompt text beyond what is on screen, no
         identifiers, no mutation API. */
      try {
        window.TB = {
          version: APP_VERSION,
          /* Read-only audio health for Settings ▸ About and for bug reports. Hands-free's
             screen-off behaviour is otherwise invisible on the phone that shows the bug:
             these accessors expose the keep-alive carrier, the voice route and the local
             event ring without any mutation API. */
          audioHealth: function () {
            var tts = null;
            try { tts = (typeof TTS !== 'undefined' && TTS.audioHealth) ? TTS.audioHealth() : null; } catch (e) {}
            var hf = null;
            try {
              hf = {
                active: !!(typeof autoPlay !== 'undefined' && autoPlay.active),
                phase: (typeof autoPlay !== 'undefined' && autoPlay.phase) || 'idle',
                rep: (typeof autoPlay !== 'undefined' && autoPlay.currentRep) || 0,
                promptIdx: (typeof P !== 'undefined' && P && typeof P.i === 'number') ? P.i : null,
                loop: !!(typeof state !== 'undefined' && state.loopLesson),
                hidden: document.visibilityState === 'hidden'
              };
            } catch (e) {}
            return { tts: tts, handsFree: hf, online: navigator.onLine !== false };
          },
          audioLog: function () {
            try { return (typeof TTS !== 'undefined' && TTS.audioLog) ? TTS.audioLog() : []; } catch (e) { return []; }
          },
          audioLogText: function () {
            try { return (typeof TTS !== 'undefined' && TTS.audioLogLines) ? TTS.audioLogLines().join('\n') : ''; } catch (e) { return ''; }
          },
          activity: function () { return activitySummary(); },
          review: function () {
            return {
              summary: polishScheduleSummary(),
              items: collectPolishItems().map(function (it) {
                return {
                  langId: it.langId, levelId: it.levelId,
                  dayIdx: it.dayIdx, promptIdx: it.promptIdx,
                  box: it.box, due: it.due, dueNow: it.dueNow,
                  misses: it.misses, flagged: it.flagged
                };
              })
            };
          },
          storage: function () { return storageHealth(); },
          perf: function () {
            var nav = null;
            try { nav = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null; } catch (e) { }
            var bootMs = Math.max(0, Math.round(bootTimingMs));
            var nowMs = (window.performance && performance.now) ? Math.round(performance.now()) : 0;
            return {
              bootMs: bootMs,
              sinceStartMs: nowMs,
              domContentLoadedMs: (nav && nav.domContentLoadedEventEnd) ? Math.round(nav.domContentLoadedEventEnd) : null,
              loadMs: (nav && nav.loadEventEnd) ? Math.round(nav.loadEventEnd) : null,
              /* Browsers report a file:// navigation's own size as transferSize; only an
                 HTTP(S) transfer is a real network figure. */
              transferKb: (nav && nav.transferSize && window.location.protocol.indexOf('http') === 0) ? Math.round(nav.transferSize / 1024) : null,
              profileBytes: storageHealth().bytes,
              languages: (COURSE.languages || []).length,
              levels: (COURSE.languages || []).reduce(function (n, c) { return n + (c.levels || []).length; }, 0),
              lessons: (COURSE.languages || []).reduce(function (n, c) {
                return n + (c.levels || []).reduce(function (m, lv) { return m + (lv.days || []).length; }, 0);
              }, 0),
              hardwareConcurrency: navigator.hardwareConcurrency || null,
              deviceMemory: navigator.deviceMemory || null,
              online: navigator.onLine !== false,
              protocol: window.location.protocol
            };
          },
          cursor: function () {
            return {
              lang: state.lang,
              level: state.level,
              day: state.day,
              index: P.i,
              reviewMode: !!state.filterHesitated,
              test: (typeof activeTest !== 'undefined' && activeTest) ? {
                type: activeTest.type,
                title: activeTest.title,
                total: activeTest.prompts ? activeTest.prompts.length : 0,
                restoreCursor: activeTest.restoreCursor || null
              } : null
            };
          }
        };
      } catch (e) { }

      // Anonymous visit ping. Deferred by a tick: this boot block runs while 12_app.js is
      // evaluated, but `Stats` lives in 14_stats.js, which the bundle has not reached yet.
      // `Stats.visit()` applies the one-per-session rule and, on a return after a gap, the
      // resume rule as well — an installed PWA is resumed rather than reloaded, so a
      // boot-only ping counted one visit for the lifetime of the installation.
      setTimeout(function () {
        try {
          if (typeof Stats !== 'undefined' && Stats.visit) Stats.visit();
        } catch (e) {}
      }, 0);

      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState !== 'visible') return;
        try {
          if (typeof Stats !== 'undefined' && Stats.visit) Stats.visit();
        } catch (e) {}
      });

      /* ---------- Service Worker PWA & Update Notification Engine ---------- */
      var newWorkerWaiting = null;
      function showUpdateBanner(worker) {
        newWorkerWaiting = worker;
        try { Sfx.play('sys_update_ready'); } catch (e) { }
        var banner = $('updateBanner');
        if (banner) banner.classList.remove('hidden');
      }

      function triggerUpdate() {
        var btn = $('updateNowBtn');
        if (btn) {
          Sfx.play('ui_tap_primary');
          btn.textContent = uiT('ux_Updating');
          btn.disabled = true;
        }
        if (newWorkerWaiting) {
          try {
            newWorkerWaiting.postMessage({ type: 'SKIP_WAITING' });
          } catch (e) {}
        }
        // Fallback reload if controllerchange doesn't fire within 600ms
        setTimeout(function () {
          window.location.reload();
        }, 600);
      }

      var updateNowBtn = $('updateNowBtn');
      if (updateNowBtn) {
        updateNowBtn.addEventListener('click', triggerUpdate);
      }
      var updateDismissBtn = $('updateDismissBtn');
      if (updateDismissBtn) {
        updateDismissBtn.addEventListener('click', function () {
          Sfx.play('ui_tap_secondary');
          var banner = $('updateBanner');
          if (banner) banner.classList.add('hidden');
        });
      }

      /* Connectivity transitions. The app is offline-first, so losing the network only costs the
         neural voice — a quiet cue is enough to explain why the speech changed. */
      window.addEventListener('online', function () { Sfx.play('sys_online'); });
      window.addEventListener('offline', function () { Sfx.play('sys_offline'); });

      // Register Service Worker for PWA (only when served via HTTP/HTTPS)
      if ('serviceWorker' in navigator && (window.location.protocol === 'http:' || window.location.protocol === 'https:')) {
        function registerWorker() {
          navigator.serviceWorker.register('./sw.js').then(function (reg) {
            // 1. If a new worker is already waiting from a previous background download
            if (reg.waiting && navigator.serviceWorker.controller) {
              showUpdateBanner(reg.waiting);
            }

            // 2. If a new update is found while using the app
            reg.addEventListener('updatefound', function () {
              var installingWorker = reg.installing;
              if (!installingWorker) return;
              installingWorker.addEventListener('statechange', function () {
                if (installingWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  showUpdateBanner(installingWorker);
                }
              });
            });

            // 3. Auto-check for updates whenever user returns to the app (PWA wake-up)
            document.addEventListener('visibilitychange', function () {
              if (document.visibilityState === 'visible') {
                reg.update().catch(function () {});
              }
            });
            window.addEventListener('focus', function () {
              reg.update().catch(function () {});
            });

            // 4. Periodic background update check every 30 minutes
            setInterval(function () {
              reg.update().catch(function () {});
            }, 30 * 60 * 1000);
          }).catch(function () {});

          // When the new worker takes control, reload cleanly to load the fresh version
          var refreshing = false;
          navigator.serviceWorker.addEventListener('controllerchange', function () {
            if (refreshing) return;
            refreshing = true;
            window.location.reload();
          });
        }
        if (document.readyState === 'complete') registerWorker();
        else window.addEventListener('load', registerWorker);
      }

