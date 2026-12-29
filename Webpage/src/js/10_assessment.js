/* ---------- 11_assessment.js: TongueBlock Multi-Tier Testing & Mastery Engine ---------- */

var activeTest = null;
var spokenTestTimer = null;

/* ---------- Concept Milestone Classifier ---------- */
/* This classifier feeds the test scorecard radar, the cumulative Grammar Radar in
   Reports, the Polish Hub's concept filters and concept-scoped drills, so a loose
   substring test does not just mislabel one row — it makes a whole language look as
   if it were practising one topic. Two rules that shipped before this comment did
   exactly that: Estonian matched the letter "s" (any sentence containing an s) and
   Finnish matched "on" (the copula in every "Se on …" sentence). Match the grammar
   signals instead: a word boundary, a case ending at the end of a word, or a
   pronoun set. The Devanagari branch is ordered most-specific-first, because "हो"
   is a substring of "होइन" and "हुन्" of "हुनुहुन्छ". */
function getPromptConceptTag(ans, en, lang) {
  var a = (ans || '').toLowerCase();
  var e = (en || '').toLowerCase();
  /* Concept tags describe the TARGET language's grammar, so they follow the target: a course into
     Estonian from any learner language is tagged by the Estonian rules. */
  var tl = (typeof targetLang === 'function') ? targetLang(lang) : lang;

  /* Case endings count only when they close a word, so "mahdollista" is not read as
     an elative and "on" is never read as a locative. */
  var END = "(?=[\\s,.;:!?…»\"”'’।॥]|$)";
  function ends(re) { return new RegExp('(?:' + re + ')' + END, 'u').test(a); }
  function word(re) { return new RegExp('(?:^|[\\s,.;:!?…»"“(])(?:' + re + ')' + END, 'u').test(a); }

  if (typeof targetLang === 'function' && targetLang(lang) === 'en') {
    if (word("gonna|wanna|gotta|kinda|ain't|i'm|you're|he's|she's|it's|we're|they're|won't|can't")) {
      return { id: 'en_register', name: 'Spoken Contractions & Register' };
    }
    if (word('he|she|him|her|his|hers|himself|herself')) {
      return { id: 'en_he_she', name: 'He vs. She Pronouns & Possessives' };
    }
    if (word("do|does|did|don't|doesn't|didn't")) {
      return { id: 'en_do_support', name: 'The Do / Does / Did Helper Engine' };
    }
    if (word('have|has|had|been') && /\b(?:ed|gone|seen|done|been|made|taken|written|spoken|eaten|bought|known)\b/.test(a)) {
      return { id: 'en_perfect', name: 'Present Perfect & Past Tenses' };
    }
    if (word('can|could|would|should|must|might|may')) {
      return { id: 'en_modals', name: 'Modal Verbs & Conditionals' };
    }
    if (word('in|on|at|to|from|into|onto|between|through|under|over')) {
      return { id: 'en_prepositions', name: 'Prepositions (in / on / at / to)' };
    }
    if (word('a|an|the')) {
      return { id: 'en_articles', name: 'Articles (a / an / the)' };
    }
    if (word('am|is|are|was|were')) {
      return { id: 'en_to_be', name: 'Verb To Be & Sentence Structure' };
    }
    return { id: 'en_vocab', name: 'Core Vocabulary & Expressions' };
  }

  if (tl === 'fi') {
    if (ends('mahdollista|välttämätön|välttämätöntä|tärkeä|tärkeää|helppoa|vaikeaa')) {
      return { id: 'box_rule', name: 'The Box Rule (Abstract Adjectives)' };
    }
    if (ends('(?:sitä|sen|pizzaa|pizzan|kirjaa|kirjan)')) {
      return { id: 'pizza_rule', name: 'The Pizza Rule (Direct Objects sen/sitä)' };
    }
    if (word('minulla on|minulla ei ole|sinulla on|hänellä on|meillä on|heillä on')) {
      return { id: 'possession', name: 'Possession & Lap Rule (minulla on)' };
    }
    if (word('minulle|sinulle|hänelle|meille|teille|heille')) {
      return { id: 'gift_arrow', name: 'The Gift Arrow (-lle Direction)' };
    }
    if (word('en|et|ei|emme|ette|eivät')) {
      return { id: 'negation', name: 'Person-Marked Negation (en/et/ei)' };
    }
    if (word('missä|mistä|mihin|millä|miltä|minne|siellä|täällä|kotona|koulussa|kaupassa|Suomessa|Helsingissä') ||
        ends('ssa|ssä|sta|stä|lla|llä|lta|ltä')) {
      return { id: 'locations', name: 'Internal Locations (-ssa/-sta/-on)' };
    }
    if (word('yksi|kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän|kymmenen') ||
        /* Word-bounded, not `e.indexOf('one')`: "money", "phone", "everyone", "done" and
           "stones" all contain the letters of "one", and they were being filed under Counting
           & Number Partitive on the Grammar Radar and in the Polish Hub's concept filter. */
        /\b(?:one|two|three)\b/.test(e)) {
      return { id: 'counting', name: 'Counting & Number Partitive' };
    }
    return { id: 'verb_persons', name: 'Verb Architecture & Conjugations' };
  } else if (tl === 'et') {
    if (word('olnd|teind|läind|tulnd|näind|kuulnd|saand|polnd|oon|lähme|kakskend|kolmkend|nelikend|viiskend|kuuskend|seitsekend|kaheksakend|üheksakend|täiega|suht')) {
      return { id: 'register_konekeel', name: 'Spoken Register & Kõnekeel (-nd / -ks / -kend)' };
    }
    if (ends('võimalik|võimalikku|vajalik|vajalikku|oluline|olulist|tähtis|tähtsat')) {
      return { id: 'box_rule', name: 'The Box Rule (Abstract Adjectives)' };
    }
    if (word('seda|selle|raamatut|pitsat')) {
      return { id: 'pizza_rule', name: 'The Pizza Rule (Direct Objects seda/selle)' };
    }
    if (word('mul on|mul ei ole|sul on|tal on|meil on|neil on')) {
      return { id: 'possession', name: 'Possession & Lap Rule (mul on)' };
    }
    if (word('mulle|sulle|talle|meile|neile')) {
      return { id: 'gift_arrow', name: 'The Gift Arrow (-le Direction)' };
    }
    if (word('ei|pole|ei ole')) {
      return { id: 'negation', name: 'Negation Agreement (ei / pole)' };
    }
    if (word('kus|kust|kuhu|siin|seal|koolis|kodus|poes|tööl|tänaval|eestis|tallinnas') ||
        ends('[\\p{L}]{4}(?:s|st)')) {
      return { id: 'locations', name: 'Location Compass (kus/kust/kuhu)' };
    }
    return { id: 'verb_persons', name: 'Verb Architecture & Forms' };
  } else if (tl === 'ne') {
    /* Most-specific first: "होइन" contains "हो", and "हुनुहुन्छ" contains "हुन्". */
    if (a.indexOf('होइन') !== -1) {
      return { id: 'negation_identity', name: 'Tearing the Badge (होइन)' };
    }
    if (a.indexOf('छैन') !== -1) {
      return { id: 'negation_state', name: 'The Thermometer at Zero (छैन)' };
    }
    if (a.indexOf('हुनुहुन्छ') !== -1 || a.indexOf('हुनुहुन्न') !== -1 || a.indexOf('उहाँ') !== -1 || a.indexOf('तपाईं') !== -1) {
      return { id: 'respect_ladder', name: 'The Respect Ladder (तपाईं / उहाँ)' };
    }
    if (word('हो|हुन्|होस्')) {
      return { id: 'identity_copula', name: 'The ID Badge (हो / हुन्)' };
    }
    if (word('मेरो|मेरी|मेरा|तिम्रो|उसको|उनको')) {
      return { id: 'possession', name: 'Three Coats of My (मेरो / मेरी / मेरा)' };
    }
    if (ends('छु|छौ|छन्|छौं|छस्')) {
      return { id: 'state_copula', name: 'The Thermometer (छु / छौ / छन्)' };
    }
    if (word('यहाँ|त्यहाँ|कहाँ|भित्र|माथि|तल') || ends('मा')) {
      return { id: 'locations', name: 'Location Magnet (-मा)' };
    }
    return { id: 'verb_persons', name: 'Sentence Building & Word Order' };
  } else if (tl === 'es') {
    /* Most-specific first: "estoy" must not fall into the ser bucket, and the
       subjunctive / conditional are recognised before plain present forms. */
    if (/\((colloquial|chat message|relaxed speech|fast speech)\)/.test(e)) {
      return { id: 'es_register', name: 'Spoken & Chat Register' };
    }
    if (word('quiero que|espero que|ojalá|es importante que|no creo que') || ends('[\\p{L}]+(?:ría|rías|ríamos|rían)')) {
      return { id: 'es_moods', name: 'Subjunctive & Conditional' };
    }
    if (word('he|has|ha|hemos|habéis|han') && ends('[\\p{L}]+(?:ado|ido)')) {
      return { id: 'es_perfect', name: 'The Present Perfect (he hablado)' };
    }
    if (/(?:^|\s)(me|te|le|nos|os|les) (gusta|gustan|encanta|encantan|apetece|duele|duelen)/.test(a)) {
      return { id: 'es_gustar', name: 'Gustar-Type Verbs' };
    }
    if (word('estoy|estás|está|estamos|estáis|están|soy|eres|es|somos|sois|son')) {
      return { id: 'es_ser_estar', name: 'Ser vs. Estar' };
    }
    if (/(?:^|\s)(por|para)(?=\s|$)/.test(a)) {
      return { id: 'es_por_para', name: 'Por vs. Para' };
    }
    if (/^(¿|¡)?no(?=\s)/.test(a) || word('nunca|nada|nadie|tampoco')) {
      return { id: 'negation', name: 'Negation (no, nunca, nada)' };
    }
    return { id: 'verb_persons', name: 'Verb Endings & Persons' };
  } else if (tl === 'az') {
    if (/(?:^|\s)(deyil|yoxdur|yox)(?=\s|$|[.,!?])/.test(a) || /m[ıiuü]r(?:am|əm|san|sən|ıq|ik|uq|ük|sınız|siniz|sunuz|sünüz|lar|lər)?(?=\s|$|[.,!?])/.test(a)) {
      return { id: 'negation', name: 'Negation (deyil / yoxdur / -mır)' };
    }
    if (/(?:^|\s)var(?=\s|$|[.,!?])/.test(a)) {
      return { id: 'possession', name: 'Having & Existence (var / yoxdur)' };
    }
    if (/m[ıiuü](?:\?|$)/.test(a) || /(?:^|\s)(kim|nə|harada|niyə|necə|hansı|neçə)(?=\s|$|[.,!?])/.test(a)) {
      return { id: 'questions', name: 'Question Engine (-mı & Question Words)' };
    }
    if (/d[aə]n?(?=\s|$|[.,!?])/.test(a)) {
      return { id: 'locations', name: 'Location Cases (-da / -dan / -a)' };
    }
    if (/m[ıiuü]ş/.test(a)) {
      return { id: 'az_evidential', name: 'Evidential & Resultative Past (-mış)' };
    }
    if (/(?:acaq|əcək|acağ|əcəy)/.test(a)) {
      return { id: 'future', name: 'Definite Future (-acaq / -əcək)' };
    }
    return { id: 'verb_persons', name: 'Verb Harmony & Person Endings' };
  }

  return { id: 'general', name: 'Core Building Blocks' };
}

/* ---------- Utility: Fisher-Yates Array Shuffle ---------- */
function shufflePrompts(array) {
  var copy = array.slice();
  for (var i = copy.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var temp = copy[i]; copy[i] = copy[j]; copy[j] = temp;
  }
  return copy;
}

/* ---------- Dynamic Prompt Sampling Algorithms ---------- */
function sampleLessonTestPrompts(d, scope, hesitatedIndices, dayIdx) {
  if (!d || !d.prompts || !d.prompts.length) return [];
  var dIdx = (dayIdx === undefined) ? state.day : dayIdx;
  var pool = d.prompts.map(function (p, idx) {
    var clone = Object.assign({}, p);
    clone._lessonIdx = idx;
    // The lesson's own index must travel with the prompt: without _dayIdx/_promptIdx the
    // miss-recording guard in recordAndAdvanceTestPrompt() finds nothing to mark, so a
    // lesson test used to score misses without ever adding them to the polish list.
    clone._dayIdx = dIdx;
    clone._promptIdx = idx;
    clone._sourceLesson = d.title || 'Lesson';
    clone._isHesitated = (hesitatedIndices || []).indexOf(idx) !== -1;
    return clone;
  });

  if (scope === 'full' || pool.length <= 12) {
    return shufflePrompts(pool);
  }

  // Short test: 10-12 prompts, prioritizing hesitated
  var hesList = pool.filter(function (p) { return p._isHesitated; });
  var regularList = pool.filter(function (p) { return !p._isHesitated; });
  var targetCount = Math.min(12, pool.length);

  var selected = [];
  shufflePrompts(hesList).forEach(function (p) {
    if (selected.length < targetCount) selected.push(p);
  });
  shufflePrompts(regularList).forEach(function (p) {
    if (selected.length < targetCount) selected.push(p);
  });

  return shufflePrompts(selected);
}

function sampleStageTestPrompts(lv, stageModule, scope) {
  if (!lv || !lv.days) return [];
  /* The stage's lessons are a FILTERED view of lv.days, so they cannot be stamped with their
     index inside that filter: `_dayIdx`/`_isHesitated` addresses the real lesson in the level
     (state.hesitated, the polish hub and markHesitatedInLesson all index lv.days). Stamping the
     filtered index put every Stage 2+ miss on a lesson 4-8 positions earlier — a stage test's
     misses were saved to, and drilled from, the wrong lessons. Keep the true day index. */
  var stageLessons = [];
  lv.days.forEach(function (d, dayIdx) {
    if (d.module === stageModule) stageLessons.push({ d: d, dayIdx: dayIdx });
  });
  if (!stageLessons.length) return [];

  var allStagePrompts = [];
  stageLessons.forEach(function (entry) {
    var d = entry.d, dIdx = entry.dayIdx;
    var lessonHes = state.hesitated[state.lang + '|' + state.level + '|' + dIdx] || [];
    (d.prompts || []).forEach(function (p, pIdx) {
      var clone = Object.assign({}, p);
      clone._dayIdx = dIdx;
      clone._promptIdx = pIdx;
      clone._sourceLesson = d.title || ('Lesson ' + (dIdx + 1));
      clone._isHesitated = lessonHes.indexOf(pIdx) !== -1;
      allStagePrompts.push(clone);
    });
  });

  if (scope === 'full' || allStagePrompts.length <= 20) {
    return shufflePrompts(allStagePrompts);
  }

  // Balanced quota across all lessons in stage (15-20 questions total)
  var perLessonQuota = Math.max(3, Math.ceil(18 / stageLessons.length));
  var selected = [];

  stageLessons.forEach(function (entry) {
    var d = entry.d, dIdx = entry.dayIdx;
    var lessonHes = state.hesitated[state.lang + '|' + state.level + '|' + dIdx] || [];
    var lessonPool = (d.prompts || []).map(function (p, pIdx) {
      var clone = Object.assign({}, p);
      clone._dayIdx = dIdx;
      clone._promptIdx = pIdx;
      clone._sourceLesson = d.title || ('Lesson ' + (dIdx + 1));
      clone._isHesitated = lessonHes.indexOf(pIdx) !== -1;
      return clone;
    });

    var hesItems = lessonPool.filter(function (p) { return p._isHesitated; });
    var regItems = lessonPool.filter(function (p) { return !p._isHesitated; });
    var lessonPicks = [];

    shufflePrompts(hesItems).forEach(function (p) {
      if (lessonPicks.length < perLessonQuota) lessonPicks.push(p);
    });
    shufflePrompts(regItems).forEach(function (p) {
      if (lessonPicks.length < perLessonQuota) lessonPicks.push(p);
    });

    selected = selected.concat(lessonPicks);
  });

  return shufflePrompts(selected).slice(0, 20);
}

function sampleLevelTestPrompts(lv, scope) {
  if (!lv || !lv.days) return [];

  var allLevelPrompts = [];
  lv.days.forEach(function (d, dIdx) {
    var lessonHes = state.hesitated[state.lang + '|' + state.level + '|' + dIdx] || [];
    (d.prompts || []).forEach(function (p, pIdx) {
      var clone = Object.assign({}, p);
      clone._dayIdx = dIdx;
      clone._promptIdx = pIdx;
      clone._sourceLesson = d.title || ('Lesson ' + (dIdx + 1));
      clone._stageModule = d.module;
      clone._isHesitated = lessonHes.indexOf(pIdx) !== -1;
      allLevelPrompts.push(clone);
    });
  });

  if (scope === 'full') {
    return shufflePrompts(allLevelPrompts);
  }

  // Short Level Test: 25-30 prompts distributed across stages
  var byModule = {};
  allLevelPrompts.forEach(function (p) {
    var m = p._stageModule || 'Main';
    (byModule[m] = byModule[m] || []).push(p);
  });

  var modules = Object.keys(byModule);
  var quotaPerModule = Math.max(3, Math.ceil(28 / modules.length));
  var selected = [];

  modules.forEach(function (m) {
    var pool = byModule[m];
    var hes = pool.filter(function (p) { return p._isHesitated; });
    var reg = pool.filter(function (p) { return !p._isHesitated; });
    var picks = [];

    shufflePrompts(hes).forEach(function (p) {
      if (picks.length < quotaPerModule) picks.push(p);
    });
    shufflePrompts(reg).forEach(function (p) {
      if (picks.length < quotaPerModule) picks.push(p);
    });

    selected = selected.concat(picks);
  });

  return shufflePrompts(selected).slice(0, 30);
}

/* ---------- Modality Assignor ---------- */
function assignModalities(prompts, chosenModality) {
  var modes = ['block', 'spoken', 'written'];
  return prompts.map(function (p, idx) {
    if (chosenModality === 'mix') {
      p._assignedModality = modes[idx % modes.length];
    } else {
      p._assignedModality = chosenModality || 'block';
    }
    p._concept = getPromptConceptTag(p.ans, p.en, state.lang);
    return p;
  });
}

/* ---------- String Cleaning & Typo Diff Engine ----------
   cleanTestString(s) lives in 01_constants.js for universal availability across all modules */

function evaluateWrittenMatch(userTyped, targetAns) {
  var cleanUser = cleanTestString(userTyped);
  var cleanTarget = cleanTestString(targetAns);
  /* Any ` / ` alternative of the answer cell is accepted on its own (answerAlternatives). */
  var isMatch = !!cleanUser && answerAlternatives(targetAns).some(function (alt) {
    return cleanUser === cleanTestString(alt);
  });

  return {
    isMatch: isMatch,
    cleanUser: cleanUser,
    cleanTarget: cleanTarget
  };
}

/* Extra characters a learner cannot reach on their own keyboard, per language.
   Nepali is typed in its Romanised tier (Languages/Nepali/README.md), so its list
   is empty and the ribbon is not rendered at all. */
var ACCENT_KEYS = {
  fi: ['ä', 'ö', 'å'],
  et: ['ä', 'ö', 'õ', 'ü', 'š', 'ž'],
  ne: [],
  es: ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'],
  az: ['ə', 'ı', 'İ', 'ö', 'ü', 'ğ', 'ş', 'ç']
};

/* What a learner is expected to type for this prompt: the Romanised tier when the
   language has one, otherwise the single answer. The input, the typo diff and the
   revealed target all work against this, so a Nepali learner is never compared with
   Devanagari they have no keyboard for. */
function writtenTarget(p) {
  return (p && p.trans) ? p.trans : ((p && p.ans) || '');
}

/* Prompt-aware written check: the Romanised tier first (tolerantly), and the native
   answer as well, so a learner who does have a Devanagari keyboard is not punished
   for using it. Latin-script languages behave exactly as before. */
function evaluatePromptMatch(userTyped, p) {
  if (p && p.trans) {
    var normUser = romanNorm(userTyped);
    var normTarget = romanNorm(p.trans);
    if (normUser && normUser === normTarget) {
      return { isMatch: true, cleanUser: normUser, cleanTarget: normTarget };
    }
    var native = evaluateWrittenMatch(userTyped, p.ans);
    if (native.isMatch) return native;
    return { isMatch: false, cleanUser: normUser, cleanTarget: normTarget };
  }
  var res = evaluateWrittenMatch(userTyped, writtenTarget(p));
  if (!res.isMatch && promptAllowsContractionTolerance(p) &&
      englishContractionEquivalent(userTyped, writtenTarget(p))) {
    res.isMatch = true;
  }
  return res;
}

function renderTypoDiff(userTyped, targetAns) {
  var uWords = (userTyped || '').trim().split(/\s+/);
  var tWords = (targetAns || '').trim().split(/\s+/);
  var wrap = el('div', 'typo-diff');

  wrap.appendChild(document.createTextNode(uiT('wt_target') + ' '));
  tWords.forEach(function (tw, i) {
    var uw = uWords[i] || '';
    if (cleanTestString(uw) === cleanTestString(tw)) {
      wrap.appendChild(document.createTextNode(tw + ' '));
    } else {
      var m = el('mark', null, tw);
      wrap.appendChild(m);
      wrap.appendChild(document.createTextNode(' '));
    }
  });

  return wrap;
}

/* ---------- Test Session Lifecycle ---------- */
function startTestSession(config) {
  if (autoPlay.active) stopAutoPlay();
  state.filterHesitated = false;

  var rawPrompts = [];
  var testTitle = '';

  if (config.type === 'lesson') {
    var d = day();
    testTitle = uiT('ts_lessonTest', { lesson: d ? d.title : uiT('rs_lesson') });
    rawPrompts = sampleLessonTestPrompts(d, config.scope, dhesitated(), state.day);
  } else if (config.type === 'stage') {
    testTitle = uiT('ts_stageTest', { stage: config.stageModule || uiT('ts_foundations') });
    rawPrompts = sampleStageTestPrompts(level(), config.stageModule, config.scope);
  } else if (config.type === 'level') {
    var lv = level();
    testTitle = uiT('ts_levelTest', { level: lv ? lv.name : uiT('ts_level') });
    rawPrompts = sampleLevelTestPrompts(lv, config.scope);
  }

  if (!rawPrompts.length) {
    toast(uiT('as_NoPromptsAvailableFor'));
    return;
  }

  var finalPrompts = assignModalities(rawPrompts, config.modality);

  activeTest = {
    id: 'test_' + Date.now(),
    type: config.type,
    lang: state.lang,
    levelId: state.level,
    stageModule: config.stageModule || (day() ? day().module : ''),
    title: testTitle,
    scope: config.scope || 'short',
    modality: config.modality || 'block',
    prompts: finalPrompts,
    currentIndex: 0,
    results: [],
    startTime: Date.now(),
    /* Where the lesson was before the test took the cursor over: quitting or finishing a test
       returns the learner there instead of dumping them at prompt 1. */
    returnIndex: (state.positions && state.positions[dk()]) || 0
  };

  state.testMode = true;
  P = { i: 0, s: 0, cycle: (P.cycle || 0) + 1 };
  resetDrillState();

  Sfx.play('test_start');
  toast(testTitle + ' started (' + finalPrompts.length + ' prompts)', 'target');
  closeTestLauncher();
  closeSidebar();
  requestScrollReset();
  /* A test can be launched from a sheet that was opened on the landing view — Reports is in the
     header there and its history rows retake a test — where renderPlayer() would paint the drill
     into a hidden #viewApp. Show the app view first when that is the case. */
  if ($('viewApp') && $('viewApp').classList.contains('hidden') && typeof showApp === 'function') {
    showApp();
  } else {
    renderPlayer();
  }
}

