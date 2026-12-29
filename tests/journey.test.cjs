/* Optional Node regression harness. No browser, network, or runtime dependencies.
   © 2026 Sangam Panta — TongueBlock is licensed CC BY-NC-SA 4.0. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'Webpage/index.html'), 'utf8');
const embedded = JSON.parse(html.match(/var embedded = ([^\n]*);/)[1]);
const course = typeof embedded === 'string'
  ? JSON.parse(require('node:zlib').gunzipSync(Buffer.from(embedded, 'base64')))
  : embedded;
// Every compiled course, in build order — the course list comes from the curriculum folders.
const COURSE_IDS = course.languages.map(l => l.id);
// Courses still being authored on the any-to-any branch: their later levels do not exist yet, so the
// level-count check is relaxed for them only. Empty this set before release.
const IN_PROGRESS = new Set([]);

// Minimal DOM model for render/action tests. It does not test CSS, layout or browser APIs.
class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.listeners = {};
    this.style = { values: {}, setProperty(k, v) { this.values[k] = v; },
      removeProperty(k) { delete this.values[k]; }, getPropertyValue(k) { return this.values[k] || ''; } };
    this.value = ''; this._text = ''; this._html = ''; this.tabIndex = 0;
    this.classList = {
      contains: c => this.className.split(/\s+/).includes(c),
      add: (...cs) => { this.className = [...new Set([...this.className.split(/\s+/), ...cs])].filter(Boolean).join(' '); },
      remove: (...cs) => { this.className = this.className.split(/\s+/).filter(c => !cs.includes(c)).join(' '); },
      toggle: (c, on) => { on = on === undefined ? !this.classList.contains(c) : on; this.classList[on ? 'add' : 'remove'](c); return on; }
    };
  }
  get className() { return this.attributes.class || ''; }
  set className(v) { this.attributes.class = v; }
  get id() { return this.attributes.id || ''; }
  set id(v) { this.attributes.id = v; }
  get textContent() { return this._text + this._html.replace(/<[^>]*>/g, '') + this.children.map(c => c.textContent).join(''); }
  set textContent(v) { this._text = String(v); this._html = ''; this.children = []; }
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = v; this._text = ''; this.children.forEach(c => { c.parentNode = null; }); this.children = []; }
  appendChild(c) { if (c.parentNode) c.remove(); this.children.push(c); c.parentNode = this; return c; }
  insertBefore(c, before) { if (!before) return this.appendChild(c); const i = this.children.indexOf(before); this.children.splice(i, 0, c); c.parentNode = this; return c; }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(c => c !== this); this.parentNode = null; }
  removeChild(c) { c.remove(); }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  hasAttribute(k) { return Object.hasOwn(this.attributes, k); }
  removeAttribute(k) { delete this.attributes[k]; }
  addEventListener(k, f) { (this.listeners[k] ||= []).push(f); }
  click() {
    if (this.disabled) return;
    if (this.tagName === 'SUMMARY' && this.parentNode && this.parentNode.tagName === 'DETAILS') {
      this.parentNode.open = !this.parentNode.open;
    }
    for (const f of this.listeners.click || []) f.call(this, { target: this, stopPropagation() {}, preventDefault() {} });
    if (this.onclick) this.onclick();
  }
  focus() { document.activeElement = this; }
  contains(n) { return n === this || this.children.some(c => c.contains(n)); }
  get isConnected() { return document.body.contains(this); }
  matches(selector) {
    return selector.split(',').some(sel => {
      sel = sel.trim(); if (!sel) return false;
      if (sel.includes(':not(.hidden)')) { if (this.classList.contains('hidden')) return false; sel = sel.replace(':not(.hidden)', ''); }
      const tag = sel.match(/^[a-z]+/i); if (tag && tag[0].toUpperCase() !== this.tagName) return false;
      for (const [, cls] of sel.matchAll(/\.([\w-]+)/g)) if (!this.classList.contains(cls)) return false;
      for (const [, attr, val] of sel.matchAll(/\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/g)) {
        if (!this.hasAttribute(attr) || (val !== undefined && this.getAttribute(attr) !== val)) return false;
      }
      return !sel.startsWith('#') || this.id === sel.slice(1);
    });
  }
  querySelectorAll(sel) { return this.children.flatMap(c => [...(c.matches(sel) ? [c] : []), ...c.querySelectorAll(sel)]); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  closest(sel) { return this.matches(sel) ? this : this.parentNode?.closest(sel) || null; }
  getClientRects() { return [{}]; }
  getBoundingClientRect() { return { top: 0, bottom: 100, width: 600, height: 100 }; }
  scrollIntoView() {}
}
const document = {
  body: new Element('body'), documentElement: new Element('html'), activeElement: null,
  createElement: tag => new Element(tag), createTextNode: s => { const n = new Element('text'); n.textContent = s; return n; },
  querySelectorAll: s => document.body.querySelectorAll(s), querySelector: s => document.body.querySelector(s),
  getElementById: id => document.body.querySelectorAll('[id]').find(n => n.id === id) || null,
  listeners: {}, addEventListener(k, f) { (this.listeners[k] ||= []).push(f); }
};
// Build the static ID inventory. Behavioral tests render their own actual element trees.
for (const m of html.slice(0, html.indexOf('window.COURSE_DATA')).matchAll(/<([a-z][\w-]*)\b([^>]*\bid="[^"]+"[^>]*)>/gi)) {
  const n = new Element(m[1]); for (const [, k, v] of m[2].matchAll(/([\w-]+)="([^"]*)"/g)) n.setAttribute(k, v);
  document.body.appendChild(n);
}
if (document.getElementById('tabHome')) {
  const lbl = new Element('span'); lbl.setAttribute('data-i18n', 'navHome'); lbl.textContent = 'Home';
  document.getElementById('tabHome').appendChild(lbl);
}
const uiStrings = {};
for (const f of fs.readdirSync(path.join(root, 'Webpage/src/i18n')).filter(x => x.endsWith('.json'))) {
  uiStrings[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(root, 'Webpage/src/i18n', f), 'utf8'));
}
document.activeElement = document.body;
const storage = new Map(), speech = [], timers = [], observers = [];
const context = vm.createContext({
  console, document, COURSE: course, UI_STRINGS: uiStrings, URL, Blob, Date, JSON, Math, isFinite, parseInt, Set, Map,
  localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
  navigator: { onLine: true }, location: { protocol: 'file:', hostname: '' },
  MutationObserver: class { constructor(callback) { this.callback = callback; observers.push(this); } observe() {} },
  setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
  requestAnimationFrame() {}, cancelAnimationFrame() {}, alert() {}, confirm: () => true,
  ICONS: { svg: name => '<svg data-test="' + name + '"></svg>', get: () => new Element('svg'), el: () => new Element('span') },
  Sfx: { play() {} }, SpeechRec: { stop() {}, isSupported: () => false },
  TTS: { stop() {}, stopKeepAlive() {}, startKeepAlive() {}, isBusy: () => false, isSlow: () => false,
    speak: (...args) => speech.push(args), networkRoute: () => 'device', audioHealth: () => ({}) }
});
context.window = context;
context.addEventListener = () => {};
context.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
context.scrollTo = () => {};
context.innerWidth = 1200; context.innerHeight = 900;
for (const name of ['01_constants', '03_state', '04_journey', '04_navigation', '05_coach', '06_player', '07_distractors', '08_block', '09_shortcuts', '10_assessment', '11_match']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'Webpage/src/js', name + '.js'), 'utf8'), context, { filename: name + '.js' });
}
const originalRenderPlayer = context.renderPlayer;
const originalRunAutoPlayStep = context.runAutoPlayStep;
for (const fn of ['renderPlayer', 'renderSidebar', 'renderHeader', 'requestScrollReset', 'acquireWakeLock', 'releaseWakeLock', 'setupMediaSessionHandlers', 'updateMediaSession', 'runAutoPlayStep']) context[fn] = () => {};
context.toast = () => {};
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('✓', name); }
function buttons(node) { return node.querySelectorAll('button'); }
function button(node, label) { const b = buttons(node).find(b => b.textContent.includes(label)); assert.ok(b, label); return b; }
function select(entry, prompt = 0) { context.state.lang = entry.lang; context.state.level = entry.level; context.state.day = entry.day; context.P = { i: prompt, s: 0, reviewing: false }; context.resetDrillState(); }
function flushSpeech() { const args = speech.at(-1); if (typeof args?.[3] === 'function') args[3](); }

for (const lang of COURSE_IDS) {
  check(lang + ': demo reaches a complete sentence and actual first lesson', () => {
    const demo = context.journeyDemo(lang);
    assert.ok(demo); assert.ok(demo.day > 0); assert.match(demo.prompts.at(-1).en, /[.।]$/);
    assert.equal(demo.d, context.journeyCourse(lang).levels[0].days[demo.day]);
    context.state.lang = lang;
    context.state.nativeLang = context.sourceLang(lang);
    const card = context.renderFirstSentenceHook();
    const srcLang = context.sourceLang(lang);
    const listenLabel = context.uiT('listenAndRepeat', null, srcLang);
    const nextLabel = context.uiT('nextBrick', { i: 2, n: demo.prompts.length }, srcLang).split('(')[0].trim();
    const hfLabel = context.uiT('handsFree', null, srcLang);
    for (let i = 0; i < demo.prompts.length; i++) {
      button(card, listenLabel).click();
      if (i + 1 < demo.prompts.length) button(card, nextLabel).click();
    }
    button(card, hfLabel).click();
    assert.equal(context.state.day, demo.day); assert.equal(context.autoPlay.active, true);
    context.stopAutoPlay();
  });
  check(lang + ': curated playlist preserves complete lessons and source order', () => {
    const route = context.journeyRoute(lang); assert.ok(route.entries.length >= 10);
    const ids = route.entries.map(e => e.id); assert.equal(new Set(ids).size, ids.length);
    assert.ok(route.entries.every(e => e.lesson.prompts.length >= 8));
    const firstStage2 = route.entries.findIndex(e => e.lesson.source.includes('Stage_02_'));
    assert.ok(firstStage2 > 0); assert.ok(route.entries.slice(0, firstStage2).every(e => e.lesson.source.includes('Stage_01_')));
  });
  check(lang + ': beginner, experience and browse entry paths are actionable', () => {
    context.state.lang = lang; context.showLanding(2);
    const landing = document.getElementById('viewLanding');
    landing.querySelector('[data-journey-action="experience"]').click();
    document.getElementById('journeyModal').querySelector('[data-journey-action="topics"]').click();
    assert.equal(document.getElementById('journeyModal').querySelectorAll('.journey-route-card').length, 4);
    context.closeJourneyPanel(); landing.querySelector('[data-journey-action="browse"]').click();
    assert.ok(landing.querySelectorAll('[data-level-id]').length >= (IN_PROGRESS.has(lang) ? 1 : 8));
    // A beginner reads the Stage 1 Introduction first (read, not played) ...
    const introKey = lang + '|' + context.journeyDemo(lang).lv.id + '|' + (context.journeyDemo(lang).day - 1);
    delete context.state.done[introKey];
    context.showLanding(2); landing.querySelector('[data-journey-action="beginner"]').click();
    assert.equal(context.state.day, context.journeyDemo(lang).day - 1);
    assert.equal(context.day().prompts.length, 0); assert.equal(context.autoPlay.active, false);
    // ... and once it is read, the same button goes straight to Lesson 1 hands-free.
    context.state.done[introKey] = { p: true, last: 0 };
    context.showLanding(2); landing.querySelector('[data-journey-action="beginner"]').click();
    assert.equal(context.state.day, context.journeyDemo(lang).day); assert.equal(context.autoPlay.active, true);
    context.stopAutoPlay();
    delete context.state.done[introKey];
  });
  check(lang + ': starting-point examples resolve and never mark lessons done', () => {
    context.state.lang = lang;
    const lg = context.sourceLang(lang);
    const before = JSON.stringify(context.state.done);
    const items = context.journeyCheckItems(lang); assert.equal(items.length, 4);
    context.startJourneyCheck();
    for (let i = 0; i < 4; i++) {
      let modal = document.getElementById('journeyModal'); button(modal, context.uiT('hearAndShow', null, lg)).click();
      modal = document.getElementById('journeyModal'); button(modal, context.uiT('comfortableNext', null, lg)).click();
    }
    assert.equal(JSON.stringify(context.state.done), before);
    assert.ok(document.getElementById('journeyModal').textContent.includes(context.uiT('suggestedStartTitle', null, lg)));
    context.closeJourneyPanel();
  });
  check(lang + ': continuous playlist advances, pauses, persists and resumes', () => {
    context.startJourney(lang); const route = context.journeyRoute(lang);
    context.P.i = 3; context.save(); context.stopAutoPlay();
    assert.equal(context.journeyTarget(lang).prompt, 3);
    context.leaveJourney(); context.startJourney(lang); assert.equal(context.P.i, 3);
    context.handleAutoPlayComplete(context.day().prompts); flushSpeech();
    assert.equal(context.day().id, route.entries[1].id); assert.equal(context.P.i, 0);
    context.journeyRecord(lang).continuous = false;
    context.handleAutoPlayComplete(context.day().prompts);
    assert.equal(context.autoPlay.active, false); assert.equal(context.activeJourney, null);
    assert.equal(context.journeyTarget(lang).entry.id, route.entries[2].id);
    context.startJourney(lang); assert.equal(context.day().id, route.entries[2].id);
    context.stopAutoPlay(); context.leaveJourney();
  });
  check(lang + ': route cursor follows identity after prompt/lesson reorder', () => {
    const route = context.journeyRoute(lang), entry = route.entries[2], p = entry.lesson.prompts[3];
    context.state.journeyProgress[lang + '|everyday_foundations'] = { lesson: entry.id, promptKey: context.journeyPromptKey(p), complete: false, continuous: true };
    entry.lesson.prompts.unshift(entry.lesson.prompts.pop());
    assert.equal(context.journeyTarget(lang).prompt, 4);
    entry.lesson.prompts.push(entry.lesson.prompts.shift());
    assert.equal(context.journeyTarget(lang).entry.id, entry.id);
    const lv = context.journeyCourse(lang).levels[0];
    lv.days.unshift(lv.days.pop());
    const moved = context.journeyTarget(lang).entry;
    assert.equal(lv.days[moved.day].id, entry.id);
    lv.days.push(lv.days.shift());
  });
}
check('playlist completion stops even when lesson loop was enabled', () => {
  context.startJourney('en-fi'); const route = context.journeyRoute('en-fi'), last = route.entries.at(-1);
  select(last, last.lesson.prompts.length - 1); context.activeJourney.lesson = last.id;
  context.state.loopLesson = true; context.handleAutoPlayComplete(last.lesson.prompts);
  assert.equal(context.autoPlay.active, false); assert.equal(context.journeyRecord('en-fi').complete, true);
});
check('a finished polish pass never completes the lesson or moves its resume point', () => {
  const entry = context.journeyRoute('en-fi').entries[0]; select(entry, 5);
  const key = context.dk(); delete context.state.done[key];
  context.state.hesitated = {}; context.state.polishMeta = {}; context.state.filterHesitated = false;
  context.save(); assert.equal(context.state.positions[key], 5);
  context.markHesitated(1, true); context.markHesitated(3, true);
  context.togglePolishMode();
  const n = context.getActivePrompts(context.day()).length; assert.equal(n, 2);
  for (let k = 0; k < n; k++) { context.P.s = 1; context.advancePrompt(context.P.i === n - 1, n); }
  assert.ok(!(context.state.done[key] && context.state.done[key].p));
  assert.equal(context.state.positions[key], 5);
  assert.equal(context.state.filterHesitated, false); assert.equal(context.P.i, 5);
  assert.ok(!document.getElementById('lessonCelebrationModal'));
  context.state.hesitated = {}; context.state.polishMeta = {};
});
check('Home offers the next lesson once the current one is finished', () => {
  const entry = context.journeyRoute('en-fi').entries[0]; select(entry, 0);
  const key = context.dk();
  context.state.done[key] = { p: true, last: entry.lesson.prompts.length };
  context.save();
  const t = context.resumeTargetForLang('en-fi');
  assert.equal(t.upNext, true); assert.equal(t.day, entry.day + 1); assert.equal(t.pos, 0);
  delete context.state.done[key]; context.save();
  const again = context.resumeTargetForLang('en-fi');
  assert.ok(!again.upNext); assert.equal(again.day, entry.day);
});
check('unrated prompts do not inflate confidence; repeat ratings are idempotent', () => {
  const entry = context.journeyRoute('en-fi').entries[0]; select(entry);
  context.state.practiceRatings = {}; context.state.hesitated = {}; context.state.polishMeta = {};
  context.P.s = 1;
  context.ratePracticePrompt(0, true); const streak = context.P.streak;
  context.ratePracticePrompt(0, true); assert.equal(context.P.streak, streak);
  assert.equal(Object.keys(context.state.practiceRatings).length, 1);
  context.showLessonCelebration(entry.lesson.prompts.length);
  const stats = document.getElementById('lessonCelebrationModal').querySelectorAll('.celebration-stat');
  assert.ok(stats.some(s => s.textContent === '1Self-rated natural'));
  document.getElementById('lessonCelebrationModal').remove();
  // Only this run's ratings count: an earlier run's saved rating must not inflate it.
  context.state.practiceRatings[context.dk() + '|1'] = 'natural';
  context.showLessonCelebration(entry.lesson.prompts.length, {});
  const fresh = document.getElementById('lessonCelebrationModal').querySelectorAll('.celebration-stat');
  assert.ok(fresh.some(s => s.textContent === '0Self-rated natural'));
  document.getElementById('lessonCelebrationModal').remove();
  delete context.state.practiceRatings[context.dk() + '|1'];
});
check('successful recall enters review; subsequent recall advances rather than deletes', () => {
  const rec = context.polishMetaFor('en-fi', context.state.level, context.state.day, 0);
  assert.equal(rec.box, 1); assert.ok(rec.due > Date.now());
  rec.lastReviewed = Date.now() - 2 * 86400000;
  context.P.rated = false; context.ratePracticePrompt(0, true);
  assert.equal(rec.box, 2); assert.ok(context.dhesitated().includes(0));
  context.P.rated = false; context.ratePracticePrompt(0, true); assert.equal(rec.box, 2);
  context.ratePracticePrompt(0, false); assert.equal(rec.box, 1); assert.ok(rec.due < Date.now() + 2 * 86400000);
});
check('profile save/load/backup preserves both additive maps', () => {
  context.save(); const saved = JSON.parse(storage.get(context.LS));
  assert.deepEqual(JSON.parse(JSON.stringify(context.buildBackupPayload().state.journeyProgress)), saved.journeyProgress);
  context.state.journeyProgress = {}; context.state.practiceRatings = {}; context.load();
  assert.ok(Object.keys(context.state.journeyProgress).length); assert.ok(Object.keys(context.state.practiceRatings).length);
  document.getElementById('restoreDataArea').value = JSON.stringify(context.buildBackupPayload());
  context.state.journeyProgress = {}; context.state.practiceRatings = {}; context.applyRestore();
  assert.ok(Object.keys(context.state.journeyProgress).length); assert.ok(Object.keys(context.state.practiceRatings).length);
});
check('malformed route/rating restore fields are rejected', () => {
  const bad = { journeyProgress: { 'fi|everyday_foundations': { lesson: 7, promptKey: [] }, '__proto__|x': {} }, practiceRatings: { x: true } };
  context.sanitizeProfileMaps(bad); assert.equal(Object.keys(bad.journeyProgress).length, 0); assert.equal(Object.keys(bad.practiceRatings).length, 0);
});
check('forgetting one language removes its route and ratings, preserving others', () => {
  const et = JSON.stringify(context.journeyRecord('en-et')); context.forgetLanguage('en-fi');
  assert.equal(context.journeyRecord('en-fi'), null); assert.equal(JSON.stringify(context.journeyRecord('en-et')), et);
  assert.ok(!Object.keys(context.state.practiceRatings).some(k => k.startsWith('en-fi|')));
});
check('course search defaults to current language and retains all-language option', () => {
  context.state.lang = 'en-et'; context.openSearch(); assert.equal(context.searchCourseScope, 'en-et');
  context.runSearch('everyday foundations');
  assert.ok(document.getElementById('searchResults').textContent.includes('Playlist'));
  const scope = document.getElementById('searchScopeControls'); button(scope, 'All languages').click();
  assert.equal(context.searchCourseScope, ''); assert.equal(context.buildSearchIndex().filter(x => x.kind === 'route').length, course.languages.length);
});
check('keyboard shortcuts do not steal native button Enter', () => {
  context.closeSearch(); const b = new Element('button'); document.body.appendChild(b); document.activeElement = b;
  document.getElementById('viewApp').classList.remove('hidden');
  for (const modal of document.querySelectorAll('.modal-backdrop')) modal.classList.add('hidden');
  let prevented = false;
  for (const f of document.listeners.keydown || []) f({ key: 'Enter', preventDefault() { prevented = true; } });
  assert.equal(prevented, false);
});
check('player renders playlist controls and explicit ratings across all courses', () => {
  for (const lang of COURSE_IDS) {
    const entry = context.journeyRoute(lang).entries[0]; select(entry);
    context.state.mode = 'spoken'; context.autoPlay.active = false;
    context.activeJourney = { lang, lesson: entry.id };
    context.state.journeyProgress[lang + '|everyday_foundations'] = { lesson: entry.id,
      promptKey: context.journeyPromptKey(entry.lesson.prompts[0]), complete: false, continuous: true };
    originalRenderPlayer();
    assert.ok(document.getElementById('player').textContent.includes(context.uiT('continuousPlayOn', null, context.sourceLang(lang))));
    context.P.s = 1; originalRenderPlayer();
    assert.ok(document.getElementById('practiceNaturalBtn'));
    context.leaveJourney();
  }
});
for (const lang of COURSE_IDS) {
  check(lang + ': hands-free transport pauses, moves, resumes and returns to manual practice', () => {
    context.leaveJourney(); select(context.journeyRoute(lang).entries[0], 3);
    context.state.mode = 'spoken'; context.startAutoPlay(); originalRenderPlayer();
    assert.ok(document.getElementById('handsFreeTransport'));
    assert.equal(document.getElementById('hfTransportToggle').textContent, 'Pause');
    document.getElementById('hfTransportToggle').click(); originalRenderPlayer();
    assert.equal(context.autoPlay.active, false); assert.equal(context.P.i, 3);
    assert.equal(document.getElementById('hfTransportToggle').textContent, 'Resume');
    document.getElementById('hfTransportNext').click(); originalRenderPlayer(); assert.equal(context.P.i, 4);
    document.getElementById('hfTransportPrevious').click(); originalRenderPlayer(); assert.equal(context.P.i, 3);
    document.getElementById('hfTransportReplay').click(); originalRenderPlayer(); assert.equal(context.autoPlay.active, true);
    document.getElementById('hfTransportExit').click(); originalRenderPlayer();
    assert.equal(context.handsFreeContext, null); assert.equal(document.getElementById('handsFreeTransport'), null);
    assert.equal(document.body.classList.contains('handsfree-visible'), false);
  });
  check(lang + ': playlist handoff keeps the playback transport attached to the new lesson', () => {
    context.startJourney(lang); context.handleAutoPlayComplete(context.day().prompts);
    originalRenderPlayer();
    assert.equal(context.handsFreeTransportVisible(), true);
    assert.ok(document.getElementById('handsFreeTransport'));
    context.stopAutoPlay('home'); context.leaveJourney();
  });
}
check('stage radio handoff keeps the transport context', () => {
  select(context.journeyRoute('en-fi').entries[0]); context.state.mode = 'spoken';
  context.state.loopLesson = true; context.state.loopScope = 'stage'; context.startAutoPlay();
  const oldDay = context.state.day; context.handleAutoPlayComplete(context.day().prompts);
  assert.notEqual(context.state.day, oldDay); assert.equal(context.handsFreeTransportVisible(), true);
  context.stopAutoPlay('home'); context.state.loopLesson = false;
});
check('keyboard viewport tracks overlay, native resizing, dismissal and pinch zoom', () => {
  const appSource = fs.readFileSync(path.join(root, 'Webpage/src/js/12_app.js'), 'utf8');
  vm.runInContext(appSource.split('// BEGIN RESPONSIVE VIEWPORT')[1].split('// END RESPONSIVE VIEWPORT')[0], context);
  context.innerHeight = 844; context.innerWidth = 390; document.documentElement.clientHeight = 844;
  context.visualViewport = { height: 844, width: 390, scale: 1, offsetTop: 0 };
  document.activeElement = document.body; context.syncResponsiveViewport();
  const input = new Element('input'); input.type = 'text'; document.body.appendChild(input); input.focus();
  context.visualViewport.height = 500; context.syncResponsiveViewport();
  assert.equal(document.body.classList.contains('keyboard-open'), true);
  assert.equal(document.documentElement.style.getPropertyValue('--keyboard-inset'), '344px');
  assert.equal(document.documentElement.style.getPropertyValue('--viewport-height'), '500px');
  context.innerHeight = 500; document.documentElement.clientHeight = 500; context.syncResponsiveViewport();
  assert.equal(document.body.classList.contains('keyboard-open'), true);
  assert.equal(document.documentElement.style.getPropertyValue('--keyboard-inset'), '0px');
  context.visualViewport.scale = 2; context.syncResponsiveViewport();
  assert.equal(document.body.classList.contains('keyboard-open'), false);
  assert.equal(document.documentElement.style.getPropertyValue('--viewport-height'), '');
  context.visualViewport.scale = 1; context.visualViewport.height = 844;
  context.innerHeight = 844; document.documentElement.clientHeight = 844; context.syncResponsiveViewport();
  assert.equal(document.body.classList.contains('keyboard-open'), false);
  context.visualViewport = undefined; context.innerHeight = 900; context.innerWidth = 1200;
  document.activeElement = document.body; context.syncResponsiveViewport();
  assert.equal(document.documentElement.style.getPropertyValue('--viewport-height'), '900px');
});
for (const lang of ['en-fi', 'en-et', 'en-ne', 'en-es']) {
  check(lang + ': Space pauses/resumes hands-free without advancing or repeating', () => {
    context.leaveJourney(); select(context.journeyRoute(lang).entries[0], 3);
    context.state.mode = 'spoken'; context.startAutoPlay();
    document.getElementById('viewApp').classList.remove('hidden');
    for (const modal of document.querySelectorAll('.modal-backdrop')) modal.classList.add('hidden');
    document.activeElement = document.body;
    function space(repeat = false) {
      let prevented = false;
      for (const f of document.listeners.keydown || []) f({ key: ' ', repeat, preventDefault() { prevented = true; } });
      return prevented;
    }
    assert.equal(space(), true); assert.equal(context.autoPlay.active, false);
    assert.equal(context.P.i, 3); assert.equal(context.P.s, 0);
    assert.equal(space(true), true); assert.equal(context.autoPlay.active, false);
    assert.equal(space(), true); assert.equal(context.autoPlay.active, true);
    assert.equal(context.P.i, 3); assert.equal(context.P.s, 0);
    const input = new Element('input'); document.body.appendChild(input); input.focus();
    assert.equal(space(), false); assert.equal(context.autoPlay.active, true);
    const nativeButton = new Element('button'); document.body.appendChild(nativeButton); nativeButton.focus();
    assert.equal(space(), false); assert.equal(context.autoPlay.active, true);
    document.activeElement = document.body;
    document.getElementById('settingsModal').classList.remove('hidden');
    assert.equal(space(), false); assert.equal(context.autoPlay.active, true);
    document.getElementById('settingsModal').classList.add('hidden');
    context.stopAutoPlay('home');
  });
}
check('manual Space and Right Arrow keep their reveal/advance behavior', () => {
  select(context.journeyRoute('en-fi').entries[0], 3); context.state.mode = 'spoken';
  document.activeElement = document.body;
  for (const f of document.listeners.keydown || []) f({ key: ' ', preventDefault() {} });
  assert.equal(context.P.i, 3); assert.equal(context.P.s, 1);
  for (const f of document.listeners.keydown || []) f({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(context.P.i, 4); assert.equal(context.P.s, 0);
});
check('dynamic dialogs contain Tab focus, make background inert and restore the opener', () => {
  const opener = new Element('button'); document.body.appendChild(opener); opener.focus();
  const body = context.journeyPanel('Focus test');
  const first = context.journeyButton(body, 'First action', 'play', () => {});
  const last = context.journeyButton(body, 'Last action', 'play', () => {});
  const modal = document.getElementById('journeyModal');
  const flush = () => observers.forEach(o => o.callback([{ type: 'attributes', target: modal }]));
  flush();
  assert.ok(modal.contains(document.activeElement)); assert.ok(opener.hasAttribute('inert'));
  last.focus(); let prevented = false;
  for (const f of document.listeners.keydown || []) f({ key: 'Tab', preventDefault() { prevented = true; } });
  assert.ok(prevented); assert.equal(document.activeElement, modal.querySelector('button'));
  context.closeJourneyPanel(); flush();
  assert.equal(document.activeElement, opener); assert.equal(opener.hasAttribute('inert'), false);
});
for (const [lang, targetEnglish, firstModel] of [
  ['en-fi', 'I am a little thirsty, I want hot coffee.', 'I am thirsty.'],
  ['en-et', 'Can we go to the café together?', 'I am going.'],
  ['en-ne', 'I am hungry, and I need rice.', 'I am hungry.'],
  ['en-es', 'I am a little thirsty, I want hot coffee.', 'I am thirsty.']
]) {
  check(lang + ': building-block models precede composite drills as regular 3-rep teacher-student prompts', () => {
    const level = context.journeyCourse(lang).levels[0];
    const day = level.days.findIndex(d => d.prompts.some(p => p.en === targetEnglish));
    const targetIdx = level.days[day].prompts.findIndex(p => p.en === targetEnglish);
    const modelIdx = level.days[day].prompts.findIndex((p, idx) => idx < targetIdx && p.en === firstModel);
    assert.ok(modelIdx >= 0 && modelIdx < targetIdx);
    select({ lang, level: level.id, day }, modelIdx);
    context.state.mode = 'spoken';
    context.state.filterHesitated = false;
    const modelPrompt = context.day().prompts[modelIdx];
    assert.equal(modelPrompt.warmup, undefined);
    assert.equal(modelPrompt.modelFirst, undefined);

    context.runAutoPlayStep = originalRunAutoPlayStep;
    try {
      context.startAutoPlay();
      for (let rep = 1; rep <= 3; rep++) {
        assert.equal(context.autoPlay.phase, 'en');
        assert.equal(context.autoPlay.currentRep, rep);
        assert.equal(speech.at(-1)[0], firstModel);
        flushSpeech();
        assert.equal(context.autoPlay.phase, 'pause');
        timers.at(-1)();
        assert.equal(context.autoPlay.phase, 'target');
        assert.equal(speech.at(-1)[0], modelPrompt.ans);
        flushSpeech();
        if (rep < 3) timers.at(-1)();
      }
      assert.equal(context.P.s, 1);
    } finally {
      context.stopAutoPlay('home');
      context.runAutoPlayStep = () => {};
    }
  });
}
check('no shipped prompt carries a listen-once warmup or modelFirst side channel', () => {
  for (const lang of COURSE_IDS) {
    for (const lv of context.journeyCourse(lang).levels) {
      for (const d of lv.days) {
        for (const p of d.prompts) {
          assert.equal(p.warmup, undefined);
          assert.equal(p.modelFirst, undefined);
        }
      }
    }
  }
});
check('opening Nepali coach uses the house and tea model and defers a cold action example', () => {
  const entry = context.journeyDemo('en-ne');
  select({ lang: 'en-ne', level: entry.lv.id, day: entry.day }, 3);
  const p = context.day().prompts[3];
  assert.equal(p.en, 'This is a house.');
  const tip = context.getSpecificGrammarInsight(p.ans, p.en);
  assert.ok(context.coachExamplesAreReady(tip, p));
  assert.ok(tip.parts.some(part => part.text === 'यो चिया हो।'));
  assert.equal(context.coachExamplesAreReady({ parts: [{ lang: 'ne', text: 'म घर जान्छु।' }] }, p), false);
});
check('merged Lesson Notes, Guide & Insights panel hosts both sections without nesting', () => {
  select({ lang: 'en-fi', level: 'foundation_blocks', day: 1 }, 0);
  context.P.s = 1; // Answer revealed
  originalRenderPlayer();
  const player = document.getElementById('player');
  const panel = player.querySelector('details#lessonNotesPanel');
  assert.ok(panel, 'Merged notes panel rendered');
  assert.ok(panel.querySelector('.notes-summary-title').textContent.includes('Lesson Notes'),
    'Panel carries the merged title');
  assert.equal(panel.open, false, 'Defaults to collapsed for a prompt with no new pattern');

  const insight = panel.querySelector('#promptInsightBox');
  assert.ok(insight, 'Teacher Insight section adopted into the panel');
  let anc = insight.parentNode;
  let insideBubble = false;
  while (anc && anc !== player) {
    if (anc.classList && anc.classList.contains('bubble')) { insideBubble = true; break; }
    anc = anc.parentNode;
  }
  assert.equal(insideBubble, false, 'Insight is not left behind inside the drill bubble');
  assert.ok(panel.querySelector('.notes-divider'), 'Sections are separated by a divider');
  assert.ok(panel.querySelector('.source-guide'), 'Lesson guide blocks render in the same panel');
  assert.equal(panel.querySelectorAll('details').length, 0, 'No nested accordion inside the panel');

  // A learner can still open it
  panel.open = true;
  assert.equal(panel.open, true, 'Panel opens');
});

check('fi-en: bidirectional onboarding switches speaker language, filters courses, and localizes UI to Finnish', () => {
  context.state.lang = null;
  context.state.lastActive = null;
  context.state.lastActiveByLang = {};
  context.state.nativeLang = 'en';
  context.showLanding(1);
  const landing = document.getElementById('viewLanding');
  assert.ok(landing.querySelector('[data-speaker-lang="en"]'), 'English speaker pill exists');
  assert.ok(landing.querySelector('[data-speaker-lang="fi"]'), 'Finnish speaker pill exists');
  assert.ok(landing.querySelector('[data-course-id="en-fi"]'), 'Finnish course shown for English speaker');
  assert.equal(landing.querySelector('[data-course-id="fi-en"]'), null, 'fi-en hidden for English speaker');

  // Switch speaker to Finnish
  landing.querySelector('[data-speaker-lang="fi"]').click();
  assert.equal(context.state.nativeLang, 'fi');
  assert.equal(context.uiLang(), 'fi');
  assert.ok(landing.textContent.includes('Puhun'), 'Onboarding switches to Finnish labels');
  assert.ok(landing.textContent.includes('Haluan oppia'), 'Target prompt switches to Finnish');
  assert.ok(landing.querySelector('[data-course-id="fi-en"]'), 'English course shown for Finnish speaker');
  assert.equal(landing.querySelector('[data-course-id="en-fi"]'), null, 'English->Finnish hidden for Finnish speaker');

  // Switch speaker to Estonian
  assert.ok(landing.querySelector('[data-speaker-lang="et"]'), 'Estonian speaker pill exists');
  landing.querySelector('[data-speaker-lang="et"]').click();
  assert.equal(context.state.nativeLang, 'et');
  assert.equal(context.uiLang(), 'et');
  assert.ok(landing.textContent.includes('Räägin'), 'Onboarding switches to Estonian labels');
  assert.ok(landing.textContent.includes('Tahan õppida'), 'Target prompt switches to Estonian');
  assert.ok(landing.querySelector('[data-course-id="et-en"]'), 'English course shown for Estonian speaker');
  assert.equal(landing.querySelector('[data-course-id="fi-en"]'), null, 'fi-en hidden for Estonian speaker');

  // Switch speaker to Spanish
  assert.ok(landing.querySelector('[data-speaker-lang="es"]'), 'Spanish speaker pill exists');
  landing.querySelector('[data-speaker-lang="es"]').click();
  assert.equal(context.state.nativeLang, 'es');
  assert.equal(context.uiLang(), 'es');
  assert.ok(landing.textContent.includes('Hablo'), 'Onboarding switches to Spanish labels');
  assert.ok(landing.textContent.includes('Quiero aprender'), 'Target prompt switches to Spanish');
  assert.ok(landing.querySelector('[data-course-id="es-en"]'), 'English course shown for Spanish speaker');
  assert.equal(landing.querySelector('[data-course-id="et-en"]'), null, 'et-en hidden for Spanish speaker');

  // Switch speaker to Nepali
  assert.ok(landing.querySelector('[data-speaker-lang="ne"]'), 'Nepali speaker pill exists');
  landing.querySelector('[data-speaker-lang="ne"]').click();
  assert.equal(context.state.nativeLang, 'ne');
  assert.equal(context.uiLang(), 'ne');
  assert.ok(landing.querySelector('[data-course-id="ne-en"]'), 'English course shown for Nepali speaker');
  assert.equal(landing.querySelector('[data-course-id="es-en"]'), null, 'es-en hidden for Nepali speaker');

  // Switch speaker to Azerbaijani
  assert.ok(landing.querySelector('[data-speaker-lang="az"]'), 'Azerbaijani speaker pill exists');
  landing.querySelector('[data-speaker-lang="az"]').click();
  assert.equal(context.state.nativeLang, 'az');
  assert.equal(context.uiLang(), 'az');
  assert.ok(landing.textContent.includes('Danışıram'), 'Onboarding switches to Azerbaijani labels');
  assert.ok(landing.textContent.includes('Öyrənmək istəyirəm'), 'Target prompt switches to Azerbaijani');
  assert.ok(landing.querySelector('[data-course-id="az-en"]'), 'English course shown for Azerbaijani speaker');
  assert.equal(landing.querySelector('[data-course-id="ne-en"]'), null, 'ne-en hidden for Azerbaijani speaker');
});

check('az-en: Hands-Free speaks cues in Azerbaijani (az) and answers in English (en), with English distractors and Azerbaijani->English coach insights', () => {
  const entry = context.journeyDemo('az-en');
  assert.ok(entry, 'az-en demo resolves');
  select({ lang: 'az-en', level: entry.lv.id, day: entry.day }, 2);
  assert.equal(context.sourceLang(), 'az');
  assert.equal(context.targetLang(), 'en');
  assert.equal(context.langOf(), 'en');

  const p = context.day().prompts[2];
  assert.equal(p.ans, 'It is possible.');

  const dist = context.getBlockDistractors(['It', 'is', 'possible'], entry.day);
  assert.ok(dist.length >= 2, 'English distractors generated for az-en');
  assert.ok(!dist.some(w => /ə|ğ|ş|ç|ı/.test(w)), 'No Azerbaijani words leak into English Blocks distractors');

  const tip = context.getSpecificGrammarInsight('Do you speak English?', 'Siz ingiliscə danışırsınız?');
  assert.ok(tip && tip.key === 'azen_do_support', 'Azerbaijani->English do-support insight triggers');
  assert.ok(tip.parts.some(seg => seg.lang === 'az'), 'Coach speaks Azerbaijani commentary');
  assert.ok(tip.parts.some(seg => seg.lang === 'en'), 'Coach speaks English examples');

  context.state.mode = 'spoken';
  context.runAutoPlayStep = originalRunAutoPlayStep;
  try {
    context.startAutoPlay();
    const cueCall = speech.at(-1);
    assert.equal(cueCall[0], p.en);
    assert.equal(cueCall[1], 'az');
    flushSpeech();
    timers.at(-1)();
    const ansCall = speech.at(-1);
    assert.equal(ansCall[0], 'It is possible.');
    assert.equal(ansCall[1], 'en');
  } finally {
    context.stopAutoPlay();
    context.runAutoPlayStep = () => {};
  }
});

check('home course picker: one Continue card, compact Your/More rows, filter, and a collapsed I-speak toggle', () => {
  context.state.nativeLang = 'en';
  context.state.lastActiveByLang = {
    'en-fi': { level: 'foundation_blocks', day: 3, prompt: 2, time: Date.now() - 1000 },
    'en-es': { level: 'foundation_blocks', day: 1, prompt: 1, time: Date.now() - 90000 }
  };
  context.syncLastActive();
  context.showLanding(1);
  const landing = document.getElementById('viewLanding');
  assert.equal(landing.querySelector('.resume-hero').querySelectorAll('.resume-card').length, 1, 'only the most recent course gets the Continue card');
  assert.ok(landing.querySelector('.resume-hero').textContent.includes('Finnish'), 'Finnish (most recent) is the Continue card');
  assert.equal(landing.querySelector('.course-row[data-course-id="en-fi"]'), null, 'the Continue course is not repeated as a row');
  const esRow = landing.querySelector('.course-row.started[data-course-id="en-es"]');
  assert.ok(esRow, 'the other started course is a "Your courses" row');
  assert.ok(landing.querySelector('.course-row[data-course-id="en-et"]'), 'an unstarted course is a "More courses" row');
  assert.ok(landing.textContent.includes('Your courses') && landing.textContent.includes('More courses'));
  // I speak: collapsed by default, opens on tap
  const pills = document.getElementById('speakerPills');
  assert.equal(pills.hidden, true, 'speaker choices start collapsed');
  landing.querySelector('.speaker-toggle').click();
  assert.equal(pills.hidden, false, 'toggle opens the speaker choices');
  // Filter: matches native names, folds accents, hides the Continue card
  const input = document.getElementById('courseFilterInput');
  assert.ok(input, 'search field shown');
  input.value = 'eesti';
  input.listeners.input.forEach(f => f());
  assert.equal(landing.querySelector('.course-row[data-course-id="en-et"]').hidden, false, 'native name "Eesti" matches Estonian');
  assert.equal(esRow.hidden, true, 'non-matching row hidden');
  assert.equal(landing.querySelector('.resume-hero').hidden, true, 'Continue card steps aside while searching');
  input.value = 'espanol';
  input.listeners.input.forEach(f => f());
  assert.equal(esRow.hidden, false, 'accent-folded "espanol" matches Español');
  input.value = 'zzz';
  input.listeners.input.forEach(f => f());
  assert.ok(landing.querySelector('.course-search-empty').textContent.includes('zzz'), 'empty state names the query');
  input.value = '';
  input.listeners.input.forEach(f => f());
  assert.equal(landing.querySelector('.resume-hero').hidden, false, 'clearing the search restores the Continue card');
  // A started row resumes exactly where that course was left, without touching progress
  esRow.click();
  assert.equal(context.state.lang, 'en-es');
  assert.equal(context.state.day, 1);
  assert.ok(context.state.lastActiveByLang['en-fi'], 'switching courses keeps Finnish progress');
  context.state.lastActiveByLang = {};
  context.syncLastActive();
});

check('et-en: Hands-Free speaks cues in Estonian (et) and answers in English (en), with English distractors and Estonian->English coach insights', () => {
  const entry = context.journeyDemo('et-en');
  assert.ok(entry, 'et-en demo resolves');
  select({ lang: 'et-en', level: entry.lv.id, day: entry.day }, 2);
  assert.equal(context.sourceLang(), 'et');
  assert.equal(context.targetLang(), 'en');
  assert.equal(context.langOf(), 'en');

  const p = context.day().prompts[2];
  assert.equal(p.en, 'See on võimalik.');
  assert.equal(p.ans, 'It is possible.');

  const dist = context.getBlockDistractors(['It', 'is', 'possible'], entry.day);
  assert.ok(dist.length >= 2, 'English distractors generated for et-en');
  assert.ok(!dist.some(w => /õ|ä|ö|ü|tahan|vajan/.test(w)), 'No Estonian words leak into English Blocks distractors');

  const tip = context.getSpecificGrammarInsight('Do you speak English?', 'Kas sa räägid inglise keelt?');
  assert.ok(tip && tip.key === 'eten_do_support', 'Estonian->English do-support insight triggers');
  assert.ok(tip.parts.some(seg => seg.lang === 'et'), 'Coach speaks Estonian commentary');
  assert.ok(tip.parts.some(seg => seg.lang === 'en'), 'Coach speaks English examples');

  context.state.mode = 'spoken';
  context.runAutoPlayStep = originalRunAutoPlayStep;
  try {
    context.startAutoPlay();
    const cueCall = speech.at(-1);
    assert.equal(cueCall[0], 'See on võimalik.');
    assert.equal(cueCall[1], 'et');
    flushSpeech();
    timers.at(-1)();
    const ansCall = speech.at(-1);
    assert.equal(ansCall[0], 'It is possible.');
    assert.equal(ansCall[1], 'en');
  } finally {
    context.stopAutoPlay();
    context.runAutoPlayStep = () => {};
  }
});

check('es: English -> Spanish course speaks cues in English and answers in Spanish, with Spanish distractors and coach insights', () => {
  const entry = context.journeyDemo('en-es');
  assert.ok(entry, 'es demo resolves');
  select({ lang: 'en-es', level: entry.lv.id, day: entry.day }, 0);
  assert.equal(context.sourceLang(), 'en');
  assert.equal(context.targetLang(), 'es');
  const p = entry.prompts[2];
  assert.equal(p.en, 'It is possible.');
  assert.equal(p.ans, 'Es posible.');

  const dist = context.getBlockDistractors(['Estoy', 'cansada'], entry.day);
  assert.ok(dist.length >= 2, 'Spanish distractors generated');
  /* Tiles are sampled at random from the candidate pool, so one draw may miss the
     confusables; across 30 draws the cluster table must show up. */
  let sawConfusable = false;
  for (let k = 0; k < 30 && !sawConfusable; k++) {
    sawConfusable = context.getBlockDistractors(['Estoy', 'cansada'], entry.day)
      .some(w => /^(estás|está|estamos|estáis|están|estaba|cansado|cansados|cansadas)$/.test(w));
  }
  assert.ok(sawConfusable, 'Confusable Spanish forms offered');

  const gender = context.getSpecificGrammarInsight('Estoy cansada.', 'I am tired. (woman speaking)');
  assert.ok(gender && gender.key === 'es_gender_agreement', 'gender-agreement insight triggers');
  const serEstar = context.getSpecificGrammarInsight('Estoy en casa.', 'I am at home.');
  assert.ok(serEstar && serEstar.key === 'es_ser_estar', 'ser/estar insight triggers on an accented form');
  const gustar = context.getSpecificGrammarInsight('Me gustan los libros.', 'I like books.');
  assert.ok(gustar && gustar.key === 'es_gustar', 'gustar insight triggers');
  assert.ok(gustar.parts.some(seg => seg.lang === 'es') && gustar.parts.some(seg => seg.lang === 'en'), 'insight is bilingual');
  assert.equal(context.getPromptConceptTag('Estoy cansado.', 'I am tired.', 'es').id, 'es_ser_estar');
});

