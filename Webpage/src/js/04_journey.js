/* TongueBlock learner entry and hands-free playlists.
   © 2026 Sangam Panta — CC BY-NC-SA 4.0.
   References point into the original course; no prompts are copied or shortened. */
var activeJourney = null;
var journeyCheck = null;
var JOURNEY_PLANS = {
  'en-fi': { place: 'Finland', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_'],
    demo: ['it is', 'possible (after "it is" — abstract idea)', 'It is possible.'],
    checks: [
      ['Stage_01_', 'It is possible.', 'Basic statements'],
      ['Stage_02_', 'I am reading a book.', 'Objects and locations'],
      ['Stage_04_', 'I cannot find it.', 'Everyday verbs'],
      ['Stage_07_', 'I will buy it tomorrow.', 'Talking about time']
    ] },
  'en-et': { place: 'Estonia', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_'],
    demo: ['it is', 'possible', 'It is possible.'],
    checks: [
      ['Stage_01_', 'It is possible.', 'Basic statements'],
      ['Stage_02_', 'I am reading a book.', 'Objects and locations'],
      ['Stage_04_', 'I cannot find it.', 'Everyday verbs'],
      ['Stage_07_', 'I will buy it tomorrow.', 'Talking about time']
    ] },
  'en-ne': { place: 'Nepal', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_'],
    demo: ['this', 'is (what something is)', 'house', 'This is a house.'],
    checks: [
      ['Stage_01_', 'This is a house.', 'Basic statements'],
      ['Stage_02_', 'I am at home.', 'Places and relationships'],
      ['Stage_04_', 'I go home.', 'Everyday verbs'],
      ['Stage_07_', 'I am eating rice right now.', 'Talking about time']
    ] },
  'en-es': { place: 'Spain', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_'],
    demo: ['it is', 'possible', 'It is possible.'],
    checks: [
      ['Stage_01_', 'It is possible.', 'Basic statements'],
      ['Stage_02_', 'I am reading a book.', 'Objects and locations'],
      ['Stage_04_', 'I cannot find it.', 'Everyday verbs'],
      ['Stage_07_', 'I will buy it tomorrow.', 'Talking about time']
    ] },
  'az-et': { place: 'Estonia', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_'],
    demo: ['bu ...-dır', 'mümkün', 'Bu mümkündür.'],
    checks: [
      ['Stage_01_', 'Bu mümkündür.', 'Sadə cümlələr'],
      ['Stage_02_', 'Mən kitab oxuyuram.', 'Əşyalar və yerlər'],
      ['Stage_04_', 'Mən bunu tapa bilmirəm.', 'Gündəlik fellər'],
      ['Stage_07_', 'Mən bunu sabah alacağam.', 'Zaman haqqında danışmaq']
    ] },
  'fi-en': { place: 'English', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_', 'Stage_04_'],
    demo: ['se on', 'mahdollinen', 'Se on mahdollista.'],
    checks: [
      ['Stage_01_', 'Se on mahdollista.', 'Peruslauseet ja artikkelit'],
      ['Stage_02_', 'Hän (nainen) on valmis.', 'Pronominit he/she ja be-verbi'],
      ['Stage_03_', 'Puhutko englantia?', 'Kysymykset ja do-apumoottori'],
      ['Stage_05_', 'Pöydällä on kirja.', 'Paikat, prepositiot ja there is']
    ] },
  'et-en': { place: 'English', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_', 'Stage_04_'],
    demo: ['see on', 'võimalik', 'See on võimalik.'],
    checks: [
      ['Stage_01_', 'See on võimalik.', 'Põhilaused ja artiklid'],
      ['Stage_02_', 'Ta (naine) on valmis.', 'Asesõnad he/she ja be-verbi'],
      ['Stage_03_', 'Kas sa räägid inglise keelt?', 'Küsimused ja do-abimootor'],
      ['Stage_05_', 'Laual on raamat.', 'Kohad, eessõnad ja there is']
    ] },
  'es-en': { place: 'English', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_', 'Stage_04_'],
    demo: ['es (hablando de una cosa)', 'posible', 'Es posible.'],
    checks: [
      ['Stage_01_', 'Es posible.', 'Frases básicas y artículos'],
      ['Stage_02_', 'Ella está lista.', 'Pronombres he/she y el verbo be'],
      ['Stage_03_', '¿Hablas inglés?', 'Preguntas y el auxiliar do'],
      ['Stage_05_', 'Hay un libro en la mesa.', 'Lugares, preposiciones y there is']
    ] },
  'ne-en': { place: 'English', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_', 'Stage_04_'],
    demo: ['यो छ / यो हो (कुनै कुराको बारेमा)', 'सम्भव', 'सम्भव छ।'],
    checks: [
      ['Stage_01_', 'सम्भव छ।', 'आधार वाक्य र आर्टिकल'],
      ['Stage_02_', 'ऊ (महिला) तयार छे।', 'he/she सर्वनाम र be क्रिया'],
      ['Stage_03_', 'के तिमी अङ्ग्रेजी बोल्छौ?', 'प्रश्न र do-सहायक'],
      ['Stage_05_', 'टेबलमा एउटा किताब छ।', 'ठाउँ, पूर्वसर्ग र there is']
    ] },
  'az-en': { place: 'English', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_', 'Stage_04_'],
    demo: ['bu ...-dır', 'mümkün', 'Bu mümkündür.'],
    checks: [
      ['Stage_01_', 'Bu mümkündür.', 'Əsas cümlələr və artikllar'],
      ['Stage_02_', 'O (kişi) yorğundur.', 'he/she əvəzlikləri və be feli'],
      ['Stage_03_', 'Sən ingilis dilində danışırsan?', 'Suallar və do köməkçi feli'],
      ['Stage_05_', 'Açarlar masanın üstündədir.', 'Yerlər, sözönülər və there is']
    ] },
  'en-az': { place: 'Azerbaijan', stages: ['Stage_01_', 'Stage_02_', 'Stage_03_'],
    demo: ['this', 'possible', 'It is possible.'],
    checks: [
      ['Stage_01_', 'It is possible.', 'Basic statements'],
      ['Stage_02_', 'I am reading the book.', 'Definite objects & vowel harmony'],
      ['Stage_04_', 'I cannot find it.', 'Everyday verbs'],
      ['Stage_07_', 'I will buy it tomorrow.', 'Talking about time']
    ] }
};