/* Shared exit cursor for quit and finish: adopt the pre-test cursor when it names a real lesson,
   then clamp both the day and the prompt index into the restored lesson. A stale/forged cursor
   (lesson edited, backup restored mid-session) must never leave `prompts[P.i] === undefined`
   for renderPlayer or persist an out-of-range position through save(). */
function restoreTestExitCursor(cursor, returnIndex) {
  if (cursor && cursor.lang && cursor.level !== null && cursor.level !== undefined) {
    state.lang = cursor.lang;
    state.level = cursor.level;
    state.day = cursor.day;
    returnIndex = cursor.pos || 0;
  }
  var lv = level();
  if (lv && lv.days && lv.days.length) {
    var dn = Number(state.day);
    state.day = (isFinite(dn) && dn >= 0) ? Math.min(Math.floor(dn), lv.days.length - 1) : 0;
  }
  var exitDay = day();
  var exitMax = (exitDay && exitDay.prompts && exitDay.prompts.length) ? exitDay.prompts.length - 1 : 0;
  var ri = Math.floor(Number(returnIndex) || 0);
  return { i: Math.max(0, Math.min(ri, exitMax)), s: 0 };
}

function quitTestSession(promptConfirm) {
  /* A combined re-study session has two phases with different stakes, so quitting has different
     truth to tell: the study pass was never scored, while a gate test already earns a clear for
     every prompt answered correctly (that is the feature's promise, and it is not rolled back on
     quit — what was recalled was recalled). */
  var quittingRecap = !!(activeTest && activeTest.type === 'recap');
  var recapPhase = quittingRecap ? activeTest.recapPhase : '';

  function doQuit() {
    if (spokenTestTimer) {
      clearInterval(spokenTestTimer);
      spokenTestTimer = null;
    }

    if (quittingRecap) {
      /* recapExitToReports() stops the cadence and restores the pre-session cursor itself; it also
         re-saves that restored cursor, which the ordinary quit path never needed because a normal
         test never moved the lesson cursor. The confirm's OK stays silent by contract, so the
         departure plays its own voice here. */
      Sfx.play('test_quit');
      recapExitToReports(recapPhase === 'gate'
        ? uiT('rc_leftGate')
        : uiT('rc_leftStudy'));
      return;
    }

    var quitCursor = (activeTest && activeTest.restoreCursor) ? activeTest.restoreCursor : null;
    var returnIndex = activeTest ? activeTest.returnIndex : 0;
    activeTest = null;
    state.testMode = false;
    /* A restored (or forged) return index can point past the end of the lesson; renderPlayer would
       then draw a card for prompts[P.i] === undefined. Clamp to a real prompt before rendering. */
    P = restoreTestExitCursor(quitCursor, returnIndex);
    resetDrillState();
    Sfx.play('test_quit');
    toast(uiT('as_ReturnedToLearnMode'));
    renderPlayer();
  }
  if (promptConfirm === false) { doQuit(); return; }
  /* The app has one dialog language: a native `confirm()` here was the only OS-chrome prompt in
     the product, and it blocks the page while the test sheet is on screen. showConfirm() keeps
     the styling, the focus trap and the sound contract (the quit action plays its own voice). */
  if (quittingRecap) {
    showConfirm({
      title: recapPhase === 'gate' ? uiT('rc_quitQ') : uiT('as_EndReStudy'),
      icon: 'warning',
      message: recapPhase === 'gate'
        ? uiT('rc_quitGateMsg')
        : uiT('rc_leaveStudyMsg'),
      okText: recapPhase === 'gate' ? uiT('rc_quitTest') : uiT('rc_endSession'),
      okIcon: 'close',
      danger: true
    }, doQuit);
    return;
  }
  showConfirm({
    title: uiT('as_QuitTest'),
    icon: 'warning',
    message: uiT('as_QuitThisTestSession'),
    okText: uiT('plQuitTest'),
    okIcon: 'close',
    danger: true
  }, doQuit);
}

/* One outcome contract for every test/review answer, whatever engine produced it: a miss lands
   on the Polish list at the prompt's OWN coordinates; a correct answer in a Polish or Re-study
   drill advances the Leitner box (and, for Re-study, resolves the historical audit rows). The
   Match board records a whole batch at once, so it calls this per prompt instead of keeping its
   own copy — that copy had dropped both the Leitner step and the `_langId`/`_levelId` coordinates. */
function applyTestPromptOutcome(test, prompt, isCorrect, modality) {
  if (!test || !prompt || prompt._promptIdx === undefined || prompt._dayIdx === undefined) return;
  var coords = {
    langId: prompt._langId || test.lang,
    levelId: prompt._levelId || test.levelId
  };
  if (!isCorrect) {
    markHesitatedInLesson(prompt._dayIdx, prompt._promptIdx, true, {
      missed: true,
      modality: modality || prompt._assignedModality || test.modality || 'test',
      /* The prompt's own coordinates: a review drill can span levels, and state.level only
         describes the first item's level. */
      langId: coords.langId,
      levelId: coords.levelId
    });
    return;
  }
  if (test.type !== 'polish' && test.type !== 'recap') return;
  if (test.type === 'recap') {
    /* Two ledgers, one truth each. (a) The historical audit rows are never rewritten — the
       entries for this prompt gain `resolved: true` + `resolvedAt`, which is what removes the
       prompt from the Re-study list. (b) The review queue advances exactly as it does for a
       Polish drill, but only when the prompt is actually in the queue: a learner can have
       cleared the polish list while the historical rows stayed unresolved. */
    var resolvedN = resolveRecapMisses(coords.langId, coords.levelId,
      prompt._dayIdx, prompt._promptIdx, prompt.ans);
    if (resolvedN > 0) {
      test._cleared = (test._cleared || 0) + 1;
      save();
    }
    var qKey = coords.langId + '|' + coords.levelId + '|' + prompt._dayIdx;
    var inQueue = ((state.hesitated || {})[qKey] || []).indexOf(prompt._promptIdx) !== -1;
    if (inQueue && typeof advancePolishReview === 'function') {
      advancePolishReview(prompt._dayIdx, prompt._promptIdx, coords.langId, coords.levelId);
    }
  } else if (typeof advancePolishReview === 'function') {
    /* Correct recall advances the Leitner box and reschedules instead of silently dropping
       the prompt after one success; it leaves the review list at box 5. Coordinates come
       from the prompt because a review drill can span lessons of another level. */
    advancePolishReview(prompt._dayIdx, prompt._promptIdx, coords.langId, coords.levelId);
  } else {
    markHesitatedInLesson(prompt._dayIdx, prompt._promptIdx, false, coords);
  }
}

function recordAndAdvanceTestPrompt(isCorrect, userTyped) {
  if (!activeTest) return;
  if (spokenTestTimer) {
    clearInterval(spokenTestTimer);
    spokenTestTimer = null;
  }

  var curPrompt = activeTest.prompts[P.i];
  activeTest.results.push({
    prompt: curPrompt,
    isCorrect: !!isCorrect,
    userTyped: userTyped || '',
    modality: curPrompt._assignedModality,
    concept: curPrompt._concept
  });

  // A miss goes to the Polish list; a correct review answer advances its Leitner box.
  applyTestPromptOutcome(activeTest, curPrompt, !!isCorrect,
    curPrompt._assignedModality || activeTest.modality || 'test');

  var isLast = (P.i >= activeTest.prompts.length - 1);

  if (isLast) {
    finishTestSession();
  } else {
    P.i += 1;
    P.s = 0;
    resetDrillState();
    if (activeTest) {
      activeTest._lastTyped = null;
      activeTest._lastEval = null;
      activeTest._lastSpoken = null;
    }
    renderPlayer();
  }
}

/* ---------- Polish List: struggle metadata ----------
   `state.hesitated` stays the membership list (bare prompt indices), so every existing reader keeps
   working. `state.polishMeta` is a sidecar that answers the questions the list alone cannot: how many
   times the prompt was actually missed, in which modality, when, and whether the learner flagged it by
   hand. A record lives only while its prompt is in the list, so the map stays bounded. */
function polishMetaKey(langId, levelId, dayIdx, promptIdx) {
  return langId + '|' + levelId + '|' + dayIdx + '|' + promptIdx;
}

function notePolishStruggle(dayIdx, promptIdx, info) {
  state.polishMeta = state.polishMeta || {};
  /* The polish drill can span levels and courses, so the coordinates come from the prompt
     itself when it carries them (every sampler stamps `_langId`/`_levelId`); state.lang /
     state.level are only the fallback for a lesson-local flag. Keying a cross-level review
     with the active level silently wrote the schedule onto the wrong lesson. */
  var langId = (info && info.langId) || state.lang;
  var levelId = (info && info.levelId) || state.level;
  var k = polishMetaKey(langId, levelId, dayIdx, promptIdx);
  var rec = state.polishMeta[k] || { misses: 0, flagged: false };
  if (info && info.missed) {
    rec.misses = (rec.misses || 0) + 1;
    rec.lastMissed = Date.now();
    if (info.modality) rec.modality = info.modality;
    /* A miss is a Leitner failure: back to box 1, review tomorrow. History (misses,
       lastMissed, modality) is kept — re-hesitating never erases the record. */
    rec.box = 1;
    rec.due = polishDueAt(1);
  }
  if (info && info.flagged) {
    rec.flagged = true;
    /* Flagged by hand: enter the review queue only if it has no schedule yet. */
    if (!rec.box) rec.box = 1;
    if (!rec.due) rec.due = polishDueAt(rec.box || 1);
  }
  if (info && info.practiceMiss) {
    rec.box = 1; rec.due = polishDueAt(1); rec.lastReviewed = Date.now();
  }
  if (info && info.recalled) {
    rec.recalled = true; rec.lastReviewed = Date.now();
    if (!rec.box) rec.box = 1;
    if (!rec.due) rec.due = polishDueAt(1);
  }
  state.polishMeta[k] = rec;
}

/* A correct recall in a review drill advances one Leitner box and reschedules; box 5 is the
   end of this cycle, so the prompt leaves the review list (it can re-enter on a later miss).
   Called instead of dropping the entry outright, which would have made the spacing useless. */
function advancePolishReview(dayIdx, promptIdx, langId, levelId) {
  var lId = langId || state.lang;
  var lvId = levelId || state.level;
  var k = polishMetaKey(lId, lvId, dayIdx, promptIdx);
  var rec = (state.polishMeta || {})[k];
  var box = polishBoxOf(rec);
  if (rec && rec.lastReviewed && new Date(rec.lastReviewed).toDateString() === new Date().toDateString()) return box;
  if (!rec) rec = { misses: 0, flagged: false };
  if (box >= POLISH_MAX_BOX) {
    /* Mastered this cycle: leave the review list, keep no stray metadata. */
    markHesitatedInLesson(dayIdx, promptIdx, false, { langId: lId, levelId: lvId });
    return box;
  }
  rec.box = box + 1;
  rec.due = polishDueAt(rec.box);
  rec.lastReviewed = Date.now();
  state.polishMeta[k] = rec;
  save();
  return rec.box;
}

function dropPolishMeta(langId, levelId, dayIdx, promptIdx) {
  if (!state.polishMeta) return;
  delete state.polishMeta[polishMetaKey(langId, levelId, dayIdx, promptIdx)];
}

function polishMetaFor(langId, levelId, dayIdx, promptIdx) {
  return (state.polishMeta || {})[polishMetaKey(langId, levelId, dayIdx, promptIdx)] || null;
}

/* ---------- Polish List: one collector for every course ----------
   The hub is not tied to the open lesson: anything the learner flagged or missed anywhere is reachable,
   so a problem in Estonian surfaces while Finnish is open. `course()`/`level()` only ever describe the
   ACTIVE language, so this walks the whole COURSE tree and resolves each entry's prompt text itself.
   The concept tag is recomputed from the prompt rather than stored, so it never goes stale. */
function collectPolishItems() {
  var langs = (typeof COURSE !== 'undefined' && COURSE.languages) ? COURSE.languages : [];
  var items = [];

  langs.forEach(function (c) {
    (c.levels || []).forEach(function (lv) {
      (lv.days || []).forEach(function (d, dayIdx) {
        var hes = state.hesitated[c.id + '|' + lv.id + '|' + dayIdx] || [];
        hes.forEach(function (pIdx) {
          var p = d.prompts && d.prompts[pIdx];
          if (!p) return;
          var meta = polishMetaFor(c.id, lv.id, dayIdx, pIdx) || {};
          var concept = getPromptConceptTag(p.ans, p.en, c.id) || {};
          items.push({
            langId: c.id,
            langName: c.name || c.id,
            levelId: lv.id,
            levelName: lv.name || lv.id,
            dayIdx: dayIdx,
            promptIdx: pIdx,
            lessonTitle: d.title || ('Lesson ' + (dayIdx + 1)),
            prompt: p,
            conceptId: concept.id || 'general',
            conceptName: concept.name || 'General',
            misses: meta.misses || 0,
            lastMissed: meta.lastMissed || 0,
            modality: meta.modality || '',
            flagged: !!meta.flagged,
            /* Leitner schedule; legacy entries have no schedule and count as due now. */
            box: polishBoxOf(meta),
            due: (typeof meta.due === 'number' && isFinite(meta.due)) ? meta.due : 0,
            dueNow: polishMetaIsDue(meta),
            dueLabel: polishDueLabel(meta)
          });
        });
      });
    });
  });

  /* Review order: due/overdue first (legacy un-scheduled entries count as due), then the
     queue's date, then most-struggled, then most recently missed. Predictable ordering is part
     of the SRS contract — the list must not reshuffle randomly between opens. */
  items.sort(function (a, b) {
    if (a.dueNow !== b.dueNow) return a.dueNow ? -1 : 1;
    var ad = a.due || 0, bd = b.due || 0;
    if (ad !== bd) return ad - bd;
    if (b.misses !== a.misses) return b.misses - a.misses;
    if (b.lastMissed !== a.lastMissed) return b.lastMissed - a.lastMissed;
    return 0;
  });
  return items;
}

/* Items that are due for review right now (the Daily Smart Review queue). */
function polishDueItems() {
  return collectPolishItems().filter(function (it) { return it.dueNow; });
}

/* Small summary used by the Home card and the hub header. */
function polishScheduleSummary() {
  var items = collectPolishItems();
  var due = 0, next = 0;
  items.forEach(function (it) {
    if (it.dueNow) due++;
    else if (it.due && (!next || it.due < next)) next = it.due;
  });
  return { total: items.length, due: due, nextDue: next };
}

/* Human-readable reason for why a prompt is on the list. */
function polishReason(item) {
  var parts = [];
  if (item.misses > 0) {
    parts.push(uiT('pl_missed') + (item.misses > 1 ? ' ×' + item.misses : ''));
    if (item.modality) {
      var m = item.modality.charAt(0).toUpperCase() + item.modality.slice(1);
      parts.push(m);
    }
  }
  if (item.flagged) parts.push(uiT('pl_flagged'));
  if (!parts.length) return uiT('pl_scheduled');
  return parts.join(' · ');
}

/* ---------- Polish scope: what a drill is allowed to cover ----------
   A learner polishes what they have met so far, not the whole course on day one. Three scopes:
     all    — every course, every lesson
     stage  — the open language + level, lessons UP TO AND INCLUDING the current one, so the list
              grows as the learner advances (lesson 1, then 1+2, … the whole stage at its last lesson)
     lesson — only the lesson open right now
   Every scope shows its own count, so narrowing never silently hides work. */
var polishScope = 'all';

function polishScopeNames() {
  return { all: uiT('pl_allCourses'), stage: uiT('t_ThisStage'), lesson: uiT('pl_thisLesson') };
}

function polishItemsInScope(items, scope) {
  if (scope === 'lesson') {
    return items.filter(function (i) {
      return i.langId === state.lang && i.levelId === state.level && i.dayIdx === state.day;
    });
  }
  if (scope === 'stage') {
    return items.filter(function (i) {
      return i.langId === state.lang && i.levelId === state.level && i.dayIdx <= state.day;
    });
  }
  return items;
}

/* ---------- Polish list: drill a single test's misses ----------
   Backs the scorecard's "Polish Missed", so the button drills the rows the learner is looking at
   rather than whatever happens to be in the global list — which is what made it say "nothing to
   polish" while a list of misses sat on screen. Entries written before this stored coordinates are
   resolved by matching the recorded answer text against the level. */
function polishItemsFromTest(summary) {
  if (!summary || !summary.missed || !summary.missed.length) return [];
  var langs = (COURSE && COURSE.languages) ? COURSE.languages : [];
  var c = null, lv = null;
  langs.forEach(function (l) { if (l.id === summary.lang) c = l; });
  if (c) (c.levels || []).forEach(function (l) { if (l.id === summary.levelId) lv = l; });
  var items = [];

  function pushItem(dayIdx, promptIdx, meta) {
    if (!c || !lv || !lv.days || !lv.days[dayIdx]) return;
    var d = lv.days[dayIdx];
    var p = d.prompts && d.prompts[promptIdx];
    if (!p) return;
    var concept = getPromptConceptTag(p.ans, p.en, c.id) || {};
    items.push({
      langId: c.id,
      langName: c.name || c.id,
      levelId: lv.id,
      levelName: lv.name || lv.id,
      dayIdx: dayIdx,
      promptIdx: promptIdx,
      lessonTitle: d.title || ('Lesson ' + (dayIdx + 1)),
      prompt: p,
      conceptId: concept.id || 'general',
      conceptName: concept.name || 'General',
      misses: 1,
      lastMissed: Date.parse(summary.date) || 0,
      modality: summary.modality || '',
      flagged: false,
      fromTest: true
    });
  }

  summary.missed.forEach(function (m) {
    /* A miss cleared by a combined re-study gate test stays on the row as audit history but is no
       longer offered for drilling. Only the literal `true` resolves: a legacy entry (no field) and
       a hand-edited backup value both stay unresolved. */
    if (m && m.resolved === true) return;
    if (typeof m.dayIdx === 'number' && typeof m.promptIdx === 'number') {
      pushItem(m.dayIdx, m.promptIdx, m);
      return;
    }
    // Legacy entry: find the prompt in this level whose answer text matches what was missed.
    if (!c || !lv) return;
    var want = (m.ans || '').trim();
    if (!want) return;
    var found = false;
    (lv.days || []).forEach(function (d, dIdx) {
      if (found) return;
      (d.prompts || []).forEach(function (p, pIdx) {
        if (found || !p || p.ans !== want) return;
        found = true;
        pushItem(dIdx, pIdx, m);
      });
    });
  });

  // De-duplicate: a prompt missed twice in one test is still one thing to drill.
  var seen = {}, out = [];
  items.forEach(function (i) {
    var k = i.langId + '|' + i.levelId + '|' + i.dayIdx + '|' + i.promptIdx;
    if (seen[k]) return;
    seen[k] = true;
    out.push(i);
  });
  return out;
}

/* ---------- Retaking a past test ----------
   A history row records the course, level, stage and scope of the test it describes, but the
   retake handlers used to call startTestSession({type: summary.type …}) alone, which samples
   from whatever is OPEN right now. The retake of a Finnish level test therefore ran an Estonian
   one after a language switch, and a stage test from another level answered "No prompts
   available for this test." while its own prompts were perfectly available. One resolver for
   both entry points (scorecard and Reports history), so they can never drift. */
function testContextForSummary(summary) {
  if (!summary) return null;
  var langs = (COURSE && COURSE.languages) ? COURSE.languages : [];
  var c = null, lv = null;
  langs.forEach(function (l) { if (l.id === summary.lang) c = l; });
  if (!c) return null;
  (c.levels || []).forEach(function (l) { if (l.id === summary.levelId) lv = l; });
  if (!lv) return null;
  return { course: c, level: lv };
}

/* Which lesson did this lesson test assess? New history rows carry `lessonDay`; older ones are
   resolved from their first missed prompt's coordinates, then from the recorded title. Returns
   null when nothing identifies the lesson, so the caller can say so instead of guessing. */
function lessonDayForSummary(summary, lv) {
  if (!lv || !lv.days) return null;
  if (typeof summary.lessonDay === 'number' && lv.days[summary.lessonDay]) return summary.lessonDay;
  var missed = summary.missed || [];
  for (var i = 0; i < missed.length; i++) {
    if (typeof missed[i].dayIdx === 'number' && lv.days[missed[i].dayIdx]) return missed[i].dayIdx;
  }
  if (summary.title) {
    var want = String(summary.title).replace(/\s+Test$/i, '').trim();
    for (var d = 0; d < lv.days.length; d++) {
      if (lv.days[d] && String(lv.days[d].title || '').trim() === want) return d;
    }
  }
  return null;
}

/* ---------- Quick Sprint: a 3-minute warm-up (Update-Ideas §3.5) ----------
   A sprint is deliberately NOT a test: it is a short retrieval warm-up built only from
   material the learner has already reached. The pool comes from real progress —
     • a completed lesson contributes every prompt;
     • a partially studied lesson contributes prompts up to and including the furthest one
       reached (max of done[].last and the saved position);
     • spaced-review prompts are included, because they were encountered by definition
       (a stage test may sample a lesson that was not opened, but it was still answered);
   and a lesson that was never opened contributes nothing. A learner who has only finished
   Lesson 1 can therefore never be asked "What time is it?" from an unstarted level.
   Entry points: the Home card opens the Sprint Launcher (language / scope / modality), and
   the sprint scorecard's "Another Sprint" reuses the same configuration. It reuses the
   assessment lifecycle for scoring, history, miss recording and activity logging, with a
   sprint-specific presentation (no pass/certification language). Calls resetDrillState()
   on entry, like every other drill. */