check('es-en: Hands-Free speaks cues in Spanish (es) and answers in English (en), with English distractors and Spanish->English coach insights', () => {
  const entry = context.journeyDemo('es-en');
  assert.ok(entry, 'es-en demo resolves');
  select({ lang: 'es-en', level: entry.lv.id, day: entry.day }, 2);
  assert.equal(context.sourceLang(), 'es');
  assert.equal(context.targetLang(), 'en');
  assert.equal(context.langOf(), 'en');

  const p = context.day().prompts[2];
  assert.equal(p.en, 'Es posible.');
  assert.equal(p.ans, 'It is possible.');

  const dist = context.getBlockDistractors(['It', 'is', 'possible'], entry.day);
  assert.ok(dist.length >= 2, 'English distractors generated for es-en');
  /* `café` / `cafés` are English words too (the English pool uses them), so the accent test
     exempts them; every other accented token would be a Spanish leak. */
  const ENGLISH_LOANS = /^caf[ée]s?$/i;
  assert.ok(!dist.some(w => !ENGLISH_LOANS.test(w) && /[áéíóúñ¿¡]|quiero|necesito|posible/.test(w)), 'No Spanish words leak into English Blocks distractors');

  const tip = context.getSpecificGrammarInsight('Do you speak English?', '¿Hablas inglés?');
  assert.ok(tip && tip.key === 'esen_do_support', 'Spanish->English do-support insight triggers');
  assert.ok(tip.parts.some(seg => seg.lang === 'es'), 'Coach speaks Spanish commentary');
  assert.ok(tip.parts.some(seg => seg.lang === 'en'), 'Coach speaks English examples');

  context.state.mode = 'spoken';
  context.runAutoPlayStep = originalRunAutoPlayStep;
  try {
    context.startAutoPlay();
    const cueCall = speech.at(-1);
    assert.equal(cueCall[0], 'Es posible.');
    assert.equal(cueCall[1], 'es');
    flushSpeech();
    timers.at(-1)();
    const ansCall = speech.at(-1);
    assert.equal(ansCall[0], 'It is possible.');
    assert.equal(ansCall[1], 'en');
  } finally {
    context.stopAutoPlay();
    context.runAutoPlayStep = () => {};
  }
});

