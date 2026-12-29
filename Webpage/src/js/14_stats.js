/* ==========================================================
   14_stats.js — TongueBlock Anonymous Community Stats Engine
   - 100% Cookieless, IP-free, non-blocking telemetry.
   - Same-origin on https; a standalone file:// copy posts to the production
     endpoint when the device is online, and stays silent when it is not.
   - Respects navigator.doNotTrack and Global Privacy Control.
   - Batching: events are queued and sent as one request per session (or every 5 minutes)
     instead of one request per event — see the Workers KV write budget note below.
   - A "visit" is counted once per page session AND on a return to the app after
     a gap (see `visit()`): an installed PWA is usually *resumed*, never reloaded,
     so a boot-only ping counted one visit for the lifetime of the install.
   ========================================================== */

var Stats = (function () {
  var STATS_API_ORIGIN = 'https://tongueblock.pages.dev'; // Production Cloudflare endpoint
  var CACHE_KEY = 'tongueblock.community_stats';
  var LAST_VISIT_KEY = 'tongueblock.stats.lastVisit';
  var VISIT_GAP_MS = 30 * 60 * 1000;   // a return after this long counts as a new visit

  /* ---------- Why events are batched ----------
     Each POST to `/api/stats` is one KV read *and* one KV write on the same key, and the
     Workers KV free plan allows only 1,000 writes/day (and 1 write/second to any one key).
     One POST per mode tap spent that daily budget on a handful of learners — Cloudflare
     warned at 50% of the limit — so events now accumulate here and leave in a single
     request, bounded by `FLUSH_MAX_AGE_MS` and flushed when the page is hidden. */
  var FLUSH_MAX_AGE_MS = 5 * 60 * 1000;
  var FETCH_MIN_GAP_MS = 30 * 1000;    // re-opening the Stats tab must not re-read KV
  var MAX_EVENT_COUNT = 50;            // mirrors the server's per-counter cap
  var MAX_EVENT_ENTRIES = 12;          // visit + 5 downloads + 4 modalities + 2 milestones

  var pending = Object.create(null);   // pending[category][action] = count
  var flushTimer = null;
  var lastLive = null;
  var lastFetchAt = 0;

  function endpointUrl() {
    return PRIVATE_INTEGRATION ? '' : (isOnlineHost() ? '' : STATS_API_ORIGIN) + '/api/stats';
  }

  function isOnlineHost() {
    return window.location.protocol.startsWith('http') &&
           window.location.hostname !== 'localhost' &&
           window.location.hostname !== '127.0.0.1';
  }

  function dntActive() {
    return navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
  }

  /* Queue an anonymous event for the next flush. Returns true when the event was accepted,
     so a caller can distinguish "will be counted" from "suppressed" (Do Not Track, offline,
     or a browser with neither `sendBeacon` nor `fetch`). */
  function track(category, action) {
    if (!endpointUrl() || !category || !action) return false;
    if (dntActive()) return false;
    /* A failed POST is invisible to the learner but shows up in the console as a network
       error on every tap while the device is offline, so queue nothing at all. */
    if (typeof navigator.onLine === 'boolean' && !navigator.onLine) return false;
    if (typeof fetch !== 'function' && typeof navigator.sendBeacon !== 'function') return false;

    var bucket = pending[category] || (pending[category] = Object.create(null));
    bucket[action] = (bucket[action] || 0) + 1;
    scheduleFlush();
    return true;
  }

  /* Put events the transport refused back on the queue, so a beacon the browser dropped is
     not silently lost. */
  function requeue(events) {
    for (var i = 0; i < events.length; i++) {
      var ev = events[i];
      var bucket = pending[ev.category] || (pending[ev.category] = Object.create(null));
      bucket[ev.action] = (bucket[ev.action] || 0) + ev.count;
    }
    scheduleFlush();
  }

  function scheduleFlush() {
    if (flushTimer) return;
    try {
      flushTimer = setTimeout(function () { flushTimer = null; flush(); }, FLUSH_MAX_AGE_MS);
    } catch (e) { flushTimer = null; }
  }

  /* Send every queued counter in one request. The whole queue is detached first so an event
     raised while the request is in flight lands in the next batch instead of being dropped;
     a refused transport puts the detached batch back. */
  function flush() {
    if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }

    var snapshot = pending;
    pending = Object.create(null);

    var events = [];
    for (var category in snapshot) {
      if (!Object.prototype.hasOwnProperty.call(snapshot, category)) continue;
      var bucket = snapshot[category];
      for (var action in bucket) {
        if (!Object.prototype.hasOwnProperty.call(bucket, action)) continue;
        events.push({
          category: category,
          action: action,
          count: Math.min(bucket[action], MAX_EVENT_COUNT)
        });
      }
    }
    if (!events.length) return true;

    /* The server rejects a batch over `MAX_EVENT_ENTRIES`; the whitelist bounds the number of
       distinct counters so this cannot normally trip, but merge the overflow back rather than
       throwing the extra events away. */
    if (events.length > MAX_EVENT_ENTRIES) {
      requeue(events.slice(MAX_EVENT_ENTRIES));
      events = events.slice(0, MAX_EVENT_ENTRIES);
    }

    var endpoint = endpointUrl();
    var payload = JSON.stringify({ events: events, ts: Date.now() });
    var sent = false;

    try {
      if (typeof navigator.sendBeacon === 'function') {
        /* A plain string keeps this a CORS "simple request" (text/plain). A Blob typed
           `application/json` would demand a preflight that a beacon cannot complete from a
           file:// page, and the function parses the body as JSON regardless of its type. */
        sent = navigator.sendBeacon(endpoint, payload) === true;
      }
      if (!sent && typeof fetch === 'function') {
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
          mode: 'cors'
        }).then(function (res) {
          if (!res.ok) requeue(events);
        }).catch(function () { requeue(events); });
        return true;
      }
    } catch (e) {
      // Never crash or affect user flow on network failure
    }
    if (!sent) requeue(events);
    return sent;
  }

  /* A modality is counted once per page session, not once per tap. Re-tapping the mode the
     learner is already in (and the L/M shortcut cycle) used to fire a request each time, and
     the Settings bars read as "sessions that used this modality". The written test zone has
     no mode button of its own, so it reports through this same gate. */
  function modality(mode) {
    var key = 'tb_mod_' + mode;
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
    } catch (e) { /* storage refused: fall through and count this session's first tap */ }
    return track('modality', mode);
  }

  /* Flush when the page is hidden rather than on a timer alone: a phone session may never
     reload, and `pagehide` is the last reliable moment a beacon can leave the page (iOS
     never fires `unload` for a backgrounded PWA). */
  function flushNow() { try { flush(); } catch (e) {} }
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushNow();
    });
    window.addEventListener('pagehide', flushNow);
  } catch (e) {}

  /* ---------- Visit counting ----------
     Two rules, both required for an installed PWA to be counted honestly:
     1. Once per page session — the original behaviour, so a page load is one visit.
     2. On a return to the app after `VISIT_GAP_MS` — an iOS home-screen app is resumed
        from the task switcher, its page never reloads, and its sessionStorage survives,
        so rule 1 alone counted exactly one visit for the lifetime of the installation.
     The timestamp is kept in localStorage, so it spans sessions, and it is written only
     when the beacon was actually queued. */
  function noteVisit() {
    try {
      var last = Number(localStorage.getItem(LAST_VISIT_KEY) || 0) || 0;
      if (Date.now() - last < VISIT_GAP_MS) return false;
      var queued = track('visit', 'online_pwa');
      if (queued) localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
      return queued;
    } catch (e) { return false; }
  }

  function visit() {
    try {
      if (sessionStorage.getItem('tb_visit_pinged')) return noteVisit();
      var queued = track('visit', 'online_pwa');
      sessionStorage.setItem('tb_visit_pinged', '1');
      if (queued) localStorage.setItem(LAST_VISIT_KEY, String(Date.now()));
      return queued;
    } catch (e) {
      /* Storage refused (private mode): still try the visit once. */
      return track('visit', 'online_pwa');
    }
  }

  /* Fetch latest stats with cache fallback */
  function fetchStats(callback) {
    var cached = null;
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) cached = JSON.parse(raw);
    } catch (e) {}

    var endpoint = endpointUrl();

    if (!endpoint || (typeof navigator.onLine === 'boolean' && !navigator.onLine)) {
      if (callback) callback(cached, false);
      return;
    }

    if (typeof fetch !== 'function') {
      if (callback) callback(cached, false);
      return;
    }

    /* Every GET is one KV read (100,000/day on the free plan), and this panel re-renders on
       each tab switch. Re-opening it within `FETCH_MIN_GAP_MS` reuses the last live payload
       instead of reading KV again — the same freshness window the endpoint's own
       `max-age=60` advertises, but enforced on a request that bypasses the HTTP cache. */
    if (lastLive && Date.now() - lastFetchAt < FETCH_MIN_GAP_MS) {
      if (callback) callback(lastLive, true /* isLive */);
      return;
    }

    /* The endpoint advertises max-age=60, but this view is titled "Live Sync" — bypass the
       HTTP cache so a learner who just finished a lesson sees their own increment. */
    fetch(endpoint, { mode: 'cors', cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data && !data.error) {
          lastLive = data;
          lastFetchAt = Date.now();
          try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) {}
          if (callback) callback(data, true /* isLive */);
        } else if (cached) {
          if (callback) callback(cached, false /* isCached */);
        } else {
          if (callback) callback(data, false);
        }
      })
      .catch(function () {
        if (cached && callback) callback(cached, false /* isCached */);
        else if (callback) callback(null, false);
      });
  }

  function formatNum(num) {
    if (typeof num !== 'number' || isNaN(num)) return '0';
    return num.toLocaleString();
  }

  /* ---------- Community milestone ----------
     Two cumulative counters that `/api/stats` actually records:
     `milestone/lesson_complete` (a finished lesson) and
     `milestone/test_certified` (a passed stage/level assessment). They are
     anonymous EVENT counts — a replayed lesson or a passing retake increments
     them again — so the block never calls them learners or sentences. The
     targets below are presentation-only; nothing new is sent to the service. */
  var MILESTONE_SECTION_ID = 'statsMilestoneSection';
  var MILESTONE_NOTE_ID = 'statsMilestoneNote';
  var MILESTONE_BARS = [
    {
      key: 'lesson_complete',
      label: 'Lessons completed',
      target: 10000,
      icon: 'check',
      unit: 'lessons completed',
      caption: 'Anonymously counted finished-lesson events. Replaying a lesson adds another.'
    },
    {
      key: 'test_certified',
      label: 'Assessments passed',
      target: 1000,
      icon: 'test',
      unit: 'assessments passed',
      caption: 'Anonymously counted passed stage or level assessments. A passing retake adds another.'
    }
  ];

  /* Defensive counter read: a missing, null, non-numeric or negative value is 0. */
  function safeEventCount(value) {
    var n = Number(value);
    if (!isFinite(n) || n <= 0) return 0;
    return Math.floor(n);
  }

  /* Percentage of a target, always an integer inside 0–100. */
  function milestonePct(count, target) {
    if (!isFinite(target) || target <= 0) return 0;
    var pct = Math.round((count / target) * 100);
    if (!isFinite(pct)) return 0;
    return Math.max(0, Math.min(100, pct));
  }

  /* Build/refresh the "Community milestone" block inside the stats tab. Only
     called after a usable payload has arrived; a failed fetch is handled by
     renderTab's early return, so cached/offline state is left untouched. */
  function renderMilestones(data) {
    var panel = document.querySelector('[data-settings-panel="stats"]');
    if (!panel) return;

    var section = panel.querySelector('#' + MILESTONE_SECTION_ID);
    var milestones = data && data.milestones;

    /* No `milestones` object — or one that carries neither known counter (a
       stale cache from before the counters existed) — cannot back an honest
       bar. Draw nothing rather than a bar built from unknown data. */
    var hasCounter = milestones && typeof milestones === 'object' &&
      (Object.prototype.hasOwnProperty.call(milestones, 'lesson_complete') ||
       Object.prototype.hasOwnProperty.call(milestones, 'test_certified'));

    if (!hasCounter) {
      if (section && section.parentNode) section.parentNode.removeChild(section);
      return;
    }

    if (!section) {
      section = document.createElement('div');
      section.id = MILESTONE_SECTION_ID;
      section.className = 'stats-section';
      section.setAttribute('role', 'group');
      section.setAttribute('aria-labelledby', 'statsMilestoneTitle');
      section.setAttribute('aria-describedby', MILESTONE_NOTE_ID);

      /* Lead with the milestone block, directly under the three headline cards. */
      var grid = panel.querySelector('.stats-grid');
      if (grid && grid.parentNode === panel) panel.insertBefore(section, grid.nextSibling);
      else panel.appendChild(section);
    }

    section.innerHTML = '';

    var title = document.createElement('div');
    title.className = 'settings-group-title';
    title.id = 'statsMilestoneTitle';
    title.innerHTML = '<span class="ic" data-icon="trophy"></span> Community milestone';
    section.appendChild(title);

    var group = document.createElement('div');
    group.className = 'stats-bar-group';

    MILESTONE_BARS.forEach(function (item) {
      var count = safeEventCount(milestones[item.key]);
      var pct = milestonePct(count, item.target);
      var countText = formatNum(count) + ' of ' + formatNum(item.target);

      var row = document.createElement('div');
      row.className = 'stats-bar-row';
      /* Reuses the tab's existing bar classes so the block follows the sheet's
         spacing and typography without a CSS-file change. The header may wrap
         on a narrow phone instead of squeezing "Assessments passed" and its
         count onto one overflowing line. */
      row.innerHTML =
        '<div class="stats-bar-header" style="flex-wrap:wrap;gap:2px 10px">' +
          '<span class="stats-bar-label"><span class="ic" data-icon="' + item.icon + '"></span>' + item.label + '</span>' +
          '<span class="stats-bar-count" style="white-space:nowrap">' + countText + '</span>' +
        '</div>' +
        '<div class="stats-bar-track" role="progressbar" aria-label="' + item.label + '"' +
          ' aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"' +
          ' aria-valuetext="' + countText + ' ' + item.unit + '">' +
          '<div class="stats-bar-fill" style="width:' + pct + '%;background:linear-gradient(90deg, var(--accent), var(--accent-ink))"></div>' +
        '</div>' +
        '<p style="margin:0;font-size:0.72rem;line-height:1.45;color:var(--muted)">' + item.caption + '</p>';
      group.appendChild(row);
    });

    section.appendChild(group);

    var note = document.createElement('p');
    note.id = MILESTONE_NOTE_ID;
    note.style.margin = '0';
    note.style.fontSize = '0.72rem';
    note.style.lineHeight = '1.45';
    note.style.color = 'var(--muted)';
    note.textContent = uiT('ux_CountsAreAnonymousAggregate');
    section.appendChild(note);

    if (typeof ICONS !== 'undefined' && ICONS.hydrate) ICONS.hydrate(section);
  }

  /* Render the Community Stats Tab in Settings Hub */
  function renderTab() {
    var visitsEl = $('statsVisitsVal');
    var downloadsEl = $('statsDownloadsVal');
    var lessonsEl = $('statsLessonsVal');
    var syncPill = $('statsSyncPill');
    var syncText = $('statsSyncText');
    var downloadBars = $('statsDownloadBars');
    var modalityBars = $('statsModalityBars');

    if (!visitsEl) return;

    if (syncText) syncText.textContent = uiT('ux_Connecting');
    if (syncPill) {
      syncPill.className = 'stats-pill-sync sync-loading';
    }

    fetchStats(function (data, isLive) {
      /* Do Not Track suppresses this device's writes, so the pill must not claim the
         numbers include them — that silence is exactly what looked like "stats not
         syncing". Reading the aggregate is still fine. */
      var paused = dntActive();
      if (!data) {
        if (syncText) syncText.textContent = paused ? uiT('cs_paused') : uiT('cs_offline');
        if (syncPill) syncPill.className = 'stats-pill-sync sync-offline';
        return;
      }

      if (syncText) {
        syncText.textContent = paused
          ? uiT('cs_paused')
          : (isLive ? uiT('cs_live') : uiT('cs_cached'));
      }
      if (syncPill) {
        syncPill.className = 'stats-pill-sync ' + (paused ? 'sync-offline' : (isLive ? 'sync-live' : 'sync-cached'));
      }

      var visits = data.visits || 0;
      var dls = data.downloads || {};
      var totalDls = (dls.full || 0) + (dls.fi || 0) + (dls.et || 0) + (dls.ne || 0) + (dls.progress_json || 0);
      var milestones = data.milestones || {};
      var lessons = milestones.lesson_complete || 0;
      var mods = data.modalities || {};

      if (visitsEl) visitsEl.textContent = formatNum(visits);
      if (downloadsEl) downloadsEl.textContent = formatNum(totalDls);
      if (lessonsEl) lessonsEl.textContent = formatNum(lessons);

      // Render Download Bars
      if (downloadBars) {
        downloadBars.innerHTML = '';
        var dlItems = [
          { label: 'Complete Edition (All Languages)', count: dls.full || 0, icon: 'globe' },
          { label: 'Finnish Standalone (Suomi)', count: dls.fi || 0, icon: 'book' },
          { label: 'Estonian Standalone (Eesti)', count: dls.et || 0, icon: 'book' },
          { label: 'Nepali Standalone (नेपाली)', count: dls.ne || 0, icon: 'book' },
          { label: 'Progress Backups (.json)', count: dls.progress_json || 0, icon: 'backup' }
        ];
        var maxDl = Math.max.apply(Math, dlItems.map(function (x) { return x.count; })) || 1;
        dlItems.forEach(function (item) {
          var pct = Math.round((item.count / maxDl) * 100);
          var row = document.createElement('div');
          row.className = 'stats-bar-row';
          row.innerHTML =
            '<div class="stats-bar-header">' +
              '<span class="stats-bar-label"><span class="ic" data-icon="' + item.icon + '"></span>' + item.label + '</span>' +
              '<span class="stats-bar-count">' + formatNum(item.count) + '</span>' +
            '</div>' +
            '<div class="stats-bar-track">' +
              '<div class="stats-bar-fill stats-fill-download" style="width:' + Math.max(pct, 4) + '%"></div>' +
            '</div>';
          downloadBars.appendChild(row);
        });
      }

      // Render Modality Bars
      if (modalityBars) {
        modalityBars.innerHTML = '';
        var modItems = [
          { label: 'Word Blocks', count: mods.block || 0, icon: 'block' },
          { label: 'Spoken Aloud', count: mods.spoken || 0, icon: 'spoken' },
          { label: 'Match Drill', count: mods.match || 0, icon: 'match' },
          { label: 'Written Typing', count: mods.written || 0, icon: 'written' }
        ];
        var maxMod = Math.max.apply(Math, modItems.map(function (x) { return x.count; })) || 1;
        modItems.forEach(function (item) {
          var pct = Math.round((item.count / maxMod) * 100);
          var row = document.createElement('div');
          row.className = 'stats-bar-row';
          row.innerHTML =
            '<div class="stats-bar-header">' +
              '<span class="stats-bar-label"><span class="ic" data-icon="' + item.icon + '"></span>' + item.label + '</span>' +
              '<span class="stats-bar-count">' + formatNum(item.count) + '</span>' +
            '</div>' +
            '<div class="stats-bar-track">' +
              '<div class="stats-bar-fill stats-fill-modality" style="width:' + Math.max(pct, 4) + '%"></div>' +
            '</div>';
          modalityBars.appendChild(row);
        });
      }

      /* Milestone bars use only counters the service already records. On a
         failed fetch the callback returned above, so a cached/previous render
         (if any) is left exactly as it was. */
      renderMilestones(data);

      if (typeof ICONS !== 'undefined' && ICONS.hydrate) {
        ICONS.hydrate(downloadBars);
        ICONS.hydrate(modalityBars);
      }
    });
  }

  return {
    track: track,
    modality: modality,
    flush: flush,
    visit: visit,
    fetch: fetchStats,
    renderTab: renderTab,
    dntActive: dntActive
  };
})();