var SPRINT_MIN_PROMPTS = 4;
var SPRINT_MAX_PROMPTS = 10;
var SPRINT_SCOPE_LABELS = { all: 'All my progress', stage: 'This stage', lesson: 'This lesson' };
var SPRINT_MODALITY_LABELS = { mix: 'Mix of modes', spoken: 'Spoken', block: 'Blocks', written: 'Written' };
/* The tables above are the valid keys; what the learner reads comes from the UI locale. */
function sprintModalityLabel(k) { return uiT('sp_mod_' + k); }

/* Prompt keys used by the previous sprint in this session, so an immediate second sprint does
   not repeat the identical set. Session-only on purpose: no new profile field, nothing to
   migrate, and a reload simply forgets it. */
var lastSprintPromptKeys = {};

/* Launcher configuration. Reset each time the launcher opens to the approved defaults:
   most recent course with progress · all reached material · Mix of modes. */
var sprintLauncherConfig = { lang: null, scope: 'all', modality: 'mix' };

function sprintShuffle(arr) {
  var out = arr.slice();
  for (var i = out.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

function sprintCourseById(langId) {
  var found = null;
  (COURSE.languages || []).forEach(function (c) { if (c.id === langId) found = c; });
  return found;
}

function sprintSourceCourse(langId) {
  var wanted = langId || state.lang;
  if (!wanted) {
    var best = null, bestTime = 0;
    Object.keys(state.lastActiveByLang || {}).forEach(function (k) {
      var v = state.lastActiveByLang[k];
      if (v && (v.time || 0) > bestTime) { bestTime = v.time || 0; best = k; }
    });
    wanted = best;
  }
  return wanted ? sprintCourseById(wanted) : null;
}

/* How far into one lesson has the learner actually got? -1 = never reached.
   `done[].last` is the furthest prompt index revealed/advanced, and `positions` can be one
   step ahead of it (the cursor on an already-displayed prompt), so the greater of the two is
   the honest "reached" boundary. A completed lesson contributes all of its prompts. */
function sprintLessonSeenEnd(c, lv, di) {
  var d = lv.days && lv.days[di];
  if (!d || !d.prompts || !d.prompts.length) return -1;
  var key = c.id + '|' + lv.id + '|' + di;
  var st = state.done && state.done[key];
  if (st && st.p) return d.prompts.length - 1;
  var end = -1;
  if (st && typeof st.last === 'number' && isFinite(st.last)) end = Math.floor(st.last);
  var pos = state.positions && state.positions[key];
  if (typeof pos === 'number' && isFinite(pos)) end = Math.max(end, Math.floor(pos));
  if (end < 0) {
    var la = state.lastActiveByLang && state.lastActiveByLang[c.id];
    if (la && la.level === lv.id && la.day === di) end = 0;
  }
  if (end < 0) return -1;
  return Math.min(d.prompts.length - 1, Math.max(0, end));
}

/* Every prompt of this course the learner has reached, in course order. */
function sprintSeenEntries(c) {
  var out = [];
  (c.levels || []).forEach(function (lv) {
    (lv.days || []).forEach(function (d, di) {
      var end = sprintLessonSeenEnd(c, lv, di);
      if (end < 0) return;
      var key = c.id + '|' + lv.id + '|' + di;
      var complete = !!(state.done && state.done[key] && state.done[key].p);
      for (var pi = 0; pi <= end; pi++) {
        var p = d.prompts[pi];
        if (!p) continue;
        out.push({
          key: lv.id + '|' + di + '|' + pi,
          prompt: p,
          levelId: lv.id,
          levelName: lv.name || lv.id,
          dayIdx: di,
          promptIdx: pi,
          lessonTitle: d.title || ('Lesson ' + (di + 1)),
          stageName: d.module || '',
          complete: complete
        });
      }
    });
  });
  return out;
}

function sprintSeenCount(c) {
  return c ? sprintSeenEntries(c).length : 0;
}

/* The lesson the launcher's "This lesson" / "This stage" scopes anchor on: the learner's own
   resume pointer when that lesson has reached prompts, else the open lesson, else the newest
   reached lesson in course order. */
function sprintAnchorFor(c) {
  if (!c) return null;
  function findLevel(id) {
    var f = null;
    (c.levels || []).forEach(function (l) { if (l.id === id) f = l; });
    return f;
  }
  function candidate(levelId, dayIdx) {
    var lv = findLevel(levelId);
    if (!lv || !lv.days || !lv.days[dayIdx]) return null;
    if (sprintLessonSeenEnd(c, lv, dayIdx) < 0) return null;
    return {
      levelId: lv.id,
      levelName: lv.name || lv.id,
      dayIdx: dayIdx,
      stageName: lv.days[dayIdx].module || '',
      lessonTitle: lv.days[dayIdx].title || ''
    };
  }
  var ptr = (state.lastActiveByLang || {})[c.id];
  if (ptr) {
    var a = candidate(ptr.level, ptr.day);
    if (a) return a;
  }
  if (state.lang === c.id) {
    var b = candidate(state.level, state.day);
    if (b) return b;
  }
  var seen = sprintSeenEntries(c);
  if (seen.length) {
    var lastSeen = seen[seen.length - 1];
    return candidate(lastSeen.levelId, lastSeen.dayIdx);
  }
  return null;
}

function sprintDueKeySet(c) {
  var keys = {};
  if (typeof polishDueItems === 'function') {
    polishDueItems().forEach(function (it) {
      if (it && it.langId === c.id) keys[it.levelId + '|' + it.dayIdx + '|' + it.promptIdx] = true;
    });
  }
  return keys;
}

function sprintEntryInScope(e, scope, anchor) {
  if (scope === 'lesson') return e.levelId === anchor.levelId && e.dayIdx === anchor.dayIdx;
  if (scope === 'stage') return e.levelId === anchor.levelId && e.stageName === anchor.stageName;
  return true;
}

/* The reached pool for a language + scope. Includes due-review prompts that are not in a
   "seen lesson" (a stage test can sample an unopened lesson, and those prompts were
   encountered), filtered by the same scope so a stage sprint never pulls from another stage. */
function sprintPoolFor(c, scope, anchor) {
  if (!c || !anchor) return [];
  var seen = sprintSeenEntries(c);
  var byKey = {};
  seen.forEach(function (e) { byKey[e.key] = e; });
  if (typeof polishDueItems === 'function') {
    polishDueItems().forEach(function (it) {
      if (!it || it.langId !== c.id) return;
      var key = it.levelId + '|' + it.dayIdx + '|' + it.promptIdx;
      if (byKey[key]) return;
      var lv = null;
      (c.levels || []).forEach(function (l) { if (l.id === it.levelId) lv = l; });
      var d = lv && lv.days ? lv.days[it.dayIdx] : null;
      if (!d) return;
      byKey[key] = {
        key: key,
        prompt: it.prompt,
        levelId: it.levelId,
        levelName: lv.name || lv.id,
        dayIdx: it.dayIdx,
        promptIdx: it.promptIdx,
        lessonTitle: it.lessonTitle || d.title || ('Lesson ' + (it.dayIdx + 1)),
        stageName: d.module || '',
        complete: false
      };
    });
  }
  var dueKeys = sprintDueKeySet(c);
  var scoped = [];
  Object.keys(byKey).forEach(function (k) {
    var e = byKey[k];
    e.dueNow = !!dueKeys[e.key];
    if (sprintEntryInScope(e, scope, anchor)) scoped.push(e);
  });
  return scoped;
}

function sprintScopeCount(langId, scope) {
  var c = sprintCourseById(langId);
  if (!c) return 0;
  var anchor = sprintAnchorFor(c);
  if (!anchor) return 0;
  return sprintPoolFor(c, scope, anchor).length;
}

/* Courses that hold any reached prompts — the only languages a sprint can use. */
function sprintCoursesWithProgress() {
  var out = [];
  (COURSE.languages || []).forEach(function (c) {
    var n = sprintSeenCount(c);
    if (n > 0) out.push({ id: c.id, name: c.name, flag: c.flag, seen: n });
  });
  return out;
}

function sprintDefaultLang() {
  var best = null, bestTime = -1;
  (COURSE.languages || []).forEach(function (c) {
    if (!sprintSeenCount(c)) return;
    var la = (state.lastActiveByLang || {})[c.id];
    var t = (la && la.time) ? la.time : 0;
    if (best === null || t > bestTime) { best = c.id; bestTime = t; }
  });
  if (best) return best;
  var first = null;
  (COURSE.languages || []).forEach(function (c) { if (!first && sprintSeenCount(c)) first = c.id; });
  return first;
}

/* Home card state, so the card can tell the learner what it will use (and stay disabled
   until there is enough reached material). */
function sprintHomeInfo() {
  var courses = sprintCoursesWithProgress();
  if (!courses.length) return null;
  var lang = sprintDefaultLang();
  var best = null;
  courses.forEach(function (x) { if (x.id === lang) best = x; });
  if (!best) best = courses[0];
  var canStart = false, totalSeen = 0;
  courses.forEach(function (x) {
    totalSeen += x.seen;
    if (x.seen >= SPRINT_MIN_PROMPTS) canStart = true;
  });
  return { courses: courses, best: best, canStart: canStart, totalSeen: totalSeen, min: SPRINT_MIN_PROMPTS };
}

/* Prefer prompts that were not in the previous sprint; fall back to repeats only when a
   bucket is too small, so a small reached pool still yields a session. */
function sprintFreshOrdered(list) {
  var shuffled = sprintShuffle(list);
  var fresh = [], recent = [];
  shuffled.forEach(function (e) { (lastSprintPromptKeys[e.key] ? recent : fresh).push(e); });
  return fresh.concat(recent);
}

/* Build the session: due reviews first (max 3), then the current lesson (max 4), then the
   current stage (max 3), then earlier progress (max 3), then fill — always from the reached
   pool only, capped at ten. Returns null when the scope holds fewer than SPRINT_MIN_PROMPTS. */
function buildSprintItems(c, scope) {
  var anchor = sprintAnchorFor(c);
  if (!anchor) return null;
  var pool = sprintPoolFor(c, scope, anchor);
  if (pool.length < SPRINT_MIN_PROMPTS) return null;
  var budget = Math.min(SPRINT_MAX_PROMPTS, pool.length);
  var picked = [], pickedKeys = {};
  var counts = { due: 0, lesson: 0, stage: 0, rest: 0 };
  function isLesson(e) { return e.levelId === anchor.levelId && e.dayIdx === anchor.dayIdx; }
  function isStage(e) { return e.levelId === anchor.levelId && e.stageName === anchor.stageName; }
  function add(e) {
    if (!e || picked.length >= budget || pickedKeys[e.key]) return false;
    pickedKeys[e.key] = true;
    picked.push(e);
    if (isLesson(e)) counts.lesson++;
    else if (isStage(e)) counts.stage++;
    else counts.rest++;
    if (e.dueNow) counts.due++;
    return true;
  }

  /* 1. Spaced-review prompts are the highest-value warm-up. */
  sprintFreshOrdered(pool.filter(function (e) { return e.dueNow; })).slice(0, 3).forEach(add);

  /* 2. The lesson the learner is on — only its reached part is in the pool at all. */
  var lessonTarget = (scope === 'lesson') ? budget : 4;
  var lessonPicked = 0;
  sprintFreshOrdered(pool.filter(isLesson)).forEach(function (e) {
    if (lessonPicked >= lessonTarget) return;
    if (add(e)) lessonPicked++;
  });

  /* 3. Elsewhere in the same stage (never in another stage). */
  if (scope !== 'lesson') {
    var stagePicked = 0;
    sprintFreshOrdered(pool.filter(function (e) { return isStage(e) && !isLesson(e); })).forEach(function (e) {
      if (stagePicked >= 3) return;
      if (add(e)) stagePicked++;
    });
  }

  /* 4. Earlier stages / levels — only for the whole-progress scope. */
  if (scope === 'all') {
    var restPicked = 0;
    sprintFreshOrdered(pool.filter(function (e) { return !isStage(e); })).forEach(function (e) {
      if (restPicked >= 3) return;
      if (add(e)) restPicked++;
    });
  }

  /* 5. Fill any shortfall from the reached pool, fresh prompts first. */
  sprintFreshOrdered(pool).forEach(add);

  if (picked.length < SPRINT_MIN_PROMPTS) return null;
  return { items: sprintShuffle(picked), counts: counts, anchor: anchor, budget: picked.length, pickedKeys: pickedKeys };
}

function sprintEstimateMinutes(n) {
  return Math.max(1, Math.round((n || 0) * 0.3));
}

function sprintFormatDuration(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  var m = Math.floor(sec / 60);
  var s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

/* ---------- Sprint Launcher ---------- */
function openSprintLauncher() {
  var modal = $('sprintLauncherModal');
  if (!modal) return;
  var courses = sprintCoursesWithProgress();
  if (!courses.length) {
    toast(uiT('as_ReachAFewPrompts'), 'bolt');
    return;
  }
  sprintLauncherConfig = { lang: sprintDefaultLang(), scope: 'all', modality: 'mix' };
  closeSidebar();
  renderSprintLauncher();
  $('sprintLauncherCloseBtn').onclick = closeSprintLauncher;
  $('sprintStartBtn').onclick = function () {
    var count = sprintScopeCount(sprintLauncherConfig.lang, sprintLauncherConfig.scope);
    if (count < SPRINT_MIN_PROMPTS) {
      Sfx.play('ui_tap_disabled');
      toast(uiT('sp_needScope', { n: SPRINT_MIN_PROMPTS }), 'target');
      return;
    }
    Sfx.play('ui_tap_primary');
    closeSprintLauncher();
    startSprintFromConfig({
      lang: sprintLauncherConfig.lang,
      scope: sprintLauncherConfig.scope,
      modality: sprintLauncherConfig.modality
    });
  };
  modal.onclick = function (e) { if (e.target === modal) closeSprintLauncher(); };
  Sfx.play('ui_open_panel');
  modal.classList.remove('hidden');
}

function closeSprintLauncher() {
  var m = $('sprintLauncherModal');
  if (m && !m.classList.contains('hidden')) { Sfx.play('ui_close_panel'); m.classList.add('hidden'); }
}

function renderSprintLauncher() {
  var modal = $('sprintLauncherModal');
  if (!modal) return;
  var courses = sprintCoursesWithProgress();
  var cfg = sprintLauncherConfig;
  var validLang = sprintCourseById(cfg.lang);
  if (!validLang) cfg.lang = sprintDefaultLang();
  var bestCourse = null;
  courses.forEach(function (x) { if (x.id === cfg.lang) bestCourse = x; });
  var anchor = sprintAnchorFor(sprintCourseById(cfg.lang));

  /* Language chips: only courses that hold reached prompts. */
  var langGrid = $('sprintLangGrid');
  if (langGrid) {
    langGrid.innerHTML = '';
    courses.forEach(function (course) {
      var b = el('button', 'launcher-opt-btn sprint-lang-btn' + (course.id === cfg.lang ? ' active' : ''));
      b.type = 'button';
      b.innerHTML = '<span class="sprint-lang-flag">' + course.flag + '</span>' +
        '<span class="launcher-opt-label">' + langName(course.id) + '</span>' +
        '<span class="sprint-lang-count">' + uiT('sp_reachedN', { n: course.seen }) + '</span>';
      b.setAttribute('aria-pressed', course.id === cfg.lang ? 'true' : 'false');
      b.onclick = function () {
        Sfx.play('ui_tap_primary');
        cfg.lang = course.id;
        renderSprintLauncher();
      };
      langGrid.appendChild(b);
    });
  }

  /* Scope chips with live counts for the selected language. */
  var scopeCounts = {
    all: sprintScopeCount(cfg.lang, 'all'),
    stage: sprintScopeCount(cfg.lang, 'stage'),
    lesson: sprintScopeCount(cfg.lang, 'lesson')
  };
  [['sprintScopeAll', 'all'], ['sprintScopeStage', 'stage'], ['sprintScopeLesson', 'lesson']].forEach(function (pair) {
    var b = $(pair[0]);
    if (!b) return;
    var n = scopeCounts[pair[1]] || 0;
    b.classList.toggle('active', cfg.scope === pair[1]);
    b.setAttribute('aria-pressed', cfg.scope === pair[1] ? 'true' : 'false');
    b.classList.toggle('is-unavailable', n === 0);
    var sub = $('sprintScope' + pair[1].charAt(0).toUpperCase() + pair[1].slice(1) + 'Sub');
    if (sub) sub.textContent = n + (n === 1 ? ' prompt' : ' prompts') + ' reached';
    b.onclick = function () {
      Sfx.play('ui_tap_primary');
      cfg.scope = pair[1];
      renderSprintLauncher();
    };
  });

  /* Modality chips. Match is not offered: one board covers several prompts, so it is not a
     per-prompt sprint modality (the assessment "mix" contract excludes it for the same reason). */
  [['sprintModeMix', 'mix'], ['sprintModeSpoken', 'spoken'], ['sprintModeBlock', 'block'], ['sprintModeWritten', 'written']].forEach(function (pair) {
    var b = $(pair[0]);
    if (!b) return;
    b.classList.toggle('active', cfg.modality === pair[1]);
    b.setAttribute('aria-pressed', cfg.modality === pair[1] ? 'true' : 'false');
    b.onclick = function () {
      Sfx.play('ui_tap_primary');
      cfg.modality = pair[1];
      renderSprintLauncher();
    };
  });

  /* Availability + Start. A shorter sprint is legitimate; padding it with unlearned prompts
     is not, so the count is shown before the learner commits. */
  var poolSize = scopeCounts[cfg.scope] || 0;
  var sessionSize = Math.min(SPRINT_MAX_PROMPTS, poolSize);
  var avail = $('sprintAvailability');
  if (avail) {
    avail.innerHTML = '';
    if (poolSize >= SPRINT_MIN_PROMPTS) {
      avail.appendChild(el('strong', null, uiT(sessionSize === 1 ? 'mo_prompt1' : 'mo_promptsN', { n: sessionSize })));
      avail.appendChild(document.createTextNode(' ' + uiT('sp_availTail', { min: sprintEstimateMinutes(sessionSize), mode: sprintModalityLabel(cfg.modality) })));
      if (poolSize < SPRINT_MAX_PROMPTS) {
        avail.appendChild(el('div', 'sprint-availability-note', uiT('as_ThatIsEverythingReached')));
      }
    } else {
      avail.appendChild(el('div', 'sprint-availability-note', uiT('sp_tooFew', { n: poolSize, min: SPRINT_MIN_PROMPTS })));
    }
  }
  var startBtn = $('sprintStartBtn');
  if (startBtn) {
    var can = poolSize >= SPRINT_MIN_PROMPTS;
    startBtn.classList.toggle('is-disabled', !can);
    startBtn.setAttribute('aria-disabled', can ? 'false' : 'true');
    startBtn.innerHTML = ICONS.svg('bolt') + ' ' + uiT('t_StartSprint') +
      (can ? ' · ' + uiT(sessionSize === 1 ? 'mo_prompt1' : 'mo_promptsN', { n: sessionSize }) : '');
  }
}

/* Start a sprint from a configuration object (used by the launcher and by "Another Sprint"). */
function startSprintFromConfig(config) {
  config = config || {};
  var c = sprintCourseById(config.lang) || sprintSourceCourse(config.lang);
  if (!c) {
    toast(uiT('as_PickACourseFirst'), 'bolt');
    return;
  }
  var scope = SPRINT_SCOPE_LABELS[config.scope] ? config.scope : 'all';
  var modality = SPRINT_MODALITY_LABELS[config.modality] ? config.modality : 'mix';
  var built = buildSprintItems(c, scope);
  if (!built) {
    toast(uiT('sp_needCourse', { n: SPRINT_MIN_PROMPTS, course: langName(c.id) }), 'warning');
    return;
  }
  var entries = built.items;
  var items = entries.map(function (e) {
    var p = Object.assign({}, e.prompt);
    p._dayIdx = e.dayIdx;
    p._promptIdx = e.promptIdx;
    p._langId = c.id;
    p._levelId = e.levelId;
    p._sourceLesson = e.lessonTitle;
    return p;
  });

  /* Remember where the learner was BEFORE the sprint moves the cursor into its first sampled
     lesson, so finishing or quitting returns them there. */
  var prevCursor = { lang: state.lang, level: state.level, day: state.day, pos: P.i };
  state.lang = c.id;
  if (items.length) {
    var first = items[0];
    state.level = first._levelId;
    state.day = first._dayIdx;
  }
  assignModalities(items, modality);
  P = { i: 0, s: 0 };
  resetDrillState();
  activeTest = {
    id: 'sprint_' + Date.now(),
    type: 'sprint',
    lang: c.id,
    levelId: state.level,
    stageModule: '',
    title: uiT('sp_title', { n: items.length }),
    scope: 'sprint',
    modality: modality,
    prompts: items,
    results: [],
    returnIndex: (state.positions && state.positions[dk()]) || 0,
    restoreCursor: prevCursor,
    startedAt: Date.now(),
    sprintConfig: { lang: c.id, scope: scope, modality: modality },
    sprintCounts: built.counts
  };
  lastSprintPromptKeys = built.pickedKeys;
  state.testMode = true;
  toast(uiT('sp_started', { n: items.length, min: sprintEstimateMinutes(items.length) }), 'bolt');
  document.querySelectorAll('.modal-backdrop').forEach(function (m) {
    if (!m.classList.contains('hidden')) m.classList.add('hidden');
  });
  showApp();
}


function retakeTestFromSummary(summary) {
  if (!summary) return;
  /* A polish drill has no sampler of its own — the only faithful retake is the prompts it
     missed, which its history row still carries coordinates for. */
  if (summary.type === 'polish') {
    var items = polishItemsFromTest(summary);
    if (items.length) startPolishDrillSession(items);
    else toast(uiT('as_ThisPolishDrillHad'));
    return;
  }
  /* A combined re-study gate test has no sampler of its own either: retaking it means starting a
     new combined re-study from whatever unresolved misses remain, which is the same hand-off the
     scorecard offers. */
  if (summary.type === 'recap') {
    var recapPlan = recapBuildPlan();
    if (recapPlan.length && recapPlan[0].items.length) startRecapSession(recapPlan[0].langId);
    else toast(uiT('as_EveryPastMissHas'), 'check');
    return;
  }
  /* A sprint is a fresh 10-prompt mix, not a replay of the exact prompts in the history row
     (they are a random sample), so Retake runs a new sprint in the same course. */
  if (summary.type === 'sprint') {
    /* A sprint is a fresh draw, not a replay of the stored prompts. Reuse the configuration
       when it is still live; a restored history row falls back to the approved defaults. */
    startSprintFromConfig(summary.sprintConfig || { lang: summary.lang, scope: 'all', modality: 'mix' });
    return;
  }
  var ctx = testContextForSummary(summary);
  if (!ctx) {
    toast(uiT('as_ThatCourseOrLevel'));
    return;
  }
  var dayIdx = null;
  if (summary.type === 'lesson') {
    dayIdx = lessonDayForSummary(summary, ctx.level);
    if (dayIdx === null || !ctx.level.days || !ctx.level.days[dayIdx]) {
      toast(uiT('as_ThatLessonCouldNot'));
      return;
    }
  }
  state.lang = ctx.course.id;
  state.level = ctx.level.id;
  if (summary.type === 'lesson') {
    state.day = dayIdx;
  } else if (!ctx.level.days || state.day >= ctx.level.days.length) {
    /* The cursor's day is a single global index; after switching level it can point past the
       new level's end, which would land the learner on the landing page when the test finishes. */
    state.day = 0;
  }
  startTestSession({
    type: summary.type,
    stageModule: summary.stageModule,
    scope: summary.scope,
    modality: summary.modality
  });
}

function markHesitatedInLesson(dayIdx, promptIdx, setVal, info) {
  /* Coordinates may belong to another level/course (a cross-level review drill), so accept
     them explicitly; fall back to the active cursor for ordinary lesson flags. */
  var langId = (info && info.langId) || state.lang;
  var levelId = (info && info.levelId) || state.level;
  var k = langId + '|' + levelId + '|' + dayIdx;
  state.hesitated = state.hesitated || {};
  var list = state.hesitated[k] || [];
  var exists = list.indexOf(promptIdx) !== -1;

  if (setVal && !exists) {
    list.push(promptIdx);
    state.hesitated[k] = list;
    notePolishStruggle(dayIdx, promptIdx, info);
    save();
  } else if (setVal && exists) {
    notePolishStruggle(dayIdx, promptIdx, info);
    save();
  } else if (!setVal && exists) {
    state.hesitated[k] = list.filter(function (idx) { return idx !== promptIdx; });
    dropPolishMeta(langId, levelId, dayIdx, promptIdx);
    save();
  }
}

function finishTestSession() {
  if (typeof SpeechRec !== 'undefined') SpeechRec.stop();
  if (!activeTest) return;
  if (spokenTestTimer) {
    clearInterval(spokenTestTimer);
    spokenTestTimer = null;
  }
  /* A combined re-study session borrowed the hands-free repetition count for its study pass; the
     gate test is over, so put the normal cadence back even if the pass ended early. */
  if (activeTest.type === 'recap') {
    if (autoPlay.active) stopAutoPlay('recap-finish');
    autoPlay.maxReps = 3;
  }

  var total = activeTest.results.length;
  var correctCount = activeTest.results.filter(function (r) { return r.isCorrect; }).length;
  var pct = total ? Math.round((correctCount / total) * 100) : 0;
  var isPassed = (pct >= 85);

  // Concept Breakdown aggregation
  var conceptsMap = {};
  activeTest.results.forEach(function (r) {
    var c = r.concept || { id: 'general', name: 'General' };
    if (!conceptsMap[c.id]) {
      conceptsMap[c.id] = { name: c.name, correct: 0, total: 0 };
    }
    conceptsMap[c.id].total += 1;
    if (r.isCorrect) conceptsMap[c.id].correct += 1;
  });

  var conceptBreakdown = [];
  Object.keys(conceptsMap).forEach(function (k) {
    var c = conceptsMap[k];
    conceptBreakdown.push({
      id: k,
      name: c.name,
      correct: c.correct,
      total: c.total,
      pct: Math.round((c.correct / c.total) * 100)
    });
  });

  // Build History Record
  var testSummary = {
    id: activeTest.id,
    type: activeTest.type,
    lang: activeTest.lang,
    levelId: activeTest.levelId,
    stageModule: activeTest.stageModule,
    title: activeTest.title,
    scope: activeTest.scope,
    modality: activeTest.modality,
    /* A lesson test's own lesson, so "Retake" from Reports runs THAT lesson's test instead of
       whatever lesson happens to be open. Undefined (and dropped by JSON) for the other types. */
    lessonDay: (activeTest.type === 'lesson' && activeTest.prompts.length &&
      activeTest.prompts[0]._dayIdx !== undefined) ? activeTest.prompts[0]._dayIdx : undefined,
    score: correctCount,
    total: total,
    pct: pct,
    isPassed: isPassed,
    date: new Date().toISOString(),
    conceptBreakdown: conceptBreakdown,
    /* Sprint-only presentation metadata. These are live-view fields, not stored history —
       a scorecard reopened from Reports simply omits the duration/source breakdown and keeps
       the same neutral Sprint framing. */
    elapsedSec: (activeTest.type === 'sprint' && activeTest.startedAt)
      ? Math.max(1, Math.round((Date.now() - activeTest.startedAt) / 1000)) : undefined,
    sprintConfig: (activeTest.type === 'sprint') ? activeTest.sprintConfig : undefined,
    sprintCounts: (activeTest.type === 'sprint') ? activeTest.sprintCounts : undefined,
    /* Combined re-study gate metadata. `recapCleared` is how many prompts left the historical
       Re-study list in this gate test (presentation only — the clearing itself lives as
       `resolved` markers on the history rows); `recapNote` carries the cap/hand-off line. */
    recapCleared: (activeTest.type === 'recap') ? (activeTest._cleared || 0) : undefined,
    recapNote: (activeTest.type === 'recap' && activeTest.recapNote) ? activeTest.recapNote : undefined,
    missed: activeTest.results.filter(function (r) { return !r.isCorrect; }).map(function (r) {
      return {
        en: r.prompt.en,
        ans: r.prompt.ans,
        trans: r.prompt.trans || '',
        pron: r.prompt.pron,
        userTyped: r.userTyped,
        conceptName: (r.concept && r.concept.name) ? r.concept.name : 'General',
        sourceLesson: r.prompt._sourceLesson,
        // Coordinates, so this test's own misses can be drilled again later from the scorecard
        // or from the history list — without them the only option is the global polish list.
        dayIdx: r.prompt._dayIdx,
        promptIdx: r.prompt._promptIdx
      };
    })
  };

  state.testHistory = state.testHistory || [];
  state.testHistory.unshift(testSummary);
  if (state.testHistory.length > 50) state.testHistory.pop();

  // Level certification check
  if (activeTest.type === 'level' && isPassed) {
    state.certifiedLevels = state.certifiedLevels || {};
    state.certifiedLevels[state.lang + '|' + activeTest.levelId] = true;
  }

  /* Community "Assessments passed" counts graded tests only. A sprint, a Polish drill or a
     combined re-study gate test is practice, not an assessment, so a high accuracy there must not
     inflate that public counter (it is the only place this metric is written). */
  if (isPassed && activeTest && activeTest.type !== 'sprint' && activeTest.type !== 'polish' &&
      activeTest.type !== 'recap' && typeof Stats !== 'undefined' && Stats.track) {
    Stats.track('milestone', 'test_certified');
  }

  if (typeof recordDailyActivity === 'function') {
    recordDailyActivity(testSummary.total || 1);
  }

  save();
  Sfx.play('test_finish');

  // Keep testSummary reference for modal
  var completedTest = activeTest;
  var returnIndex = activeTest.returnIndex || 0;
  var finishCursor = activeTest.restoreCursor || null;
  activeTest = null;
  state.testMode = false;
  /* A sprint's prompts come from several lessons, so returning to "the test's first lesson"
     would park the learner somewhere they were not. Restore the pre-sprint cursor when it
     named a real lesson; a sprint launched before any course was open stays in its own. */
  P = restoreTestExitCursor(finishCursor, returnIndex);   // clamped exactly as quitTestSession()
  /* Persist the restored lesson position now that the test no longer owns the cursor, so the
     sidebar badge and the "continue learning" card agree with the prompt on screen. */
  save();

  renderSidebar();
  renderPlayer();
  showTestScorecard(testSummary);
}

/* ---------- Scorecard Modal Controller ----------
   The card opens two ways: right after a test finishes, and by tapping a row in the reports
   history list. In the second case it is a drill-down of that sheet, so it carries a Back
   button and putting the sheet back is part of dismissing it — the sheet cannot stay open
   underneath, because both backdrops share a z-index and the reports sheet sits later in the
   DOM, which used to leave the card completely hidden behind it. */
var scorecardParentReports = false;

function hideScorecard() {
  scorecardParentReports = false;
  var modal = $('scorecardModal');
  if (modal && !modal.classList.contains('hidden')) { Sfx.play('ui_close_panel'); modal.classList.add('hidden'); }
  var backBtn = $('scorecardBackBtn');
  if (backBtn) backBtn.classList.add('hidden');
  syncTabbar();
}

/* Escape and the Back button unwind one level: a card opened from the history returns to the
   reports sheet, a card shown after a test just closes. The X always closes outright. */
function closeScorecard() {
  var returnToReports = scorecardParentReports;
  hideScorecard();
  if (returnToReports) openReportsModal();
}

function showTestScorecard(summary, opts) {
  var modal = $('scorecardModal');
  if (!modal) return;

  scorecardParentReports = !!(opts && opts.fromReports);
  var reportsModal = $('reportsModal');
  if (scorecardParentReports && reportsModal) reportsModal.classList.add('hidden');
  var backBtn = $('scorecardBackBtn');
  if (backBtn) {
    backBtn.classList.toggle('hidden', !scorecardParentReports);
    backBtn.onclick = closeScorecard;
  }

  /* A scorecard opened from Reports shows a *stored* history title; rows written before the
     title annotation existed carry bare Devanagari, so pair it from the summary's own language
     (a no-op for Latin-script history). New rows already carry the reading. */
  $('scorecardTitle').textContent = '';
  appendRomanText($('scorecardTitle'), summary.title, summary.lang, { bracket: true });
  var badgeCircle = $('scorecardBadge');
  badgeCircle.textContent = summary.pct + '%';
  badgeCircle.className = 'scorecard-badge-circle' + (summary.pct < 80 ? ' amber' : '');

  /* Numbers are coerced, not interpolated: a restored backup can carry anything here, and this
     line used to concatenate it straight into innerHTML. */
  var safeScore = Math.max(0, Number(summary.score) || 0);
  var safeTotal = Math.max(0, Number(summary.total) || 0);
  var isSprint = (summary.type === 'sprint');
  var isRecap = (summary.type === 'recap');
  var subEl = $('scorecardSub');
  if (isRecap) {
    /* Combined re-study framing: practice, not an assessment. No pass/fail badge language — the
       gate test is about clearing the list, and a session with one wrong answer is never called
       "passed". The cleared count is the outcome that matters. */
    $('scorecardTitle').textContent = uiT('as_ReStudyComplete');
    badgeCircle.className = 'scorecard-badge-circle recap';
    var recapClearedN = (typeof summary.recapCleared === 'number' && isFinite(summary.recapCleared))
      ? Math.max(0, Math.floor(summary.recapCleared)) : null;
    /* `recapCleared` is a live-session field like a sprint's duration; a card reopened from
       history shows accuracy only rather than claiming "nothing cleared". */
    subEl.textContent = uiT('sc_correct', { n: safeScore, total: safeTotal }) +
      (recapClearedN === null ? ''
        : ' · ' + (recapClearedN > 0
          ? uiT('sc_cleared', { n: recapClearedN })
          : uiT('sc_nothingCleared')));
    if (summary.recapNote) subEl.appendChild(el('div', 'sprint-source-line', summary.recapNote));
  } else if (isSprint) {
    /* Sprint framing: accuracy plus session context. No pass/fail badge language and no
       "Certified Mastery" — this is practice, not an assessment. */
    $('scorecardTitle').textContent = uiT('as_SprintComplete');
    badgeCircle.className = 'scorecard-badge-circle sprint';
    var sprintBits = [uiT('sc_correct', { n: safeScore, total: safeTotal })];
    if (summary.elapsedSec) sprintBits.push(sprintFormatDuration(summary.elapsedSec));
    if (summary.modality) sprintBits.push(SPRINT_MODALITY_LABELS[summary.modality] ? sprintModalityLabel(summary.modality) : summary.modality);
    subEl.textContent = sprintBits.join(' · ');
    var spCounts = summary.sprintCounts;
    if (spCounts) {
      var sourceBits = [];
      if (spCounts.lesson) sourceBits.push(uiT('sc_fromLesson', { n: spCounts.lesson }));
      if (spCounts.stage) sourceBits.push(uiT('sc_fromStage', { n: spCounts.stage }));
      if (spCounts.rest) sourceBits.push(uiT('sc_fromEarlier', { n: spCounts.rest }));
      if (sourceBits.length) {
        subEl.appendChild(el('div', 'sprint-source-line', sourceBits.join(' · ')));
      }
    }
  } else {
    var subText = uiT('sc_correct', { n: safeScore, total: safeTotal }) + ' · ' + (summary.isPassed ? uiT('sc_passed') : uiT('sc_keepBuilding'));
    if (summary.isPassed) {
      subEl.textContent = uiT('sc_correct', { n: safeScore, total: safeTotal }) + ' · ';
      var subTrophy = el('span', 'ic');
      subTrophy.innerHTML = ICONS.svg('trophy');
      subEl.appendChild(subTrophy);
      subEl.appendChild(document.createTextNode(' ' + uiT('sc_passed')));
    } else {
      subEl.textContent = subText;
    }
  }

  subEl.appendChild(el('div', 'journey-note', summary.modality === 'spoken'
    ? uiT('sc_noteSpoken')
    : (summary.modality === 'mix'
      ? uiT('sc_noteMix')
      : uiT('sc_noteWritten'))));

  // Radar list
  var radarEl = $('scorecardRadar');
  radarEl.innerHTML = '';
  (summary.conceptBreakdown || []).forEach(function (c) {
    var item = el('div', 'radar-item');
    var head = el('div', 'radar-head');
    head.appendChild(el('span', null, c.name));
    head.appendChild(el('span', 'radar-score-pct', c.correct + '/' + c.total + ' (' + c.pct + '%)'));
    item.appendChild(head);

    var bar = el('div', 'radar-bar');
    var fill = el('div', 'radar-bar-fill ' + (c.pct >= 85 ? 'good' : (c.pct >= 65 ? 'warn' : 'bad')));
    fill.style.width = c.pct + '%';
    bar.appendChild(fill);
    item.appendChild(bar);
    radarEl.appendChild(item);
  });

  // Missed list
  var missedEl = $('scorecardMissedList');
  missedEl.innerHTML = '';
  if (summary.missed && summary.missed.length > 0) {
    summary.missed.forEach(function (m) {
      var item = el('div', 'missed-item');
      appendRomanText(item.appendChild(el('div', 'missed-en')), m.en);
      var ansRow = el('div', null);
      if (m.userTyped) {
        ansRow.appendChild(el('span', 'missed-typed', m.userTyped));
      }
      var missedAns = el('span', 'missed-ans');
      missedAns.innerHTML = ICONS.svg('check') + ' ';
      missedAns.appendChild(document.createTextNode(m.ans));
      ansRow.appendChild(missedAns);
      var missedReading = translitOf(m.ans, m.trans);
      if (missedReading) ansRow.appendChild(el('span', 'translit missed-roman', missedReading));
      item.appendChild(ansRow);
      /* A miss later cleared by a combined re-study gate test stays listed (the row is an audit
         record) but says so, rather than reading as a prompt still outstanding. */
      if (m && m.resolved === true) {
        var clearedTag = el('span', 'polish-tag', uiT('as_ClearedInReStudy'));
        clearedTag.title = uiT('as_AnsweredCorrectlyInA');
        item.appendChild(clearedTag);
      }
      missedEl.appendChild(item);
    });
    $('scorecardMissedSection').classList.remove('hidden');
  } else {
    $('scorecardMissedSection').classList.add('hidden');
  }

  // Action buttons
  var retakeBtn = $('scorecardRetakeBtn');
  if (isRecap) {
    /* The wrap-up hands off to whatever is still unresolved: the same course's remaining prompts
       first, otherwise the next course's group. When nothing is left, the list is clear and the
       report is the right destination. */
    var nextPlan = recapBuildPlan();
    var nextTotal = recapUnresolvedTotal(nextPlan);
    if (nextTotal > 0 && nextPlan.length) {
      var nextGroup = nextPlan[0];
      retakeBtn.innerHTML = ICONS.svg('loop') + ' ' + uiT('rc_studyLang', { lang: nextGroup.langName }) + ' (' + nextGroup.total + ')';
      retakeBtn.title = uiT('as_StartANewCombined');
      retakeBtn.onclick = function () {
        hideScorecard();
        startRecapSession(nextGroup.langId);
      };
    } else {
      retakeBtn.innerHTML = ICONS.svg('book') + ' ' + uiT('sc_backToReport');
      retakeBtn.title = uiT('as_EveryPastMissHas2');
      retakeBtn.onclick = function () {
        hideScorecard();
        openReportsModal('lesson');
      };
    }
  } else if (isSprint) {
    retakeBtn.innerHTML = ICONS.svg('bolt') + ' ' + uiT('as_AnotherSprint');
    retakeBtn.title = uiT('as_RunAFreshSprint');
    retakeBtn.onclick = function () {
      hideScorecard();
      startSprintFromConfig(summary.sprintConfig || { lang: summary.lang, scope: 'all', modality: 'mix' });
    };
  } else {
    retakeBtn.onclick = function () {
      hideScorecard();
      retakeTestFromSummary(summary);
    };
  }

  /* "Polish Missed" drills the prompts listed right above it. It used to open the global polish
     list instead, so a test whose misses had already been polished (or whose coords were never
     recorded) answered "nothing to polish" while its misses sat on screen. */
  var polishBtn = $('scorecardPolishBtn');
  var scorecardItems = polishItemsFromTest(summary);
  if (scorecardItems.length) {
    polishBtn.classList.remove('hidden');
    polishBtn.innerHTML = ICONS.svg('sprout') + ' ' + uiT('t_PolishMissed') + ' (' + scorecardItems.length + ')';
    polishBtn.title = uiT('sc_drillThese', { n: scorecardItems.length });
    polishBtn.onclick = function () {
      hideScorecard();
      startPolishDrillSession(scorecardItems);
    };
  } else if ((summary.missed || []).some(function (m) { return !(m && m.resolved === true); })) {
    // Unresolved entries whose coordinates could not be resolved (very old history): fall back to
    // the list, but say so. A test whose misses were all cleared in re-study hides the button.
    polishBtn.classList.remove('hidden');
    polishBtn.innerHTML = ICONS.svg('sprout') + ' ' + uiT('as_OpenPolishList');
    polishBtn.title = uiT('as_ThesePromptsCouldNot');
    polishBtn.onclick = function () {
      hideScorecard();
      polishConceptFilter = 'all';
      openPolishModal();
    };
  } else {
    polishBtn.classList.add('hidden');
  }

  $('scorecardCloseBtn').onclick = hideScorecard;

  /* Certification milestone card (Update-Ideas §4.1): offered only for a passed LEVEL
     assessment, which is the moment the app records certification. Any previously injected
     button is removed first, because the scorecard DOM is reused for every result. */
  var scoreRow = retakeBtn.parentNode;
  var oldShare = scoreRow ? scoreRow.querySelector('.scorecard-share-btn') : null;
  if (oldShare) oldShare.remove();
  if (summary.isPassed && summary.type === 'level' && scoreRow) {
    var scLang = null;
    (COURSE.languages || []).forEach(function (l) { if (l.id === summary.lang) scLang = l; });
    var scLv = null;
    if (scLang) (scLang.levels || []).forEach(function (l) { if (l.id === summary.levelId) scLv = l; });
    var certShare = el('button', 'pill scorecard-share-btn');
    certShare.type = 'button';
    certShare.style.flex = '1';
    certShare.innerHTML = ICONS.svg('trophy') + ' ' + uiT('as_AchievementCard');
    certShare.title = uiT('as_CreateADownloadableImage');
    certShare.addEventListener('click', function () {
      if (typeof MilestoneCards === 'undefined' || !MilestoneCards || !MilestoneCards.open) {
        toast(uiT('mo_noCards'), 'warning');
        return;
      }
      MilestoneCards.open({
        kind: 'level',
        title: uiT('sc_cardTitle', { level: scLv ? scLv.name.split(':')[0].trim() : uiT('ts_level') }),
        subtitle: (scLang ? langName(scLang.id) + ' · ' : '') + (scLv ? scLv.name : ''),
        detail: uiT('sc_correct', { n: safeScore, total: safeTotal }) + ' (' + summary.pct + '%)',
        stat: uiT('sc_passedPlain')
      });
    });
    scoreRow.insertBefore(certShare, retakeBtn);
  }

  Sfx.play('ui_open_panel');
  modal.classList.remove('hidden');
  syncTabbar();
}

/* ---------- Pre-Test Launcher Modal Controller ---------- */
var launcherConfig = {
  type: 'stage',
  stageModule: '',
  scope: 'short',
  modality: 'block'
};

function openTestLauncher(type, options) {
  var modal = $('testLauncherModal');
  if (!modal) return;

  /* The phone sidebar is a drawer at `z-index: 1000` (backdrop 999) and every modal backdrop
     sits at 900, so a launcher opened from the Roadmap plan — its Take Test rows are the usual
     entry point — used to appear underneath it: the drawer stayed open, covered the sheet, and
     "Begin Test" was unclickable. Every other opener (search, settings, reports) closes the
     drawer first; this one now follows. */
  closeSidebar();

  if (typeof type === 'object' && type !== null) {
    options = type;
    type = options.type;
  }
  options = options || {};
  launcherConfig.type = type || 'stage';
  launcherConfig.stageModule = options.stageModule || (day() ? day().module : '');
  launcherConfig.scope = state.testConfig ? (state.testConfig.scope || 'short') : 'short';
  launcherConfig.modality = state.testConfig ? (state.testConfig.modality || 'block') : 'block';

  if (launcherConfig.type === 'lesson') {
    var curDay = day();
    if (!curDay || !curDay.prompts || !curDay.prompts.length) {
      toast(uiT('as_ThisReadingIntroductionLesson'));
      return;
    }
  }

  var titleIcon = 'target';
  var titleText = uiT('t_LaunchTest');
  if (launcherConfig.type === 'lesson') {
    titleText = uiT('ts_testLesson', { lesson: day() ? day().title : '' });
  } else if (launcherConfig.type === 'stage') {
    titleText = uiT('ts_testStage', { stage: launcherConfig.stageModule || uiT('ts_foundations') });
  } else if (launcherConfig.type === 'level') {
    titleIcon = 'trophy';
    titleText = uiT('ts_levelTest', { level: level() ? level().name : uiT('ts_level') });
  }
  $('testLauncherTitle').innerHTML = ICONS.svg(titleIcon) + ' ' + titleText;

  renderLauncherOptions();

  $('testLauncherStartBtn').onclick = function () {
    state.testConfig = { scope: launcherConfig.scope, modality: launcherConfig.modality };
    save();
    startTestSession(launcherConfig);
  };

  $('testLauncherCloseBtn').onclick = closeTestLauncher;
  modal.onclick = function (e) {
    if (e.target === modal) closeTestLauncher();
  };

  Sfx.play('ui_open_panel');
  modal.classList.remove('hidden');
}

function closeTestLauncher() {
  var m = $('testLauncherModal');
  if (m && !m.classList.contains('hidden')) { Sfx.play('ui_close_panel'); m.classList.add('hidden'); }
}

function renderLauncherOptions() {
  // Scope buttons
  var shortBtn = $('optScopeShort');
  var fullBtn = $('optScopeFull');
  if (shortBtn && fullBtn) {
    shortBtn.classList.toggle('active', launcherConfig.scope === 'short');
    fullBtn.classList.toggle('active', launcherConfig.scope === 'full');

    shortBtn.onclick = function () {
      Sfx.play('ui_tap_primary');
      launcherConfig.scope = 'short';
      renderLauncherOptions();
    };
    fullBtn.onclick = function () {
      Sfx.play('ui_tap_primary');
      launcherConfig.scope = 'full';
      renderLauncherOptions();
    };
  }

  // Modality buttons
  var modMap = {
    block: $('optModeBlock'),
    spoken: $('optModeSpoken'),
    written: $('optModeWritten'),
    match: $('optModeMatch'),
    mix: $('optModeMix')
  };

  Object.keys(modMap).forEach(function (k) {
    var b = modMap[k];
    if (b) {
      b.classList.toggle('active', launcherConfig.modality === k);
      b.onclick = function () {
        Sfx.play('ui_tap_primary');
        launcherConfig.modality = k;
        renderLauncherOptions();
      };
    }
  });
}

/* ---------- Test Reports Dashboard Modal Controller ---------- */
/* Two tabs, so test results and lesson problems each have a home of their own instead of the
   polish list living behind a separate modal that had to be found and closed again. */
var reportsTab = 'test';

/* Complete the tab pattern the markup declares (`role="tablist"` + `role="tab"`), mirroring
   Settings: the selected tab says so, inactive tabs leave the tab order (roving tabindex,
   paired with the arrow-key handler below), and every panel is named by its own tab. Ids are
   assigned here so template.html needs no change. Half a tab pattern — tabs announced as tabs
   with no selection state, and both reachable by Tab — is worse than none. */
function showReportsTab(name) {
  if (name !== 'test' && name !== 'lesson' && name !== 'models') name = 'test';
  reportsTab = name;
  document.querySelectorAll('[data-reports-tab]').forEach(function (b) {
    var key = b.getAttribute('data-reports-tab');
    var on = (key === name);
    if (!b.id) b.id = 'reportsTab-' + key;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    b.tabIndex = on ? 0 : -1;
  });
  document.querySelectorAll('[data-reports-panel]').forEach(function (p) {
    var key = p.getAttribute('data-reports-panel');
    if (!p.id) p.id = 'reportsPanel-' + key;
    p.setAttribute('role', 'tabpanel');
    p.setAttribute('aria-labelledby', 'reportsTab-' + key);
    p.classList.toggle('hidden', key !== name);
    if (key === name) p.removeAttribute('aria-hidden');
    else p.setAttribute('aria-hidden', 'true');
  });
  var body = document.querySelector('#reportsModal .modal-body');
  if (body) body.scrollTop = 0;
  if (name === 'lesson') buildPolishHub($('lessonReportHub'));
  if (name === 'models') buildMentalModelsGallery($('mentalModelsHub'));
  var rStrip = document.querySelector('#reportsModal .settings-tabs');
  if (rStrip && typeof markTabStripEdges === 'function') markTabStripEdges(rStrip);
}

/* ---------- Personal Brick Inventory & Mental-Model Gallery (§7.1) ----------
   Collects every Teacher Insight (`05_coach.js`) encountered across the learner's reached
   prompts (`sprintSeenEntries`), so mental models like The Box Rule, The Gift Arrow -lle,
   The Whole Pizza vs. One Slice, or The Respect Ladder remain inspectable and drillable in one
   gallery. Purely derived from `state.done`/`state.positions` + `getSpecificGrammarInsight()`
   — zero new storage keys. */
var mentalModelLangFilter = null;

function buildMentalModelsGallery(host) {
  if (!host) return;
  host.innerHTML = '';

  var courses = (COURSE && COURSE.languages) || [];
  if (!courses.length) return;
  if (!mentalModelLangFilter || !courses.some(function (c) { return c.id === mentalModelLangFilter; })) {
    mentalModelLangFilter = state.lang || courses[0].id;
  }

  // Language switcher bar
  var topBar = el('div', 'polish-scope-bar');
  courses.forEach(function (c) {
    var seenN = sprintSeenCount(c);
    var btn = el('button', 'pill pill-sm' + (c.id === mentalModelLangFilter ? ' active' : ''), c.flag + ' ' + langName(c.id) + (seenN ? ' ' + uiT('mm_bricksParen', { n: seenN }) : ''));
    btn.type = 'button';
    btn.onclick = function () {
      Sfx.play('ui_tap_nav');
      mentalModelLangFilter = c.id;
      buildMentalModelsGallery(host);
    };
    topBar.appendChild(btn);
  });
  host.appendChild(topBar);

  var targetCourse = sprintCourseById(mentalModelLangFilter) || courses[0];
  var seenEntries = sprintSeenEntries(targetCourse);
  var modelsByKey = {};
  var modelOrder = [];

  var prevLang = state.lang;
  state.lang = targetCourse.id;
  try {
    seenEntries.forEach(function (entry) {
      var p = entry.prompt;
      if (!p || typeof getSpecificGrammarInsight !== 'function') return;
      var ins = getSpecificGrammarInsight(p.ans, p.en, null, null, p.id);
      if (!ins || !ins.key) return;
      if (!modelsByKey[ins.key]) {
        modelsByKey[ins.key] = {
          key: ins.key,
          grammar: ins.grammar || '',
          child: ins.child || '',
          text: ins.text || '',
          parts: ins.parts || null,
          examples: ins.examples || [],
          entries: []
        };
        modelOrder.push(ins.key);
      }
      modelsByKey[ins.key].entries.push({
        langId: targetCourse.id,
        langName: targetCourse.name,
        levelId: entry.levelId,
        dayIdx: entry.dayIdx,
        promptIdx: entry.promptIdx,
        lessonTitle: entry.lessonTitle,
        prompt: p
      });
    });
  } finally {
    state.lang = prevLang;
  }

  var summaryBar = el('div', 'polish-overview-bar');
  var sumText = el('div', 'polish-overview-text');
  sumText.appendChild(el('div', 'polish-count')).innerHTML = '<strong>' + ICONS.svg('bulb') + ' ' + uiT(modelOrder.length === 1 ? 'mm_unlocked1' : 'mm_unlockedN', { n: modelOrder.length }) + '</strong> · ' + uiT('mm_bricksReached', { n: seenEntries.length });
  sumText.appendChild(el('div', 'polish-count-sub', uiT('mm_sub', { course: langName(targetCourse.id) })));
  summaryBar.appendChild(sumText);
  host.appendChild(summaryBar);

  if (!modelOrder.length) {
    var empty = el('div', 'polish-empty');
    empty.innerHTML = uiT('mm_empty', { course: '<strong>' + langName(targetCourse.id) + '</strong>' }) + ' ' + ICONS.svg('sparkle');
    host.appendChild(empty);
    return;
  }

  var grid = el('div', 'mental-models-list');
  modelOrder.forEach(function (k) {
    var m = modelsByKey[k];
    var card = el('div', 'mental-model-card');

    var head = el('div', 'mental-model-head');
    var titleText = m.key.replace(/^[a-z]{2}_/, '').replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    var titleEl = el('div', 'mental-model-title');
    titleEl.innerHTML = ICONS.svg('bulb') + ' ';
    titleEl.appendChild(document.createTextNode(titleText));
    head.appendChild(titleEl);
    head.appendChild(el('span', 'mental-model-badge', uiT(m.entries.length === 1 ? 'mm_brick1' : 'mm_brickN', { n: m.entries.length })));
    card.appendChild(head);

    if (m.child) {
      var childP = el('div', 'mental-model-child');
      childP.appendChild(el('strong', null, uiT('as_SimpleAnalogy')));
      appendRomanText(childP, m.child, targetCourse.id, { bracket: true });
      card.appendChild(childP);
    }
    if (m.grammar) {
      var gramP = el('div', 'mental-model-grammar');
      gramP.appendChild(el('strong', null, uiT('insightGrammarLabel')));
      appendRomanText(gramP, m.grammar, targetCourse.id, { bracket: true });
      card.appendChild(gramP);
    }

    var acts = el('div', 'mental-model-actions');
    var listenCoachBtn = el('button', 'pill pill-sm');
    listenCoachBtn.type = 'button';
    listenCoachBtn.innerHTML = ICONS.svg('sound_on') + ' ' + uiT('mm_listen');
    listenCoachBtn.onclick = function () {
      Sfx.play('ui_tap_secondary');
      /* The coach speaks the course's own instruction language (Azerbaijani for az-et), as the
         player does — never a hard-coded English voice reading Azerbaijani commentary. */
      TTS.speak(m.parts || m.text, sourceLang(targetCourse.id), 0.88);
    };
    acts.appendChild(listenCoachBtn);

    var drillBtn = el('button', 'pill pill-green');
    drillBtn.type = 'button';
    var sampleCount = Math.min(5, m.entries.length);
    drillBtn.innerHTML = ICONS.svg('target') + ' ' + uiT(sampleCount === 1 ? 'mm_practice1' : 'mm_practiceN', { n: sampleCount });
    drillBtn.onclick = function () {
      Sfx.play('ui_tap_primary');
      closeReportsModal();
      var picked = sprintShuffle(m.entries).slice(0, 5);
      startPolishDrillSession(picked);
    };
    acts.appendChild(drillBtn);
    card.appendChild(acts);

    grid.appendChild(card);
  });
  host.appendChild(grid);
}

/* Roving tabindex makes only the active tab reachable with Tab, so the strip must also support
   the standard arrow-key movement — otherwise a keyboard user can never reach the other panel. */
var reportsTabKeysBound = false;
function bindReportsTabKeys() {
  if (reportsTabKeysBound) return;
  var strip = document.querySelector('#reportsModal .settings-tabs');
  if (!strip) return;
  reportsTabKeysBound = true;
  strip.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    var tabs = Array.prototype.slice.call(strip.querySelectorAll('[data-reports-tab]'));
    var cur = tabs.indexOf(document.activeElement);
    if (cur === -1) return;
    e.preventDefault();
    var next = e.key === 'Home' ? 0
      : e.key === 'End' ? tabs.length - 1
        : (e.key === 'ArrowLeft' ? (cur - 1 + tabs.length) % tabs.length : (cur + 1) % tabs.length);
    tabs[next].focus();
    showReportsTab(tabs[next].getAttribute('data-reports-tab'));
  });
}

function openReportsModal(tab) {
  closeSidebar();
  var modal = $('reportsModal');
  if (!modal) return;

  var history = state.testHistory || [];
  /* "Tests Completed" and "Avg. Accuracy" are assessment metrics. Sprint and Polish drills are
     practice: counting them here inflated the test count and dragged the average around based
     on how many warm-ups the learner happened to run. They still appear (labelled) in the
     history list and still feed the activity heatmap / grammar radar as practice. */
  var ASSESSMENT_TYPES = ['lesson', 'stage', 'level'];
  var assessmentHistory = history.filter(function (h) {
    return h && ASSESSMENT_TYPES.indexOf(h.type) !== -1;
  });
  var totalTests = assessmentHistory.length;
  var sumPct = 0;
  assessmentHistory.forEach(function (h) { sumPct += (h.pct || 0); });
  var avgScore = totalTests ? Math.round(sumPct / totalTests) : 0;

  var certCount = 0;
  var certMap = state.certifiedLevels || {};
  Object.keys(certMap).forEach(function (k) {
    if (certMap[k]) certCount++;
  });

  $('reportsTotalTests').textContent = totalTests;
  $('reportsAvgScore').textContent = avgScore + '%';
  $('reportsCertCount').textContent = certCount;

  // Activity Heatmap & Consistency Streak (Last 30 Days) (#19)
  var heatmapEl = $('reportsActivityHeatmap');
  var streakEl = $('reportsStreakDays');
  if (heatmapEl) {
    heatmapEl.innerHTML = '';
    var activityLog = Object.assign({}, state.activityLog || {});

    // Include test history dates
    history.forEach(function (h) {
      if (h.date) {
        var dStr = historyLocalDay(h.date);
        if (dStr && !activityLog[dStr]) activityLog[dStr] = 5;
      }
    });

    // Include lastActive date
    if (state.lastActive && state.lastActive.time) {
      var laDate = new Date(state.lastActive.time);
      var lay = laDate.getFullYear();
      var lam = String(laDate.getMonth() + 1);
      if (lam.length < 2) lam = '0' + lam;
      var lad = String(laDate.getDate());
      if (lad.length < 2) lad = '0' + lad;
      var laKey = lay + '-' + lam + '-' + lad;
      if (!activityLog[laKey]) activityLog[laKey] = 1;
    }

    var daysList = [];
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    for (var di = 29; di >= 0; di--) {
      var curDate = new Date(today);
      curDate.setDate(today.getDate() - di);
      var y = curDate.getFullYear();
      var m = String(curDate.getMonth() + 1);
      if (m.length < 2) m = '0' + m;
      var dnum = String(curDate.getDate());
      if (dnum.length < 2) dnum = '0' + dnum;
      var dateKey = y + '-' + m + '-' + dnum;
      /* Coerce: a backup file or a hand-edited profile can carry a non-numeric value here, and
         the cell class / label then read NaN. */
      var count = Number(activityLog[dateKey]) || 0;
      daysList.push({ key: dateKey, date: curDate, count: count });
    }

    /* The Home momentum strip and this tab must agree on the streak, so both come from
       the shared helper in 03_state.js: same activity evidence, same streak-shield
       policy. A missing helper (impossible in the bundle) shows 0 rather than a second
       implementation that could drift. */
    var streakDays = (typeof computeActivityStreak === 'function')
      ? computeActivityStreak(activityLog, state.graceDays === true)
      : 0;
    var graceBridged = (state.graceDays === true && streakDays > 0);

    if (streakEl) {
      if (streakDays > 0) {
        streakEl.innerHTML = ICONS.svg('fire') + ' ' + uiT('mo_cardTitle', { n: streakDays })
          + (graceBridged ? ' <span class="streak-grace-note" title="' + uiT('rp_shieldTitle') + '">' + uiT('rp_shieldOn') + '</span>' : '');
      } else {
        streakEl.innerHTML = ICONS.svg('fire') + ' ' + uiT('rp_startStreak');
      }
    }

    var dayFmt = null;
    try { dayFmt = new Intl.DateTimeFormat(uiLang(), { month: 'short', day: 'numeric' }); } catch (e) { dayFmt = null; }
    daysList.forEach(function (dayObj) {
      var cell = el('div', 'activity-cell');
      var lvl = 0;
      if (dayObj.count >= 20) lvl = 4;
      else if (dayObj.count >= 10) lvl = 3;
      else if (dayObj.count >= 4) lvl = 2;
      else if (dayObj.count > 0) lvl = 1;

      cell.className = 'activity-cell lvl-' + lvl;
      var dateFormatted = dayFmt ? dayFmt.format(dayObj.date) : (dayObj.date.getMonth() + 1) + '/' + dayObj.date.getDate();
      var label = dateFormatted + ': ' + (dayObj.count > 0 ? uiT('rp_drilled', { n: dayObj.count }) : uiT('rp_restDay'));
      cell.title = label;
      cell.setAttribute('aria-label', label);
      heatmapEl.appendChild(cell);
    });
  }

  // Cumulative Radar aggregation
  var lifetimeConcepts = {};
  history.forEach(function (h) {
    (h.conceptBreakdown || []).forEach(function (c) {
      if (!lifetimeConcepts[c.id]) {
        lifetimeConcepts[c.id] = { name: c.name, correct: 0, total: 0 };
      }
      lifetimeConcepts[c.id].correct += c.correct;
      lifetimeConcepts[c.id].total += c.total;
    });
  });

  var radarEl = $('reportsCumulativeRadar');
  radarEl.innerHTML = '';
  var cKeys = Object.keys(lifetimeConcepts);

  if (!cKeys.length) {
    radarEl.innerHTML = '<div style="color:var(--muted); font-size:.85rem; padding:10px 0;">' + uiT('rp_noRadar') + '</div>';
  } else {
    cKeys.forEach(function (k) {
      var c = lifetimeConcepts[k];
      var pct = c.total ? Math.round((c.correct / c.total) * 100) : 0;

      var item = el('div', 'radar-item');
      var head = el('div', 'radar-head');
      head.appendChild(el('span', null, c.name));
      head.appendChild(el('span', 'radar-score-pct', c.correct + '/' + c.total + ' (' + pct + '%)'));
      item.appendChild(head);

      var bar = el('div', 'radar-bar');
      var fill = el('div', 'radar-bar-fill ' + (pct >= 85 ? 'good' : (pct >= 65 ? 'warn' : 'bad')));
      fill.style.width = pct + '%';
      bar.appendChild(fill);
      item.appendChild(bar);
      radarEl.appendChild(item);
    });
  }

  // History entries list
  var histEl = $('reportsHistoryList');
  histEl.innerHTML = '';

  if (!history.length) {
    histEl.innerHTML = '<div style="color:var(--muted); font-size:.85rem; padding:12px 0;">' + uiT('rp_noHistory') + '</div>';
  } else {
    history.forEach(function (h) {
      /* The row itself is layout only. The title block is a real button that opens the
         results, so the retake control beside it is a sibling rather than a button nested
         inside another control — nesting stopped screen readers from announcing either. */
      var row = el('div', 'history-entry');
      var openResults = function () { showTestScorecard(h, { fromReports: true }); };

      var left = el('button', 'history-main-info history-open-btn');
      left.type = 'button';
      left.title = uiT('rp_viewResults');
      left.setAttribute('aria-label', romanAnnotatedText(h.title, h.lang, { bracket: true }) + ' — ' + h.pct + '% — ' + uiT('rp_viewResults'));
      appendRomanText(left.appendChild(el('span', 'history-title')), h.title, h.lang, { bracket: true });
      var dateStr = new Date(h.date).toLocaleDateString(uiLang()) + ' · ' + historyTypeLabel(h) + ' · ' + historyModalityLabel(h);
      left.appendChild(el('span', 'history-meta', dateStr));
      left.onclick = openResults;
      row.appendChild(left);

      var right = el('div', 'history-score-col');
      var sp = el('span', 'history-score-pill' + (h.pct < 80 ? ' warn' : ''), h.pct + '%');
      right.appendChild(sp);

      var retakeBtn = el('button', 'pill pill-sm');
      retakeBtn.innerHTML = ICONS.svg('reset');
      retakeBtn.title = h.type === 'recap'
        ? uiT('as_StartANewCombined')
        : uiT('rp_retakeTitle');
      retakeBtn.onclick = function (e) {
        e.stopPropagation();
        modal.classList.add('hidden');
        syncTabbar();
        retakeTestFromSummary(h);
      };
      right.appendChild(retakeBtn);
      row.appendChild(right);

      var chevron = el('span', 'history-chevron');
      chevron.innerHTML = ICONS.svg('chevron_right');
      row.appendChild(chevron);

      histEl.appendChild(row);
    });
  }

  /* Drill all problem bricks.
     The count comes from the polish list itself, not from summing test-history misses:
     a prompt stays "outstanding" only until the learner masters it in a drill, whereas a
     historical miss is permanent. Counting the list means the number always matches the
     rows the hub is about to show, and it reflects what still needs work. */
  var drillAllBtn = $('reportsDrillAllBtn');
  var polishCount = (typeof collectPolishItems === 'function') ? collectPolishItems().length : 0;
  /* Only unresolved misses count here: a test whose prompts were all cleared by combined re-study
     gate tests has nothing left for the Lesson Report to show. The gate tests this feature records
     are practice rows and are not offered as re-study sources (their misses are carried by the
     original rows). */
  var testsWithMisses = history.filter(function (h) {
    return h && h.type !== 'recap' && (h.missed || []).length && polishItemsFromTest(h).length > 0;
  }).length;

  if (polishCount > 0 || testsWithMisses > 0) {
    drillAllBtn.classList.remove('hidden');
    drillAllBtn.innerHTML = ICONS.svg('sprout') + ' ' + uiT('rp_openLessonReport') +
      (polishCount > 0 ? ' (' + polishCount + ')' : '');
    drillAllBtn.title = uiT('as_EveryPromptYouFlagged');
    drillAllBtn.onclick = function () { Sfx.play('ui_tap_primary'); showReportsTab('lesson'); };
  } else {
    drillAllBtn.classList.add('hidden');
  }

  var clearPolishBtn = $('reportsClearPolishBtn');
  if (clearPolishBtn) {
    clearPolishBtn.onclick = function () {
      showConfirm({
        title: uiT('as_ClearAllPolishMarks'),
        message: uiT('as_RemoveAllHesitatedPrompt'),
        okText: uiT('plClearAll'),
        danger: true
      }, function () {
        state.hesitated = {};
        state.polishMeta = {};
        if (typeof polishConceptFilter !== 'undefined') polishConceptFilter = 'all';
        save();
        Sound.click();
        toast(uiT('as_AllPolishMarksCleared'), 'sparkle');
        renderSidebar();
        renderPlayer();
        openReportsModal();
      });
    };
  }

  $('reportsResetBtn').onclick = function () {
    showConfirm({
      title: uiT('as_ResetTestHistoryPolish'),
      message: uiT('as_DeleteAllPastTest'),
      okText: uiT('as_ResetAll'),
      danger: true
    }, function () {
      state.testHistory = [];
      state.certifiedLevels = {};
      state.hesitated = {};
      state.polishMeta = {};
      if (typeof polishConceptFilter !== 'undefined') polishConceptFilter = 'all';
      save();
      Sound.click();
      toast(uiT('as_TestHistoryPolishMarkers'), 'sparkle');
      openReportsModal();
      renderSidebar();
      renderPlayer();
    });
  };

  $('reportsCloseBtn').onclick = closeReportsModal;

  document.querySelectorAll('[data-reports-tab]').forEach(function (b) {
    b.onclick = function () {
      Sound.click();
      showReportsTab(this.getAttribute('data-reports-tab'));
    };
  });
  bindReportsTabKeys();

  showReportsTab(tab || reportsTab || 'test');

  modal.onclick = function (e) {
    if (e.target === modal) closeReportsModal();
  };

  Sfx.play('ui_open_panel');
  modal.classList.remove('hidden');
  syncTabbar();
}

function closeReportsModal() {
  var modal = $('reportsModal');
  if (!modal || modal.classList.contains('hidden')) return;
  Sfx.play('ui_close_panel');
  modal.classList.add('hidden');
  syncTabbar();
}

/* ---------- Polish Hub Modal Controller ----------
   Shows every prompt the learner has flagged or missed in ANY language and level, grouped by
   course. The concept tag is derived from the prompt text (getPromptConceptTag) rather than
   stored, so concept filtering also works for profiles written before the field existed. */
var polishConceptFilter = 'all';

/* Each finished test keeps its own missed list, so one specific lesson or stage test can be
   re-studied later on its own — "the test polish list can show list for each type of test each
   time and allow them to re-study / polish them". Newest first, and any test whose entries cannot
   be resolved to their prompts is skipped rather than offered as a dead button. */
function polishTestMissesSection() {
  var rows = recapSectionRows();
  if (!rows.length) return null;

  var wrap = el('div', 'polish-list-container polish-test-list');

  /* The combined action sits at the top of the section: the union of every row's unresolved
     misses, de-duplicated and offered one course at a time. */
  var combined = recapCombinedBlock(recapBuildPlan(rows));
  if (combined) wrap.appendChild(combined);

  rows.forEach(function (row) {
    var h = row.summary;
    var items = row.items;
    var missedTotal = (h.missed || []).length;

    var rowEl = el('div', 'polish-item-row polish-test-row');
    var info = el('div', 'polish-item-info');
    info.appendChild(el('div', 'polish-item-meta',
      (h.lang || '').toUpperCase() + ' · ' + (h.stageModule || h.levelId || uiT('rp_test'))));
    appendRomanText(info.appendChild(el('div', 'polish-item-en')), h.title || uiT('rp_test'), h.lang, { bracket: true });
    var when = h.date ? new Date(h.date).toLocaleDateString(uiLang()) : '';
    info.appendChild(el('div', 'polish-item-ans',
      when + ' · ' + historyTypeLabel(h) +
      ' · ' + historyModalityLabel(h) +
      ' · ' + uiT('rp_scored', { pct: h.pct !== undefined ? h.pct + '%' : '—' })));

    var why = el('div', 'polish-item-why');
    why.appendChild(el('span', 'polish-tag polish-tag-missed',
      items.length === missedTotal
        ? uiT('rp_missedN', { n: items.length })
        : uiT('rp_leftN', { n: items.length, total: missedTotal })));
    info.appendChild(why);
    rowEl.appendChild(info);

    var acts = el('div', 'polish-item-actions');
    var studyBtn = el('button', 'pill pill-sm');
    studyBtn.type = 'button';
    studyBtn.innerHTML = ICONS.svg('target') + ' ' + uiT('rp_restudy') + ' (' + items.length + ')';
    studyBtn.title = uiT('as_DrillOnlyThePrompts');
    studyBtn.onclick = function () {
      var hostModal = studyBtn.closest ? studyBtn.closest('.modal-backdrop') : null;
      if (hostModal) hostModal.classList.add('hidden');
      closeSidebar();
      startPolishDrillSession(items);
    };
    acts.appendChild(studyBtn);
    rowEl.appendChild(acts);
    wrap.appendChild(rowEl);
  });

  return sectionBlock(uiT('rp_restudyPast'), wrap);
}

/* Builds the whole Polish view into `host`. One builder serves two homes — the Polish Hub modal
   and the Lesson Report tab — so the list, its scope and its concept filters cannot drift apart. */
function buildPolishHub(host) {
  if (!host) return;
  host.innerHTML = '';

  var allItems = collectPolishItems();

  // A scope or concept that no longer exists must not silently hide everything.
  if (polishScope !== 'all' && !polishItemsInScope(allItems, polishScope).length) polishScope = 'all';
  if (polishConceptFilter !== 'all' && !allItems.some(function (i) { return i.conceptId === polishConceptFilter; })) {
    polishConceptFilter = 'all';
  }

  var scopeItems = polishItemsInScope(allItems, polishScope);
  var items = (polishConceptFilter === 'all')
    ? scopeItems
    : scopeItems.filter(function (i) { return i.conceptId === polishConceptFilter; });

  /* ---- Count bar + primary actions ---- */
  var bar = el('div', 'polish-overview-bar');
  var barText = el('div', 'polish-overview-text');
  var countText = el('div', 'polish-count');
  var countSub = el('div', 'polish-count-sub');
  barText.appendChild(countText);
  barText.appendChild(countSub);
  bar.appendChild(barText);

  var acts = el('div', 'polish-overview-actions');
  var pracBtn = el('button', 'pill pill-green polish-practice-btn');
  pracBtn.type = 'button';
  /* "Review due" drills only the items whose Leitner date has arrived (the rest are
     scheduled for later), while Practice All keeps the old whole-list drill. */
  var dueBtn = el('button', 'pill pill-amber polish-due-btn');
  dueBtn.type = 'button';
  var clearBtn = el('button', 'pill pill-sm polish-clear-btn');
  clearBtn.type = 'button';
  clearBtn.innerHTML = ICONS.svg('trash') + ' ' + uiT('rp_clearAll');
  acts.appendChild(pracBtn);
  acts.appendChild(dueBtn);
  acts.appendChild(clearBtn);
  bar.appendChild(acts);
  host.appendChild(bar);

  if (!allItems.length) {
    countText.innerHTML = '<strong>' + ICONS.svg('sparkle') + ' ' + uiT('ph_clear') + '</strong>';
    countSub.textContent = uiT('as_PromptsYouFlagWith');
    pracBtn.classList.add('hidden');
    dueBtn.classList.add('hidden');
    clearBtn.classList.add('hidden');
    var empty = el('div', 'polish-empty');
    empty.innerHTML = uiT('ph_empty', { key: '<kbd>2</kbd>' }) + ' ' + ICONS.svg('sparkle');
    host.appendChild(empty);
    var past = polishTestMissesSection();
    if (past) host.appendChild(past);
    return;
  }

  /* ---- Scope chips, each with its own count ---- */
  var scopeNames = polishScopeNames();
  var scopeRow = el('div', 'polish-chip-row');
  ['all', 'stage', 'lesson'].forEach(function (s) {
    var n = polishItemsInScope(allItems, s).length;
    var chip = el('button', 'polish-chip' + (polishScope === s ? ' active' : ''));
    chip.type = 'button';
    chip.textContent = scopeNames[s] + ' (' + n + ')';
    chip.title = (s === 'stage')
      ? uiT('ph_scopeStage')
      : (s === 'lesson' ? uiT('ph_scopeLesson') : uiT('ph_scopeAll'));
    if (!n) chip.classList.add('polish-chip-empty');
    chip.onclick = function () {
      polishScope = s;
      Sound.click();
      buildPolishHub(host);
      // The sidebar badge counts the same scoped set, so it has to follow the scope change.
      renderSidebar();
    };
    scopeRow.appendChild(chip);
  });
  host.appendChild(sectionBlock(uiT('ph_where'), scopeRow));

  /* ---- Concept filter chips, most-struggled concept first ---- */
  var byConcept = {};
  scopeItems.forEach(function (i) {
    if (!byConcept[i.conceptId]) byConcept[i.conceptId] = { id: i.conceptId, name: i.conceptName, n: 0 };
    byConcept[i.conceptId].n += 1;
  });
  var conceptKeys = Object.keys(byConcept).sort(function (a, b) { return byConcept[b].n - byConcept[a].n; });
  if (conceptKeys.length > 1) {
    var conceptRow = el('div', 'polish-chip-row');
    [{ id: 'all', name: uiT('ph_allConcepts'), n: scopeItems.length }]
      .concat(conceptKeys.map(function (k) { return byConcept[k]; }))
      .forEach(function (cn) {
        var chip = el('button', 'polish-chip' + (polishConceptFilter === cn.id ? ' active' : ''));
        chip.type = 'button';
        chip.textContent = cn.name + ' (' + cn.n + ')';
        chip.onclick = function () { polishConceptFilter = cn.id; Sound.click(); buildPolishHub(host); };
        conceptRow.appendChild(chip);
      });
    host.appendChild(sectionBlock(uiT('ph_byConcept'), conceptRow));
  }

  var activeConcept = (polishConceptFilter === 'all') ? null : (byConcept[polishConceptFilter] || {}).name;
  var dueItems = items.filter(function (it) { return it.dueNow; });
  countText.innerHTML = '<strong>' + uiT(items.length === 1 ? 'mo_prompt1' : 'mo_promptsN', { n: items.length }) +
    '</strong> ' + uiT('ph_toPolish') +
    (activeConcept ? ' · "' + activeConcept + '"' : '') +
    (polishScope === 'all' ? '' : ' · ' + scopeNames[polishScope]);
  countSub.textContent = (dueItems.length
    ? uiT('ph_dueNow', { n: dueItems.length }) + ' · '
    : uiT('ph_nextReview', { when: nextReviewText(items) }) + ' · ') +
    (activeConcept
      ? uiT('ph_focused')
      : uiT('ph_scheduled'));

  pracBtn.innerHTML = ICONS.svg('target') + ' ' +
    (activeConcept ? uiT('ph_drillConcept', { concept: activeConcept }) : uiT('ph_practiceAll')) + ' (' + items.length + ')';
  pracBtn.title = uiT('as_DrillThesePromptsIn');
  pracBtn.classList.remove('hidden');
  pracBtn.onclick = function () {
    Sfx.play('ui_tap_primary');
    var hostModal = host.closest ? host.closest('.modal-backdrop') : null;
    if (hostModal) hostModal.classList.add('hidden');
    closeSidebar();
    startPolishDrillSession(items);
  };
  if (dueItems.length) {
    dueBtn.innerHTML = ICONS.svg('sprout') + ' ' + uiT('ph_reviewDue') + ' (' + dueItems.length + ')';
    dueBtn.title = uiT('as_DrillOnlyThePrompts2');
    dueBtn.classList.remove('hidden');
    dueBtn.onclick = function () {
      Sfx.play('ui_tap_primary');
      var hostModal = host.closest ? host.closest('.modal-backdrop') : null;
      if (hostModal) hostModal.classList.add('hidden');
      closeSidebar();
      startPolishDrillSession(dueItems);
    };
  } else {
    dueBtn.classList.add('hidden');
  }
  clearBtn.onclick = function () { clearStagePolishList(); };

  /* ---- Rows, grouped by course + level ---- */
  var listWrap = el('div', 'polish-list-container');
  /* Collect the groups first. Walking the sorted list and emitting a header whenever the key
     changed printed the same course twice, because "most-struggled first" interleaves courses. */
  var groupOrder = [], grouped = {};
  items.forEach(function (it) {
    var groupKey = it.langId + '|' + it.levelId;
    if (!grouped[groupKey]) {
      grouped[groupKey] = { title: it.langName + ' · ' + it.levelName, items: [] };
      groupOrder.push(groupKey);
    }
    grouped[groupKey].items.push(it);
  });

  groupOrder.forEach(function (groupKey) {
    var group = grouped[groupKey];
    listWrap.appendChild(el('div', 'polish-group-head', group.title));
    group.items.forEach(function (it) {
    var row = el('div', 'polish-item-row');
    var info = el('div', 'polish-item-info');
    info.appendChild(el('div', 'polish-item-meta', it.lessonTitle));
    appendRomanText(info.appendChild(el('div', 'polish-item-en')), it.prompt.en);
    var polishReading = promptTranslit(it.prompt);
    if (polishReading) {
      /* Non-Roman script: the answer keeps its own line and the reading — with the
         stress guide, when there is one — goes underneath it. */
      info.appendChild(el('div', 'polish-item-ans', it.prompt.ans));
      info.appendChild(el('div', 'translit polish-item-roman', polishReading + (it.prompt.pron ? ' · ' + it.prompt.pron : '')));
    } else {
      info.appendChild(el('div', 'polish-item-ans', it.prompt.ans + (it.prompt.pron ? ' · ' + it.prompt.pron : '')));
    }

    var why = el('div', 'polish-item-why');
    why.appendChild(el('span', 'polish-tag polish-tag-concept', it.conceptName));
    why.appendChild(el('span', 'polish-tag', polishReason(it)));
    /* Leitner status, phrased as a schedule rather than a score. */
    var dueTag = el('span', 'polish-tag polish-tag-due' + (it.dueNow ? ' due-now' : ''), it.dueLabel);
    dueTag.title = uiT('ph_boxTitle', { box: it.box });
    why.appendChild(dueTag);
    info.appendChild(why);
    row.appendChild(info);

    var rowActs = el('div', 'polish-item-actions');
    var jumpBtn = el('button', 'pill pill-sm');
    jumpBtn.type = 'button';
    jumpBtn.innerHTML = uiT('ph_goToLesson') + ' ' + ICONS.svg('arrow_right');
    jumpBtn.title = uiT('as_OpenThisLessonAt');
    jumpBtn.onclick = function () {
      var hostModal = host.closest ? host.closest('.modal-backdrop') : null;
      if (hostModal) hostModal.classList.add('hidden');
      closeSidebar();
      goToPolishItem(it);
    };
    rowActs.appendChild(jumpBtn);

    if (it.fromTest) {
      var againBtn = el('button', 'pill pill-sm');
      againBtn.type = 'button';
      againBtn.innerHTML = ICONS.svg('reset') + ' ' + uiT('ph_redrill');
      againBtn.title = uiT('as_DrillThisTestS');
      againBtn.onclick = function () {
        var hostModal = host.closest ? host.closest('.modal-backdrop') : null;
        if (hostModal) hostModal.classList.add('hidden');
        startPolishDrillSession([it]);
      };
      rowActs.appendChild(againBtn);
    }

    var removeBtn = el('button', 'pill pill-sm polish-remove-btn');
    removeBtn.type = 'button';
    removeBtn.innerHTML = ICONS.svg('close');
    removeBtn.title = uiT('as_RemoveFromPolishList');
    removeBtn.onclick = function () {
      clearPolishEntry(it);
      buildPolishHub(host);
    };
    rowActs.appendChild(removeBtn);

    row.appendChild(rowActs);
    listWrap.appendChild(row);
    });
  });
  host.appendChild(sectionBlock(uiT('t_PromptsToPolish'), listWrap));

  var pastTests = polishTestMissesSection();
  if (pastTests) host.appendChild(pastTests);
}

/* Phrase the next scheduled review for the hub header ("in 3 days" / "tomorrow"). */
function nextReviewText(items) {
  var next = 0;
  (items || []).forEach(function (it) {
    if (!it.dueNow && it.due && (!next || it.due < next)) next = it.due;
  });
  if (!next) return uiT('ph_notScheduled');
  var days = Math.max(1, Math.ceil((next - Date.now()) / 86400000));
  return days <= 1 ? uiT('ph_tomorrow') : uiT('ph_inDays', { n: days });
}

/* One home for "what kind of session is this history row?", so the Reports history, the
   past-test re-study list and the scorecard all say Sprint / Polish drill / test truthfully.
   `scope` was never a type: sprint and polish rows used to render as "Short Test". */
function historyTypeLabel(h) {
  if (!h) return '';
  if (h.type === 'sprint') return uiT('ht_sprint');
  if (h.type === 'polish') return uiT('ht_polish');
  if (h.type === 'recap') return uiT('ht_recap');
  return h.scope === 'full' ? uiT('t_FullDrill') : uiT('t_ShortTest');
}

function historyModalityLabel(h) {
  var m = (h && h.modality) ? String(h.modality).toLowerCase() : '';
  if (!m) return 'TEST';
  return m === 'mix' ? 'MIX' : m.toUpperCase();
}

/* Small labelled section used by buildPolishHub. */
function sectionBlock(title, content) {
  var wrap = el('div', 'polish-section');
  wrap.appendChild(el('div', 'polish-section-title', title));
  wrap.appendChild(content);
  return wrap;
}

/* Opens a polished prompt in its own lesson, switching course first when the row belongs to another. */
function goToPolishItem(it) {
  state.lang = it.langId;
  state.level = it.levelId;
  state.day = it.dayIdx;
  setLastActive(it.langId, { level: it.levelId, day: it.dayIdx, prompt: it.promptIdx, time: Date.now() });
  P = { i: it.promptIdx, s: 0 };
  state.filterHesitated = false;
  resetDrillState();
  save();
  // showApp(), not the individual renderers: this is reachable from the landing page too.
  showApp();
}

function openPolishModal() {
  /* Same drawer trap as the test launcher: on a phone the open Roadmap drawer (z-index 1000)
     paints over the 900-level modal backdrop, so the polish sheet must take the screen. */
  closeSidebar();
  buildPolishHub($('polishHubMount'));
  var modal = $('polishModal');
  if (!modal) return;
  $('polishModalCloseBtn').onclick = closePolishModal;
  modal.onclick = function (e) { if (e.target === modal) closePolishModal(); };
  Sfx.play('ui_open_panel');
  modal.classList.remove('hidden');
  syncTabbar();
}

function closePolishModal() {
  var modal = $('polishModal');
  if (!modal || modal.classList.contains('hidden')) return;
  Sfx.play('ui_close_panel');
  modal.classList.add('hidden');
  syncTabbar();
}

/* Removes one entry regardless of which course it belongs to: the marking helpers act on the
   ACTIVE language/level, so a row from another course has to be pointed there and back. */
function clearPolishEntry(it) {
  var prevLang = state.lang, prevLevel = state.level;
  state.lang = it.langId;
  state.level = it.levelId;
  markHesitatedInLesson(it.dayIdx, it.promptIdx, false);
  state.lang = prevLang;
  state.level = prevLevel;
  save();
  renderSidebar();
  renderPlayer();
}

/* The hub spans every course, so "clear" must mean every course too: clearing only the
   active level would leave rows on screen that the button promised to delete. */
function clearStagePolishList() {
  showConfirm({
    title: uiT('plClearTitle'),
    message: uiT('as_RemoveEveryPolishedPrompt'),
    okText: uiT('plClearAll'),
    danger: true
  }, function () {
    state.hesitated = {};
    state.polishMeta = {};
    polishConceptFilter = 'all';
    save();
    Sound.click();
    toast(uiT('as_PolishListClearedAcross'), 'sparkle');
    renderSidebar();
    renderPlayer();
    openPolishModal();
  });
}

/* A drill is inherently single-course — one language's prompts, distractors and voice — so a list
   spanning several courses is narrowed to the course that holds the most of them. The hub labels the
   button with that course and count so the learner is never surprised by a shorter session. */
function dominantCourseOf(items) {
  var counts = {}, name = {}, dom = null, domN = 0;
  items.forEach(function (i) {
    counts[i.langId] = (counts[i.langId] || 0) + 1;
    name[i.langId] = i.langName;
    if (counts[i.langId] > domN) { domN = counts[i.langId]; dom = i.langId; }
  });
  return { langId: dom, count: domN, name: name[dom], multi: Object.keys(counts).length > 1 };
}

function startPolishDrillSession(hubItems) {
  var src = Array.isArray(hubItems) ? hubItems : collectPolishItems();
  var items = [];
  var dom = dominantCourseOf(src);

  if (src.length && dom.langId) {
    src.forEach(function (it) {
      if (it.langId !== dom.langId) return;
      var p = it.prompt;
      var cloned = Object.assign({}, p);
      cloned._dayIdx = it.dayIdx;
      cloned._promptIdx = it.promptIdx;
      /* The drilled list can span lessons in different levels, and every miss/schedule write
         must name the prompt's own level — `state.level` is only the cursor of the first one. */
      cloned._langId = it.langId;
      cloned._levelId = it.levelId;
      cloned._sourceLesson = it.lessonTitle;
      items.push(cloned);
    });
    state.lang = dom.langId;
    if (items.length) {
      /* Point the cursor at the first drilled prompt's own level AND lesson. The drill can span
         lessons (and courses) while state.day is a single global index, so leaving it alone sent
         the post-drill cursor to a lesson index from another level — an out-of-range day renders
         the landing page — and gave getBlockDistractors the wrong lesson's vocabulary. */
      var first = src.filter(function (i) { return i.langId === dom.langId; })[0];
      state.level = first.levelId;
      state.day = first.dayIdx;
      /* Keep the cursor pointing at this day's saved position before persisting: save() mirrors
         P.i into positions[dk()] and P still holds the previous course's prompt number. */
      P = { i: (state.positions && state.positions[dk()]) || 0, s: 0 };
      // The course/level/day switch is a real cursor move: persist it before the test takes `P` over.
      save();
    }
  }

  if (!items.length) {
    toast(uiT('as_NothingToPolishHere'), 'sparkle');
    return;
  }

  var lv = level();
  var conceptNames = {};
  src.forEach(function (it) { if (it.langId === state.lang) conceptNames[it.conceptName] = true; });
  var conceptList = Object.keys(conceptNames);

  /* Stamp the same per-prompt metadata every other test path stamps: the assigned modality the
     renderer/summary read, and the concept tag the scorecard radar, Reports radar and the Polish
     Hub's concept filter group by. Without it a polish drill added one large "General" bucket to
     the learner's Grammar Radar while its misses carried an empty modality. */
  assignModalities(items, state.mode || 'spoken');

  activeTest = {
    id: 'polish_' + Date.now(),
    type: 'polish',
    lang: state.lang,
    levelId: state.level,
    stageModule: lv ? lv.name : uiT('ht_polish'),
    title: uiT('ph_drillTitle', { n: items.length }),
    scope: 'polish',
    modality: state.mode || 'spoken',
    prompts: items,
    results: [],
    returnIndex: (state.positions && state.positions[dk()]) || 0
  };

  P = { i: 0, s: 0 };
  resetDrillState();
  state.testMode = true;
  toast(uiT('ph_drilling', { n: items.length }) +
    (dom.multi ? ' · ' + dom.name : '') +
    (conceptList.length === 1 ? ' — ' + conceptList[0] : ''), 'target');
  /* Close whatever sheet launched this. A drill can start from the scorecard, the Polish Hub modal,
     the Reports modal or the landing page, and the scorecard case left the Reports modal open
     underneath, hiding the drill it had just started. */
  var closedAnySheet = false;
  document.querySelectorAll('.modal-backdrop').forEach(function (m) {
    if (!m.classList.contains('hidden')) { m.classList.add('hidden'); closedAnySheet = true; }
  });
  if (closedAnySheet) Sfx.play('ui_close_panel');
  // showApp() so the drill is visible even when the hub was opened from the landing page.
  showApp();
}

/* ---------- Combined re-study session (`recap`) ----------
   The Lesson Report's "Re-study a past test" list is one row per finished test, and each row's
   Re-study button drills only that test's misses straight into a test. This session type turns
   the UNION of every unresolved miss in that list into one study-then-verify loop, built from
   the existing polish list, prompt collector and Leitner queue:

     study pass — the normal player cadence (English prompt -> thinking pause -> target answer ->
                  pronunciation, plus the reading for non-Roman scripts) driven by the existing
                  hands-free engine over the combined prompt list. Nothing is scored.
     gate test  — the standard spoken assessment over the same prompts. A prompt leaves the
                  historical list only when it is answered correctly here.

   Two ledgers, one truth each:
     * the history row is an audit record — its score, date and missed list are never rewritten.
       A miss cleared in the gate test gains `resolved: true` + `resolvedAt`; `polishItemsFromTest()`
       filters resolved entries out, so a row disappears once nothing unresolved is left on it.
     * the polish list stays the spaced-review queue — a gate success advances the existing Leitner
       box through advancePolishReview() exactly like any other review, and a prompt leaves the
       queue at box 5 as it does today. Studying alone never clears or schedules anything.

   A drill session is single-course (one language's prompts, distractors and voice — the same
   reason startPolishDrillSession() collapses to dominantCourseOf()), so the plan offers one course
   at a time. One session is capped at RECAP_MAX_PROMPTS and says how many prompts still follow,
   never truncating silently. Session state is transient: it lives on `activeTest` (type 'recap')
   and module-local variables, so no profile schema change is needed for the session itself. */
var RECAP_MAX_PROMPTS = 40;
var RECAP_SECTION_ROWS = 12;   /* the same recent-window the past-test list shows */

/* True only during the hands-free study pass — the phase whose cadence the player drives. */
function recapIsStudy(test) {
  return !!(test && test.type === 'recap' && test.recapPhase === 'study');
}

/* The rows the "Re-study a past test" section shows: newest first, unresolved misses only, and
   never a gate test this feature itself recorded (every prompt such a test missed is still carried
   by the original assessment row, so listing it again would grow the list forever). */
function recapSectionRows() {
  var out = [];
  (state.testHistory || []).forEach(function (h) {
    if (out.length >= RECAP_SECTION_ROWS) return;
    if (!h || h.type === 'recap') return;
    if (!h.missed || !h.missed.length) return;
    var items = polishItemsFromTest(h);
    if (items.length) out.push({ summary: h, items: items });
  });
  return out;
}

/* A prompt's progress position inside its own course, so the combined session studies it in
   course order (level, then lesson, then prompt) instead of test-history order. */
function recapLevelPosition(langId, levelId) {
  var langs = (COURSE && COURSE.languages) || [];
  for (var i = 0; i < langs.length; i++) {
    if (langs[i].id !== langId) continue;
    var levels = langs[i].levels || [];
    for (var j = 0; j < levels.length; j++) {
      if (levels[j].id === levelId) return j;
    }
    return 0;
  }
  return 999;
}

/* One de-duplicated plan entry per course: `langId|levelId|dayIdx|promptIdx` appears once even
   when the same prompt was missed in several tests, and the count the button prints is prompts,
   not the sum of the row counts. */
function recapBuildPlan(rows) {
  rows = rows || recapSectionRows();
  var seen = {}, byLang = {}, order = [];
  rows.forEach(function (row) {
    row.items.forEach(function (it) {
      var k = it.langId + '|' + it.levelId + '|' + it.dayIdx + '|' + it.promptIdx;
      if (seen[k]) return;
      seen[k] = true;
      var g = byLang[it.langId];
      if (!g) {
        g = byLang[it.langId] = { langId: it.langId, langName: it.langName, items: [] };
        order.push(it.langId);
      }
      g.items.push(it);
    });
  });
  var courseOrder = ((COURSE && COURSE.languages) || []).map(function (c) { return c.id; });
  order.sort(function (a, b) { return courseOrder.indexOf(a) - courseOrder.indexOf(b); });
  return order.map(function (id) {
    var g = byLang[id];
    g.items.sort(function (a, b) {
      var la = recapLevelPosition(a.langId, a.levelId);
      var lb = recapLevelPosition(b.langId, b.levelId);
      if (la !== lb) return la - lb;
      if (a.dayIdx !== b.dayIdx) return a.dayIdx - b.dayIdx;
      return a.promptIdx - b.promptIdx;
    });
    g.total = g.items.length;
    return g;
  });
}

/* Total unresolved prompts across every course, used by the scorecard's hand-off action. */
function recapUnresolvedTotal(plan) {
  plan = plan || recapBuildPlan();
  var n = 0;
  plan.forEach(function (g) { n += g.total; });
  return n;
}

/* The primary action at the top of the "Re-study a past test" section: one button per course, so
   one session never mixes languages and no group is silently dropped. */
function recapCombinedBlock(plan) {
  if (!plan || !plan.length) return null;
  var total = recapUnresolvedTotal(plan);
  if (!total) return null;

  var wrap = el('div', 'recap-combined');
  var head = el('div', 'recap-combined-head');
  head.innerHTML = ICONS.svg('loop');
  head.appendChild(document.createTextNode(' ' + uiT('rc_combined')));
  wrap.appendChild(head);

  var sub = el('div', 'recap-combined-sub');
  sub.textContent = uiT(total === 1 ? 'rc_combinedSub1' : 'rc_combinedSubN', { n: total });
  wrap.appendChild(sub);

  var acts = el('div', 'recap-combined-actions');
  plan.forEach(function (g) {
    var btn = el('button', 'pill');
    btn.type = 'button';
    btn.innerHTML = ICONS.svg('book') + ' ' +
      (plan.length === 1 ? uiT('rc_studyAll') : uiT('rc_studyLang', { lang: g.langName })) + ' (' + g.total + ')';
    btn.title = uiT('rc_studyTitle', { lang: g.langName, n: g.total });
    btn.onclick = function () {
      Sfx.play('ui_tap_primary');
      startRecapSession(g.langId);
    };
    acts.appendChild(btn);
  });
  wrap.appendChild(acts);

  if (plan.some(function (g) { return g.total > RECAP_MAX_PROMPTS; })) {
    var note = el('div', 'recap-combined-note');
    note.textContent = uiT('rc_maxNote', { n: RECAP_MAX_PROMPTS });
    wrap.appendChild(note);
  }
  return wrap;
}

/* ---------- Combined re-study: session lifecycle ---------- */

/* Start a study pass for one course group. Everything a drill session needs is set up exactly
   like startPolishDrillSession(): the cursor moves to the first collected prompt's own
   coordinates before persisting, the tutorial sheets close, the app view takes over, and the
   existing hands-free engine runs the cadence. `activeTest` carries the prompt list for the
   player (getActivePrompts returns it), so the study pass inherits background audio, media
   controls and the stall watchdog without a second engine. */
function startRecapSession(langId) {
  var plan = recapBuildPlan();
  var group = null;
  plan.forEach(function (g) { if (!group && g.langId === langId) group = g; });
  if (!group && plan.length) group = plan[0];
  if (!group || !group.items.length) {
    toast(uiT('as_NoPastMissesAre'), 'check');
    return;
  }

  var all = group.items;
  var chunk = all.slice(0, RECAP_MAX_PROMPTS);
  var prevCursor = { lang: state.lang, level: state.level, day: state.day, pos: P.i };

  /* The cursor must name real coordinates before anything renders or persists: the study pass
     spans lessons, while state.lang/level/day describe only the first one. */
  state.filterHesitated = false;
  state.lang = group.langId;
  state.level = chunk[0].levelId;
  state.day = chunk[0].dayIdx;
  /* save() mirrors P.i into positions[dk()], so point P at this lesson's stored position first —
     the same ordering startPolishDrillSession() uses. */
  P = { i: (state.positions && state.positions[dk()]) || 0, s: 0 };
  save();

  /* Clone each prompt and stamp the coordinates every miss/schedule/reading path reads. The
     study list can span lessons of the same course, exactly like a cross-level Polish drill. */
  var prompts = chunk.map(function (it) {
    var p = Object.assign({}, it.prompt);
    p._dayIdx = it.dayIdx;
    p._promptIdx = it.promptIdx;
    p._langId = it.langId;
    p._levelId = it.levelId;
    p._sourceLesson = it.lessonTitle;
    return p;
  });
  assignModalities(prompts, 'spoken');

  /* One English call -> one thinking pause -> one answer per prompt in the study pass; the
     three-repetition cadence belongs to ordinary Hands-Free lessons, not a re-study replay. */
  autoPlay.maxReps = 1;

  activeTest = {
    id: 'recap_' + Date.now(),
    type: 'recap',
    recapPhase: 'study',
    lang: group.langId,
    levelId: chunk[0].levelId,
    stageModule: group.langName + ' · Re-study',
    title: uiT('as_ReStudyAllMisses'),
    scope: 'recap',
    modality: 'spoken',
    prompts: prompts,
    results: [],
    returnIndex: (state.positions && state.positions[dk()]) || 0,
    restoreCursor: prevCursor,
    startTime: Date.now(),
    recapNote: all.length > chunk.length
      ? uiT('rc_chunk', { n: chunk.length, total: all.length, rest: all.length - chunk.length })
      : '',
    recapCourse: group.langId,
    recapCourseName: group.langName,
    _cleared: 0
  };

  P = { i: 0, s: 0 };
  resetDrillState();
  state.testMode = true;

  /* A drill can start from the Reports sheet or the Polish Hub modal; close whatever launched it,
     then show the drill even if the sheet was opened from the landing view. */
  var closedAnySheet = false;
  document.querySelectorAll('.modal-backdrop').forEach(function (m) {
    if (!m.classList.contains('hidden')) { m.classList.add('hidden'); closedAnySheet = true; }
  });
  if (closedAnySheet) Sfx.play('ui_close_panel');
  closeSidebar();
  showApp();
  requestScrollReset();
  toast(uiT('rc_started', { n: prompts.length }), 'target');

  /* Hands-free by default: the standard cadence starts by itself, so a learner can pocket the
     phone and simply listen and build aloud. */
  startAutoPlay();
}

/* Reveal the current study prompt immediately (used by the pause strip and the paused controls).
   The hands-free flow is stopped first so its own reveal/speak timer cannot race this one. */
function recapStudyRevealNow() {
  if (!recapIsStudy(activeTest)) return;
  if (autoPlay.active) stopAutoPlay('recap-manual-reveal');
  if (P.s !== 0) return;
  P.s = 1;
  Sfx.play('drill_reveal');
  renderPlayer();
  var p = activeTest.prompts[P.i];
  if (p) TTS.speak(p.ans, targetLang(), state.speechRate || 0.95);
}

/* Pause / resume the study cadence. Resuming reuses startAutoPlay(), which is what keeps the
   background carrier, wake lock, Media Session and stall watchdog working identically here. */
function recapStudyToggleFlow() {
  if (!recapIsStudy(activeTest)) return;
  if (autoPlay.active) {
    stopAutoPlay('recap-pause');
    toast(uiT('as_StudyFlowPaused'));
  } else {
    startAutoPlay();
  }
}

/* Move to another prompt in the study list. Passing the end asks for the gate test the same way
   the natural end of the pass does. */
function recapStudyStep(delta) {
  if (!recapIsStudy(activeTest)) return;
  if (autoPlay.active) stopAutoPlay('recap-step');
  var prompts = activeTest.prompts;
  var nxt = P.i + delta;
  if (nxt >= prompts.length) { recapEnterComplete(); return; }
  if (nxt < 0) nxt = 0;
  P.i = nxt;
  P.s = 0;
  resetDrillState();
  Sfx.play('ui_tap_nav');
  renderPlayer();
}

function recapStudySkipToTest() {
  if (!recapIsStudy(activeTest)) return;
  Sfx.play('ui_tap_primary');
  recapEnterComplete();
}

/* End of the study pass: stop the cadence, restore the normal repetition count, and put the short
   spoken "test now?" prompt on screen with an explicit Skip that changes nothing. */
function recapEnterComplete() {
  if (!activeTest || activeTest.type !== 'recap') return;
  if (activeTest.recapPhase !== 'study') return;
  activeTest.recapPhase = 'study-complete';
  autoPlay.maxReps = 3;
  /* AGENTS invariant 1: every phase transition clears transient drill state. The study pass is
     spoken-only, but a stale Match board or Block tray must never survive into the gate test. */
  resetDrillState();
  /* Set the phase before stopping: stopAutoPlay() repaints the player, and that repaint must draw
     the completion card rather than the last prompt. */
  if (autoPlay.active) {
    stopAutoPlay('recap-study-complete');
  } else {
    requestScrollReset();
    renderPlayer();
  }
  Sound.bowl();
  /* The last prompt's practice credit is recorded in memory by the cadence but only persisted by
     the completion path (the ordinary lesson path saves in handleAutoPlayComplete, which this
     branch replaced). Without this the final studied prompt would not count toward today's
     activity until some later save. */
  save();
  var n = activeTest.prompts.length;
  var doneLine = n === 1
    ? uiT('studyPassDoneSpeechOne', null, spokenUiLang())
    : uiT('studyPassDoneSpeech', { n: n }, spokenUiLang());
  TTS.speak(doneLine, spokenUiLang(), 0.95);
}

/* Finish of the hands-free pass — called by the player's handleAutoPlayComplete() instead of the
   lesson-complete path. */
function recapOnStudyComplete() {
  recapEnterComplete();
}

/* Study-complete -> gate test. The prompts, their coordinates and their order are unchanged; only
   the phase and the scoring ledger reset, so the gate test can only judge what was studied. */
function recapStartGate() {
  if (!activeTest || activeTest.type !== 'recap' || activeTest.recapPhase !== 'study-complete') return;
  if (autoPlay.active) stopAutoPlay('recap-gate');
  Sfx.play('test_start');
  activeTest.recapPhase = 'gate';
  activeTest.title = 'Re-study Gate Test (' + activeTest.prompts.length + ' prompts)';
  activeTest.results = [];
  activeTest.startTime = Date.now();
  activeTest._cleared = 0;
  P = { i: 0, s: 0 };
  resetDrillState();
  requestScrollReset();
  toast(uiT('rc_gateToast', { n: activeTest.prompts.length }), 'target');
  renderPlayer();
}

/* Replay the study pass from the first prompt (the completion card offers this after a Skip). */
function recapStudyAgain() {
  if (!activeTest || activeTest.type !== 'recap') return;
  if (activeTest.recapPhase === 'gate') return;
  autoPlay.maxReps = 1;
  activeTest.recapPhase = 'study';
  P = { i: 0, s: 0 };
  resetDrillState();
  requestScrollReset();
  Sfx.play('drill_loop_restart');
  startAutoPlay();
}

/* Shared exit: stop any cadence, put the learner's pre-session cursor back (the session moved the
   global cursor to its first prompt's lesson), persist that restoration, and land on the Lesson
   Report they started from. Used by the complete card's Skip and by the session's quit path. */
function recapExitToReports(msg) {
  if (autoPlay.active) stopAutoPlay('recap-exit');
  /* The study-complete offer is spoken; leaving while it is still playing must not talk over the
     report sheet it lands on. */
  TTS.stop();
  autoPlay.maxReps = 3;
  var cur = activeTest ? activeTest.restoreCursor : null;
  var returnIndex = (activeTest && activeTest.returnIndex) || 0;
  activeTest = null;
  state.testMode = false;
  if (spokenTestTimer) { clearInterval(spokenTestTimer); spokenTestTimer = null; }
  if (typeof SpeechRec !== 'undefined') SpeechRec.stop();
  if (cur && cur.lang && cur.level !== null && cur.level !== undefined) {
    state.lang = cur.lang;
    state.level = cur.level;
    state.day = cur.day;
    returnIndex = cur.pos || 0;
  }
  var qDay = day();
  var qMax = (qDay && qDay.prompts && qDay.prompts.length) ? qDay.prompts.length - 1 : 0;
  P = { i: Math.max(0, Math.min(Number(returnIndex) || 0, qMax)), s: 0 };
  resetDrillState();
  /* The cursor change above entered save()'s scope only after the restore, so the resume pointer
     and positions agree with what is on screen again. */
  save();
  renderSidebar();
  renderPlayer();
  if (msg) toast(msg, 'check');
  openReportsModal('lesson');
}

/* The completion card's explicit Skip: nothing was scored and nothing is cleared. */
function recapSkipExit() {
  if (!activeTest || activeTest.type !== 'recap') return;
  Sfx.play('test_quit');
  recapExitToReports(uiT('rc_skipped'));
}

/* The study card's "End session" control: confirm first, because leaving throws away the rest of
   the study pass (still nothing is scored or cleared). */
function recapStudyEndSession() {
  if (!recapIsStudy(activeTest)) return;
  if (autoPlay.active) stopAutoPlay('recap-end-confirm');
  showConfirm({
    title: uiT('as_EndReStudy'),
    icon: 'close',
    message: uiT('as_LeaveThisReStudy'),
    okText: uiT('plEndSession'),
    danger: true
  }, function () {
    quitTestSession(false);
  });
}

/* ---------- Combined re-study: clearing the historical miss ----------
   Applied on a gate-test success only. The history row keeps its score, date and missed list; the
   entry is marked resolved so polishItemsFromTest() stops offering it. Entries written before the
   coordinates were stored are matched by answer text inside the same level, exactly how
   polishItemsFromTest() resolves them; a prompt that no longer resolves in the course tree never
   reaches a session in the first place. */
function resolveRecapMisses(langId, levelId, dayIdx, promptIdx, ans) {
  var n = 0;
  var now = Date.now();
  var want = cleanTestString(ans || '');
  (state.testHistory || []).forEach(function (h) {
    if (!h || !Array.isArray(h.missed)) return;
    if (h.lang !== langId || h.levelId !== levelId) return;
    h.missed.forEach(function (m) {
      if (!m || m.resolved === true) return;
      var byCoord = (typeof m.dayIdx === 'number' && typeof m.promptIdx === 'number' &&
        m.dayIdx === dayIdx && m.promptIdx === promptIdx);
      var byText = (typeof m.dayIdx !== 'number' && !!want && cleanTestString(m.ans || '') === want);
      if (!byCoord && !byText) return;
      m.resolved = true;
      m.resolvedAt = now;
      n += 1;
    });
  });
  return n;
}

/* ---------- Combined re-study: study-pass rendering (called by 06_player.js) ---------- */

/* Phase 1, before the answer is revealed. The standard teacher-prompt bubble above already shows
   the English cue (with its reading); this zone adds the hands-free cadence controls and the
   pause strip. */
function renderRecapStudyZone(card, p, prompts) {
  var n = activeTest.prompts.length;
  var zone = el('div', 'recap-study-zone');

  var head = el('div', 'recap-study-head');
  head.innerHTML = ICONS.svg('handsfree');
  head.appendChild(document.createTextNode(' ' + uiT('plStudyPassHead', { i: P.i + 1, n: n })));
  zone.appendChild(head);
  if (activeTest.recapNote) zone.appendChild(el('div', 'recap-study-hint', activeTest.recapNote));

  zone.appendChild(el('div', 'recap-study-hint', autoPlay.active
    ? uiT('rc_hintHf')
    : uiT('rc_hintManual')));

  /* The pause strip is the same building-block cue as Learn Mode, including its authored reading
     for a non-Roman script; tapping it hears the answer straight away. */
  var pwrap = el('div', 'pause-btn-wrap');
  var pause = el('button', 'pause-btn');
  pause.type = 'button';
  pause.appendChild(el('span', null, course().pause));
  if (course().pause_roman) pause.appendChild(el('span', 'pause-roman', course().pause_roman));
  pause.appendChild(el('span', 'sub-text', autoPlay.active
    ? uiT('rc_tapHear')
    : uiT('rc_tapReveal')));
  pause.addEventListener('click', function () {
    Sfx.play('ui_tap_primary');
    recapStudyRevealNow();
  });
  pwrap.appendChild(pause);
  zone.appendChild(pwrap);

  var acts = el('div', 'recap-study-actions');
  var flowBtn = el('button', 'pill');
  flowBtn.type = 'button';
  flowBtn.innerHTML = autoPlay.active
    ? (ICONS.svg('pause') + ' ' + uiT('as_PauseStudyFlow'))
    : (ICONS.svg('play') + ' ' + uiT('as_ResumeStudyFlow'));
  flowBtn.title = autoPlay.active ? uiT('rc_pauseTitle') : uiT('rc_resumeTitle');
  flowBtn.onclick = function () {
    Sfx.play(autoPlay.active ? 'ui_toggle_off' : 'ui_toggle_on');
    recapStudyToggleFlow();
  };
  acts.appendChild(flowBtn);

  var skipBtn = el('button', 'pill pill-sm');
  skipBtn.type = 'button';
  skipBtn.innerHTML = ICONS.svg('target') + ' ' + uiT('as_SkipToGateTest');
  skipBtn.title = uiT('as_StopStudyingAndGo');
  skipBtn.onclick = function () { recapStudySkipToTest(); };
  acts.appendChild(skipBtn);

  var endBtn = el('button', 'pill pill-sm');
  endBtn.type = 'button';
  endBtn.innerHTML = ICONS.svg('close') + ' ' + uiT('as_EndSession');
  endBtn.title = uiT('as_LeaveThisReStudy2');
  endBtn.onclick = function () { recapStudyEndSession(); };
  acts.appendChild(endBtn);
  zone.appendChild(acts);

  card.appendChild(zone);
}

/* Phase 1 after the reveal: the shared correction bubble above already pairs the answer with its
   reading and pronunciation; this footer carries the study navigation only (no confidence rating —
   the study pass is not scored). */
function renderRecapStudyFooter(cbody) {
  var foot = el('div', 'recap-study-footer');
  foot.appendChild(el('div', 'recap-study-hint', autoPlay.active
    ? uiT('rc_shownAuto')
    : uiT('rc_shownManual')));

  var acts = el('div', 'recap-study-actions');
  if (!autoPlay.active) {
    var prevBtn = el('button', 'pill pill-sm');
    prevBtn.type = 'button';
    prevBtn.innerHTML = ICONS.svg('arrow_left') + ' ' + uiT('plPrevious');
    prevBtn.onclick = function () { recapStudyStep(-1); };
    acts.appendChild(prevBtn);

    var nextBtn = el('button', 'pill');
    nextBtn.type = 'button';
    nextBtn.innerHTML = uiT('plNextPrompt') + ' ' + ICONS.svg('arrow_right');
    nextBtn.onclick = function () { recapStudyStep(1); };
    acts.appendChild(nextBtn);

    var resumeBtn = el('button', 'pill pill-sm');
    resumeBtn.type = 'button';
    resumeBtn.innerHTML = ICONS.svg('play') + ' ' + uiT('as_ResumeStudyFlow');
    resumeBtn.onclick = function () { Sfx.play('ui_toggle_on'); recapStudyToggleFlow(); };
    acts.appendChild(resumeBtn);
  } else {
    var pauseBtn = el('button', 'pill pill-sm');
    pauseBtn.type = 'button';
    pauseBtn.innerHTML = ICONS.svg('pause') + ' ' + uiT('as_PauseStudyFlow');
    pauseBtn.onclick = function () { Sfx.play('ui_toggle_off'); recapStudyToggleFlow(); };
    acts.appendChild(pauseBtn);
  }

  var skipBtn = el('button', 'pill pill-sm');
  skipBtn.type = 'button';
  skipBtn.innerHTML = ICONS.svg('target') + ' ' + uiT('as_SkipToGateTest');
  skipBtn.onclick = function () { recapStudySkipToTest(); };
  acts.appendChild(skipBtn);

  foot.appendChild(acts);
  cbody.appendChild(foot);
}

/* Phase 2 offer: the short spoken "test now?" prompt's on-screen counterpart. Skip is explicit and
   changes nothing; Study again replays the pass; Start gate test is the only action that clears. */
function renderRecapComplete(card) {
  var n = activeTest ? activeTest.prompts.length : 0;
  var box = el('div', 'recap-complete');

  var head = el('div', 'recap-complete-head');
  head.innerHTML = ICONS.svg('check') + ' ' + uiT('as_StudyPassComplete');
  box.appendChild(head);

  var text = uiT(n === 1 ? 'rc_rehearsed1' : 'rc_rehearsedN', { n: n });
  if (activeTest && activeTest.recapNote) text += ' ' + activeTest.recapNote + '.';
  box.appendChild(el('div', 'recap-complete-text', text));
  box.appendChild(el('div', 'recap-complete-text',
    uiT('rc_onlyGate')));

  var acts = el('div', 'recap-complete-actions');
  var startBtn = el('button', 'pill');
  startBtn.type = 'button';
  startBtn.innerHTML = ICONS.svg('target') + ' ' + uiT('rc_startGate') + ' (' + n + ')';
  startBtn.title = uiT('as_TestTheSamePrompts');
  startBtn.onclick = function () { Sfx.play('ui_tap_primary'); recapStartGate(); };
  acts.appendChild(startBtn);

  var againBtn = el('button', 'pill pill-sm');
  againBtn.type = 'button';
  againBtn.innerHTML = ICONS.svg('loop') + ' ' + uiT('as_StudyAgain');
  againBtn.title = uiT('as_ReplayTheHandsFree');
  againBtn.onclick = function () { Sfx.play('ui_tap_secondary'); recapStudyAgain(); };
  acts.appendChild(againBtn);

  var skipBtn = el('button', 'pill pill-sm');
  skipBtn.type = 'button';
  skipBtn.innerHTML = ICONS.svg('close') + ' ' + uiT('as_SkipBackToLesson');
  skipBtn.title = uiT('as_LeaveWithoutTestingNothing');
  skipBtn.onclick = function () { Sfx.play('ui_tap_secondary'); recapSkipExit(); };
  acts.appendChild(skipBtn);

  box.appendChild(acts);
  card.appendChild(box);
}

/* ---------- Written / Typing Mode Renderer ---------- */
/* ---------- Written-answer autofocus ----------
   Phone browsers raise the on-screen keyboard only when focus() runs inside the SAME task as the
   user gesture that caused the render. The written field used to be focused from a 100 ms
   setTimeout, which is outside that window, so on a phone or PWA the learner had to tap the field
   before they could type. Tracking the last gesture lets the renderer focus synchronously while
   the gesture is still live, and stay out of the way when a prompt appears on its own (hands-free
   playback, a spoken countdown advancing the test). */
var lastUserGestureAt = 0;
(function () {
  function markGesture() { lastUserGestureAt = Date.now(); }
  ['pointerdown', 'touchstart', 'mousedown', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, markGesture, true);
  });
})();