check('ne-en: Hands-Free speaks cues in Nepali (ne) and answers in English (en), with English distractors and Nepali->English coach insights', () => {
  const entry = context.journeyDemo('ne-en');
  assert.ok(entry, 'ne-en demo resolves');
  select({ lang: 'ne-en', level: entry.lv.id, day: entry.day }, 2);
  assert.equal(context.sourceLang(), 'ne');
  assert.equal(context.targetLang(), 'en');
  assert.equal(context.langOf(), 'en');

  const p = context.day().prompts[2];
  assert.equal(p.en, 'सम्भव छ।');
  assert.equal(p.ans, 'It is possible.');

  const dist = context.getBlockDistractors(['It', 'is', 'possible'], entry.day);
  assert.ok(dist.length >= 2, 'English distractors generated for ne-en');
  assert.ok(!dist.some(w => /[\u0900-\u097F]/.test(w)), 'No Devanagari leak into English Blocks distractors');

  const tip = context.getSpecificGrammarInsight('Do you speak English?', 'के तिमी अङ्ग्रेजी बोल्छौ?');
  assert.ok(tip && tip.key === 'nen_do_support', 'Nepali->English do-support insight triggers');
  assert.ok(tip.parts.some(seg => seg.lang === 'ne'), 'Coach speaks Nepali commentary');
  assert.ok(tip.parts.some(seg => seg.lang === 'en'), 'Coach speaks English examples');

  context.state.mode = 'spoken';
  context.runAutoPlayStep = originalRunAutoPlayStep;
  try {
    context.startAutoPlay();
    const cueCall = speech.at(-1);
    assert.equal(cueCall[0], 'सम्भव छ।');
    assert.equal(cueCall[1], 'ne');
    flushSpeech();
    timers.at(-1)();
    const ansCall = speech.at(-1);
    assert.equal(ansCall[0], 'It is possible.');
    assert.equal(ansCall[1], 'en');
  } finally {
    context.stopAutoPlay();
    context.runAutoPlayStep = () => {};
  }
});

