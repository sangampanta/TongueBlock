      /* ==========================================================
         00_icons.js — TongueBlock Brand Icon Library
         All icons: outlined stroke-based, currentColor, 24×24 viewBox.
         Loaded before all other modules (build.py sorts by filename).

         Usage:
           ICONS.get('search')          → <svg> DOM element (cloned)
           ICONS.svg('search')          → raw SVG string (for innerHTML)
           ICONS.el('search', 'ic-sm') → <svg> with extra CSS class
         ========================================================== */

      var ICONS = (function () {

        /* --- Icon path definitions ---
           Each value is the inner SVG markup (paths, circles, etc.)
           that goes inside a 24×24 viewBox with stroke="currentColor".
           Stroke weight: 2px. linecap & linejoin: round.              */
        var _defs = {

          /* ── Navigation & Chrome ── */
          home:     '<path d="M3 11.5L12 3l9 8.5V21a1 1 0 01-1 1H15v-6H9v6H4a1 1 0 01-1-1V11.5z"/>',
          search:   '<circle cx="11" cy="11" r="7"/><line x1="16.5" y1="16.5" x2="22" y2="22"/>',
          settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>',
          reports:  '<path d="M18 20V10M12 20V4M6 20v-6"/>',
          roadmap:  '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
          back:     '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 00-4-4H4"/>',
          close:    '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
          external: '<path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
          more:     '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',

          /* ── Learning Modes ── */
          spoken:   '<path d="M12 1a3 3 0 013 3v8a3 3 0 01-6 0V4a3 3 0 013-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
          block:     '<rect x="2" y="10" width="20" height="12" rx="2"/><rect x="6" y="6" width="4" height="4" rx="1"/><rect x="14" y="6" width="4" height="4" rx="1"/><line x1="2" y1="16" x2="22" y2="16"/>',
          match:    '<path d="M13 10h7l-7 7h7M4 14l5-5-5-5"/>',
          written:  '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>',

          /* ── Toolbar / Session Controls ── */
          handsfree: '<path d="M3 18v-6a9 9 0 0118 0v6"/><path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>',
          stop:      '<rect x="4" y="4" width="16" height="16" rx="2"/>',
          loop:      '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/>',
          /* Stage Radio: a broadcast mast — the loop that plays a whole stage, lesson after lesson. */
          radio_wave: '<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 010 8.49M7.76 16.24a6 6 0 010-8.49M19.07 4.93a10 10 0 010 14.14M4.93 19.07a10 10 0 010-14.14"/>',
          polish:    '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
          coach:     '<path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>',
          speed:     '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
          slow:      '<circle cx="12" cy="12" r="10"/><path d="M10 9h4M10 15h4"/><line x1="12" y1="6" x2="12" y2="9"/>',
          fast:      '<circle cx="12" cy="12" r="10"/><polyline points="10 8 15 12 10 16"/>',
          test:      '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>',
          reset:     '<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/>',
          reading:   '<path d="M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2z"/><path d="M22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z"/>',

          /* ── Settings Tabs & Misc ── */
          audio:    '<path d="M3 18v-6a9 9 0 0118 0v6"/><path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>',
          practice: '<path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 3.9 2.4-7.4L2 9.4h7.6L12 2z"/>',
          appearance:'<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
          backup:   '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
          shortcuts:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 10h3M14 10h3M7 14h5M15 14h2"/>',
          stats:    '<path d="M18 20V10M12 20V4M6 20v-6"/>',
          sound_on: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.07"/>',
          sound_off: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
          copy:     '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
          download: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
          upload:   '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
          trash:    '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>',
          warning:  '<path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
          check:    '<polyline points="20 6 9 17 4 12"/>',
          info:     '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
          rocket:   '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 012-3.95A12.88 12.88 0 0122 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 01-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
          launch:   '<polygon points="5 3 19 12 5 21 5 3"/>',
          broom:    '<path d="M20 3a1 1 0 00-1 1v13a3 3 0 11-6 0V4a1 1 0 00-2 0v8H5a3 3 0 000 6h1"/><path d="M8 12H5"/>',
          globe:    '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/>',

          /* ── TongueBlock-specific ── */
          brick:    '<rect x="3" y="13" width="18" height="7" rx="1.5"/><rect x="7" y="9" width="4" height="4" rx="1"/><rect x="13" y="9" width="4" height="4" rx="1"/>',
          trophy:   '<path d="M6 9H3l.5-5h17L21 9h-3"/><path d="M6 9a6 6 0 0012 0"/><path d="M12 15v4"/><path d="M8 19h8"/>',
          sparkle:  '<path d="M12 2l1.5 5.5L19 9l-5.5 1.5L12 16l-1.5-5.5L5 9l5.5-1.5L12 2z"/><path d="M5 2l.6 2.4L8 5l-2.4.6L5 8l-.6-2.4L2 5l2.4-.6L5 2z"/>',
          fire:     '<path d="M8.5 14.5A2.5 2.5 0 0011 17c1.38 0 2.5-1.12 2.5-2.5 0-1.63-1.5-3-1.5-4.5 0-1.2.8-2.2 1.5-3-1 1-2.5 2.5-2.5 4.5 0 1.25.5 2 .5 2.5s-.5 1-1 1a1 1 0 01-1-1c0-1.5 1-2.5 1-4C10.5 8 9 9.5 8 11a5.5 5.5 0 00.5 3.5z"/><path d="M12 2c1 3 4 4.5 4 8.5a6 6 0 11-12 0C4 6.5 8 4 12 2z"/>',
          flag:     '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
          book:     '<path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>',

          /* ── Motion, Progress & Status ── */
          play:      '<polygon points="6 4 20 12 6 20 6 4"/>',
          pause:     '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
          arrow_left:  '<line x1="20" y1="12" x2="4" y2="12"/><polyline points="11 5 4 12 11 19"/>',
          arrow_right: '<line x1="4" y1="12" x2="20" y2="12"/><polyline points="13 5 20 12 13 19"/>',
          chevron_down:  '<polyline points="6 9 12 15 18 9"/>',
          chevron_right: '<polyline points="9 6 15 12 9 18"/>',
          target:    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
          bolt:      '<polygon points="13 2 4 14 11 14 10 22 20 9 13 9 13 2"/>',
          sprout:    '<path d="M12 22V11"/><path d="M12 13c0-3.3 2.7-6 6-6h3c0 3.3-2.7 6-6 6h-3z"/><path d="M12 17c0-2.8-2.2-5-5-5H4c0 2.8 2.2 5 5 5h3z"/>',
          hourglass: '<path d="M7 3h10"/><path d="M7 21h10"/><path d="M8 3v3.5L11.5 12 8 17.5V21"/><path d="M16 3v3.5L12.5 12 16 17.5V21"/>',
          bulb:      '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 00-4.2 12.6c.7.5 1.2 1.4 1.2 2.4h6c0-1 .5-1.9 1.2-2.4A7 7 0 0012 2z"/>',
          star:      '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z"/>',
          eye:       '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
          eye_off:   '<path d="M17.9 17.9A10.4 10.4 0 0112 19c-6 0-10-7-10-7a18.5 18.5 0 015.1-5.9"/><path d="M9.9 4.2A10.6 10.6 0 0112 4c6 0 10 7 10 7a18.6 18.6 0 01-2.3 3.3"/><path d="M9.9 9.9a3 3 0 004.2 4.2"/><line x1="2" y1="2" x2="22" y2="22"/>',
          shuffle:   '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/>',
          monitor:   '<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/>',
          clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2"/>',
        };

        /* Shared SVG attributes placed on every icon element.
           width/height are set to 1em so an icon never depends on a wrapper
           class for its size: a bare <svg> carrying only a viewBox defaults to
           100% × 100% and would stretch to fill whatever box it lands in.
           1em tracks the surrounding text, exactly like the emoji it replaced.
           Any CSS size rule (e.g. .tab-ico svg) still overrides the attribute. */
        var _attrs = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" width="1em" height="1em"';

        function _build(name) {
          var inner = _defs[name];
          if (!inner) { inner = _defs['sparkle']; } // fallback
          return '<svg ' + _attrs + '>' + inner + '</svg>';
        }

        return {
          /**
           * Returns a cloned <svg> DOM node.
           * @param {string} name  Icon key from _defs.
           * @param {string=} cls  Optional CSS class(es) added to the element.
           */
          get: function (name, cls) {
            var tmp = document.createElement('span');
            tmp.innerHTML = _build(name);
            var svg = tmp.firstChild;
            if (cls) svg.classList.add.apply(svg.classList, cls.split(' '));
            return svg;
          },

          /**
           * Returns the raw SVG string (for use inside innerHTML assignments).
           * Prefer ICONS.get() when building DOM nodes to avoid XSS risks.
           */
          svg: function (name) {
            return _build(name);
          },

          /**
           * Convenience: create a <span class="ic"> wrapper holding the SVG.
           * The wrapper inherits font-size for sizing, and the SVG uses
           * 1em × 1em so it scales with the text around it.
           */
          el: function (name, extraClass) {
            var wrap = document.createElement('span');
            wrap.className = 'ic' + (extraClass ? ' ' + extraClass : '');
            wrap.innerHTML = _build(name);
            return wrap;
          },

          /**
           * Fills every `[data-icon]` placeholder under `root` (default: document)
           * with the named glyph, so chrome that lives in static template.html can
           * draw from this library instead of pasting its own <svg>:
           *     <span class="ic" data-icon="info"></span>About
           * The placeholder keeps its own classes, so its sizing rules still apply.
           * The attribute is removed, so calling it twice is harmless.
           */
          hydrate: function (root) {
            var self = this;
            Array.prototype.forEach.call((root || document).querySelectorAll('[data-icon]'), function (slot) {
              var name = slot.getAttribute('data-icon');
              slot.removeAttribute('data-icon');
              slot.appendChild(self.get(name));
            });
          }
        };
      })();