/* True while a user action is still "live" enough for a synchronous focus to raise the keyboard.
   Generous enough for a slow tap (the render itself follows synchronously), while keeping an
   unrelated later render from stealing focus. */
function recentUserGesture(maxAgeMs) {
  return (Date.now() - lastUserGestureAt) <= (maxAgeMs || 700);
}

/* Focus the answer field so the keyboard is already up on touch devices. Skipped during hands-free
   playback, which is a listening mode and must not pull focus (or a keyboard) over the lesson. */
function focusWrittenAnswerField(inp) {
  if (!inp || !inp.isConnected) return false;
  if (typeof autoPlay !== 'undefined' && autoPlay && autoPlay.active) return false;
  if (document.visibilityState !== 'visible') return false;
  if (!recentUserGesture()) return false;
  try {
    inp.focus({ preventScroll: true });
  } catch (e) {
    inp.focus();
  }
  return true;
}

/* The written zone is rendered before 06_player.js attaches its card to #player, so focusing from
   inside the renderer would target a detached node and silently do nothing. The renderer therefore
   only records the intent; renderPlayer() flushes it once the card is in the DOM — still in the
   same task as the click that caused the render, which is what the phone browsers require. */
var pendingWrittenFocus = null;

function requestWrittenAutofocus(inp) { pendingWrittenFocus = inp; }