check('fi-en: Hands-Free speaks cues in Finnish (fi) and answers in English (en), with English distractors and Finnish->English coach insights', () => {
  const entry = context.journeyDemo('fi-en');
  assert.ok(entry, 'fi-en demo resolves');
  select({ lang: 'fi-en', level: entry.lv.id, day: entry.day }, 2);
  assert.equal(context.sourceLang(), 'fi');
  assert.equal(context.targetLang(), 'en');
  assert.equal(context.langOf(), 'en');

  const p = context.day().prompts[2];
  assert.equal(p.en, 'Se on mahdollista.');
  assert.equal(p.ans, 'It is possible.');

  // Verify Blocks distractors draw from English cluster, not Finnish
  const dist = context.getBlockDistractors(['It', 'is', 'possible'], entry.day);
  assert.ok(dist.length >= 2, 'English distractors generated');
  assert.ok(!dist.some(w => /ä|ö|tarvitsen|haluan/.test(w)), 'No Finnish words leak into English Blocks distractors');

  // Verify bilingual Finnish->English coach insight
  const tip = context.getSpecificGrammarInsight('Do you speak English?', 'Puhutko englantia?');
  assert.ok(tip && tip.key === 'fien_do_support', 'Finnish->English do-support insight triggers');
  assert.ok(tip.parts.some(seg => seg.lang === 'fi'), 'Coach speaks Finnish commentary');
  assert.ok(tip.parts.some(seg => seg.lang === 'en'), 'Coach speaks English examples');

  // Verify Hands-Free TTS language routing: cue -> 'fi', answer -> 'en'
  context.state.mode = 'spoken';
  context.runAutoPlayStep = originalRunAutoPlayStep;
  try {
    context.startAutoPlay();
    const cueCall = speech.at(-1);
    assert.equal(cueCall[0], 'Se on mahdollista.');
    assert.equal(cueCall[1], 'fi');
    flushSpeech();
    timers.at(-1)();
    const ansCall = speech.at(-1);
    assert.equal(ansCall[0], 'It is possible.');
    assert.equal(ansCall[1], 'en');
  } finally {
    context.stopAutoPlay('home');
    context.runAutoPlayStep = () => {};
  }
});