// Pair-specific localized demos follow the same target prompt IDs as the English course.
COURSE.languages.forEach(function (course) {
  if (course.journey) JOURNEY_PLANS[course.id] = course.journey;
});

function journeyCourse(langId) {
  return (COURSE.languages || []).filter(function (c) { return c.id === langId; })[0] || null;
}
function journeyEntries(langId, stage) {
  var c = journeyCourse(langId), out = [];
  (c ? c.levels : []).forEach(function (lv) {
    if (lv.id !== 'foundation_blocks') return;
    lv.days.forEach(function (d, di) {
      var file = (d.source || '').split('/').pop();
      if (file.indexOf(stage) === 0 && d.prompts.length) {
        out.push({ lang: langId, level: lv.id, day: di, lesson: d, id: d.id });
      }
    });
  });
  return out;
}
/* The reading-only Introduction directly before a route entry in the same stage, if any. */
function journeyIntroBefore(entry) {
  var c = journeyCourse(entry.lang);
  var lv = c ? c.levels.filter(function (l) { return l.id === entry.level; })[0] : null;
  var prev = lv && entry.day > 0 ? lv.days[entry.day - 1] : null;
  if (!prev || (prev.prompts && prev.prompts.length) || prev.module !== entry.lesson.module) return null;
  return { lang: entry.lang, level: entry.level, day: entry.day - 1, lesson: prev, id: prev.id };
}
function journeyRoute(langId) {
  var plan = JOURNEY_PLANS[langId];
  if (!plan) return null; // New languages author their own sequence before offering a route.
  var entries = [];
  plan.stages.forEach(function (stage) { entries = entries.concat(journeyEntries(langId, stage)); });
  if (!entries.length) return null;
  var routeTitle = uiT('everydayFoundations', null, sourceLang(langId));
  /* A course taught from another language names its target in that language
     ("(İngilis dili)", not "(English)" inside an Azerbaijani sentence). */
  var placeMeta = courseMeta(langId);
  var place = (sourceLang(langId) !== 'en' && placeMeta && placeMeta.nativeName) ? placeMeta.nativeName : plan.place;
  var routeDesc = uiT('everydayFoundationsDesc', { place: place }, sourceLang(langId));
  return { id: 'everyday_foundations', title: routeTitle,
    description: routeDesc,
    entries: entries };
}
function journeyDemo(langId) {
  var plan = JOURNEY_PLANS[langId], entries = journeyEntries(langId, 'Stage_01_');
  if (!plan || !entries.length) return null;
  var entry = entries[0], prompts = [];
  plan.demo.forEach(function (en) {
    var p = entry.lesson.prompts.filter(function (item) { return item.en === en; })[0];
    if (p) prompts.push(p);
  });
  if (prompts.length !== plan.demo.length) return null;
  return { c: journeyCourse(langId), lv: journeyCourse(langId).levels.filter(function (lv) { return lv.id === entry.level; })[0],
    d: entry.lesson, day: entry.day, prompts: prompts };
}
function journeyPromptKey(p) { return p ? p.en + '\n' + p.ans : ''; }
function journeyRecord(langId) { return state.journeyProgress[langId + '|everyday_foundations'] || null; }
function journeyTarget(langId) {
  var route = journeyRoute(langId);
  if (!route) return null;
  var rec = journeyRecord(langId), entry = route.entries[0], idx = 0;
  if (rec && !rec.complete) {
    var found = route.entries.filter(function (it) { return it.id === rec.lesson; })[0];
    if (found) {
      entry = found;
      var keys = entry.lesson.prompts.map(journeyPromptKey);
      idx = keys.indexOf(rec.promptKey);
      if (idx < 0) idx = 0; // Changed content starts safely, never guesses another prompt.
    }
  }
  return { route: route, entry: entry, prompt: idx };
}
function journeyIsCurrent() {
  if (!activeJourney || activeTest || state.filterHesitated || activeJourney.lang !== state.lang) return false;
  var d = day();
  if (!d || d.id !== activeJourney.lesson) return false;
  return true;
}
function saveJourneyCursor() {
  if (!journeyIsCurrent()) return;
  var d = day(), key = state.lang + '|everyday_foundations';
  var rec = state.journeyProgress[key];
  if (!rec || rec.complete) return;
  rec.lesson = d.id;
  rec.promptKey = journeyPromptKey(d.prompts[P.i]);
}
function leaveJourney() { activeJourney = null; }

