/* ==========================================================
   15_milestone.js — Shareable Canvas Achievement Cards
   TongueBlock — The Building-Block Method
   © 2026 Sangam Panta — CC BY-NC-SA 4.0
   https://www.sangampanta.com
   https://creativecommons.org/licenses/by-nc-sa/4.0/

   A local-only achievement card generator. It draws a 1200 × 630
   card at 2× raster resolution on a canvas, opens a preview modal,
   and can download the PNG (and optionally hand a File to the
   native share sheet). No network requests, no external fonts,
   no external images and no audio assets are used here.

   Loaded after 12_app.js and 14_stats.js. DOM is created lazily on
   the first call to MilestoneCards.open(); nothing in the boot path
   is touched.
   ========================================================== */

var MilestoneCards = (function () {
  'use strict';

  /* ---------- Card constants ---------- */
  var CARD_W = 1200;
  var CARD_H = 630;
  /* The design is authored in 1200 × 630 CSS units and rasterised at 2×,
     so the exported PNG is 2400 × 1260 and stays sharp when enlarged. */
  var SCALE = 2;
  var MARGIN = 76;
  var CONTENT_X = 106;
  var FOOTER_TOP = 528;
  var DISPLAY_FONT = 'Georgia, "Times New Roman", serif';
  var UI_FONT = 'system-ui, -apple-system, sans-serif';

  var CARD_BG = '#0F172A';
  var INK = '#F8FAFC';
  var SOFT_INK = '#CBD5E1';
  var MUTED_INK = '#94A3B8';
  var BLUE = '#2563EB';
  var BLUE_LIGHT = '#93C5FD';
  var GOLD = '#F59E0B';
  var GOLD_LIGHT = '#FCD34D';

  var WORDMARK = 'TongueBlock';
  var MOTTO = 'Relax. Do not memorize. Just build aloud.';
  var COPYRIGHT_NOTICE = '© 2026 Sangam Panta — CC BY-NC-SA 4.0';
  var SITE_URL = 'https://www.sangampanta.com';
  var LICENCE_URL = 'https://creativecommons.org/licenses/by-nc-sa/4.0/';
  var FILE_PREFIX = 'TongueBlock-Achievement-';

  var KINDS = { lesson: true, level: true, streak: true };
  var DEFAULT_TITLE = {
    lesson: 'Lesson Completed!',
    level: 'Level Completed!',
    streak: 'Streak Milestone!'
  };
  var KIND_LABEL = {
    lesson: 'LESSON MILESTONE',
    level: 'LEVEL MILESTONE',
    streak: 'STREAK MILESTONE'
  };

  /* ---------- Module state ---------- */
  var modalState = null;        // built on first open(); never at load
  var previousFocus = null;
  var bodyLockedByUs = false;
  var keyListenerAttached = false;
  var renderToken = 0;          // invalidates late toBlob callbacks
  var currentKind = 'lesson';
  var currentTitle = '';
  var currentFile = null;

  /* ---------- Capability detection ---------- */
  function canGet2dContext() {
    if (typeof document === 'undefined' || !document.createElement) return false;
    try {
      var canvas = document.createElement('canvas');
      if (!canvas || typeof canvas.getContext !== 'function') return false;
      return !!canvas.getContext('2d');
    } catch (e) {
      return false;
    }
  }

  function canDownloadBlob() {
    if (typeof document === 'undefined' || !document.createElement) return false;
    try {
      if (typeof Blob === 'undefined') return false;
      if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return false;
      var canvas = document.createElement('canvas');
      if (!canvas || typeof canvas.toBlob !== 'function') return false;
      var anchor = document.createElement('a');
      return !!(anchor && 'download' in anchor);
    } catch (e) {
      return false;
    }
  }

  var supported = !!(canGet2dContext() && canDownloadBlob());

  /* ---------- Small helpers ---------- */
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* Icons come from the shared in-code library, never a pasted SVG or emoji. */
  function iconNode(name) {
    if (typeof ICONS === 'undefined' || !ICONS || typeof ICONS.svg !== 'function') return null;
    var slot = node('span', 'ic');
    try {
      slot.innerHTML = ICONS.svg(name);
    } catch (e) {
      return null;
    }
    return slot.firstChild ? slot : null;
  }

  function decorateButton(btn, iconName, label, fallbackText) {
    while (btn.firstChild) btn.removeChild(btn.firstChild);
    var icon = iconNode(iconName);
    if (icon) btn.appendChild(icon);
    if (label) btn.appendChild(document.createTextNode(label));
    else if (!icon) btn.appendChild(document.createTextNode(fallbackText || ''));
  }

  function playPanelOpen() {
    if (typeof Sfx === 'undefined' || !Sfx || typeof Sfx.play !== 'function') return;
    try { Sfx.play('ui_open_panel'); } catch (e) { }
  }

  function playPanelClose() {
    if (typeof Sfx === 'undefined' || !Sfx || typeof Sfx.play !== 'function') return;
    try { Sfx.play('ui_close_panel'); } catch (e) { }
  }

  function playTapPrimary() {
    if (typeof Sfx === 'undefined' || !Sfx || typeof Sfx.play !== 'function') return;
    try { Sfx.play('ui_tap_primary'); } catch (e) { }
  }

  function say(msg, icon) {
    if (typeof toast === 'function') {
      try { toast(msg, icon); return; } catch (e) { }
    }
    try {
      if (typeof console !== 'undefined' && console.warn) console.warn(msg);
    } catch (e) { }
  }

  function sayPreviewOnly() {
    say('Preview only — this browser cannot download the image.', 'warning');
  }

  function has(obj, key) {
    return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
  }

  function cleanText(value, maxLength) {
    if (value === null || value === undefined) return '';
    var s;
    try { s = String(value); } catch (e) { return ''; }
    s = s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    if (s.length > maxLength) {
      s = s.slice(0, maxLength - 1).replace(/\s+$/, '') + '…';
    }
    return s;
  }

  function normaliseOptions(options) {
    var opts = (options && typeof options === 'object') ? options : {};
    var requestedKind = '';
    try { requestedKind = opts.kind ? String(opts.kind).toLowerCase() : ''; } catch (e) { requestedKind = ''; }
    var kind = has(KINDS, requestedKind) ? requestedKind : 'lesson';
    var title = cleanText(opts.title, 90);
    if (!title) title = DEFAULT_TITLE[kind];
    return {
      kind: kind,
      title: title,
      subtitle: cleanText(opts.subtitle, 160),
      detail: cleanText(opts.detail, 140),
      stat: cleanText(opts.stat, 70)
    };
  }

  function fileName(kind) {
    return FILE_PREFIX + kind + '.png';
  }

  /* ---------- Canvas drawing helpers ---------- */
  function roundRectPath(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function fillRoundRect(ctx, x, y, w, h, r, fill) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function strokeRoundRect(ctx, x, y, w, h, r, stroke, lineWidth) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth || 1;
    ctx.stroke();
  }

  function trackedText(ctx, text, x, y, tracking) {
    var cursor = x;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      ctx.fillText(ch, cursor, y);
      cursor += ctx.measureText(ch).width + tracking;
    }
  }

  function ellipsize(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var ellipsis = '…';
    while (text.length > 0 && ctx.measureText(text + ellipsis).width > maxWidth) {
      text = text.slice(0, -1);
    }
    return text.replace(/\s+$/, '') + ellipsis;
  }

  /* Greedy word-wrap with a hard line cap. A truncated final line ends in
     an ellipsis; a single too-wide word is ellipsized as well. */
  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text).split(' ');
    var lines = [];
    var line = '';
    var i = 0;
    for (; i < words.length; i++) {
      var word = words[i];
      var test = line ? line + ' ' + word : word;
      if (line && ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
        if (lines.length >= maxLines) break;
      } else {
        line = test;
      }
    }
    var truncated = i < words.length;
    if (line && lines.length < maxLines) lines.push(line);
    if (!lines.length) return [];
    if (truncated) {
      lines[lines.length - 1] = ellipsize(ctx, lines[lines.length - 1] + '…', maxWidth);
    } else if (ctx.measureText(lines[lines.length - 1]).width > maxWidth) {
      lines[lines.length - 1] = ellipsize(ctx, lines[lines.length - 1], maxWidth);
    }
    return lines;
  }

  /* ---------- Card composition ---------- */
  function drawBackground(ctx) {
    var bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    bg.addColorStop(0, CARD_BG);
    bg.addColorStop(0.55, '#111C33');
    bg.addColorStop(1, '#0B1220');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    var blueGlow = ctx.createRadialGradient(1030, 10, 0, 1030, 10, 620);
    blueGlow.addColorStop(0, 'rgba(37, 99, 235, 0.38)');
    blueGlow.addColorStop(0.5, 'rgba(37, 99, 235, 0.12)');
    blueGlow.addColorStop(1, 'rgba(37, 99, 235, 0)');
    ctx.fillStyle = blueGlow;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    var goldGlow = ctx.createRadialGradient(110, 650, 0, 110, 650, 480);
    goldGlow.addColorStop(0, 'rgba(245, 158, 11, 0.13)');
    goldGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = goldGlow;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    /* A quiet dot field on the right, behind the building-block motif. */
    ctx.save();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.10)';
    for (var gx = 884; gx <= 1124; gx += 24) {
      for (var gy = 176; gy <= 488; gy += 24) {
        ctx.beginPath();
        ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    /* Building-block motif — the app's own visual metaphor. */
    ctx.save();
    fillRoundRect(ctx, 934, 372, 190, 106, 20, 'rgba(37, 99, 235, 0.18)');
    strokeRoundRect(ctx, 934, 372, 190, 106, 20, 'rgba(147, 197, 253, 0.20)', 1.5);
    fillRoundRect(ctx, 1014, 274, 110, 76, 16, 'rgba(245, 158, 11, 0.13)');
    strokeRoundRect(ctx, 1014, 274, 110, 76, 16, 'rgba(251, 191, 36, 0.24)', 1.5);
    fillRoundRect(ctx, 978, 204, 74, 54, 14, 'rgba(96, 165, 250, 0.10)');
    strokeRoundRect(ctx, 978, 204, 74, 54, 14, 'rgba(147, 197, 253, 0.18)', 1.5);
    ctx.restore();

    /* Hairline frame keeps the 1200 × 630 edge intentional. */
    strokeRoundRect(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 24, 'rgba(148, 163, 184, 0.15)', 1.5);
  }

  function drawBrand(ctx) {
    var markX = MARGIN;
    var markY = 50;

    ctx.save();
    fillRoundRect(ctx, markX, markY + 18, 40, 12, 4, 'rgba(37, 99, 235, 0.95)');
    fillRoundRect(ctx, markX + 3, markY + 4, 16, 12, 3, 'rgba(245, 158, 11, 0.95)');
    fillRoundRect(ctx, markX + 21, markY + 4, 16, 12, 3, 'rgba(96, 165, 250, 0.95)');
    fillRoundRect(ctx, markX + 11, markY - 8, 18, 10, 3, 'rgba(248, 250, 252, 0.92)');
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = INK;
    ctx.font = '600 30px ' + UI_FONT;
    ctx.fillText(WORDMARK, markX + 54, markY + 20);

    ctx.fillStyle = MUTED_INK;
    ctx.font = '400 16px ' + UI_FONT;
    ctx.fillText(MOTTO, markX + 54, markY + 46);

    /* A restrained gold rule separates the brand header from the card body. */
    var rule = ctx.createLinearGradient(MARGIN, 0, CARD_W - MARGIN, 0);
    rule.addColorStop(0, 'rgba(37, 99, 235, 0.9)');
    rule.addColorStop(0.55, 'rgba(96, 165, 250, 0.45)');
    rule.addColorStop(1, 'rgba(245, 158, 11, 0.85)');
    ctx.fillStyle = rule;
    ctx.fillRect(MARGIN, 136, CARD_W - (MARGIN * 2), 2);
  }

  function drawFooter(ctx) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.fillRect(0, FOOTER_TOP, CARD_W, CARD_H - FOOTER_TOP);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.fillRect(MARGIN, FOOTER_TOP, CARD_W - (MARGIN * 2), 1);

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 17px ' + UI_FONT;
    ctx.fillText(COPYRIGHT_NOTICE, MARGIN, FOOTER_TOP + 30);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '400 14px ' + UI_FONT;
    ctx.fillText(LICENCE_URL, MARGIN, FOOTER_TOP + 58);

    ctx.textAlign = 'right';
    ctx.fillStyle = BLUE_LIGHT;
    ctx.font = '500 15px ' + UI_FONT;
    ctx.fillText(SITE_URL, CARD_W - MARGIN, FOOTER_TOP + 30);

    ctx.fillStyle = '#64748B';
    ctx.font = '400 13px ' + UI_FONT;
    ctx.fillText('The Building-Block Method', CARD_W - MARGIN, FOOTER_TOP + 57);
    ctx.textAlign = 'left';
  }

  function drawCardBody(ctx, data) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    ctx.fillStyle = GOLD_LIGHT;
    ctx.font = '600 14px ' + UI_FONT;
    trackedText(ctx, KIND_LABEL[data.kind], CONTENT_X, 160, 2.4);

    /* Every wrap/measure below runs in the font it will be painted in. Doing
       it in the eyebrow's 14px font would let the 58px title overrun the card. */
    ctx.font = '700 58px ' + DISPLAY_FONT;
    var titleLines = wrapLines(ctx, data.title, 730, 2);

    ctx.font = '400 25px ' + UI_FONT;
    var subtitleLines = data.subtitle ? wrapLines(ctx, data.subtitle, 730, 2) : [];

    ctx.font = '400 19px ' + UI_FONT;
    var detailLine = data.detail ? ellipsize(ctx, data.detail, 690) : '';

    ctx.font = '600 19px ' + UI_FONT;
    var statLine = data.stat ? ellipsize(ctx, data.stat, 560) : '';

    var y = 204;
    ctx.fillStyle = INK;
    ctx.font = '700 58px ' + DISPLAY_FONT;
    for (var i = 0; i < titleLines.length; i++) {
      ctx.fillText(titleLines[i], CONTENT_X, y);
      y += 66;
    }

    if (subtitleLines.length) {
      y += 12;
      ctx.fillStyle = SOFT_INK;
      ctx.font = '400 25px ' + UI_FONT;
      for (var j = 0; j < subtitleLines.length; j++) {
        ctx.fillText(subtitleLines[j], CONTENT_X, y);
        y += 34;
      }
    }

    if (detailLine) {
      y += 14;
      ctx.fillStyle = MUTED_INK;
      ctx.font = '400 19px ' + UI_FONT;
      ctx.fillText(detailLine, CONTENT_X, y);
      y += 26;
    }

    if (statLine) {
      y += 18;
      ctx.font = '600 19px ' + UI_FONT;
      var pillW = Math.min(604, ctx.measureText(statLine).width + 44);
      fillRoundRect(ctx, CONTENT_X, y, pillW, 46, 23, 'rgba(245, 158, 11, 0.12)');
      strokeRoundRect(ctx, CONTENT_X, y, pillW, 46, 23, 'rgba(245, 158, 11, 0.45)', 1.5);
      ctx.beginPath();
      ctx.arc(CONTENT_X + 20, y + 23, 4, 0, Math.PI * 2);
      ctx.fillStyle = GOLD;
      ctx.fill();
      ctx.fillStyle = GOLD_LIGHT;
      ctx.textBaseline = 'middle';
      ctx.fillText(statLine, CONTENT_X + 34, y + 24);
      ctx.textBaseline = 'top';
      y += 46;
    }

    /* The vertical rule is as tall as the composed block, so one-line and
       two-line titles both feel anchored rather than padded. */
    var barTop = 156;
    var barHeight = Math.max(74, y - barTop);
    var bar = ctx.createLinearGradient(0, barTop, 0, barTop + barHeight);
    bar.addColorStop(0, GOLD);
    bar.addColorStop(0.55, '#60A5FA');
    bar.addColorStop(1, BLUE);
    fillRoundRect(ctx, MARGIN, barTop, 4, barHeight, 2, bar);
  }

  function drawCard(ctx, canvas, data) {
    /* Resizing resets the context (transform, styles, shadow), which also
       clears the previous preview and makes repeated opens deterministic. */
    canvas.width = CARD_W * SCALE;
    canvas.height = CARD_H * SCALE;
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    } else {
      ctx.scale(SCALE, SCALE);
    }
    ctx.clearRect(0, 0, CARD_W, CARD_H);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    drawBackground(ctx);
    drawBrand(ctx);
    drawCardBody(ctx, data);
    drawFooter(ctx);
  }

  /* ---------- Lazy modal ---------- */
  function ensureModal() {
    if (typeof document === 'undefined' || !document.body) return null;
    if (modalState) {
      if (!modalState.modal.parentNode) document.body.appendChild(modalState.modal);
      return modalState;
    }

    var modal = node('div', 'modal-backdrop hidden');
    modal.id = 'milestoneModal';

    var box = node('div', 'modal-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Achievement card preview');
    box.setAttribute('tabindex', '-1');
    box.style.maxWidth = '820px';

    var header = node('div', 'modal-header');
    var heading = node('h3');
    heading.id = 'milestoneModalTitle';
    var headingIcon = iconNode('trophy');
    if (headingIcon) heading.appendChild(headingIcon);
    heading.appendChild(document.createTextNode('Achievement Card'));
    header.appendChild(heading);

    var closeBtn = node('button', 'modal-close');
    closeBtn.type = 'button';
    closeBtn.id = 'milestoneCloseBtn';
    closeBtn.setAttribute('aria-label', 'Close achievement card');
    decorateButton(closeBtn, 'close', '', 'Close');
    header.appendChild(closeBtn);

    var body = node('div', 'modal-body');

    var canvas = document.createElement('canvas');
    canvas.id = 'milestoneCanvas';
    canvas.width = CARD_W * SCALE;
    canvas.height = CARD_H * SCALE;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Achievement card preview');
    canvas.style.width = '100%';
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';
    canvas.style.display = 'block';
    canvas.style.background = CARD_BG;
    canvas.style.borderRadius = '12px';
    canvas.style.boxShadow = '0 10px 30px rgba(15, 23, 42, .25)';
    body.appendChild(canvas);

    var caption = node('p', null, 'Preview · high-resolution PNG · generated locally');
    caption.style.margin = '10px 2px 0';
    caption.style.fontSize = '.78rem';
    caption.style.lineHeight = '1.4';
    caption.style.color = 'var(--muted)';
    body.appendChild(caption);

    var actions = node('div');
    actions.style.display = 'flex';
    actions.style.alignItems = 'center';
    actions.style.justifyContent = 'flex-end';
    actions.style.flexWrap = 'wrap';
    actions.style.gap = '10px';
    actions.style.marginTop = '14px';

    var shareBtn = node('button', 'pill hidden');
    shareBtn.type = 'button';
    shareBtn.id = 'milestoneShareBtn';
    decorateButton(shareBtn, 'upload', 'Share', '');
    actions.appendChild(shareBtn);

    var downloadBtn = node('button', 'nav-btn primary');
    downloadBtn.type = 'button';
    downloadBtn.id = 'milestoneDownloadBtn';
    decorateButton(downloadBtn, 'download', 'Download PNG', '');
    actions.appendChild(downloadBtn);

    body.appendChild(actions);
    box.appendChild(header);
    box.appendChild(body);
    modal.appendChild(box);
    document.body.appendChild(modal);

    var ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) { ctx = null; }

    modalState = {
      modal: modal,
      box: box,
      body: body,
      canvas: canvas,
      ctx: ctx,
      closeBtn: closeBtn,
      shareBtn: shareBtn,
      downloadBtn: downloadBtn
    };

    closeBtn.addEventListener('click', close);
    modal.addEventListener('click', function (e) {
      if (e.target === modal) close();
    });
    downloadBtn.addEventListener('click', downloadCard);
    shareBtn.addEventListener('click', shareCard);

    return modalState;
  }

  /* ---------- Sharing / downloading ---------- */
  function prepareShareFile(blob) {
    if (!modalState || !blob) return;
    modalState.shareBtn.classList.add('hidden');
    currentFile = null;

    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function' ||
        typeof navigator.share !== 'function' || typeof File !== 'function') return;

    var file;
    try {
      file = new File([blob], fileName(currentKind), { type: 'image/png' });
    } catch (e) {
      return;
    }

    var canShare = false;
    try {
      canShare = !!navigator.canShare({ files: [file] });
    } catch (e) {
      canShare = false;
    }
    if (!canShare) return;

    currentFile = file;
    modalState.shareBtn.classList.remove('hidden');
  }

  function prepareShareBlob(token) {
    if (!modalState || typeof modalState.canvas.toBlob !== 'function') return;
    try {
      modalState.canvas.toBlob(function (blob) {
        if (token !== renderToken) return;
        if (blob) prepareShareFile(blob);
        else if (modalState) modalState.shareBtn.classList.add('hidden');
      }, 'image/png');
    } catch (e) { }
  }

  function downloadCard() {
    playTapPrimary();
    if (!modalState || !modalState.canvas || typeof modalState.canvas.toBlob !== 'function' || !canDownloadBlob()) {
      sayPreviewOnly();
      return;
    }

    var kind = currentKind;
    try {
      modalState.canvas.toBlob(function (blob) {
        if (!blob) {
          sayPreviewOnly();
          return;
        }
        var url;
        try {
          url = URL.createObjectURL(blob);
        } catch (e) {
          sayPreviewOnly();
          return;
        }

        var anchor = document.createElement('a');
        if (!anchor || !('download' in anchor)) {
          try { URL.revokeObjectURL(url); } catch (e2) { }
          sayPreviewOnly();
          return;
        }

        anchor.href = url;
        anchor.download = fileName(kind);
        anchor.rel = 'noopener';
        anchor.style.display = 'none';

        var clicked = false;
        try {
          document.body.appendChild(anchor);
          anchor.click();
          clicked = true;
        } catch (e3) {
          clicked = false;
        }

        if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
        setTimeout(function () {
          try { URL.revokeObjectURL(url); } catch (e4) { }
        }, 1000);

        if (!clicked) {
          sayPreviewOnly();
          return;
        }
        if (typeof toast === 'function') {
          try { toast(uiT('ux_AchievementCardDownloaded'), 'download'); } catch (e5) { }
        }
      }, 'image/png');
    } catch (e6) {
      sayPreviewOnly();
    }
  }

  function shareCard() {
    playTapPrimary();
    if (!currentFile || typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      say('Sharing is not available in this browser.', 'warning');
      return;
    }

    var onShareError = function (err) {
      if (err && (err.name === 'AbortError' || err.code === 20)) return;
      say('Could not share the card. You can still download the PNG.', 'warning');
    };

    var result;
    try {
      result = navigator.share({
        files: [currentFile],
        title: currentTitle || 'TongueBlock achievement'
      });
    } catch (err) {
      onShareError(err);
      return;
    }

    if (result && typeof result.then === 'function') {
      result.then(function () { }, onShareError);
    }
  }

  /* ---------- Body scroll lock / focus ---------- */
  function lockBody() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.body.classList.contains('modal-active')) return;
    bodyLockedByUs = true;
    try {
      document.body.style.setProperty('--scroll-y', (window.pageYOffset || 0) + 'px');
    } catch (e) { }
    document.body.classList.add('modal-active');
  }

  function unlockBody() {
    if (!bodyLockedByUs) return;
    bodyLockedByUs = false;
    if (typeof document === 'undefined' || !document.body) return;

    /* Another sheet may have opened over the card. Leave the lock to that
       sheet's own close path (or to boot's MutationObserver) in that case. */
    var openBackdrops = document.querySelectorAll('.modal-backdrop:not(.hidden)');
    if (openBackdrops.length) return;

    document.body.classList.remove('modal-active');
    var scrollY = 0;
    try {
      scrollY = parseInt(document.body.style.getPropertyValue('--scroll-y') || '0', 10);
      document.body.style.removeProperty('--scroll-y');
    } catch (e) { }
    try { window.scrollTo(0, scrollY); } catch (e2) { }
  }

  function restoreFocus() {
    var prev = previousFocus;
    previousFocus = null;
    if (prev && prev !== document.body && typeof prev.focus === 'function' &&
        document.documentElement.contains(prev) && prev.getClientRects &&
        prev.getClientRects().length) {
      try {
        prev.focus({ preventScroll: true });
        return;
      } catch (e) {
        try { prev.focus(); return; } catch (e2) { }
      }
    }
    try {
      if (document.activeElement && document.activeElement !== document.body &&
          typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    } catch (e3) { }
    try { document.body.focus(); } catch (e4) { }
  }

  /* ---------- Keyboard handling ---------- */
  function isTopmostModal() {
    if (!modalState) return false;
    var openBackdrops = document.querySelectorAll('.modal-backdrop:not(.hidden)');
    return openBackdrops.length > 0 && openBackdrops[openBackdrops.length - 1] === modalState.modal;
  }

  function focusableControls() {
    if (!modalState) return [];
    var raw = modalState.box.querySelectorAll('button:not([disabled])');
    var controls = [];
    for (var i = 0; i < raw.length; i++) {
      if (raw[i].getClientRects && raw[i].getClientRects().length) controls.push(raw[i]);
    }
    return controls;
  }

  function onKeyDown(e) {
    if (!modalState || modalState.modal.classList.contains('hidden')) return;
    if (!isTopmostModal()) return;

    /* A dialog owns the keyboard while it is open; the lesson's global
       shortcuts must not run behind it. */
    if (e.stopPropagation) e.stopPropagation();
    else e.cancelBubble = true;

    if (e.key === 'Escape' || e.keyCode === 27) {
      if (e.preventDefault) e.preventDefault();
      close();
      return;
    }

    if (e.key === 'Tab' || e.keyCode === 9) {
      var controls = focusableControls();
      if (!controls.length) {
        if (e.preventDefault) e.preventDefault();
        try { modalState.box.focus({ preventScroll: true }); } catch (err) { }
        return;
      }
      var first = controls[0];
      var last = controls[controls.length - 1];
      var active = document.activeElement;
      if (e.shiftKey && (active === first || active === modalState.box)) {
        if (e.preventDefault) e.preventDefault();
        try { last.focus({ preventScroll: true }); } catch (err2) { }
      } else if (!e.shiftKey && active === last) {
        if (e.preventDefault) e.preventDefault();
        try { first.focus({ preventScroll: true }); } catch (err3) { }
      }
    }
  }

  /* ---------- Open / close ---------- */
  function open(options) {
    if (!canGet2dContext()) {
      say('Achievement cards are not supported in this browser.', 'warning');
      return false;
    }

    var state = ensureModal();
    if (!state || !state.ctx) {
      say('Achievement card preview is not available in this browser.', 'warning');
      return false;
    }

    var data = normaliseOptions(options);

    try {
      drawCard(state.ctx, state.canvas, data);
    } catch (e) {
      say('Could not create the achievement card. Please try again.', 'warning');
      return false;
    }

    /* Commit the share/download identity only after the card is on the canvas,
       so a failed render can never relabel the previous preview. */
    currentKind = data.kind;
    currentTitle = data.title;

    var wasOpen = !state.modal.classList.contains('hidden');
    if (!wasOpen) previousFocus = document.activeElement;

    renderToken += 1;
    var token = renderToken;
    currentFile = null;
    state.shareBtn.classList.add('hidden');

    if (!wasOpen) playPanelOpen();

    state.modal.classList.remove('hidden');
    lockBody();
    if (state.body) state.body.scrollTop = 0;
    if (!wasOpen && !keyListenerAttached) {
      document.addEventListener('keydown', onKeyDown, true);
      keyListenerAttached = true;
    }

    try {
      state.box.focus({ preventScroll: true });
    } catch (e) {
      try { state.box.focus(); } catch (e2) { }
    }

    prepareShareBlob(token);
    return true;
  }

  function close() {
    if (!modalState || modalState.modal.classList.contains('hidden')) return;

    playPanelClose();
    modalState.modal.classList.add('hidden');
    if (keyListenerAttached) {
      document.removeEventListener('keydown', onKeyDown, true);
      keyListenerAttached = false;
    }

    renderToken += 1;
    currentFile = null;
    if (modalState.shareBtn) modalState.shareBtn.classList.add('hidden');

    unlockBody();
    restoreFocus();
  }

  /* ---------- Public API ---------- */
  var api = {
    open: open,
    supported: supported
  };

  try {
    if (typeof window !== 'undefined') window.MilestoneCards = api;
  } catch (e) { }

  return api;
})();