check('nativeLang persists across save/load and backup/restore', () => {
  context.state.nativeLang = 'fi';
  context.save();
  const payload = JSON.stringify(context.buildBackupPayload());
  context.state.nativeLang = 'en';
  context.load();
  assert.equal(context.state.nativeLang, 'fi', 'nativeLang survives save/load');
  context.state.nativeLang = 'en';
  document.getElementById('restoreDataArea').value = payload;
  context.applyRestore();
  assert.equal(context.state.nativeLang, 'fi', 'nativeLang survives backup/restore');
});

check('First run: the UI language follows the browser/phone language when a course is taught in it', () => {
  const f = context.browserSpeakerLang;
  assert.equal(f(['az-AZ', 'ru']), 'az', 'az-AZ picks Azerbaijani');
  assert.equal(f(['ru-RU', 'et']), 'et', 'the first taught language in order wins');
  assert.equal(f(['ru', 'de']), 'en', 'no taught language falls back to English');
  assert.equal(f([]), 'en', 'no browser data falls back to English');
  const savedLS = context.localStorage.getItem(context.LS);
  const savedNav = context.navigator.languages;
  try {
    context.localStorage.removeItem(context.LS);
    context.navigator.languages = ['az-AZ'];
    context.state.nativeLang = 'en';
    context.load();
    assert.equal(context.state.nativeLang, 'az', 'a fresh profile greets in Azerbaijani');
    assert.equal(context.localStorage.getItem(context.LS), null, 'first-run detection writes nothing');
    context.localStorage.setItem(context.LS, JSON.stringify({ lang: 'en-fi', nativeLang: 'en' }));
    context.load();
    assert.equal(context.state.nativeLang, 'en', 'a saved choice beats the browser');
  } finally {
    context.navigator.languages = savedNav;
    if (savedLS === null) context.localStorage.removeItem(context.LS); else context.localStorage.setItem(context.LS, savedLS);
    context.load();
  }
});