function journeyOpenLesson(entry, handsFree, prompt) {
  if (autoPlay.active) stopAutoPlay('navigation');
  TTS.stop();
  state.lang = entry.lang;
  state.level = entry.level;
  state.day = entry.day;
  state.mode = 'spoken';
  state.filterHesitated = false;
  P = { i: prompt || 0, s: 0, reviewing: false, streak: 0 };
  resetDrillState();
  save();
  requestScrollReset();
  showApp();
  if (handsFree) startAutoPlay();
}
function startJourney(langId) {
  var target = journeyTarget(langId);
  if (!target) return;
  if (autoPlay.active) stopAutoPlay('playlist-start');
  leaveJourney();
  closeJourneyPanel();
  activeJourney = { lang: langId, lesson: target.entry.id };
  var previous = journeyRecord(langId);
  state.journeyProgress[langId + '|' + target.route.id] = {
    lesson: target.entry.id, promptKey: journeyPromptKey(target.entry.lesson.prompts[target.prompt]),
    complete: false, continuous: previous ? previous.continuous !== false : true
  };
  journeyOpenLesson(target.entry, true, target.prompt);
}
function advanceJourney() {
  if (!journeyIsCurrent()) return false;
  var route = journeyRoute(state.lang), rec = journeyRecord(state.lang);
  var pos = route.entries.map(function (it) { return it.id; }).indexOf(day().id);
  if (pos < 0) return false;
  if (pos + 1 === route.entries.length) {
    rec.complete = true;
    save();
    stopAutoPlay('route-complete');
    P.reviewing = true;
    renderPlayer();
    Sound.bowl();
    var donePlaylistMsg = uiT('playlistDoneSpeech', null, sourceLang());
    TTS.speak(donePlaylistMsg, spokenUiLang());
    toast(uiT('playlistDoneToast', null, sourceLang()), 'handsfree');
    leaveJourney();
    return true;
  }
  var next = route.entries[pos + 1];
  // Store the next lesson even when continuous play is off, so Resume never repeats a finished one.
  activeJourney.lesson = next.id;
  rec.lesson = next.id;
  rec.promptKey = journeyPromptKey(next.lesson.prompts[0]);
  if (rec.continuous === false) {
    leaveJourney();
    stopAutoPlay('route-lesson-complete');
    save();
    P.reviewing = true;
    renderPlayer();
    var doneLessonMsg = uiT('lessonDoneSpeech', null, sourceLang());
    TTS.speak(doneLessonMsg, spokenUiLang());
    return true;
  }
  state.level = next.level;
  state.day = next.day;
  handsFreeContext = handsFreeContextKey();
  P = { i: 0, s: 0, reviewing: false, streak: 0 };
  spokenCoachSpokenKeys = {};
  autoPlay.counted = false;
  resetDrillState();
  save();
  requestScrollReset();
  renderHeader(); renderSidebar(); renderPlayer();
  autoPlay.phase = 'transition';
  TTS.startKeepAlive();
  var nextLessonMsg = uiT('nextLessonSpeech', { i: pos + 2, n: route.entries.length }, sourceLang());
  TTS.speak(nextLessonMsg, spokenUiLang(), 1, function () {
    if (autoPlay.active && journeyIsCurrent()) runAutoPlayStep();
  });
  return true;
}