function flushWrittenAutofocus() {
  var inp = pendingWrittenFocus;
  pendingWrittenFocus = null;
  return focusWrittenAnswerField(inp);
}

/* Ghost-Letter scaffold for Learn Mode Written (§5.3). Level 1 shows word-length
   underscores (`_ _   _ _ _ _ _ _ _ .`); Level 2 reveals the first letter of each word
   (`S _   o _   m _ _ _ _ _ _ _ _ _ _ .`). Assessments stay un-scaffolded. */
function buildWrittenGhostScaffold(targetStr, level) {
  var words = String(targetStr || '').trim().split(/\s+/).filter(Boolean);
  return words.map(function (w) {
    var chars = Array.from(w);
    return chars.map(function (ch, idx) {
      if (/[.,!?:;«»"“”'’()—–\-_\u0964\u0965]/.test(ch)) return ch;
      if (level >= 2 && idx === 0) return ch;
      return '_';
    }).join(' ');
  }).join('   ');
}

function renderWrittenZone(card, p) {
  var zone = el('div', 'written-zone');
  var labelRow = el('div', 'written-label');
  var hasRoman = !!promptRomanWords(p);
  labelRow.appendChild(el('span')).innerHTML = ICONS.svg('written') + ' ' + uiT('wt_typeIn', { lang: langName() }) + (hasRoman ? ' (' + uiT('wt_romanised') + ')' : '');

  var answered = (P.s === 1);
  var lastEval = activeTest
    ? (activeTest._lastEval ? activeTest._lastEval : null)
    : ((typeof writtenLearnState !== 'undefined' && writtenLearnState.lastEval) ? writtenLearnState.lastEval : null);
  var userVal = activeTest
    ? (activeTest._lastTyped ? activeTest._lastTyped : (lastEval ? lastEval.userTyped : ''))
    : ((typeof writtenLearnState !== 'undefined' && writtenLearnState.lastTyped) ? writtenLearnState.lastTyped : (lastEval ? lastEval.userTyped : ''));

  // Soft accents ribbon (only before answering). Characters a learner cannot reach
  // on their own keyboard — Nepali is typed in its Romanised tier, so it needs none.
  if (!answered) {
    var charList = ACCENT_KEYS[targetLang()] || [];
    if (charList.length) {
    var ribbon = el('div', 'accents-ribbon');

    charList.forEach(function (ch) {
      var btn = el('button', 'accent-key', ch);
      btn.type = 'button';
      btn.onclick = function (e) {
        e.preventDefault();
        var input = $('writtenAnswerInput');
        if (!input) return;
        keySfx();
        /* `||` treated a caret at position 0 as "no selection" and appended at the end. */
        var start = (typeof input.selectionStart === 'number') ? input.selectionStart : input.value.length;
        var end = (typeof input.selectionEnd === 'number') ? input.selectionEnd : start;
        input.value = input.value.substring(0, start) + ch + input.value.substring(end);
        input.focus();
        input.setSelectionRange(start + 1, start + 1);
      };
      ribbon.appendChild(btn);
    });
    labelRow.appendChild(ribbon);
    }
  }
  zone.appendChild(labelRow);

  // Ghost-Letter Scaffold banner in Learn Mode when requested (§5.3)
  var hintLv = (!activeTest && !answered && typeof writtenLearnState !== 'undefined') ? (writtenLearnState.hintLevel || 0) : 0;
  if (hintLv > 0) {
    var ghostBox = el('div', 'written-ghost-hint');
    var ghostTarget = writtenTarget(p);
    var ghostStr = buildWrittenGhostScaffold(ghostTarget, hintLv);
    ghostBox.appendChild(el('span', 'written-ghost-label', hintLv === 1 ? uiT('wt_wordLengths') : uiT('wt_firstLetters')));
    ghostBox.appendChild(el('code', 'written-ghost-code', ghostStr));
    if (hasRoman) {
      ghostBox.appendChild(el('span', 'translit written-ghost-native', p.ans));
    }
    zone.appendChild(ghostBox);
  }

  var inputWrap = el('div', 'written-input-wrap');
  var inp = el('input', 'written-input');
  inp.id = 'writtenAnswerInput';
  inp.type = 'text';
  inp.placeholder = uiT('as_TypeYourAnswerHere');
  inp.autocomplete = 'off';
  inp.autocorrect = 'off';
  inp.autocapitalize = 'none';
  inp.spellcheck = false;
  inp.addEventListener('input', function () {
    keySfx();
    if (!activeTest && typeof writtenLearnState !== 'undefined') {
      writtenLearnState.lastTyped = inp.value;
    }
  });
  if (!answered && !activeTest && typeof writtenLearnState !== 'undefined' && writtenLearnState.lastTyped) {
    inp.value = writtenLearnState.lastTyped;
  }

  if (answered) {
    inp.value = userVal || writtenTarget(p);
    inp.readOnly = true;
    if (lastEval) {
      inp.classList.add(lastEval.isMatch ? 'correct' : 'incorrect');
    }
  }

  inputWrap.appendChild(inp);
  zone.appendChild(inputWrap);

  // Feedback banner with typo diff if answered
  if (answered && lastEval) {
    var fb = el('div', 'written-feedback ' + (lastEval.isMatch ? 'correct' : 'incorrect'));
    if (lastEval.isMatch) {
      var okSpan = el('span', null);
      okSpan.innerHTML = ICONS.svg('sparkle') + ' ';
      var okStrong = el('strong', null, uiT('as_Correct'));
      okSpan.appendChild(okStrong);
      okSpan.appendChild(document.createTextNode(' ' + uiT('wt_perfect')));
      fb.appendChild(okSpan);
    } else {
      var failTitle = el('div', null, null);
      failTitle.innerHTML = ICONS.svg('close') + ' ';
      failTitle.appendChild(el('strong', null, uiT('as_NotQuite')));
      failTitle.appendChild(document.createTextNode(uiT('wt_compare')));
      fb.appendChild(failTitle);
      fb.appendChild(renderTypoDiff(userVal, writtenTarget(p)));
    }
    zone.appendChild(fb);
  }

  // Check Answer control button (only before answering)
  if (!answered) {
    var ctrl = el('div', 'written-controls');
    var checkBtn = el('button', 'block-btn block-btn-primary', uiT('as_CheckAnswer'));
    checkBtn.id = 'writtenCheckBtn';

    checkBtn.onclick = function () {
      var val = inp.value.trim();
      if (!val) {
        Sfx.play('ui_tap_disabled');
        toast(uiT('as_PleaseTypeYourAnswer'));
        inp.focus();
        return;
      }

      var evalRes = evaluatePromptMatch(val, p);
      P.s = 1;
      if (typeof Stats !== 'undefined' && Stats.modality) Stats.modality('written');
      if (activeTest) {
        activeTest._lastTyped = val;
        activeTest._lastEval = { isMatch: evalRes.isMatch, userTyped: val };
      } else {
        if (typeof writtenLearnState !== 'undefined') {
          writtenLearnState.lastTyped = val;
          writtenLearnState.lastEval = { isMatch: evalRes.isMatch, userTyped: val };
        }
        noteLessonReach();
        save();
      }

      try {
        if (evalRes.isMatch && typeof Sound !== 'undefined' && Sound.correct) Sound.correct();
        else if (typeof Sound !== 'undefined' && Sound.error) Sound.error();
      } catch (e) {}

      TTS.speak(p.ans, targetLang());
      renderPlayer();
    };

    inp.onkeydown = function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        checkBtn.click();
      }
    };

    ctrl.appendChild(checkBtn);

    // Learn Mode only: Ghost-Letter Hint & Reveal buttons (§5.3)
    if (!activeTest && typeof writtenLearnState !== 'undefined') {
      var hintBtn = el('button', 'block-btn written-hint-btn');
      hintBtn.type = 'button';
      var curHint = writtenLearnState.hintLevel || 0;
      hintBtn.innerHTML = ICONS.svg('bulb') + ' ' + (curHint === 0 ? uiT('wt_ghostHint') : (curHint === 1 ? uiT('wt_firstLettersBtn') : uiT('wt_hintShown')));
      hintBtn.title = uiT('as_RevealWordLengthUnderscores');
      if (curHint >= 2) hintBtn.disabled = true;
      hintBtn.onclick = function () {
        if (writtenLearnState.hintLevel >= 2) return;
        writtenLearnState.hintTyped = inp.value;
        writtenLearnState.lastTyped = inp.value;
        writtenLearnState.hintLevel = (writtenLearnState.hintLevel || 0) + 1;
        Sfx.play('ui_tap_secondary');
        renderPlayer();
      };
      ctrl.appendChild(hintBtn);

      var revBtn = el('button', 'block-btn');
      revBtn.type = 'button';
      revBtn.innerHTML = ICONS.svg('eye') + ' ' + uiT('as_Reveal');
      revBtn.onclick = function () {
        revealAnswer();
      };
      ctrl.appendChild(revBtn);
    }

    zone.appendChild(ctrl);
  } else {
    // When answered: pressing Enter in the readonly input advances to next prompt
    inp.onkeydown = function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (activeTest) {
          var nextBtn = $('nextTestBtn');
          if (nextBtn) nextBtn.click();
        } else {
          var dNow = day();
          var prNow = getActivePrompts(dNow);
          advancePrompt(P.i === prNow.length - 1, prNow.length);
        }
      }
    };
  }

  card.appendChild(zone);

  /* Fresh prompt: ask for the field to be focused once the card is attached (see
     requestWrittenAutofocus). Answered prompt: the advance button does not exist yet either,
     and no keyboard is involved, so its focus stays deferred. */
  if (!answered) {
    requestWrittenAutofocus(inp);
  } else {
    setTimeout(function () {
      var nextBtn = $('nextTestBtn');
      if (nextBtn) nextBtn.focus();
    }, 60);
  }
}