check('Course-ID rename: a pre-rename profile and backup keep all progress under <src>-<target> ids', () => {
  const now = Date.now();
  const old = () => ({
    lang: 'fi', nativeLang: 'fi', level: 'foundation_blocks',
    done: { 'fi|foundation_blocks|0': { p: true, last: 3 }, 'az-en|foundation_blocks|0': { p: true, last: 1 } },
    hesitated: { 'et|foundation_blocks|1': [2, 4] },
    positions: { 'ne|foundation_blocks|0': 5 },
    polishMeta: { 'es|foundation_blocks|0|3': { misses: 1, lastMissed: now, modality: 'spoken' } },
    certifiedLevels: { 'az|foundation_blocks': true },
    practiceRatings: { 'fi|foundation_blocks|0|1': 'natural' },
    lastActive: { lang: 'fi', level: 'foundation_blocks', day: 0, prompt: 3, time: now },
    lastActiveByLang: { fi: { lang: 'fi', level: 'foundation_blocks', day: 0, prompt: 3, time: now } },
    selectedVoices: { fi: 'Noora' },
    testHistory: [{ id: 't1', type: 'sprint', lang: 'et', levelId: 'foundation_blocks', title: 'Sprint', scope: 'short',
      modality: 'mix', score: 1, total: 2, pct: 50, isPassed: false, date: new Date(now).toISOString(),
      sprintConfig: { lang: 'et', scope: 'all', modality: 'mix' } }]
  });
  function verify(where) {
    const s = context.state;
    assert.equal(s.lang, 'en-fi', where + ': active course renamed');
    assert.equal(s.nativeLang, 'fi', where + ': the UI language is a language code and stays');
    assert.ok(s.done['en-fi|foundation_blocks|0'] && s.done['en-fi|foundation_blocks|0'].last === 3, where + ': lesson progress moved');
    assert.ok(s.done['az-en|foundation_blocks|0'], where + ': an already-paired id is untouched');
    assert.ok(!s.done['fi|foundation_blocks|0'], where + ': no stale key left behind');
    assert.deepEqual(Array.from(s.hesitated['en-et|foundation_blocks|1']), [2, 4], where + ': polish list moved');
    assert.equal(s.positions['en-ne|foundation_blocks|0'], 5, where + ': position moved');
    assert.ok(s.polishMeta['en-es|foundation_blocks|0|3'], where + ': polish metadata moved');
    assert.equal(s.certifiedLevels['en-az|foundation_blocks'], true, where + ': certificate moved');
    assert.equal(s.practiceRatings['en-fi|foundation_blocks|0|1'], 'natural', where + ': self-rating moved');
    assert.ok(s.lastActiveByLang['en-fi'], where + ': resume pointer moved');
    assert.equal(s.selectedVoices.fi, 'Noora', where + ': voice choice is keyed by voice language and stays');
  }
  const savedLS = context.localStorage.getItem(context.LS);
  try {
    context.localStorage.setItem(context.LS, JSON.stringify(old()));
    context.load();
    verify('boot');
    context.state.lang = null; context.state.done = {}; context.state.hesitated = {}; context.state.positions = {};
    context.state.polishMeta = {}; context.state.certifiedLevels = {}; context.state.practiceRatings = {};
    context.state.lastActiveByLang = {};
    document.getElementById('restoreDataArea').value = JSON.stringify({ state: old() });
    context.applyRestore();
    verify('restore');
    const hist = context.state.testHistory.find(h => h.id === 't1');
    assert.ok(hist && hist.lang === 'en-et', 'restore: test history course renamed');
  } finally {
    if (savedLS === null) context.localStorage.removeItem(context.LS); else context.localStorage.setItem(context.LS, savedLS);
    context.load();
  }
});