function journeyButton(parent, label, icon, action, primary, voice) {
  var b = el('button', 'nav-btn' + (primary ? ' primary' : ''));
  b.type = 'button';
  b.appendChild(ICONS.get(icon));
  b.appendChild(el('span', null, label));
  b.addEventListener('click', function () {
    if (voice !== false) Sfx.play(typeof voice === 'function' ? voice() : (voice || 'ui_tap_primary'));
    action();
  });
  parent.appendChild(b);
  return b;
}
function journeyPanel(title) {
  var modal = $('journeyModal');
  if (!modal) {
    modal = el('div', 'modal-backdrop hidden'); modal.id = 'journeyModal';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeJourneyPanel(); });
  }
  var opening = modal.classList.contains('hidden');
  modal.innerHTML = '';
  var box = el('div', 'modal-box journey-box');
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', title); box.tabIndex = -1;
  var head = el('div', 'modal-header'); head.appendChild(el('h3', null, title));
  var close = el('button', 'modal-close'); close.type = 'button';
  close.setAttribute('aria-label', 'Close learning guide'); close.appendChild(ICONS.get('close'));
  close.addEventListener('click', closeJourneyPanel);
  head.appendChild(close); box.appendChild(head);
  var body = el('div', 'modal-body journey-body'); box.appendChild(body); modal.appendChild(box);
  modal.classList.remove('hidden');
  if (opening) Sfx.play('ui_open_panel');
  return body;
}
function closeJourneyPanel() {
  var m = $('journeyModal');
  if (m && !m.classList.contains('hidden')) {
    TTS.stop(); journeyCheck = null; m.classList.add('hidden'); Sfx.play('ui_close_panel');
  }
}
function renderJourneyEntry() {
  var lg = sourceLang(state.lang);
  var wrap = el('div', 'journey-entry');
  wrap.appendChild(el('h2', null, uiT('howToBegin', null, lg)));
  wrap.appendChild(el('p', 'journey-note', uiT('keepHandsFreeNote', null, lg)));
  var actions = el('div', 'journey-entry-actions');
  var bBeg = journeyButton(actions, uiT('startAsBeginner', null, lg), 'sprout', function () {
    var entries = journeyEntries(state.lang, 'Stage_01_');
    if (!entries.length) return;
    leaveJourney();
    /* A beginner meets the stage's Introduction first — the short "how the language thinks"
       orientation (AGENTS.md §2.4). It is read, not played, so it opens without Hands-Free; its
       "Start Lesson" button then opens Lesson 1. Once read, the button goes straight to
       Lesson 1 hands-free as before. */
    var intro = journeyIntroBefore(entries[0]);
    var introDone = intro && state.done[intro.lang + '|' + intro.level + '|' + intro.day];
    if (intro && !(introDone && introDone.p)) journeyOpenLesson(intro, false, 0);
    else journeyOpenLesson(entries[0], true, 0);
  }, true);
  bBeg.setAttribute('data-journey-action', 'beginner');
  var bExp = journeyButton(actions, uiT('iKnowSome', null, lg), 'target', openJourneyExperience, false, false);
  bExp.setAttribute('data-journey-action', 'experience');
  var bBrw = journeyButton(actions, uiT('browseCourse', null, lg), 'book', function () { showLanding(3); });
  bBrw.setAttribute('data-journey-action', 'browse');
  wrap.appendChild(actions);
  var route = journeyRoute(state.lang);
  if (route) {
    var card = el('div', 'journey-route-card');
    card.appendChild(el('h3', null, route.title + ' · ' + uiT('handsFreePlaylistTag', null, lg)));
    card.appendChild(el('p', null, route.description));
    card.appendChild(el('p', 'journey-note', uiT('playlistMeta', { n: route.entries.length }, lg)));
    var bPl = journeyButton(card, uiT('explorePlaylist', null, lg), 'handsfree', function () { openJourneyRoute(state.lang); }, false, false);
    bPl.setAttribute('data-journey-action', 'playlist');
    wrap.appendChild(card);
  }
  return wrap;
}
function openJourneyExperience() {
  var lg = sourceLang(state.lang);
  var body = journeyPanel(uiT('findStartTitle', null, lg));
  body.appendChild(el('p', null, uiT('findStartDesc', null, lg)));
  var bFind = journeyButton(body, uiT('findMyStart', null, lg), 'target', startJourneyCheck, true);
  bFind.setAttribute('data-journey-action', 'find-start');
  var bTop = journeyButton(body, uiT('chooseTopic', null, lg), 'book', openJourneyTopics);
  bTop.setAttribute('data-journey-action', 'topics');
}
function openJourneyTopics() {
  var langId = state.lang, lg = sourceLang(langId), items = journeyCheckItems(langId);
  var body = journeyPanel(uiT('chooseFamiliarTopic', null, lg));
  body.appendChild(el('p', 'journey-note', uiT('chooseFamiliarNote', null, lg)));
  items.forEach(function (item) {
    var card = el('div', 'journey-route-card');
    card.appendChild(el('h3', null, item.topic));
    var title = el('p'); appendRomanText(title, item.entry.lesson.title, langId); card.appendChild(title);
    journeyButton(card, uiT('playHandsFree', null, lg), 'handsfree', function () {
      closeJourneyPanel(); leaveJourney(); journeyOpenLesson(item.entry, true, 0);
    }, true);
    journeyButton(card, uiT('openLesson', null, lg), 'book', function () {
      closeJourneyPanel(); leaveJourney(); journeyOpenLesson(item.entry, false, 0);
    });
    body.appendChild(card);
  });
}
function journeyCheckItems(langId) {
  var plan = JOURNEY_PLANS[langId];
  if (!plan) return [];
  return plan.checks.map(function (check) {
    var entries = journeyEntries(langId, check[0]), found = null;
    entries.some(function (entry) {
      var p = entry.lesson.prompts.filter(function (it) { return it.en === check[1]; })[0];
      if (p) found = { entry: entry, prompt: p, topic: check[2] };
      return !!found;
    });
    return found;
  }).filter(Boolean);
}
function startJourneyCheck() {
  var items = journeyCheckItems(state.lang);
  if (!items.length) return;
  journeyCheck = { lang: state.lang, items: items, index: 0, revealed: false };
  renderJourneyCheck();
}
function renderJourneyCheck() {
  var check = journeyCheck, item = check.items[check.index], lg = sourceLang(check.lang);
  var body = journeyPanel(uiT('findMyStart', null, lg));
  body.appendChild(el('p', 'journey-note', uiT('exampleProgress', { i: check.index + 1, n: check.items.length, topic: item.topic }, lg)));
  var en = el('p', 'journey-sample'); appendRomanText(en, item.prompt.en, check.lang); body.appendChild(en);
  body.appendChild(el('p', null, uiT('sayAnswerCompare', null, lg)));
  journeyButton(body, uiT('hearCue', null, lg), 'sound_on', function () { TTS.speak(item.prompt.en, sourceLang(check.lang)); });
  if (!check.revealed) {
    journeyButton(body, uiT('hearAndShow', null, lg), 'sound_on', function () {
      check.revealed = true; renderJourneyCheck(); TTS.speak(item.prompt.ans, targetLang(check.lang));
    }, true);
  } else {
    var target = el('p', 'journey-sample', item.prompt.ans); target.lang = targetLang(check.lang); body.appendChild(target);
    var reading = promptTranslit(item.prompt);
    if (reading) body.appendChild(el('p', 'translit', reading));
    body.appendChild(el('p', 'journey-note', item.prompt.pron));
    journeyButton(body, uiT('listenAgain', null, lg), 'sound_on', function () { TTS.speak(item.prompt.ans, targetLang(check.lang)); });
    journeyButton(body, uiT('comfortableNext', null, lg), 'check', function () {
      TTS.stop();
      if (check.index + 1 === check.items.length) finishJourneyCheck(true);
      else { check.index++; check.revealed = false; renderJourneyCheck(); }
    }, true);
    journeyButton(body, uiT('needPracticeHere', null, lg), 'sprout', function () { finishJourneyCheck(false); });
  }
  journeyButton(body, uiT('skipCheckBrowse', null, lg), 'book', function () { closeJourneyPanel(); showLanding(3); });
}
function finishJourneyCheck(allComfortable) {
  var check = journeyCheck, item = check.items[check.index], lg = sourceLang(check.lang);
  var body = journeyPanel(uiT('suggestedStartTitle', null, lg));
  body.appendChild(el('p', null, allComfortable
    ? uiT('allComfortableNote', null, lg)
    : uiT('practiceTopicNote', { topic: item.topic.toLowerCase() }, lg)));
  var title = el('h3'); appendRomanText(title, item.entry.lesson.title, check.lang); body.appendChild(title);
  journeyButton(body, uiT('playRecommended', null, lg), 'handsfree', function () {
    closeJourneyPanel(); leaveJourney(); journeyOpenLesson(item.entry, true, 0);
  }, true);
  journeyButton(body, uiT('startEarlier', null, lg), 'sprout', function () {
    var first = journeyEntries(check.lang, 'Stage_01_')[0];
    closeJourneyPanel(); leaveJourney(); journeyOpenLesson(first, true, 0);
  });
  journeyButton(body, uiT('browseEverything', null, lg), 'book', function () { closeJourneyPanel(); showLanding(3); });
}
function openJourneyRoute(langId) {
  var route = journeyRoute(langId), lg = sourceLang(langId);
  if (!route) return;
  var body = journeyPanel(route.title);
  body.appendChild(el('p', null, route.description));
  body.appendChild(el('p', 'journey-note', uiT('playlistOrderNote', null, lg)));
  var list = el('ol', 'journey-lesson-list');
  route.entries.forEach(function (entry) {
    var li = el('li'); appendRomanText(li, entry.lesson.title, langId); list.appendChild(li);
  }); body.appendChild(list);
  var rec = journeyRecord(langId);
  if (rec && !rec.complete) {
    var target = journeyTarget(langId), resume = el('p');
    appendRomanText(resume, uiT('resumePlaylistPrompt', { title: target.entry.lesson.title, n: target.prompt + 1 }, lg), langId);
    body.appendChild(resume);
  }
  journeyButton(body, uiT(rec && !rec.complete ? 'resumeHandsFreePlaylist' : 'playHandsFreePlaylist', null, lg), 'handsfree', function () { startJourney(langId); }, true);
}
function renderJourneyHome() {
  var langId = state.lang || (state.lastActive && state.lastActive.lang), route = journeyRoute(langId);
  if (!route) return null;
  var rec = journeyRecord(langId), lg = sourceLang(langId);
  if (!rec) return null;
  var card = el('div', 'card journey-home');
  card.appendChild(el('h3', null, langName(langId) + ' · ' + route.title));
  card.appendChild(el('p', 'journey-note', uiT(rec.complete ? 'playlistListenedNote' : 'playlistReadyNote', null, lg)));
  journeyButton(card, uiT(rec.complete ? 'replayHandsFreePlaylist' : 'resumeHandsFreePlaylist', null, lg), 'handsfree', function () { startJourney(langId); }, true);
  journeyButton(card, uiT('viewPlaylist', null, lg), 'book', function () { openJourneyRoute(langId); }, false, false);
  return card;
}
function renderJourneyPlayback(parent) {
  if (!journeyIsCurrent()) return;
  var route = journeyRoute(state.lang), rec = journeyRecord(state.lang), lg = sourceLang(state.lang);
  var position = route.entries.map(function (entry) { return entry.id; }).indexOf(day().id);
  var bar = el('div', 'journey-playback');
  bar.appendChild(el('span', null, uiT('playlistLessonProgress', { title: route.title, i: position + 1, n: route.entries.length }, lg)));
  var toggle = journeyButton(bar, uiT(rec.continuous !== false ? 'continuousPlayOn' : 'continuousPlayOff', null, lg), 'handsfree', function () {
    rec.continuous = rec.continuous === false;
    save(); renderPlayer();
  }, false, function () { return rec.continuous === false ? 'ui_toggle_on' : 'ui_toggle_off'; });
  toggle.setAttribute('aria-pressed', rec.continuous !== false ? 'true' : 'false');
  journeyButton(bar, 'Leave playlist', 'close', function () {
    if (autoPlay.active) stopAutoPlay('leave-playlist');
    leaveJourney(); renderPlayer();
  });
  parent.appendChild(bar);
}