/* ---------- Spoken Test Mode Renderer ---------- */
function renderSpokenTestZone(card, p) {
  var zone = el('div', 'spoken-timer-zone');
  var cue = el('div', 'spoken-prompt-cue', uiT('sk_cue', { lang: langName() }));
  cue.id = 'spokenCueText';
  zone.appendChild(cue);

  var ringWrap = el('div', 'timer-ring-wrap');
  var totalSec = 7;
  var remainSec = totalSec;

  var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'timer-svg');
  svg.setAttribute('viewBox', '0 0 100 100');

  var circleBg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circleBg.setAttribute('class', 'timer-svg-bg');
  circleBg.setAttribute('cx', '50'); circleBg.setAttribute('cy', '50'); circleBg.setAttribute('r', '42');
  svg.appendChild(circleBg);

  var circleProgress = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  circleProgress.setAttribute('class', 'timer-svg-progress');
  circleProgress.setAttribute('cx', '50'); circleProgress.setAttribute('cy', '50'); circleProgress.setAttribute('r', '42');
  var circumference = 2 * Math.PI * 42;
  circleProgress.style.strokeDasharray = circumference;
  circleProgress.style.strokeDashoffset = 0;
  svg.appendChild(circleProgress);

  ringWrap.appendChild(svg);
  var countDisp = el('div', 'timer-count-display', '7s');
  ringWrap.appendChild(countDisp);
  zone.appendChild(ringWrap);

  // Live voice feedback area
  var voiceFeedback = el('div', 'spoken-voice-feedback');
  voiceFeedback.id = 'spokenVoiceFeedback';
  voiceFeedback.style.display = 'none';

  // Action controls row (Mic button + Show Answer button)
  var actsRow = el('div', 'spoken-actions-row');

  // Mic recognition button (if Web Speech API supported)
  if (typeof SpeechRec !== 'undefined' && SpeechRec.isSupported()) {
    var micBtn = el('button', 'spoken-mic-btn');
    micBtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('as_SpeakMic');
    micBtn.id = 'spokenMicBtn';
    micBtn.type = 'button';
    micBtn.title = uiT('as_SpeakIntoYourMicrophone');

    micBtn.onclick = function () {
      if (typeof SpeechRec !== 'undefined' && SpeechRec.isListening()) {
        SpeechRec.stop();
        micBtn.classList.remove('listening');
        micBtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('as_SpeakMic');
        return;
      }

      micBtn.classList.add('listening');
      micBtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('as_Listening');
      voiceFeedback.style.display = 'block';
      voiceFeedback.className = 'spoken-voice-feedback';
      voiceFeedback.textContent = uiT('as_ListeningSpeakYourSentence');

      SpeechRec.start(p.ans, targetLang(), function (spoken) {
        if (activeTest) activeTest._lastSpoken = spoken;

        var isMatch = spokenMatchesAnswer(spoken, p.ans);
        /* Same contraction tolerance as the Learn-mode microphone check. */
        if (!isMatch && promptAllowsContractionTolerance(p)) {
          isMatch = englishContractionEquivalent(spoken, p.ans);
        }
        if (!isMatch && p.trans) {
          var normSpoken = romanNorm(spoken);
          var normTrans = romanNorm(p.trans);
          isMatch = (normSpoken === normTrans || normSpoken.indexOf(normTrans) !== -1);
        }

        if (isMatch) {
          SpeechRec.stop();
          micBtn.classList.remove('listening');
          micBtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('as_SpeakMic');
          voiceFeedback.className = 'spoken-voice-feedback match';
          voiceFeedback.textContent = uiT('sk_heardMatch', { text: spoken });
          voiceFeedback.insertAdjacentHTML('afterbegin', ICONS.svg('check') + ' ');
          try {
            if (typeof Sound !== 'undefined' && Sound.correct) Sound.correct();
          } catch (e) {}
        } else {
          voiceFeedback.className = 'spoken-voice-feedback has-transcript-align';
          /* Token alignment, labelled in words (match / different / missing / extra), phrased
             as what the recognizer heard. It is not a pronunciation diagnosis. */
          if (typeof renderTranscriptAlignment === 'function' && typeof promptTranslit === 'function') {
            renderTranscriptAlignment(voiceFeedback, spoken, p.ans, promptTranslit(p));
          } else {
            voiceFeedback.textContent = uiT('sk_heard', { text: spoken });
          }
        }
      }, function () {
        micBtn.classList.remove('listening');
        micBtn.innerHTML = ICONS.svg('spoken') + ' ' + uiT('as_SpeakMic');
        if (!activeTest || !activeTest._lastSpoken) {
          voiceFeedback.className = 'spoken-voice-feedback';
          voiceFeedback.textContent = uiT('as_NoSpeechHeardTap');
        }
      });
    };
    actsRow.appendChild(micBtn);
  }

  var actionBtn = el('button', 'block-btn block-btn-primary', uiT('showAnswer'));
  actionBtn.id = 'spokenRevealBtn';

  if (P.s === 0) {
    if (spokenTestTimer) clearInterval(spokenTestTimer);
    var lastTickSec = null;
    spokenTestTimer = setInterval(function () {
      remainSec -= 0.1;
      if (remainSec <= 0) {
        clearInterval(spokenTestTimer);
        spokenTestTimer = null;
        countDisp.textContent = '0s';
        circleProgress.style.strokeDashoffset = circumference;
        circleProgress.style.stroke = '#f59e0b';
        cue.innerHTML = ICONS.svg('speed') + ' ' + uiT('as_TimeIsUpTap');
        cue.style.color = 'var(--text)';
        try { Sfx.play('test_time_up'); } catch (e) {}
        // DO NOT auto-advance or auto-reveal! Keep 'Show Answer' visible for user to click!
      } else {
        var secNow = Math.ceil(remainSec);
        countDisp.textContent = secNow + 's';
        if (secNow <= 3 && lastTickSec !== secNow) {
          lastTickSec = secNow;
          try { Sfx.play('test_tick', { urgent: true }); } catch (e) { }
        }
        var offset = circumference * (1 - (remainSec / totalSec));
        circleProgress.style.strokeDashoffset = offset;
      }
    }, 100);

    actionBtn.onclick = function () {
      if (spokenTestTimer) { clearInterval(spokenTestTimer); spokenTestTimer = null; }
      if (typeof SpeechRec !== 'undefined') SpeechRec.stop();
      try {
        if (typeof Sound !== 'undefined' && Sound.click) Sound.click();
      } catch (e) {}
      revealSpokenTestAnswer(card, p);
    };
  }

  actsRow.appendChild(actionBtn);
  zone.appendChild(voiceFeedback);
  zone.appendChild(actsRow);
  card.appendChild(zone);
}

function revealSpokenTestAnswer(card, p) {
  if (spokenTestTimer) { clearInterval(spokenTestTimer); spokenTestTimer = null; }
  if (typeof SpeechRec !== 'undefined') SpeechRec.stop();
  P.s = 1;
  TTS.speak(p.ans, targetLang());
  renderPlayer();
}