check('English written check accepts contractions outside the Register level only', () => {
  const p = { en: 'Hän (mies) ei tarvitse apua.', ans: 'He does not need help.', _langId: 'fi-en', _levelId: 'foundation' };
  assert.equal(context.evaluatePromptMatch("He doesn't need help", p).isMatch, true, "doesn't = does not");
  assert.equal(context.evaluatePromptMatch('He needs help', p).isMatch, false, 'a different sentence still fails');
  const q = { en: 'x', ans: "He would've helped if you'd asked.", _langId: 'et-en', _levelId: 'foundation' };
  assert.equal(context.evaluatePromptMatch('He would have helped if you had asked', q).isMatch, true, "'d reads as had");
  const reg = { en: 'Olen valmis aloittamaan. (puhekieli)', ans: "I'm ready to begin.", _langId: 'fi-en', _levelId: 'register' };
  assert.equal(context.evaluatePromptMatch('I am ready to begin', reg).isMatch, false, 'register keeps the contracted form as the answer');
  const fi = { en: 'I do not need help.', ans: 'En tarvitse apua.', _langId: 'en-fi', _levelId: 'foundation' };
  assert.equal(context.promptAllowsContractionTolerance(fi), false, 'non-English targets are untouched');
  const esFull = { en: 'No fui a casa. (forma completa)', ans: 'I did not go home.', _langId: 'es-en', _levelId: 'structural_expansion' };
  assert.equal(context.evaluatePromptMatch("I didn't go home", esFull).isMatch, false, 'Spanish (forma completa) cue asks for the full form');
  const esPlain = { en: 'Él no necesita ayuda.', ans: 'He does not need help.', _langId: 'es-en', _levelId: 'foundation' };
  assert.equal(context.evaluatePromptMatch("He doesn't need help", esPlain).isMatch, true, 'untagged Spanish cue keeps contraction tolerance');
  const neFull = { en: 'म घर गइनँ। (पूरा रूप)', ans: 'I did not go home.', _langId: 'ne-en', _levelId: 'structural_expansion' };
  assert.equal(context.evaluatePromptMatch("I didn't go home", neFull).isMatch, false, 'Nepali (पूरा रूप) cue asks for the full form');
});

check('i18n: Step 2 onboarding and bottom tab bar localize completely for non-English speaker languages', () => {
  const cases = [
    ['es-en', 'es', '¿Cómo quieres empezar?', 'Empezar desde cero', 'Inicio'],
    ['fi-en', 'fi', 'Miten haluat aloittaa?', 'Aloita alkeista', 'Etusivu'],
    ['et-en', 'et', 'Kuidas soovid alustada?', 'Alusta algajana', 'Avaleht'],
    ['ne-en', 'ne', 'कसरी सुरु गर्न चाहनुहुन्छ?', 'सुरुबाट थाल्नुहोस्', 'गृहपृष्ठ'],
    ['az-en', 'az', 'Necə başlamaq istərdiniz?', 'Sıfırdan başla', 'Əsas səhifə']
  ];
  for (const [cid, src, heading, btn, tab] of cases) {
    context.state.lang = cid;
    context.state.nativeLang = src;
    context.showLanding(2);
    const landing = document.getElementById('viewLanding');
    assert.ok(landing.textContent.includes(heading), `${cid} onboarding heading localized`);
    assert.ok(landing.textContent.includes(btn), `${cid} beginner button localized`);
    assert.ok(!landing.textContent.includes('How would you like to begin?'), `${cid} has no English onboarding heading leak`);
    assert.ok(!landing.textContent.includes('Start as a beginner'), `${cid} has no English beginner button leak`);
    assert.ok(document.getElementById('tabHome').textContent.includes(tab), `${cid} bottom tabHome localized`);
  }
});

check('az: English -> Azerbaijani course speaks cues in English and answers in Azerbaijani, with locale-aware İ/ı written matching', () => {
  const entry = context.journeyDemo('en-az');
  assert.ok(entry, 'az demo resolves');
  select({ lang: 'en-az', level: entry.lv.id, day: entry.day }, 2);
  assert.equal(context.sourceLang(), 'en');
  assert.equal(context.targetLang(), 'az');
  assert.equal(context.langOf(), 'az');

  const p = context.day().prompts[2];
  assert.equal(p.en, 'It is possible.');
  assert.equal(p.ans, 'Bu mümkündür.');

  // Verify Azerbaijani distractors
  const dist = context.getBlockDistractors(['Bu', 'mümkündür'], entry.day);
  assert.ok(dist.length >= 2, 'Azerbaijani distractors generated');

  // Verify English->Azerbaijani coach insight
  const tip = context.getSpecificGrammarInsight('Məndə kitab var.', 'I have a book.');
  assert.ok(tip && tip.key === 'az_var_yoxdur', 'Azerbaijani var/yoxdur insight triggers');
  assert.ok(tip.parts.some(seg => seg.lang === 'en'), 'Coach speaks English commentary');
  assert.ok(tip.parts.some(seg => seg.lang === 'az'), 'Coach speaks Azerbaijani examples');

  // Verify locale-aware dotted/dotless I/ı and İ/i matching
  assert.equal(context.evaluateWrittenMatch('indi', 'İndi').isMatch, true, 'İ folds to dotted i');
  assert.equal(context.evaluateWrittenMatch('ışıq', 'Işıq').isMatch, true, 'capital I folds to dotless ı');
  assert.equal(context.evaluateWrittenMatch('işıq', 'Işıq').isMatch, false, 'dotted i does not falsely match dotless I');
});

check('Blocks tiles keep in-word apostrophes and hyphens, and drop only edge punctuation', () => {
  const got = ["Don't", "I'm", 'linja-auto,', '1918-ci', '¿Dónde', 'mutta…', '(spoken)', '।', '/'].map(w => context.tileWord(w));
  assert.deepEqual(got, ["Don't", "I'm", 'linja-auto', '1918-ci', 'Dónde', 'mutta', 'spoken', '', '']);
});

check('Written check accepts a missing ellipsis, a missing ¿/¡, and any single / alternative', () => {
  const m = (typed, ans) => context.evaluatePromptMatch(typed, { en: 'x', ans, _langId: 'en-fi', _levelId: 'foundation' }).isMatch;
  assert.equal(m('Haluan tehdä sen, mutta...', 'Haluan tehdä sen, mutta…'), true, 'three dots = ellipsis');
  assert.equal(m('Haluan tehdä sen, mutta', 'Haluan tehdä sen, mutta…'), true, 'ellipsis may be omitted');
  assert.equal(m('Dónde está', '¿Dónde está?'), true, '¿ may be omitted like ?');
  assert.equal(m('vettä', 'vesi / vettä'), true, 'one alternative is enough');
  assert.equal(m('vesi / vettä', 'vesi / vettä'), true, 'the whole cell still matches');
  assert.equal(m('vesia', 'vesi / vettä'), false, 'a wrong word still fails');
  assert.equal(m('', 'sata'), false, 'an empty answer never matches');
  assert.equal(context.spokenMatchesAnswer('ma vajan', 'ma vajan / mul on vaja'), true, 'spoken accepts one alternative');
  assert.equal(context.spokenMatchesAnswer('tere', 'ma vajan / mul on vaja'), false, 'spoken still rejects other speech');
});

check('Match: identical twin cards pair either way, real mismatches still count', () => {
  const drain = () => { while (timers.length) timers.shift()(); };
  const ms = context.matchState;
  const pa = { en: 'He is at home.', ans: 'ऊ घरमा छ।', pron: 'oo GHAR-maa chha.' };
  const pb = { en: 'She is at home.', ans: 'ऊ घरमा छ।', pron: 'oo GHAR-maa chha.' };
  const pc = { en: 'I am at home.', ans: 'म घरमा छु।', pron: 'ma GHAR-maa chhu.' };
  context.resetDrillState();
  Object.assign(ms, {
    boardPrompts: [pa, pb, pc], matchedPairIds: [], attempts: 0, mistakes: 0, perPromptMistakes: {}, busy: false, boardCompleted: false,
    leftCards: [pa, pb, pc].map((p, i) => ({ id: 'L_' + i, pairIdx: i, text: p.en, prompt: p })),
    rightCards: [pa, pb, pc].map((p, i) => ({ id: 'R_' + i, pairIdx: i, text: p.ans, pron: p.pron, prompt: p }))
  });
  const L = i => ms.leftCards[i], R = i => ms.rightCards.find(c => c.id === 'R_' + i);
  context.handleMatchCardClick('left', L(0), []); context.handleMatchCardClick('right', R(1), []); drain();
  assert.equal(ms.mistakes, 0, 'He ↔ the twin card is not a mistake');
  assert.ok(ms.matchedPairIds.includes(0), 'pair 0 is matched through its twin');
  context.handleMatchCardClick('left', L(2), []); context.handleMatchCardClick('right', R(0), []); drain();
  assert.equal(ms.mistakes, 1, 'a genuinely different answer is still a mis-click');
  context.handleMatchCardClick('left', L(1), []); context.handleMatchCardClick('right', R(0), []); drain();
  assert.equal(ms.mistakes, 1, 'the remaining twin pairs with She');
  assert.ok(ms.matchedPairIds.includes(1), 'pair 1 matched');
  context.resetDrillState();
});

check('Test-history days are read in local time, not as the UTC date prefix', () => {
  const iso = '2026-12-07T23:30:00.000Z';
  const d = new Date(iso);
  const local = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  assert.equal(context.historyLocalDay(iso), local);
  assert.equal(context.historyLocalDay('2026-12-07'), '2026-12-07');
  assert.equal(context.historyLocalDay(''), null);
});

check('Cross-pair coach: target triggers, overlay text, never English fallback', () => {
  // A temporary course into Estonian taught from Azerbaijani, built from the real Estonian levels
  // (its own id, so the real az-et course's coach.json does not answer for it).
  const et = course.languages.find(l => l.id === 'en-et');
  const fake = Object.assign({}, et, { id: 'az-et-fixture', from: 'az', to: 'et', coach: undefined });
  course.languages.push(fake);
  const savedLang = context.state.lang;
  try {
    context.state.lang = 'en-et';
    const enTip = context.getSpecificGrammarInsight('Kas sa räägid eesti keelt?', 'Do you speak Estonian?');
    assert.ok(enTip && enTip.key === 'et_question_kas', 'English → Estonian keeps its own insight');

    context.state.lang = 'az-et-fixture';
    assert.equal(context.getSpecificGrammarInsight('Kas sa räägid eesti keelt?', 'Sən eston dilində danışırsan?'), null,
      'a cross pair without overlay text is silent, never English');
    assert.equal(context.getTeacherInsight('Kas sa räägid eesti keelt?', 'x'), '', 'no fallback tip about the wrong language');

    fake.coach = {
      insights: { et_question_kas: { text: 'Müəllim məsləhəti: kas sual sözüdür.', grammar: 'g', child: 'c',
        parts: [{ text: 'Sual kas ilə başlayır:', lang: 'az' }, { text: 'Kas sa räägid eesti keelt?', lang: 'et' }] } },
      fallback: 'Müəllim məsləhəti: eston dilində vurğu birinci hecadadır.'
    };
    const azTip = context.getSpecificGrammarInsight('Kas sa räägid eesti keelt?', 'Sən eston dilində danışırsan?');
    assert.ok(azTip && azTip.key === 'et_question_kas', 'the Estonian trigger fires for the Azerbaijani course');
    assert.equal(azTip.text, 'Müəllim məsləhəti: kas sual sözüdür.', 'overlay text replaces the code text');
    assert.deepEqual(azTip.parts.map(p => p.lang), ['az', 'et'], 'spoken in Azerbaijani with Estonian examples');
    assert.equal(context.getSpecificGrammarInsight('Mulle meeldib tee.', 'x'), null, 'a key the overlay has not explained stays silent');
    assert.equal(context.getTeacherInsight('Tere.', 'x'), fake.coach.fallback, 'overlay fallback tip');
  } finally {
    course.languages.splice(course.languages.indexOf(fake), 1);
    context.state.lang = savedLang;
  }
});

check('Azerbaijani → Estonian coach: every insight the course fires is explained in Azerbaijani', () => {
  const savedLang = context.state.lang;
  try {
    context.state.lang = 'az-et';
    const fired = new Set();
    for (const lv of context.journeyCourse('az-et').levels) {
      for (const d of lv.days) {
        d.prompts.forEach((p, i) => {
          const prev = i ? d.prompts[i - 1] : null;
          const tip = context.getSpecificGrammarInsight(p.ans, p.en, prev && prev.ans, prev && prev.en);
          if (!tip) return;
          fired.add(tip.key);
          assert.ok(tip.text && tip.grammar && tip.child, tip.key + ' has all three texts');
          assert.ok(tip.parts.every(part => part.lang === 'az' || part.lang === 'et'), tip.key + ' speaks az/et only');
          assert.ok(!/Teacher Insight/.test(tip.text), tip.key + ' is not the English text');
        });
      }
    }
    assert.ok(fired.size >= 15, 'most Estonian insights fire somewhere in the course (' + fired.size + ')');
    const tip = context.getSpecificGrammarInsight('Mul ei ole aega.', 'Vaxtım yoxdur.');
    const segs = context.expandVoiceSegments(tip.parts);
    const seda = segs.find(s => s.lang === 'et' && /^seda/.test(s.text));
    assert.ok(seda, 'a backticked Estonian word inside Azerbaijani commentary is voiced in Estonian');
    assert.ok(segs.some(s => s.lang === 'az' && /üçün|əlinizdə/.test(s.text)), 'Azerbaijani ü/ə words stay in the Azerbaijani voice');
    assert.ok(/^Müəllim məsləhəti/.test(context.getTeacherInsight('Tere.', 'Salam.')), 'Azerbaijani fallback tip');
  } finally {
    context.state.lang = savedLang;
  }
});

console.log('\n' + checks + ' regression scenarios passed (DOM model; no visual/device claims).');
