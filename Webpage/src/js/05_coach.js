      /* ---------- Diff Highlighter (One-Change-at-a-Time) ---------- */
      function renderDiffedAnswer(curAns, prevAns) {
        if (!prevAns) return document.createTextNode(curAns);
        var curWords = curAns.split(/(\s+|[,.!?]+)/);
        var prevNorm = prevAns.toLowerCase().replace(/[,.!?]/g, '').split(/\s+/);
        var span = document.createElement('span');

        for (var i = 0; i < curWords.length; i++) {
          var w = curWords[i];
          var cleanW = w.toLowerCase().replace(/[,.!?]/g, '').trim();
          if (!cleanW || prevNorm.indexOf(cleanW) !== -1) {
            span.appendChild(document.createTextNode(w));
          } else {
            var mark = document.createElement('mark');
            mark.className = 'diff-chip';
            mark.title = 'New piece in this sentence';
            mark.textContent = w;
            span.appendChild(mark);
          }
        }
        return span;
      }

      /* ---------- Teacher Insight / Pitfall Coach ---------- */
      var spokenCoachSpokenKeys = {}; // track spoken milestone tips per lesson session

      var coachVocabulary = new WeakMap();

      function coachWordForms(text) {
        return text.normalize('NFC').toLowerCase().match(/\p{L}[\p{L}\p{M}]*/gu) || [];
      }

      function coachExamplesAreReady(insight, prompt) {
        if (!insight.parts) return true;
        var currentCourse = course();
        var vocabulary = coachVocabulary.get(currentCourse);
        if (!vocabulary) {
          vocabulary = { first: new Map(), position: new WeakMap() };
          var position = 0;
          for (var lv of currentCourse.levels) {
            for (var lesson of lv.days) {
              for (var drill of lesson.prompts) {
                vocabulary.position.set(drill, position);
                for (var form of coachWordForms(drill.ans)) {
                  if (!vocabulary.first.has(form)) vocabulary.first.set(form, position);
                }
                position++;
              }
            }
          }
          coachVocabulary.set(currentCourse, vocabulary);
        }
        var cursor = vocabulary.position.get(prompt);
        if (cursor === undefined) return true; // synthetic review and assessment prompts
        var srcL = sourceLang();
        var tgtL = targetLang();
        return expandVoiceSegments(insight.parts, srcL).every(function (segment) {
          if (segment.lang !== tgtL || /^(?:\p{L}[-–]){2,}\p{L}[.!?]?$/u.test(segment.text.trim())) return true;
          var words = coachWordForms(segment.text);
          if (words.length < 3) return true; // allow labelled forms and short contrasts
          var fresh = new Set(words.filter(function (word) {
            return (vocabulary.first.get(word) ?? Infinity) > cursor;
          }));
          return fresh.size <= 1;
        });
      }

      /* Teacher Insights are split the way the curriculum is (any-to-any architecture):
         - the TRIGGER (which pattern this answer shows) depends only on the target language, so
           the branches below are chosen by target: a course into Estonian, from any learner
           language, runs the Estonian triggers. Courses into English keep their own per-source
           branches (`fi-en`, …), whose triggers and text are already written for that pair.
         - the EXPLANATION is written for one learner language, so a course's overlay may supply
           it as data (`coach.json` beside its `course.json`, compiled into `course().coach`):
           `insights[key]` replaces the code's text for that key, `fallback` replaces the
           generic tip. A pair taught from neither side in English (Azerbaijani → Estonian) never
           falls back to the code's English text: a key without an overlay explanation is silent,
           and verify_insights.py reports it as missing coverage. */
      function coachDispatchKey() {
        var tl = targetLang();
        return (tl && tl !== 'en') ? tl : state.lang;
      }

      function coachIsCrossPair() {
        return sourceLang() !== 'en' && targetLang() !== 'en';
      }

      function coachOverlay() {
        var meta = courseMeta();
        return (meta && meta.coach) || null;
      }

      function getSpecificGrammarInsight(ans, en, prevAns, prevEn, promptId) {
        var raw = coachTriggerInsight(ans, en, prevAns, prevEn, promptId);
        if (!raw) return null;
        var overlay = coachOverlay();
        var local = overlay && overlay.insights && overlay.insights[raw.key];
        if (local) {
          var merged = { key: raw.key };
          Object.keys(local).forEach(function (k) { merged[k] = local[k]; });
          return merged;
        }
        return coachIsCrossPair() ? null : raw;
      }

      function coachTriggerInsight(ans, en, prevAns, prevEn, promptId) {
        var a = (ans || '').toLowerCase();
        var e = (en || '').toLowerCase();
        var coachKey = coachDispatchKey();
        var routes = (courseMeta() || {}).routes;
        if (routes && Object.prototype.hasOwnProperty.call(routes, promptId)) {
          return {key: routes[promptId]};
        }
        if (state.lang === 'ne-fi' || state.lang === 'fi-az') {
// Extra target-language matches for the private stages. Inserted before shared rules.
// Keep the original spelling for Azerbaijani dotted I and dotless ı.
if (coachKey === 'fi') {
  if (/täytyy odottaa|ei tarvitse (odottaa|tehdä)|et saa (pysäköidä|odottaa)|saa(t|mme|vat)? lähteä/u.test(a)) return {key: 'fi_permissions'};
  if (/, (tietääkö|tietävätkö|tuleeko|tulemmeko)/u.test(a)) return {key: 'fi_indirect'};
  if (/^toivo(n|mme), että|^he toivovat, että/u.test(a)) return {key: 'fi_hope'};
  if (/(luin|luimme|luki|lukivat) kirja[an]|kirjoiti\S* kirje|kirjoitti\S* kirje|etsi\S* avainta|löysi\S* avaimen|söi\S*, kun soitin/u.test(a)) return {key: 'fi_past_aspect'};
  if (/pysty\S* (tulemaan|ymmärtämään)|halusi\S* jäädä|aioi\S* (tulla|soittaa)/u.test(a)) return {key: 'fi_capacity'};
  if (/tarkoiti|tarkoitti|kuullut, mitä|kuulleet, mitä/u.test(a)) return {key: 'fi_clarify'};
  if (/^voisi(tte|vat)?ko/u.test(a)) return {key: 'fi_polite_request'};
  if (/\bolisi(n|mme|vat)? (tehnyt|tehneet|tulleet|tullut|soittanut|soittaneet)/u.test(a)) return {key: 'fi_past_if'};
  if (/\b(olin|oli|olimme|olivat|ollut|olleet) (jo |vielä )?(lähtenyt|lähteneet|nähnyt|nähneet|kertonut|kertoneet|syönyt|syöneet|saapuneet|saapunut)/u.test(a)) return {key: 'fi_earlier'};
  if (/\b(olen|on|olemme|ovat|ole|oletko|onko hän|ovatko he) (puhunut|puhuneet|ostanut|ostaneet|lähtenyt|lähteneet|nähnyt|nähneet|tehnyt|tehneet|ollut|olleet)/u.test(a)) return {key: 'fi_perfect'};
  if (/nukuin hyvin|tunnen oloni energiseksi/u.test(a)) return {key: 'fi_rest'};
  if (/^sano (hänelle|heille), että|pyysi.*(soittamaan|odottamaan)/u.test(a)) return {key: 'fi_request_report'};
  if (/, että |, ettei |, mitä sano/u.test(a)) return {key: 'fi_subclause'};
  if (/^ymmärrä(n|mme)\.$|^hän ymmärtää/u.test(a)) return {key: 'fi_person_ending'};
  if (/\b(kotona|kotoa|kotiin)\b/u.test(a)) return {key: 'fi_home_cases'};
  if (/^(halua\S*|hän haluaa|he haluavat|tiedän) (sen|kirjan)\.| (halua|tiedä) (sitä|kirjaa)\./u.test(a)) return {key: 'fi_object_choice'};
  if (/^hän ei (ole|puhu|tule|halua|voi|ymmärrä)/u.test(a)) return {key: 'fi_negative_verb_conjugation'};
  if (/^(missä |mikä tämä|milloin sinä)/u.test(a)) return {key: 'fi_wh_questions'};
  if (/^\S+ (puhu\S*|tule\S*|\S+ täällä)\.$|^(halua\S+|voin|voimme|hän voi|hän haluaa|he haluavat) tulla\.$/u.test(a)) return {key: 'fi_present_forms'};
  if (/lauseen|^rakentaa$|^kyllä, se on selvä/u.test(a)) return {key: 'fi_clause_practice'};
  if (/ vaille | yli (viisi|kuusi|kahdeksan)|^puoli (kuusi|kahdeksan)/u.test(a)) return {key: 'fi_clock_minutes'};
  if (/sataa|tuhat|^sata$|satakym|satakaksi/u.test(a)) return {key: 'fi_hundreds_thousands'};
  if (/kymmentä/u.test(a)) return {key: 'fi_tens_kymmenta'};
  if (/toista/u.test(a)) return {key: 'fi_teens_toista'};
  if (/viisi/u.test(a)) return {key: 'fi_five'};
  if (/ensimmäi|kolmas|kolmanne|neljäs|viides/u.test(a)) return {key: 'fi_ordinals'};
  if (/^(talossa|kylässä)$/u.test(a)) return {key: 'fi_vowel_harmony_seesaw'};
  if (/^(tuli|tuuli)$/u.test(a)) return {key: 'fi_beat_long_vowel'};
  if (/^(kisa|kissa)$/u.test(a)) return {key: 'fi_geminate_trampoline'};
  if (/kello kymmenen/u.test(a)) return {key: 'fi_clock'};
  if (/^(yö|työ|kyllä|kylmä)$/u.test(a)) return {key: 'fi_whistle_y'};
  if (/täytyi/u.test(a)) return {key: 'fi_obligation'};
  if (/työskentelimme|odotin|odotimme/u.test(a)) return {key: 'fi_past_person'};
  if (/ettei/u.test(a)) return {key: 'fi_report'};
  if (/olleet|ollut/u.test(a)) return {key: 'fi_past_be'};
  if (/^(?:tekisi|haluaisi|voisi|tulisi)/u.test(a)) return {key: 'fi_conditional_isi'};
  if (/ostanut|ostaneet|ymmärtänyt|ymmärtäneet|nähnyt|nähneet/u.test(a)) return {key: 'fi_past_negative'};
  if (/juuri[ .]/u.test(a) && !a.includes('juuri nyt')) return {key: 'fi_recent'};
  if (/työskennellä|opiskella/u.test(a)) return {key: 'fi_begin'};
  if (/\bkaksi /u.test(a)) return {key: 'fi_numbers_partitive'};
  if (/myöhemmin|huomenna/u.test(a)) return {key: 'fi_plan'};
  if (/^ymmärrä(n|t|mme|tte)$/u.test(a)) return {key: 'fi_person_ending'};
  if (/^äl(ä|kää) /u.test(a)) return {key: 'fi_command'};
  if (/^(odotetaan|mennään|aloitetaan|tehdään|ei odoteta|ei osteta)/u.test(a)) return {key: 'fi_suggest'};
  if (/^(?:odotan |odotamme |hän odottaa |he odottavat )/u.test(a)) return {key: 'fi_wait'};
  if (/ (?:siitä|puhumisesta|odottamisesta|asumisesta)[.?]$/u.test(a) && /pid|pitä/u.test(a)) {
    return {key: 'fi_preference'};
  }
  if (/työskent|luen nyt|lukee nyt|luemme nyt|lukevat nyt/u.test(a)) return {key: 'fi_present_context'};
  if (/\b(?:kiireisiä|valmiita|väsyneitä)(?=$|[ .?!])/u.test(a)) return {key: 'fi_plural_state'};
  if (/\bpussissa\b/.test(a)) return {key: 'fi_inessive_ssa'};
  if (/\bpussista\b/.test(a)) return {key: 'fi_elative_sta'};
  if (/^(?:minne|mistä) /u.test(a)) return {key: 'fi_direction'};
  if (/^ilman /u.test(a)) return {key: 'fi_without'};
  if (/^jos /u.test(a)) return {key: 'fi_condition_clause'};
}
if (coachKey === 'az') {
  if (/^baxmayaraq ki/u.test(a)) return {key: 'az_concession'};
  if (/^üçün$|m[əa][kq] üçün /u.test(a)) return {key: 'az_purpose'};
  if (/^çünki$|, çünki /u.test(a)) return {key: 'az_reason'};
  if (/^ki$| ki, /u.test(a)) return {key: 'az_that'};
  if (/(yağıb|olmuşam|olmamışam|oxumusan|oxumamışam|gedib|gəlməyib|unutmuşam|baxmışıq|verməmişik|eşitmisiniz|alıblar|tapmayıblar|qoyub|öyrənib|bağlanıb|soyuyub|gəlib|açıb|edib|bitiriblər|keçib)[.?!]$/u.test(a)) return {key: 'az_evidential'};
  if (/(çörək aldı|çörək almadı|baxdınız|baxmadılar|içdim|yazdı|cavab vermədi|çatdıq|gözlədilər|yatdın|yatdım|öyrəndiniz|işə getdi|yağdı|zəng etdi|bitirdik|unutdum)[.?!]$/u.test(a)) return {key: 'az_past_event'};
  if (/gələrəm|gəlmərəm|görərsən|görmərsən|kömək edər|imtina etməz|görüşərik|unutmarıq|bəyənərsiniz|çatarlar|gözləməzlər|yağar|zəng edər|danışmaz|oyanar|verərsən|verərəm/u.test(a)) return {key: 'az_open_future'};
  if (/(getməli|gecikməməli|oxumalı|etməli|bitirməli|çıxmalı|atmalı)/u.test(a)) return {key: 'az_obligation'};
  if (/(düşə|saxlaya|çala|edə|tapa|aça|yaza) bil(ir|mir|ər|mədi)/u.test(a)) return {key: 'az_ability'};
  if (/istərdi|istəməzdi/u.test(a)) return {key: 'az_wish'};
  if (/saydı|səydi|olardı/u.test(a)) return {key: 'az_hypothesis'};
  if (/^əgər|^mümkünsə|^lazımsa|^lazım deyilsə|^vaxtı(m|n|nız) (ol|varsa)|^hava yaxşı olsa|^yağış yağsa|^cavabı bilsən|^problem yoxdursa|stəsəniz,|etmirsinizsə/u.test(a)) return {key: 'az_condition'};
  if (/^(mən|sən|o|biz|siz|onlar)$/u.test(a)) return {key: 'az_subjects'};
  if (/^onu mənə ver/u.test(a)) return {key: 'az_handover'};
  if (/^biz onlarda|^sən harada|^sən evdə|^mən evdə|^biz şəhərdə|^o, iş(də|dən|ə)|^o, bakı(da|dan|ya)/u.test(a)) return {key: 'az_local_cases'};
  if (/^(mən buradayam|sən buradasan|biz yorğunuq|siz haqlısınız)/u.test(a)) return {key: 'az_person'};
  if (/dəqiqə (işlə|qal)|yarısıdır/u.test(a)) return {key: 'az_clock_minutes'};
  if (/altmış|yetmiş|iyirmi|otuz|qırx|(?:^| )əlli(?= |$|[.,!?])|səksən|doxsan/u.test(a)) return {key: 'az_tens'};
  if (/manat|qəpik/u.test(a)) return {key: 'az_price'};
  if (/^(birinci|ikinci|üçüncü|dördüncü|beşinci|altıncı|yeddinci|səkkizinci|doqquzuncu|onuncu)/u.test(a)) return {key: 'az_order'};
  if (/^(iki kitab|beş alma|üç ev|dörd dost|altı fincan|neçə kitab)/u.test(a)) return {key: 'az_count'};
  if (/^(əl|el|qız|qış|iş|göz|gün|üç)$/u.test(a)) return {key: 'az_vowels'};
  if (/^(çay|çox|gecə|necə|jurnal|qaraj|balaca|şəhər)$/u.test(a)) return {key: 'az_consonants'};
  if (/^(sabahınız|axşamınız) xeyir/u.test(a)) return {key: 'az_rhythm'};
  if (/^(sağ olun|salam!)/u.test(a)) return {key: 'az_greeting'};
  if (/^(harada|evdə|işdə|bakıda|şəhərdə|məktəbdə|masada|otaqda|kitab harada)/u.test(a) && !a.includes('dan')) return {key: 'az_static'};
  if (/^(haraya|haradan|evə|evdən|işə|işdən|bakıya|bakıdan|şəhərə|şəhərdən|otağa|otaqdan)$/u.test(a)) return {key: 'az_motion'};
  if (/(getdi|getmədi|gəldi|gəlmədi|oxudu|oxumadı|gördü|görmədi|işlədi|işləmədi)/u.test(a)) return {key: 'az_simple_past'};
  if (/(acaq|əcək|acağ|əcəy)/u.test(a)) return {key: 'az_future'};
  if (/^(otaq|otağı|otaqda|uşaq|uşağı|çörək|çörəyi|çiçək|çiçəyi)$/u.test(a)) return {key: 'az_soften'};
  if (/lazım/u.test(a)) return {key: 'az_need'};
  if (/(olar|olmaz)([.?, ]|$)/u.test(a)) return {key: 'az_permission'};
  if (/(ma|mə|mayın|məyin)!$/u.test(a)) return {key: 'az_prohibit'};
  if (a.endsWith('!')) return {key: 'az_command'};
  const words = (ans || '').toLocaleLowerCase('az').split(/[^\p{L}]+/u);
  if (/(?:tapa|gələ|gedə|danışa|oxuya|edə|görə) bil(?:ir|mir)/u.test(a)) return {key: 'az_ability'};
  if (words.includes('başa')) return {key: 'az_understand'};
  if (words.includes('bakıda') || words.includes('harada')) return {key: 'az_city'};
  if (words.some(w => /^(?:gəlmir|getmir|bilmir|danışmır|işləmir|görmür|yaşamır|sevmir|yemir)/u.test(w))) {
    return {key: 'az_present_negative'};
  }
  if (words.some(w => /^(?:gəlir|gedir|işləyir|danışır|bilir|görür)/u.test(w))) return {key: 'az_action'};
  if (words.some(w => ['kitabı','çayı','maşını','şəhəri','qapını','masanı','kofeni','suyu','məktubu','evi'].includes(w))) {
    return {key: 'az_name_tag'};
  }
  if (words.includes('necəsən') || words.includes('necəsiniz')) return {key: 'az_address'};
  if (words.some(w => ['hazıram','hazırsan','hazırıq','hazırsınız','hazırdırlar','hazır'].includes(w))) {
    return {key: 'az_person'};
  }
  if (words.includes('burada') || words.includes('orada')) return {key: 'az_place'};
  if (words.some(w => ['kitablar','evlər','maşınlar','şəhərlər','dostlar','masalar','qapılar','otaqlar','sözlər'].includes(w))) {
    return {key: 'az_plural'};
  }
}

        }

        if (coachKey === 'fi') {
          // 1. Predicative Adjective shift: mahdollinen -> mahdollista, välttämätön -> välttämätöntä, tärkeä -> tärkeää (The Box Rule)
          if (a.indexOf('se on') !== -1 && (a.indexOf('mahdollista') !== -1 || a.indexOf('tärkeää') !== -1 || a.indexOf('välttämätöntä') !== -1 || a.indexOf('hyvää') !== -1 || a.indexOf('vaikeaa') !== -1 || a.indexOf('helppoa') !== -1)) {
            var isMahdollista = a.indexOf('mahdollista') !== -1;
            var isValttamaton = a.indexOf('välttämätöntä') !== -1;
            var isTarkea = a.indexOf('tärkeää') !== -1;

            var parts = [
              { text: 'Teacher Insight: Can you put it in a box?', lang: 'en' },
              { text: 'If you describe a physical thing you can touch or hold in your hands, like a book, use the basic word:', lang: 'en' },
              { text: 'Kirja on hyvä.', lang: 'fi' },
              { text: 'You can put a book in a box. But if you talk about an abstract idea or situation you cannot hold in your hands, Finnish adds -ta or -tä to the adjective.', lang: 'en' }
            ];

            if (isMahdollista) {
              parts.push({ text: 'Notice what just happened with your word: the basic dictionary word', lang: 'en' });
              parts.push({ text: 'mahdollinen', lang: 'fi' });
              parts.push({ text: 'became', lang: 'en' });
              parts.push({ text: 'Se on mahdollista.', lang: 'fi' });
              parts.push({ text: 'For example: It is possible for me:', lang: 'en' });
              parts.push({ text: 'Se on minulle mahdollista.', lang: 'fi' });
              parts.push({ text: 'And later, "necessary":', lang: 'en' });
              parts.push({ text: 'välttämätön', lang: 'fi' });
              parts.push({ text: 'will become', lang: 'en' });
              parts.push({ text: 'välttämätöntä.', lang: 'fi' });
            } else if (isValttamaton) {
              parts.push({ text: 'Because "necessary" is an abstract situation you cannot put in a physical box, the base word', lang: 'en' });
              parts.push({ text: 'välttämätön', lang: 'fi' });
              parts.push({ text: 'shifts to the partitive ending:', lang: 'en' });
              parts.push({ text: 'Se on välttämätöntä.', lang: 'fi' });
              parts.push({ text: 'For example: It is necessary for me:', lang: 'en' });
              parts.push({ text: 'Se on minulle välttämätöntä.', lang: 'fi' });
              parts.push({ text: 'Just like "possible":', lang: 'en' });
              parts.push({ text: 'mahdollinen', lang: 'fi' });
              parts.push({ text: 'became', lang: 'en' });
              parts.push({ text: 'Se on mahdollista.', lang: 'fi' });
            } else if (isTarkea) {
              parts.push({ text: 'Because "important" is an abstract idea, the basic word', lang: 'en' });
              parts.push({ text: 'tärkeä', lang: 'fi' });
              parts.push({ text: 'takes the double-ä ending:', lang: 'en' });
              parts.push({ text: 'Se on tärkeää.', lang: 'fi' });
              parts.push({ text: 'For example: It is important for me:', lang: 'en' });
              parts.push({ text: 'Se on minulle tärkeää.', lang: 'fi' });
            } else {
              parts.push({ text: 'For example: "possible":', lang: 'en' });
              parts.push({ text: 'mahdollinen', lang: 'fi' });
              parts.push({ text: 'becomes', lang: 'en' });
              parts.push({ text: 'Se on mahdollista.', lang: 'fi' });
            }

            return {
              key: 'fi_predicative_partitive',
              grammar: 'Predicative adjectives following "Se on" describing abstract concepts or unbounded states require the partitive case (-ta/-tä), whereas concrete countable nouns take the nominative.',
              child: 'The "Can You Put It In A Box?" Rule: If you describe a physical thing you can touch or hold in your hands (like a book or a car), use the basic word! But if you talk about an abstract idea, state, or situation you cannot hold in your hands (like "it is possible" or "it is necessary"), Finnish adds -ta or -tä: "mahdollinen" becomes "mahdollista", and "välttämätön" becomes "välttämätöntä".',
              text: 'Teacher Insight: Can you put it in a box? When talking about an idea or situation you cannot hold in your hands, Finnish adds a -ta or -tä ending: mahdollinen becomes mahdollista. For example: Se on mahdollista, and Se on minulle mahdollista.',
              examples: [
                { target: 'Kirja on hyvä.', pron: 'KEER-yah ohn HOO-vah', en: 'The book is good (concrete physical object you can hold in hands).' },
                { target: 'Auto on uusi.', pron: 'OW-toh ohn OO-see', en: 'The car is new (concrete item you can touch).' },
                { target: 'Se on mahdollista.', pron: 'Seh ohn MAHD-dohl-lees-tah', en: 'It is possible (abstract state -> mahdollista).' },
                { target: 'Se on välttämätöntä.', pron: 'Seh ohn VAHLT-tah-mah-tohn-tah', en: 'It is necessary (abstract state -> välttämätöntä).' }
              ],
              parts: parts
            };
          }

          // 2. Object Case Contrast: sen vs sitä (The Whole Pizza vs One Slice / Saying NO)
          if (a.match(/\b(tehdä sen|ostaa lipun|ostin lipun|luin kirjan|söin pizzan|syödä sen|join kahvin|join sen)\b/)) {
            return {
              key: 'fi_total_object_sen',
              grammar: 'A completed, telic action on a countable direct object takes the total accusative / genitive case (sen / -n), whereas ongoing or negated actions take the partitive (sitä / -a / -ä).',
              child: 'The Whole Pizza Rule: Think of an action like a whole pizza! When you finish the complete action from first bite to last crust, Finnish puts a finished mark (-n / sen) on the direct object. Compare both cases: "Söin pizzan" (I ate the whole pizza) vs "Syön pizzaa" (I am eating pizza / slice).',
              text: 'Teacher Insight: The Whole Pizza Rule. Compare both cases: Söin pizzan (I ate the whole pizza completely) versus Syön pizzaa (I am eating pizza / in progress). And Luin kirjan (I read the whole book) versus Luen kirjaa (I am reading a book).',
              examples: [
                { target: 'Söin pizzan.', pron: 'SOY-een PEET-sahn', en: 'I ate the whole pizza (finished complete action -> pizzan)!' },
                { target: 'Syön pizzaa.', pron: 'SEW-urn PEET-sah-ah', en: 'I am eating pizza (slice in progress -> pizzaa).' },
                { target: 'Luin kirjan.', pron: 'LOO-een KEER-yahn', en: 'I read the whole book (finished from cover to cover -> kirjan)!' },
                { target: 'Luen kirjaa.', pron: 'LOO-ehn KEER-yah-ah', en: 'I am reading a book (turning pages in progress -> kirjaa).' },
                { target: 'Voin tehdä sen.', pron: 'VOYN TEH-hdah sehn', en: 'I can do it completely (whole task done -> sen)!' },
                { target: 'En voi tehdä sitä.', pron: 'EHN voy TEH-hdah SEE-tah', en: 'I cannot do it (blocked / saying NO -> sitä)!' }
              ],
              parts: [
                { text: 'Teacher Insight: The Whole Pizza Rule.', lang: 'en' },
                { text: 'Think of the action like a whole pizza. When you finish the action completely from start to finish, Finnish puts an -n on it: `sen`. Compare both cases: I ate the whole pizza:', lang: 'en' },
                { text: 'Söin pizzan.', lang: 'fi' },
                { text: 'Versus eating a slice right now:', lang: 'en' },
                { text: 'Syön pizzaa.', lang: 'fi' },
                { text: 'I read the whole book from cover to cover:', lang: 'en' },
                { text: 'Luin kirjan.', lang: 'fi' },
                { text: 'Versus reading in progress:', lang: 'en' },
                { text: 'Luen kirjaa.', lang: 'fi' },
                { text: 'And: I can do it completely:', lang: 'en' },
                { text: 'Voin tehdä sen.', lang: 'fi' },
                { text: 'Versus I cannot do it:', lang: 'en' },
                { text: 'En voi tehdä sitä.', lang: 'fi' }
              ]
            };
          }
          if (a.match(/\b(ei voi|en voi|emme voi|eivät voi)\s+tehdä sitä\b|\b(en|et|ei|emme|ette|eivät)\s+halua sitä\b|\bluen kirjaa\b|\bsyön pizzaa\b|\ben syö pizzaa\b|\ben lue kirjaa\b|\bjuon kahvia\b/)) {
            return {
              key: 'fi_partitive_object_sita',
              grammar: 'An irresultative, ongoing, partial, or grammatically negated action obligatorily takes the partitive object (sitä / -a / -ä), contrasting with completed total objects (sen / -n).',
              child: 'The One Slice & Broken Pizza Rule: Whenever an action is in progress (eating slices or reading), or whenever you say NO (en, ei), you broke the pizza! Compare both cases: "Syön pizzaa" (eating slices) vs "Söin pizzan" (finished whole pizza); "En voi tehdä sitä" (cannot do it) vs "Voin tehdä sen" (can do it).',
              text: 'Teacher Insight: The One Slice and Broken Pizza Rule. Compare both cases: Syön pizzaa (I am eating pizza / in progress) versus Söin pizzan (I ate the whole pizza). And En voi tehdä sitä (I cannot do it) versus Voin tehdä sen (I can do it).',
              examples: [
                { target: 'Syön pizzaa.', pron: 'SEW-urn PEET-sah-ah', en: 'I am eating pizza (slices / in progress).' },
                { target: 'Söin pizzan.', pron: 'SOY-een PEET-sahn', en: 'I ate the whole pizza (finished complete action)!' },
                { target: 'Luen kirjaa.', pron: 'LOO-ehn KEER-yah-ah', en: 'I am reading a book (in progress / turning pages).' },
                { target: 'Luin kirjan.', pron: 'LOO-een KEER-yahn', en: 'I read the whole book (from cover to cover)!' },
                { target: 'En voi tehdä sitä.', pron: 'EHN voy TEH-hdah SEE-tah', en: 'I cannot do it (saying NO / blocked -> sitä).' },
                { target: 'Voin tehdä sen.', pron: 'VOYN TEH-hdah sehn', en: 'I can do it (can finish completely -> sen).' }
              ],
              parts: [
                { text: 'Teacher Insight: The One Slice and Broken Pizza Rule.', lang: 'en' },
                { text: 'If an action is ongoing, or if you say NO, you broke the pizza! Compare both cases: I am eating pizza right now:', lang: 'en' },
                { text: 'Syön pizzaa.', lang: 'fi' },
                { text: 'Versus: I ate the whole pizza:', lang: 'en' },
                { text: 'Söin pizzan.', lang: 'fi' },
                { text: 'I am reading a book:', lang: 'en' },
                { text: 'Luen kirjaa.', lang: 'fi' },
                { text: 'Versus: I read the whole book:', lang: 'en' },
                { text: 'Luin kirjan.', lang: 'fi' },
                { text: 'And when you say NO, the pizza is broken: I cannot do it:', lang: 'en' },
                { text: 'En voi tehdä sitä.', lang: 'fi' },
                { text: 'Versus: I can do it:', lang: 'en' },
                { text: 'Voin tehdä sen.', lang: 'fi' }
              ]
            };
          }

          // 3. Negated possession shift: Minulla on se -> Minulla ei ole sitä
          if (a.indexOf('ei ole sitä') !== -1 || (a.indexOf('ei ole') !== -1 && a.match(/\b(kirjaa|kahvia|aikaa|rahaa)\b/))) {
            return {
              key: 'fi_neg_possession_partitive',
              grammar: 'In existential/possessive clauses, affirmative subjects take nominative (se, kirja), while negated subjects obligatorily take the partitive (sitä, kirjaa, aikaa) to signal zero quantity or absence.',
              child: 'The Missing Item Rule: When you have it in your hands, use plain "se" or the basic word! But when you say you don\'t have it, zero exists in your hands, so it switches to "sitä" or "-a/-ä". Compare both cases: "Minulla on se" vs "Minulla ei ole sitä"; "Minulla on aikaa" vs "Minulla ei ole aikaa"; "Minulla on kirja" vs "Minulla ei ole kirjaa".',
              text: 'Teacher Insight: The Missing Item Rule. Compare both cases: Minulla on se (I have it) versus Minulla ei ole sitä (I do not have it). And Minulla on aikaa (I have time) versus Minulla ei ole aikaa (I do not have time). And Minulla on kirja (I have a book) versus Minulla ei ole kirjaa (I do not have a book).',
              examples: [
                { target: 'Minulla on se.', pron: 'MEE-nool-lah ohn seh', en: 'I have it (exists in hand -> se).' },
                { target: 'Minulla ei ole sitä.', pron: 'MEE-nool-lah ay OH-leh SEE-tah', en: 'I do not have it (zero exists in hand -> sitä).' },
                { target: 'Minulla on aikaa.', pron: 'MEE-nool-lah ohn EYE-kah-ah', en: 'I have time.' },
                { target: 'Minulla ei ole aikaa.', pron: 'MEE-nool-lah ay OH-leh EYE-kah-ah', en: 'I do not have time (zero time -> aikaa).' },
                { target: 'Minulla on kirja.', pron: 'MEE-nool-lah ohn KEER-yah', en: 'I have a book (plain base word kirja).' },
                { target: 'Minulla ei ole kirjaa.', pron: 'MEE-nool-lah ay OH-leh KEER-yah-ah', en: 'I do not have a book (missing item -> kirjaa).' }
              ],
              parts: [
                { text: 'Teacher Insight: The Missing Item Rule.', lang: 'en' },
                { text: 'When you have something, it exists in your hands, so you use the plain word `se`. But when you say you do not have it, zero exists in your hands, so it switches to the partitive or `sitä`.', lang: 'en' },
                { text: 'Compare both cases: I have it:', lang: 'en' },
                { text: 'Minulla on se.', lang: 'fi' },
                { text: 'Versus: I do not have it:', lang: 'en' },
                { text: 'Minulla ei ole sitä.', lang: 'fi' },
                { text: 'Now compare time: I have time:', lang: 'en' },
                { text: 'Minulla on aikaa.', lang: 'fi' },
                { text: 'Versus: I do not have time:', lang: 'en' },
                { text: 'Minulla ei ole aikaa.', lang: 'fi' },
                { text: 'And with a book: I have a book:', lang: 'en' },
                { text: 'Minulla on kirja.', lang: 'fi' },
                { text: 'Versus: I do not have a book:', lang: 'en' },
                { text: 'Minulla ei ole kirjaa.', lang: 'fi' }
              ]
            };
          }

          // 4. Directional -lle vs Possessive -lla (minulle vs minulla)
          if (a.match(/\b(minulle|sinulle|hänelle|meille|teille|heille)\b/) && !a.match(/\b(minulla|sinulla|hänellä|meillä|teillä|heillä)\b/)) {
            return {
              key: 'fi_allative_lle',
              grammar: 'The allative case (-lle) indicates movement towards, recipient, or beneficiary ("to/for someone"), contrasting with the adessive (-lla/-llä) indicating possession ("on/have").',
              child: 'The Gift Arrow Rule: Finnish sticks "-lle" on a person like an arrow flying towards them as a gift: "minulle" (for me). Compare with "-lla" (Lap Rule): "minulla on" (I have).',
              text: 'Teacher Insight: The Gift Arrow Rule. Compare both cases: minulle (for me / to me) versus minulla on (I have / on me is). And sinulle (for you) versus sinulla on (you have).',
              examples: [
                { target: 'minulle', pron: 'MEE-nool-leh', en: 'for me / to me (gift arrow towards me)' },
                { target: 'minulla on', pron: 'MEE-nool-lah ohn', en: 'I have (on me is / in my lap)' },
                { target: 'sinulle', pron: 'SEE-nool-leh', en: 'for you / to you (gift arrow towards you)' },
                { target: 'sinulla on', pron: 'SEE-nool-lah ohn', en: 'you have (on you is)' },
                { target: 'hänelle', pron: 'HAH-nehl-leh', en: 'for him / for her' },
                { target: 'hänellä on', pron: 'HAH-nehl-lah ohn', en: 'he/she has' },
                { target: 'Se on minulle mahdollista.', pron: 'Seh ohn MEE-nool-leh MAHD-dohl-lees-tah', en: 'It is possible for me.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Gift Arrow Rule.', lang: 'en' },
                { text: 'The ending -lle acts like an arrow flying towards someone as a gift, meaning to or for them. Compare both cases: for me:', lang: 'en' },
                { text: 'minulle,', lang: 'fi' },
                { text: 'versus on me is, or I have:', lang: 'en' },
                { text: 'minulla on.', lang: 'fi' },
                { text: 'For you:', lang: 'en' },
                { text: 'sinulle,', lang: 'fi' },
                { text: 'versus you have:', lang: 'en' },
                { text: 'sinulla on.', lang: 'fi' },
                { text: 'So: it is possible for me:', lang: 'en' },
                { text: 'Se on minulle mahdollista.', lang: 'fi' }
              ]
            };
          }
          if (a.match(/\b(minulla|sinulla|hänellä|meillä|teillä|heillä)\s+on\b/)) {
            return {
              key: 'fi_adessive_lla_possession',
              grammar: 'Finnish expresses possession using the adessive case (-lla/-llä) + 3rd person singular verb "on", contrasting with the allative (-lle) indicating direction.',
              child: 'The Lap Rule: Finnish has no verb "to have". You imagine the item resting on top of your lap: "Minulla on", literally "On me is". Compare with the gift arrow "-lle": "minulle" (for me).',
              text: 'Teacher Insight: The Lap Rule. Compare both cases: Minulla on (I have / on me is) versus minulle (for me / gift arrow). And Sinulla on (you have) versus sinulle (for you).',
              examples: [
                { target: 'Minulla on', pron: 'MEE-nool-lah ohn', en: 'I have (on me is / in my lap)' },
                { target: 'minulle', pron: 'MEE-nool-leh', en: 'for me / to me (gift arrow)' },
                { target: 'Sinulla on', pron: 'SEE-nool-lah ohn', en: 'You have (on you is)' },
                { target: 'sinulle', pron: 'SEE-nool-leh', en: 'for you / to you (gift arrow)' },
                { target: 'Hänellä on', pron: 'HAH-nehl-lah ohn', en: 'He/she has (on him/her is)' },
                { target: 'hänelle', pron: 'HAH-nehl-leh', en: 'for him / for her (gift arrow)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Lap Rule.', lang: 'en' },
                { text: 'Finnish has no verb to have. You imagine the item resting on top of your lap: on me is:', lang: 'en' },
                { text: 'minulla on.', lang: 'fi' },
                { text: 'Versus the gift arrow: for me:', lang: 'en' },
                { text: 'minulle.', lang: 'fi' },
                { text: 'You have:', lang: 'en' },
                { text: 'sinulla on,', lang: 'fi' },
                { text: 'versus for you:', lang: 'en' },
                { text: 'sinulle.', lang: 'fi' },
                { text: 'And he or she has:', lang: 'en' },
                { text: 'hänellä on,', lang: 'fi' },
                { text: 'versus for him or her:', lang: 'en' },
                { text: 'hänelle.', lang: 'fi' }
              ]
            };
          }

          // 4c. Verb Stem Stretch vs Connegative Magnet: tarvitsee vs tarvitse / haluaa vs halua
          if (a.match(/\b(tarvitsee|tarvitse|tarvitsen|tarvitset|tarvitsemme|tarvitsette|tarvitsevat)\b/)) {
            return {
              key: 'fi_verb_stem_stretch_tarvitsee',
              grammar: 'In Finnish present tense, the 3rd person singular affirmative (hän/se) lengthens (doubles) the stem\'s final short vowel (tarvitse- + e -> hän tarvitsee; halua- + a -> hän haluaa). In negative constructions, the auxiliary negative verb (en, et, ei, emme, ette, eivät) inflects for person while the lexical verb remains in its unlengthened bare connegative stem (et tarvitse, hän ei tarvitse).',
              child: 'The Rubber-Band Stretch vs. Magnet Rule: When talking about someone else ("hän" / he/she), Finnish loves to stretch the final vowel out like a rubber band: "tarvitse" stretches to "hän tarvitsee" (double -ee!) and "halua" stretches to "hän haluaa" (double -aa!). But the little negative word ("et", "en", "ei") is an energetic magnet that steals all endings and vowel-stretching away, snapping the verb back to its clean, plain single-vowel haircut: "et tarvitse", "hän ei tarvitse"!',
              text: 'Teacher Insight: Why "hän tarvitsee" has an extra -e compared to "et tarvitse". Compare both cases: Hän tarvitsee sitä nyt (He/she needs it now - stretched double -ee) versus Et tarvitse sitä nyt (You do not need it now - magnet snaps back to single -e) and Hän ei tarvitse sitä nyt (He/she does not need it now).',
              examples: [
                { target: 'Hän tarvitsee sitä nyt.', pron: 'hahn TAHR-veet-seh-eh SEE-tah newt', en: 'He/she needs it now (3rd person stretches the vowel -> double -ee)!' },
                { target: 'Et tarvitse sitä nyt.', pron: 'eht TAHR-veet-seh SEE-tah newt', en: 'You do not need it now (negative magnet snaps back to bare single -e)!' },
                { target: 'Hän ei tarvitse sitä nyt.', pron: 'hahn ay TAHR-veet-seh SEE-tah newt', en: 'He/she does not need it now (negative ei steals the stretch -> single -e)!' },
                { target: 'Tarvitsen sitä nyt.', pron: 'TAHR-veet-sehn SEE-tah newt', en: 'I need it now (I-ending: -n).' },
                { target: 'Hän haluaa sitä.', pron: 'hahn HAH-loo-ah-ah SEE-tah', en: 'He/she wants it (3rd person stretches the vowel -> double -aa)!' },
                { target: 'Et halua sitä nyt.', pron: 'eht HAH-loo-ah SEE-tah newt', en: 'You do not want it now (negative magnet snaps back to bare halua)!' }
              ],
              parts: [
                { text: 'Teacher Insight: The Rubber-Band Stretch versus the Magnet Rule.', lang: 'en' },
                { text: 'Why is there an extra -e in `hän tarvitsee` compared to `et tarvitse`? When talking about someone else, Finnish stretches the last vowel out like a rubber band: he or she needs it now:', lang: 'en' },
                { text: 'Hän tarvitsee sitä nyt.', lang: 'fi' },
                { text: 'Notice the double -ee. But the negative word is an energetic magnet that steals the endings and the stretch away: you do not need it now:', lang: 'en' },
                { text: 'Et tarvitse sitä nyt.', lang: 'fi' },
                { text: 'And he or she does not need it now:', lang: 'en' },
                { text: 'Hän ei tarvitse sitä nyt.', lang: 'fi' },
                { text: 'The verb snaps back to its plain single -e bare stem.', lang: 'en' }
              ]
            };
          }

          // 5. Living Negative Conjugation: en, et, ei, emme, ette, eivät
          if (a.match(/\b(en|et|emme|ette|eivät)\b/)) {
            return {
              key: 'fi_negative_verb_conjugation',
              grammar: 'Finnish negation is an auxiliary verb that inflects for person and number, while the lexical verb remains in the connegative root stem.',
              child: 'The Living Negative Verb: The word for "NO" is alive! It puts on the person\'s hat ("en" for I, "et" for you, "emme" for we), while the action verb takes a nap. Compare both cases: "Voin" (I can) vs "En voi" (I cannot); "Voit" (you can) vs "Et voi" (you cannot).',
              text: 'Teacher Insight: The Living Negative Verb. Compare both cases: Voin (I can) versus En voi (I cannot). And Voit (you can) versus Et voi (you cannot). And Voimme (we can) versus Emme voi (we cannot).',
              examples: [
                { target: 'Voin', pron: 'VOYN', en: 'I can (affirmative action)' },
                { target: 'En voi', pron: 'EHN voy', en: 'I cannot (I-hat on negative verb)' },
                { target: 'Voit', pron: 'VOYT', en: 'You can (affirmative action)' },
                { target: 'Et voi', pron: 'EHT voy', en: 'You cannot (you-hat on negative verb)' },
                { target: 'Hän voi', pron: 'hahn voy', en: 'He/she can' },
                { target: 'Hän ei voi', pron: 'hahn ay voy', en: 'He/she cannot' },
                { target: 'Voimme', pron: 'VOYM-meh', en: 'We can' },
                { target: 'Emme voi', pron: 'EHM-meh voy', en: 'We cannot (we-hat on negative verb)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Living Negative Verb.', lang: 'en' },
                { text: 'The Finnish word for not is alive and puts on the person\'s hat. Compare both cases: I can:', lang: 'en' },
                { text: 'Voin,', lang: 'fi' },
                { text: 'versus I cannot:', lang: 'en' },
                { text: 'En voi.', lang: 'fi' },
                { text: 'You can:', lang: 'en' },
                { text: 'Voit,', lang: 'fi' },
                { text: 'versus you cannot:', lang: 'en' },
                { text: 'Et voi.', lang: 'fi' },
                { text: 'We can:', lang: 'en' },
                { text: 'Voimme,', lang: 'fi' },
                { text: 'versus we cannot:', lang: 'en' },
                { text: 'Emme voi.', lang: 'fi' }
              ]
            };
          }

          // 6. Question Formation: -ko / -kö
          /* The enclitic is written ATTACHED to the fronted verb — "Onko se?", "Voitko?" — never
             with a hyphen; the hyphen belongs to the grammar book's notation. The old
             `/-ko\b|-kö\b/` therefore only matched answers that literally wrote "-ko", which is
             none of them, so this insight never fired and every question drill fell through to
             the generic stress tip. Match a word-final enclitic on a question (the answer to a
             yes/no prompt is the question itself and carries its "?"). */
          if (a.indexOf('?') !== -1 && /[a-zäöå](?:ko|kö)(?=[\s,.;:!?…»"”'’]|$)/.test(a)) {
            return {
              key: 'fi_question_ko_ko',
              grammar: 'Interrogative sentences are formed with the question enclitic particle -ko/-kö affixed to the initial fronted verb.',
              child: 'The Question Tag: To turn any statement into a yes/no question, jump the action verb to the front and attach "-ko" or "-kö". Compare both cases: "Se on." (It is.) vs "Onko se?" (Is it?); "Voit." (You can.) vs "Voitko?" (Can you?).',
              text: 'Teacher Insight: To ask a yes-or-no question, bring the verb to the very front and attach "-ko" or "-kö". Compare both cases: Se on (It is) versus Onko se? (Is it?). And Voit (You can) versus Voitko? (Can you?).',
              examples: [
                { target: 'Se on.', pron: 'Seh ohn', en: 'It is. (statement)' },
                { target: 'Onko se?', pron: 'OHN-koh seh', en: 'Is it? (verb jumps front with -ko)' },
                { target: 'Voit.', pron: 'VOYT', en: 'You can. (statement)' },
                { target: 'Voitko?', pron: 'VOYT-koh', en: 'Can you? (verb jumps front with -ko)' },
                { target: 'Haluat.', pron: 'HAH-loo-aht', en: 'You want. (statement)' },
                { target: 'Haluatko?', pron: 'HAH-loo-aht-koh', en: 'Do you want? (verb jumps front with -ko)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Question Tag.', lang: 'en' },
                { text: 'To ask a yes or no question, bring the action verb to the front and attach -ko or -kö. Compare both cases: It is:', lang: 'en' },
                { text: 'Se on,', lang: 'fi' },
                { text: 'versus: Is it?', lang: 'en' },
                { text: 'Onko se?', lang: 'fi' },
                { text: 'You can:', lang: 'en' },
                { text: 'Voit,', lang: 'fi' },
                { text: 'versus: Can you?', lang: 'en' },
                { text: 'Voitko?', lang: 'fi' },
                { text: 'You want:', lang: 'en' },
                { text: 'Haluat,', lang: 'fi' },
                { text: 'versus: Do you want?', lang: 'en' },
                { text: 'Haluatko?', lang: 'fi' }
              ]
            };
          }

          // 7. Conditional Mood: -isi- (would)
          if (a.indexOf('isi') !== -1) {
            return {
              key: 'fi_conditional_isi',
              grammar: 'The conditional mood is marked by the suffix -isi- immediately preceding the personal ending, contrasting with indicative present forms.',
              child: 'The Polite Wish Marker: Anytime you hear "-isi-", think of polite wishing or English "would". Compare both cases: "Haluan" (I want) vs "Haluaisin" (I would like); "Olen" (I am) vs "Olisin" (I would be).',
              text: 'Teacher Insight: Notice the "-isi-" marker for polite wishing or "would". Compare both cases: Haluan (I want) versus Haluaisin (I would like). And Olen (I am) versus Olisin (I would be).',
              examples: [
                { target: 'Haluan', pron: 'HAH-loo-ahn', en: 'I want (direct present)' },
                { target: 'Haluaisin', pron: 'HAH-loo-eye-seen', en: 'I would like (polite wish with -isi-)' },
                { target: 'Olen', pron: 'OH-lehn', en: 'I am (direct present)' },
                { target: 'Olisin', pron: 'OH-lee-seen', en: 'I would be (conditional with -isi-)' },
                { target: 'Voin', pron: 'VOYN', en: 'I can (direct present)' },
                { target: 'Voisin', pron: 'VOY-seen', en: 'I could / I would be able (with -isi-)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Polite Wish Marker.', lang: 'en' },
                { text: 'Whenever you hear -isi-, think of polite wishing or English would. Compare both cases: I want is:', lang: 'en' },
                { text: 'Haluan,', lang: 'fi' },
                { text: 'versus I would like:', lang: 'en' },
                { text: 'Haluaisin.', lang: 'fi' },
                { text: 'I am is:', lang: 'en' },
                { text: 'Olen,', lang: 'fi' },
                { text: 'versus I would be:', lang: 'en' },
                { text: 'Olisin.', lang: 'fi' },
                { text: 'I can is:', lang: 'en' },
                { text: 'Voin,', lang: 'fi' },
                { text: 'versus I could:', lang: 'en' },
                { text: 'Voisin.', lang: 'fi' }
              ]
            };
          }

          // 8. Location Cases: in (-ssa/-ssä) vs from (-sta/-stä)
          if (a.match(/([aä]ssa|[aä]ssä)\b/)) {
            return {
              key: 'fi_inessive_ssa',
              grammar: 'The inessive case (-ssa/-ssä) expresses interior location ("inside"), contrasting with the elative (-sta/-stä) expressing motion out of.',
              child: 'The In-The-Box Sticker: Instead of loose prepositions like "in", Finnish sticks "-ssa" right onto the item: "talossa" (in the house). Compare with exit sticker "-sta": "talosta" (out of the house).',
              text: 'Teacher Insight: Case stickers instead of prepositions. Compare both cases: talossa (in the house) versus talosta (out of the house). And Helsingissä (in Helsinki) versus Helsingistä (from Helsinki).',
              examples: [
                { target: 'talossa', pron: 'TAH-lohs-sah', en: 'in the house (inside: -ssa)' },
                { target: 'talosta', pron: 'TAH-lohs-tah', en: 'out of the house (exit: -sta)' },
                { target: 'pussissa', pron: 'POOS-sees-sah', en: 'in the bag (inside: -ssa)' },
                { target: 'pussista', pron: 'POOS-sees-tah', en: 'out of the bag (exit: -sta)' },
                { target: 'Helsingissä', pron: 'HEHL-seeng-gees-sah', en: 'in Helsinki (inside: -ssä)' },
                { target: 'Helsingistä', pron: 'HEHL-seeng-gees-tah', en: 'from Helsinki (origin: -stä)' }
              ],
              parts: [
                { text: 'Teacher Insight: Case stickers instead of prepositions.', lang: 'en' },
                { text: 'Finnish attaches case stickers directly to the end of the word. Compare both cases: in the house:', lang: 'en' },
                { text: 'talossa,', lang: 'fi' },
                { text: 'versus out of the house:', lang: 'en' },
                { text: 'talosta.', lang: 'fi' },
                { text: 'In the bag:', lang: 'en' },
                { text: 'pussissa,', lang: 'fi' },
                { text: 'versus out of the bag:', lang: 'en' },
                { text: 'pussista.', lang: 'fi' },
                { text: 'In Helsinki:', lang: 'en' },
                { text: 'Helsingissä,', lang: 'fi' },
                { text: 'versus from Helsinki:', lang: 'en' },
                { text: 'Helsingistä.', lang: 'fi' }
              ]
            };
          }
          if (a.match(/([aä]sta|[aä]stä)\b/)) {
            return {
              key: 'fi_elative_sta',
              grammar: 'The elative case (-sta/-stä) expresses motion out from within, contrasting with the inessive (-ssa/-ssä) interior location.',
              child: 'The Exit Sticker: "-sta" or "-stä" means stepping out or coming from inside something: "talosta" (out of the house). Compare with interior sticker "-ssa": "talossa" (in the house).',
              text: 'Teacher Insight: The Exit Case. Compare both cases: talosta (out of the house) versus talossa (in the house). And Suomesta (from Finland) versus Suomessa (in Finland).',
              examples: [
                { target: 'talosta', pron: 'TAH-lohs-tah', en: 'out of the house (exit / origin: -sta)' },
                { target: 'talossa', pron: 'TAH-lohs-sah', en: 'in the house (inside: -ssa)' },
                { target: 'pussista', pron: 'POOS-sees-tah', en: 'out of the bag (exit: -sta)' },
                { target: 'pussissa', pron: 'POOS-sees-sah', en: 'in the bag (inside: -ssa)' },
                { target: 'Suomesta', pron: 'SOO-oh-mehs-tah', en: 'from Finland (origin: -sta)' },
                { target: 'Suomessa', pron: 'SOO-oh-mehs-sah', en: 'in Finland (inside: -ssa)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Exit Case.', lang: 'en' },
                { text: 'The ending -sta or -stä means coming out of or originating from somewhere. Compare both cases: out of the house:', lang: 'en' },
                { text: 'talosta,', lang: 'fi' },
                { text: 'versus in the house:', lang: 'en' },
                { text: 'talossa.', lang: 'fi' },
                { text: 'From Finland:', lang: 'en' },
                { text: 'Suomesta,', lang: 'fi' },
                { text: 'versus in Finland:', lang: 'en' },
                { text: 'Suomessa.', lang: 'fi' }
              ]
            };
          }

          // 9. Numbers requiring singular partitive: kaksi kirjaa, kolme lippua
          if (a.match(/\b(kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän|kymmenen)\s+([a-zäö]+[aä])\b/)) {
            return {
              key: 'fi_numbers_partitive',
              grammar: 'All cardinal numerals greater than one obligatorily govern the singular partitive case (-a/-ä), contrasting with singular numeral "yksi" which takes the plain nominative.',
              child: 'The Counting Rule: In Finnish, 1 is basic ("yksi kirja"), but from 2 and up, the item must wear an -a or -ä sticker: "kaksi kirjaa" (two books). Compare both cases: "yksi kirja" vs "kaksi kirjaa"; "yksi euro" vs "viisi euroa".',
              text: 'Teacher Insight: The Counting Rule. Compare both cases: yksi kirja (one book / plain 1) versus kaksi kirjaa (two books / 2+ forces -a). And yksi euro (one euro) versus viisi euroa (five euros).',
              examples: [
                { target: 'yksi kirja', pron: 'EWK-see KEER-yah', en: 'one book (plain 1: base form)' },
                { target: 'kaksi kirjaa', pron: 'KAHK-see KEER-yah-ah', en: 'two books (2+ forces -a ending)' },
                { target: 'yksi lippu', pron: 'EWK-see LEEP-poo', en: 'one ticket (plain 1: base form)' },
                { target: 'kolme lippua', pron: 'KOHL-meh LEEP-poo-ah', en: 'three tickets (2+ forces -a ending)' },
                { target: 'yksi euro', pron: 'EWK-see EH-oo-roh', en: 'one euro (plain 1)' },
                { target: 'viisi euroa', pron: 'VEE-see EH-oo-roh-ah', en: 'five euros (2+ forces -a ending)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Counting Rule in Finnish.', lang: 'en' },
                { text: 'Compare both cases: one is simple: one book is', lang: 'en' },
                { text: 'yksi kirja.', lang: 'fi' },
                { text: 'Versus two books with an -a ending:', lang: 'en' },
                { text: 'kaksi kirjaa.', lang: 'fi' },
                { text: 'One ticket is:', lang: 'en' },
                { text: 'yksi lippu,', lang: 'fi' },
                { text: 'versus three tickets:', lang: 'en' },
                { text: 'kolme lippua.', lang: 'fi' },
                { text: 'And one euro is:', lang: 'en' },
                { text: 'yksi euro,', lang: 'fi' },
                { text: 'versus five euros:', lang: 'en' },
                { text: 'viisi euroa.', lang: 'fi' }
              ]
            };
          }

          // 10. The Beat Rule: short vs. long vowels (tuli vs. tuuli) — Sound & Numbers toolkit
          if (/\btuuli\b/.test(a) || (/\btuli\b/.test(a) && /\bfire\b/.test(e)) || /\bkisa\b/.test(a)) {
            return {
              key: 'fi_beat_long_vowel',
              grammar: 'Vowel length is phonemic in Finnish: a short vowel (tuli) and its long counterpart (tuuli) are separate words with separate meanings, and duration rather than stress carries the contrast.',
              child: 'The Drum Beat Rule: every syllable is one drum hit. A single vowel is a quick tap (tuli = fire), but a double vowel is a held drum roll (tuuli = wind) — keep the sound going for a full extra beat. Compare both cases: tuli (tap) versus tuuli (hold).',
              text: 'Teacher Insight: The Beat Rule. Compare both cases: tuli (fire, one quick beat) versus tuuli (wind, hold the vowel for two beats). And kisa (a contest) versus kissa (a cat).',
              examples: [
                { target: 'tuli', pron: 'TOO-lee', en: 'fire (short vowel: one quick tap)' },
                { target: 'tuuli', pron: 'TOO-oo-lee', en: 'wind (long vowel: hold for two beats)' },
                { target: 'kisa', pron: 'KEE-sah', en: 'a contest (short i)' },
                { target: 'kissa', pron: 'KEES-sah', en: 'a cat (long s: hold the hiss)' },
                { target: 'Tuuli on kylmä.', pron: 'TOO-oo-lee ohn KEWL-mah', en: 'The wind is cold.' },
                { target: 'Tuli on kuuma.', pron: 'TOO-lee ohn KOO-mah', en: 'The fire is hot.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Beat Rule in Finnish.', lang: 'en' },
                { text: 'Compare both cases: a single vowel is one quick tap. Fire is', lang: 'en' },
                { text: 'tuli.', lang: 'fi' },
                { text: 'A double vowel is a held drum roll. Wind is', lang: 'en' },
                { text: 'tuuli.', lang: 'fi' },
                { text: 'And a contest is', lang: 'en' },
                { text: 'kisa,', lang: 'fi' },
                { text: 'versus a cat:', lang: 'en' },
                { text: 'kissa.', lang: 'fi' },
                { text: 'So: The wind is cold:', lang: 'en' },
                { text: 'Tuuli on kylmä.', lang: 'fi' }
              ]
            };
          }

          // 11. The Trampoline Stop: double consonants (kuppi, kissa, kukka)
          if (a.match(/\b(kuppi|kissa|kukka|tulli)\b/)) {
            return {
              key: 'fi_geminate_trampoline',
              grammar: 'Consonant gemination is phonemic in Finnish: a single consonant (kisa) and its geminate (kissa) contrast in duration, realised as an extended hold of the same consonant, never as two separate articulations.',
              child: 'The Trampoline Rule: do not say two letters. Imagine a trampoline — you land, rest for half a beat, then bounce off. So kuppi (cup) is KOOP...pee: land on the p, rest, bounce.',
              text: 'Teacher Insight: The Trampoline Stop. A double consonant is not two letters — it is a bounce. Land on the sound, rest half a beat, then off: kuppi, kissa, kukka.',
              examples: [
                { target: 'kuppi', pron: 'KOOP-pee', en: 'a cup (land on p, rest, bounce off)' },
                { target: 'kissa', pron: 'KEES-sah', en: 'a cat (hold the hissing s)' },
                { target: 'kukka', pron: 'KOOK-kah', en: 'a flower (hold the k)' },
                { target: 'tulli', pron: 'TOOL-lee', en: 'customs / border control' },
                { target: 'Kuppi on pöydällä.', pron: 'KOOP-pee ohn PUH-oo-dahl-lah', en: 'The cup is on the table.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Trampoline Stop in Finnish.', lang: 'en' },
                { text: 'A double consonant is a bounce, not two letters. Land, rest half a beat, and off: a cup is', lang: 'en' },
                { text: 'kuppi,', lang: 'fi' },
                { text: 'a cat is', lang: 'en' },
                { text: 'kissa,', lang: 'fi' },
                { text: 'and a flower is', lang: 'en' },
                { text: 'kukka.', lang: 'fi' }
              ]
            };
          }

          // 12. Vowel Harmony Seesaw: talossa vs. kylässä
          if (a.match(/\b(talossa|kylässä|kylään)\b/)) {
            return {
              key: 'fi_vowel_harmony_seesaw',
              grammar: 'Finnish vowel harmony means back vowels (a, o, u) and front vowels (ä, ö, y) never mix inside a native stem; endings come in a back version (-ssa) and a front version (-ssä), selected by the stem.',
              child: 'The Seesaw Rule: picture a seesaw. The heavy vowels a, o, u sit on the back seat; the light vowels ä, ö, y sit on the front seat, and a word can only take one side. So talo (house) becomes talossa, and kylä (village) becomes kylässä. The neutral vowels e and i are friendly and sit on either side.',
              text: 'Teacher Insight: The Vowel Harmony Seesaw. Back-seat words take back endings: talo becomes talossa. Front-seat words take front endings: kylä becomes kylässä.',
              examples: [
                { target: 'talo', pron: 'TAH-loh', en: 'house (back vowels a, o)' },
                { target: 'talossa', pron: 'TAH-lohs-sah', en: 'in the house (back ending -ssa)' },
                { target: 'kylä', pron: 'KEW-lah', en: 'village (front vowels y, ä)' },
                { target: 'kylässä', pron: 'KEW-lahs-sah', en: 'in the village (front ending -ssä)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Vowel Harmony Seesaw in Finnish.', lang: 'en' },
                { text: 'Back-seat words take back endings. House is', lang: 'en' },
                { text: 'talo,', lang: 'fi' },
                { text: 'and in the house is', lang: 'en' },
                { text: 'talossa.', lang: 'fi' },
                { text: 'Front-seat words take front endings. Village is', lang: 'en' },
                { text: 'kylä,', lang: 'fi' },
                { text: 'and in the village is', lang: 'en' },
                { text: 'kylässä.', lang: 'fi' }
              ]
            };
          }

          // 13. The Whistled Y: yö, työ, kyllä
          if (a.match(/\b(yö|työ|kyllä)\b/)) {
            return {
              key: 'fi_whistle_y',
              grammar: 'The Finnish grapheme y is a high front rounded vowel: round the lips as if whistling while holding a front (ee-like) tongue position. It is a distinct letter, not a variant of u or i.',
              child: 'The Whistle Trick: make a tight whistling circle with your lips, but try to say EE inside it. That strange buzzy sound is y: yö (night), työ (work), kyllä (yes).',
              text: 'Teacher Insight: The Whistled Y. Round your lips into a whistle, then say EE inside: yö (night), työ (work), kyllä (yes).',
              examples: [
                { target: 'yö', pron: 'EW-uh', en: 'night (whistled y)' },
                { target: 'työ', pron: 'TEW-uh', en: 'work (whistled y)' },
                { target: 'kyllä', pron: 'KEWL-lah', en: 'yes (whistled y)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Whistled Y in Finnish.', lang: 'en' },
                { text: 'Round your lips like a whistle, then say EE inside. Night is', lang: 'en' },
                { text: 'yö,', lang: 'fi' },
                { text: 'work is', lang: 'en' },
                { text: 'työ,', lang: 'fi' },
                { text: 'and yes is', lang: 'en' },
                { text: 'kyllä.', lang: 'fi' }
              ]
            };
          }

          // 14. The Spoken Alphabet: letter names & oral spelling
          if (a.match(/\b(koo|ärrä|ässä|ämmä|älly|äffä|ännä|tseta|kaksoisvee|ruotsalainen)\b/) || /[a-zäö](-[a-zäö]){2,}/.test(a)) {
            return {
              key: 'fi_spoken_alphabet',
              grammar: 'Finnish letter names are short and rhythmic; a spelling drill reads the letters aloud in sequence (K-O-T-I → koo-oo-tee-ii), with the front-vowel letters ä and ö pronounced with a wide, open mouth.',
              child: 'The Snap Names: each letter has a small name you can snap out loud — koo, ärrä, ässä, ämmä. To spell a word, just read the letter names straight through: koti is K-O-T-I, that is koo-oo-tee-ii.',
              text: 'Teacher Insight: The Spoken Alphabet. A letter name is a small sound-block: koo for K, ärrä for R, ässä for S, ämmä for M. Spell a word simply by reading the names: K-O-T-I.',
              examples: [
                { target: 'koo', pron: 'KOH-oh', en: 'the letter K' },
                { target: 'ärrä', pron: 'AHR-rah', en: 'the letter R (rolled tongue)' },
                { target: 'ässä', pron: 'AHS-sah', en: 'the letter S' },
                { target: 'ämmä', pron: 'AHM-mah', en: 'the letter M' },
                { target: 'K-O-T-I', pron: 'koo-oo-tee-ii', en: 'spelling "koti" (home)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Spoken Alphabet in Finnish.', lang: 'en' },
                { text: 'Each letter is a small sound-block. K is', lang: 'en' },
                { text: 'koo,', lang: 'fi' },
                { text: 'R is', lang: 'en' },
                { text: 'ärrä,', lang: 'fi' },
                { text: 'and S is', lang: 'en' },
                { text: 'ässä.', lang: 'fi' },
                { text: 'To spell home, just read the names:', lang: 'en' },
                { text: 'K-O-T-I.', lang: 'fi' }
              ]
            };
          }

          // 15. Digital symbols: @ . - / _
          if (a.match(/\b(ät-merkki|piste|yhdysviiva|vinoviiva|alaviiva)\b/)) {
            return {
              key: 'fi_email_symbols',
              grammar: 'Digital characters are read with dedicated names in Finnish: @ is ät-merkki, . is piste, - is yhdysviiva, / is vinoviiva, and _ is alaviiva.',
              child: 'The Address Pieces: when you read an email aloud, name each piece: ät-merkki for at, piste for dot, yhdysviiva for hyphen. Read it piece by piece, then as one string.',
              text: 'Teacher Insight: Digital Symbols. Read an email aloud piece by piece: maria ät-merkki example piste fi.',
              examples: [
                { target: 'ät-merkki', pron: 'AHT-mehrk-kee', en: 'at sign (@)' },
                { target: 'piste', pron: 'PEES-teh', en: 'dot (.)' },
                { target: 'yhdysviiva', pron: 'EWH-dews-vee-vah', en: 'hyphen (-)' },
                { target: 'vinoviiva', pron: 'VEE-noh-vee-vah', en: 'slash (/)' },
                { target: 'alaviiva', pron: 'AH-lah-vee-vah', en: 'underscore (_)' }
              ],
              parts: [
                { text: 'Teacher Insight: Digital Symbols in Finnish.', lang: 'en' },
                { text: 'The at sign is', lang: 'en' },
                { text: 'ät-merkki,', lang: 'fi' },
                { text: 'the dot is', lang: 'en' },
                { text: 'piste,', lang: 'fi' },
                { text: 'and the hyphen is', lang: 'en' },
                { text: 'yhdysviiva.', lang: 'fi' }
              ]
            };
          }

          // 16. The Teens suffix -toista (The Second Shelf)
          if (a.match(/\b(yksi|kaksi|kolme|neljä|viisi|kuusi|seitsemän|kahdeksan|yhdeksän)toista\b/)) {
            return {
              key: 'fi_teens_toista',
              grammar: 'The numerals 11-19 are formed as the unit digit plus the postpositional element -toista, a fossilised partitive of toinen ("the second"), meaning "of the second ten". The digit keeps its basic form.',
              child: 'The Second Shelf: imagine one shelf holding a complete box of ten. To count 11, 12, 13, you reach onto the second shelf and say what you take: yksi toista means one of the second ten. So yksitoista is eleven, kaksitoista is twelve, kolmetoista is thirteen.',
              text: 'Teacher Insight: The Teen Suffix. Reach onto the second shelf of ten and say the digit: yksitoista (11), kaksitoista (12), kolmetoista (13).',
              examples: [
                { target: 'yksitoista', pron: 'EWK-see-toy-stah', en: 'eleven (one from the second ten)' },
                { target: 'kaksitoista', pron: 'KAHK-see-toy-stah', en: 'twelve (two from the second ten)' },
                { target: 'kolmetoista', pron: 'KOHL-meh-toy-stah', en: 'thirteen' },
                { target: 'viisitoista', pron: 'VEE-see-toy-stah', en: 'fifteen' }
              ],
              parts: [
                { text: 'Teacher Insight: The Teen Suffix in Finnish.', lang: 'en' },
                { text: 'Reach onto the second shelf of ten and say the digit. Eleven is', lang: 'en' },
                { text: 'yksitoista,', lang: 'fi' },
                { text: 'twelve is', lang: 'en' },
                { text: 'kaksitoista,', lang: 'fi' },
                { text: 'and fifteen is', lang: 'en' },
                { text: 'viisitoista.', lang: 'fi' }
              ]
            };
          }

          // 17. The Tens suffix -kymmentä (The Sticker on Ten)
          if (/kymmentä\b/.test(a)) {
            return {
              key: 'fi_tens_kymmenta',
              grammar: 'The tens 20-90 are formed as the unit digit plus -kymmentä, the singular partitive of kymmenen ("ten"). Because the quantity is greater than one, the counting law forces kymmenen into its partitive form -kymmentä.',
              child: 'The Sticker Strikes Again: you already know that from 2 upward the item wears an -a/-ä sticker. Here the item is the word ten itself, so kymmenen wears its sticker: kaksi + kymmentä = kaksikymmentä. The same law that gave you kaksi kirjaa gives you kaksikymmentä.',
              text: 'Teacher Insight: The Tens Suffix. Two tens is more than one ten, so kymmenen wears its partitive sticker: kaksikymmentä (20), kolmekymmentä (30), viisikymmentä (50).',
              examples: [
                { target: 'kaksikymmentä', pron: 'KAHK-see-kewm-mehn-tah', en: 'twenty (two tens)' },
                { target: 'kolmekymmentä', pron: 'KOHL-meh-kewm-mehn-tah', en: 'thirty (three tens)' },
                { target: 'viisikymmentä', pron: 'VEE-see-kewm-mehn-tah', en: 'fifty (five tens)' },
                { target: 'kaksikymmentä euroa', pron: 'KAHK-see-kewm-mehn-tah EH-oo-roh-ah', en: 'twenty euros' }
              ],
              parts: [
                { text: 'Teacher Insight: The Tens Suffix in Finnish.', lang: 'en' },
                { text: 'Two tens is more than one ten, so ten wears its partitive sticker. Twenty is', lang: 'en' },
                { text: 'kaksikymmentä,', lang: 'fi' },
                { text: 'thirty is', lang: 'en' },
                { text: 'kolmekymmentä,', lang: 'fi' },
                { text: 'and fifty is', lang: 'en' },
                { text: 'viisikymmentä.', lang: 'fi' }
              ]
            };
          }

          // 18. Hundreds & thousands: sata / sataa, tuhat / tuhatta
          if (a.match(/\b(sata|sataa|tuhat|tuhatta)\b/)) {
            return {
              key: 'fi_hundreds_thousands',
              grammar: 'The units sata (100) and tuhat (1000) follow the same partitive-governing law: they shift to sataa and tuhatta after any numeral greater than one, while remaining basic after yksi.',
              child: 'The Same Old Sticker: this is the exact sticker you put on a book (kaksi kirjaa) and on ten (kaksikymmentä). Now it goes onto a hundred: kaksi sataa = kaksisataa, and onto a thousand: kaksi tuhatta = kaksituhatta. One rule, used again and again.',
              text: 'Teacher Insight: Hundreds and Thousands. The sticker never changes: kaksi kirjaa, kaksikymmentä, kaksisataa, kaksituhatta.',
              examples: [
                { target: 'sata', pron: 'SAH-tah', en: 'one hundred (plain, after one)' },
                { target: 'kaksisataa', pron: 'KAHK-see-sah-tah', en: 'two hundred (2+ forces sataa)' },
                { target: 'tuhat', pron: 'TOO-haht', en: 'one thousand (plain, after one)' },
                { target: 'kaksituhatta', pron: 'KAHK-see-too-haht-tah', en: 'two thousand (2+ forces tuhatta)' },
                { target: 'kolmesataaviisikymmentä', pron: 'KOHL-meh-sah-tah-VEE-see-kewm-mehn-tah', en: 'three hundred fifty' }
              ],
              parts: [
                { text: 'Teacher Insight: Hundreds and Thousands in Finnish.', lang: 'en' },
                { text: 'The same sticker you know goes onto a hundred. One hundred is', lang: 'en' },
                { text: 'sata,', lang: 'fi' },
                { text: 'two hundred is', lang: 'en' },
                { text: 'kaksisataa.', lang: 'fi' },
                { text: 'One thousand is', lang: 'en' },
                { text: 'tuhat,', lang: 'fi' },
                { text: 'and two thousand is', lang: 'en' },
                { text: 'kaksituhatta.', lang: 'fi' }
              ]
            };
          }

          // 19. The Ordinal Ladder: ensimmäinen, toinen, kolmas...
          if (a.match(/\b(ensimmäinen|toinen|kolmas|neljäs|viides|ensimmäistä|toisessa|kolmannessa|neljännessä)\b/)) {
            return {
              key: 'fi_ordinals',
              grammar: 'Finnish ordinals are a separate word family: yksi to ensimmäinen and kaksi to toinen are suppletive, while kolme to kolmas, neljä to neljäs and viides follow the -s ordinal pattern. Ordinals also inflect in the case the sentence requires (toisessa kerroksessa).',
              child: 'The Race Podium: the runner at the very front is ensimmäinen (first), the one behind is toinen (second), then kolmas, neljäs, viides. The first two are special little words you simply learn; from third onward they all end in -s.',
              text: 'Teacher Insight: The Ordinal Ladder. The race podium words: ensimmäinen (first), toinen (second), kolmas (third), neljäs (fourth), viides (fifth).',
              examples: [
                { target: 'ensimmäinen', pron: 'EHN-seem-may-nehn', en: 'first' },
                { target: 'toinen', pron: 'TOY-nehn', en: 'second' },
                { target: 'kolmas', pron: 'KOHL-mahs', en: 'third' },
                { target: 'neljäs', pron: 'NEHL-yahs', en: 'fourth' },
                { target: 'viides', pron: 'VEE-dehs', en: 'fifth' },
                { target: 'toisessa kerroksessa', pron: 'TOY-sehs-sah KEHR-rohk-sehs-sah', en: 'on the second floor' }
              ],
              parts: [
                { text: 'Teacher Insight: The Ordinal Ladder in Finnish.', lang: 'en' },
                { text: 'Think of a race podium. First is', lang: 'en' },
                { text: 'ensimmäinen,', lang: 'fi' },
                { text: 'second is', lang: 'en' },
                { text: 'toinen,', lang: 'fi' },
                { text: 'third is', lang: 'en' },
                { text: 'kolmas,', lang: 'fi' },
                { text: 'and on the second floor is', lang: 'en' },
                { text: 'toisessa kerroksessa.', lang: 'fi' }
              ]
            };
          }

          // 12. Spoken Finnish "We" Shift: passive form used for spoken first-person plural (me ollaan, me mennään)
          if (a.match(/\b(me ollaan|me mennään|me tullaan|me syödään)\b/)) {
            return {
              key: 'fi_spoken_we_passive',
              grammar: 'In standard written Finnish (kirjakieli), "we are" is "me olemme". In spoken everyday Finnish (puhekieli), native speakers universally replace the first-person plural ending -mme with the impersonal passive form: "me ollaan", "me mennään", "me tullaan".',
              child: 'The Community Team Rule: In everyday street Finnish, people do not like sounding stiff or academic. Instead of the formal ending -mme, everyone joins the friendly community umbrella -aan/-ään: "Me menemme" becomes "Me mennään!" (We go!), and "Me olemme" becomes "Me ollaan!" (We are!).',
              text: 'Teacher Insight: The Spoken "We" Shift in Finnish. Everyday Finnish uses the friendly passive ending instead of formal -mme. Me menemme becomes Me mennään! And Me olemme kotona becomes Me ollaan kotona.',
              examples: [
                { target: 'Me menemme.', pron: 'Meh MEH-nehm-meh', en: 'We go (formal book Finnish: kirjakieli)' },
                { target: 'Me mennään!', pron: 'Meh MEHN-nah-an', en: 'We go / Let\'s go (living spoken Finnish: puhekieli)' },
                { target: 'Me olemme kotona.', pron: 'Meh OH-lehm-meh KOH-toh-nah', en: 'We are at home (formal book Finnish)' },
                { target: 'Me ollaan kotona.', pron: 'Meh OHL-lah-ahn KOH-toh-nah', en: 'We are at home (living spoken Finnish)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Spoken We Shift in Finnish.', lang: 'en' },
                { text: 'In everyday street Finnish, people use the friendly community passive ending instead of formal book Finnish. Compare: formal book Finnish is', lang: 'en' },
                { text: 'Me menemme.', lang: 'fi' },
                { text: 'Versus living spoken Finnish:', lang: 'en' },
                { text: 'Me mennään!', lang: 'fi' },
                { text: 'We are at home in book Finnish is:', lang: 'en' },
                { text: 'Me olemme kotona.', lang: 'fi' },
                { text: 'Versus street Finnish:', lang: 'en' },
                { text: 'Me ollaan kotona.', lang: 'fi' }
              ]
            };
          }
        } else if (coachKey === 'et') {
          // Estonian Grammar Insights
          // 1. Estonian Allative: mulle, sulle, talle vs Possession: mul on
          if (a.match(/\b(mulle|sulle|talle|meile|teile|neile)\b/) && !a.match(/\b(mul|sul|tal|meil|teil|neil)\s+on\b/)) {
            return {
              key: 'et_allative_lle',
              grammar: 'The allative case (-lle) marks the beneficiary or indirect object ("to/for someone"), contrasting with the adessive (mul, sul, tal) marking possession ("I have").',
              child: 'The Gift Tag: Estonian sticks "-lle" onto pronouns like a gift label: "mulle" (for me). Compare with the Lap Rule: "mul on" (I have).',
              text: 'Teacher Insight: The Gift Tag in Estonian. Compare both cases: mulle (for me / to me) versus mul on (I have / on me is). And sulle (for you) versus sul on (you have).',
              examples: [
                { target: 'mulle', pron: 'MOOL-leh', en: 'for me / to me (gift tag towards me)' },
                { target: 'mul on', pron: 'Mool ohn', en: 'I have (on me is / in my lap)' },
                { target: 'sulle', pron: 'SOOL-leh', en: 'for you / to you (gift tag towards you)' },
                { target: 'sul on', pron: 'Sool ohn', en: 'you have (on you is)' },
                { target: 'talle', pron: 'TAHL-leh', en: 'for him / for her' },
                { target: 'tal on', pron: 'Tahl ohn', en: 'he/she has' },
                { target: 'See on mulle võimalik.', pron: 'Seh ohn MOOL-leh VUY-mah-leek', en: 'It is possible for me.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Gift Tag in Estonian.', lang: 'en' },
                { text: 'In Estonian, -lle attached to pronouns means to or for someone. Compare both cases: for me is:', lang: 'en' },
                { text: 'mulle,', lang: 'et' },
                { text: 'versus I have:', lang: 'en' },
                { text: 'mul on.', lang: 'et' },
                { text: 'For you is:', lang: 'en' },
                { text: 'sulle,', lang: 'et' },
                { text: 'versus you have:', lang: 'en' },
                { text: 'sul on.', lang: 'et' },
                { text: 'So: It is possible for me:', lang: 'en' },
                { text: 'See on mulle võimalik.', lang: 'et' }
              ]
            };
          }

          // 2. Estonian Possession: mul on, sul on, tal on vs Allative: mulle
          if (a.match(/\b(mul|sul|tal|meil|teil|neil)\s+on\b/) && !a.match(/\b(ei ole)\b/)) {
            return {
              key: 'et_adessive_possession',
              grammar: 'Possession in Estonian uses the adessive case (mul, sul, tal) + 3rd person singular verb "on", contrasting with directional allative (-lle).',
              child: 'The Lap Rule: Estonian says "Mul on", literally "On me is", to mean "I have". Compare with the gift tag: "mulle" (for me).',
              text: 'Teacher Insight: Estonian expresses possession without a verb "to have". Compare both cases: Mul on (I have / on me is) versus mulle (for me / gift tag). And Sul on (you have) versus sulle (for you).',
              examples: [
                { target: 'Mul on', pron: 'Mool ohn', en: 'I have (on me is / in my lap)' },
                { target: 'mulle', pron: 'MOOL-leh', en: 'for me / to me (gift tag)' },
                { target: 'Sul on', pron: 'Sool ohn', en: 'You have (on you is)' },
                { target: 'sulle', pron: 'SOOL-leh', en: 'for you / to you (gift tag)' },
                { target: 'Tal on', pron: 'Tahl ohn', en: 'He/she has' },
                { target: 'talle', pron: 'TAHL-leh', en: 'for him / for her' }
              ],
              parts: [
                { text: 'Teacher Insight: Estonian possession.', lang: 'en' },
                { text: 'Estonian has no verb to have. You say on me is: `Mul on`. Compare both cases: I have is:', lang: 'en' },
                { text: 'Mul on,', lang: 'et' },
                { text: 'versus for me:', lang: 'en' },
                { text: 'mulle.', lang: 'et' },
                { text: 'You have is:', lang: 'en' },
                { text: 'Sul on,', lang: 'et' },
                { text: 'versus for you:', lang: 'en' },
                { text: 'sulle.', lang: 'et' }
              ]
            };
          }

          // 3. Estonian Missing Item Rule: Mul on see -> Mul ei ole seda
          if (a.indexOf('ei ole seda') !== -1 || (a.indexOf('ei ole') !== -1 && a.match(/\b(raamatut|kohvi|aega|raha)\b/))) {
            return {
              key: 'et_neg_possession_partitive',
              grammar: 'In existential/possessive clauses, affirmative subjects take nominative (see, raamat), while negated subjects obligatorily take partitive (seda, raamatut, aega) to indicate non-existence or zero quantity.',
              child: 'The Missing Item Rule: When you have it in your hands, use plain "see" or the base word! But when you say you don\'t have it, zero exists in your hands, so it switches to "seda" or "-t". Compare both cases: "Mul on see" vs "Mul ei ole seda"; "Mul on aega" vs "Mul ei ole aega"; "Mul on raamat" vs "Mul ei ole raamatut".',
              text: 'Teacher Insight: The Missing Item Rule in Estonian. Compare both cases: Mul on see (I have it) versus Mul ei ole seda (I do not have it). And Mul on aega (I have time) versus Mul ei ole aega (I do not have time). And Mul on raamat (I have a book) versus Mul ei ole raamatut (I do not have a book).',
              examples: [
                { target: 'Mul on see.', pron: 'Mool ohn seh', en: 'I have it (exists in hand -> see).' },
                { target: 'Mul ei ole seda.', pron: 'Mool ay OH-leh SEH-dah', en: 'I do not have it (zero exists in hand -> seda).' },
                { target: 'Mul on aega.', pron: 'Mool ohn EYE-gah', en: 'I have time.' },
                { target: 'Mul ei ole aega.', pron: 'Mool ay OH-leh EYE-gah', en: 'I do not have time (zero time -> aega).' },
                { target: 'Mul on raamat.', pron: 'Mool ohn RAH-maht', en: 'I have a book (plain base word raamat).' },
                { target: 'Mul ei ole raamatut.', pron: 'Mool ay OH-leh RAH-mah-toot', en: 'I do not have a book (missing item -> raamatut).' }
              ],
              parts: [
                { text: 'Teacher Insight: The Missing Item Rule in Estonian.', lang: 'en' },
                { text: 'When you have something, it exists in your hands, so you use the plain word `see`. But when you say you do not have it, zero exists in your hands, so it switches to `seda` or -t.', lang: 'en' },
                { text: 'Compare both cases: I have it:', lang: 'en' },
                { text: 'Mul on see.', lang: 'et' },
                { text: 'Versus: I do not have it:', lang: 'en' },
                { text: 'Mul ei ole seda.', lang: 'et' },
                { text: 'Now compare time: I have time:', lang: 'en' },
                { text: 'Mul on aega.', lang: 'et' },
                { text: 'Versus: I do not have time:', lang: 'en' },
                { text: 'Mul ei ole aega.', lang: 'et' },
                { text: 'And with a book: I have a book:', lang: 'en' },
                { text: 'Mul on raamat.', lang: 'et' },
                { text: 'Versus: I do not have a book:', lang: 'en' },
                { text: 'Mul ei ole raamatut.', lang: 'et' }
              ]
            };
          }

          // 4. Estonian Negation: ei
          if (a.match(/\b(ei)\b/) && !a.match(/\b(seda|raamatut|aega)\b/)) {
            return {
              key: 'et_negation_ei',
              grammar: 'Estonian negation uses the invariable negative particle "ei" followed by the connegative verbal root, contrasting with affirmative inflected verbs.',
              child: 'The Easy-No Rule: Estonian "ei" is super easy and never changes clothes! Compare both cases: "Ma tean" (I know) vs "Ma ei tea" (I do not know); "Ma saan" (I can) vs "Ma ei saa" (I cannot).',
              text: 'Teacher Insight: The Easy-No Rule. Compare both cases: Ma tean (I know) versus Ma ei tea (I do not know). And Ma saan (I can) versus Ma ei saa (I cannot). And Me tahame (we want) versus Me ei taha (we do not want).',
              examples: [
                { target: 'Ma tean.', pron: 'Mah TEH-ahn', en: 'I know. (affirmative)' },
                { target: 'Ma ei tea.', pron: 'Mah ay TEH-ah', en: 'I do not know. (easy "ei" before bare stem)' },
                { target: 'Ma saan.', pron: 'Mah sahn', en: 'I can. (affirmative)' },
                { target: 'Ma ei saa.', pron: 'Mah ay sah', en: 'I cannot. (easy "ei" before bare stem)' },
                { target: 'Me tahame.', pron: 'Meh TAH-hah-meh', en: 'We want. (affirmative)' },
                { target: 'Me ei taha.', pron: 'Meh ay TAH-hah', en: 'We do not want.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Easy-No Rule in Estonian.', lang: 'en' },
                { text: 'Estonian `ei` never changes for person — one little word does all six jobs. Compare both cases: I know is:', lang: 'en' },
                { text: 'Ma tean,', lang: 'et' },
                { text: 'versus I do not know:', lang: 'en' },
                { text: 'Ma ei tea.', lang: 'et' },
                { text: 'I can is:', lang: 'en' },
                { text: 'Ma saan,', lang: 'et' },
                { text: 'versus I cannot:', lang: 'en' },
                { text: 'Ma ei saa.', lang: 'et' },
                { text: 'We want is:', lang: 'en' },
                { text: 'Me tahame,', lang: 'et' },
                { text: 'versus we do not want:', lang: 'en' },
                { text: 'Me ei taha.', lang: 'et' }
              ]
            };
          }

          // 5. Question word "Kas"
          if (a.indexOf('kas ') === 0) {
            return {
              key: 'et_question_kas',
              grammar: 'Yes/no questions are introduced by the invariant interrogative sentence-initial particle "kas", contrasting with plain declarative statements.',
              child: 'The Question Wand: Just tap "Kas" at the very start of any regular statement to turn it into a question! Compare both cases: "See on võimalik." (It is possible.) vs "Kas see on võimalik?" (Is it possible?).',
              text: 'Teacher Insight: To make any statement into a yes-or-no question in Estonian, simply place "Kas" at the start. Compare both cases: See on võimalik (It is possible) versus Kas see on võimalik? (Is it possible?). And Sa tead (You know) versus Kas sa tead? (Do you know?).',
              examples: [
                { target: 'See on võimalik.', pron: 'Seh ohn VUY-mah-leek', en: 'It is possible. (statement)' },
                { target: 'Kas see on võimalik?', pron: 'Kahs seh ohn VUY-mah-leek?', en: 'Is it possible? (Question Wand "Kas" in front)' },
                { target: 'Sa tead.', pron: 'Sah tehd', en: 'You know. (statement)' },
                { target: 'Kas sa tead?', pron: 'Kahs sah tehd?', en: 'Do you know? (Question Wand "Kas" in front)' },
                { target: 'Teil on aega.', pron: 'Tayl ohn EYE-gah', en: 'You have time. (statement)' },
                { target: 'Kas teil on aega?', pron: 'Kahs tayl ohn EYE-gah?', en: 'Do you have time? (Question Wand "Kas" in front)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Question Wand in Estonian.', lang: 'en' },
                { text: 'To turn any statement into a yes or no question, simply tap the word `Kas` at the very start. Compare both cases: It is possible:', lang: 'en' },
                { text: 'See on võimalik,', lang: 'et' },
                { text: 'versus: Is it possible?', lang: 'en' },
                { text: 'Kas see on võimalik?', lang: 'et' },
                { text: 'You know is:', lang: 'en' },
                { text: 'Sa tead,', lang: 'et' },
                { text: 'versus: Do you know?', lang: 'en' },
                { text: 'Kas sa tead?', lang: 'et' },
                { text: 'You have time is:', lang: 'en' },
                { text: 'Teil on aega,', lang: 'et' },
                { text: 'versus: Do you have time?', lang: 'en' },
                { text: 'Kas teil on aega?', lang: 'et' }
              ]
            };
          }

          // 6. Estonian Predicative: no partitive after "See on"
          if (a.indexOf('see on') !== -1 && (a.indexOf('võimalik') !== -1 || a.indexOf('vajalik') !== -1 || a.indexOf('oluline') !== -1)) {
            return {
              key: 'et_predicative_nom',
              grammar: 'Predicative adjectives after "See on" stay in the nominative case singular in Estonian: the dictionary form is kept after the copula, and no partitive ending is added.',
              child: 'The Simple Adjective Bonus: words like "võimalik" (possible) and "vajalik" (necessary) stay in their plain dictionary clothes after "See on"! Compare both cases: "See on võimalik." (It is possible) and "See ei ole võimalik." (It is not possible) — the adjective never shifts.',
              text: 'Teacher Insight: adjectives after "See on" stay in their straightforward base form, affirmative or negative. Compare both cases: See on võimalik — it is possible. And See ei ole võimalik — it is not possible. And See on vajalik — it is necessary.',
              examples: [
                { target: 'võimalik -> See on võimalik.', pron: 'VUY-mah-leek -> Seh ohn VUY-mah-leek', en: 'possible -> It is possible (stays base!)' },
                { target: 'See ei ole võimalik.', pron: 'Seh ay OH-leh VUY-mah-leek', en: 'It is not possible (the adjective still stays base)' },
                { target: 'vajalik -> See on vajalik.', pron: 'VAH-yah-leek -> Seh ohn VAH-yah-leek', en: 'necessary -> It is necessary (stays base!)' },
                { target: 'See on mulle vajalik.', pron: 'Seh ohn MOOL-leh VAH-yah-leek', en: 'It is necessary for me (still base)' },
                { target: 'oluline -> See on oluline.', pron: 'OH-loo-lee-neh -> Seh ohn OH-loo-lee-neh', en: 'important -> It is important (stays base!)' }
              ],
              parts: [
                { text: 'Teacher Insight: Simple adjectives after `See on` in Estonian.', lang: 'en' },
                { text: 'The word for possible is:', lang: 'en' },
                { text: 'võimalik', lang: 'et' },
                { text: 'In the sentence, keep that same form. It is possible:', lang: 'en' },
                { text: 'See on võimalik.', lang: 'et' }
              ]
            };
          }

          // 7. Estonian Object: seda vs total object (The Whole Pizza vs One Slice / Broken Pizza)
          if (a.match(/\b(ei saa|ei taha|tahan|vaja)\s+seda\b|\bloen raamatut\b|\bsöön pitsat\b|\bei söö pitsat\b|\bei loe raamatut\b|\bjoon kohvi\b/)) {
            return {
              key: 'et_partitive_object_seda',
              grammar: 'Incomplete actions, wishes, or negated clauses obligatorily govern the partitive object (seda / -t), contrasting with completed total objects (genitive / ära / läbi).',
              child: 'The One Slice & Broken Pizza Rule: Whenever an action is in progress (eating slices, reading), or whenever you say NO (ei), you broke the pizza! The word for "it" switches to "seda", and items take "-t". Compare both cases: "Ma söön pitsat" (eating slices) vs "Ma sõin pitsa ära" (finished whole pizza); "Ma ei saa seda teha" (cannot do it) vs "Ma saan seda teha" (can do it).',
              text: 'Teacher Insight: The One Slice and Broken Pizza Rule in Estonian. Compare both cases: Ma söön pitsat (I am eating pizza / in progress) versus Ma sõin pitsa ära (I ate the whole pizza). And Ma ei saa seda teha (I cannot do it) versus Ma saan seda teha (I can do it).',
              examples: [
                { target: 'Ma söön pitsat.', pron: 'Mah suh-urn PEET-saht', en: 'I am eating pizza (slice / in progress).' },
                { target: 'Ma sõin pitsa ära.', pron: 'Mah suh-een PEET-sah AH-rah', en: 'I ate the whole pizza completely (total object)!' },
                { target: 'Ma loen raamatut.', pron: 'Mah loh-ehn RAH-mah-toot', en: 'I am reading a book (in progress).' },
                { target: 'Ma lugesin raamatu läbi.', pron: 'Mah LOO-gheh-seen RAH-mah-too LAH-bee', en: 'I read the whole book (total object)!' },
                { target: 'Ma ei söö pitsat.', pron: 'Mah ay suh PEET-saht', en: 'I do not eat pizza (broken pizza / saying NO).' },
                { target: 'Ma ei saa seda teha.', pron: 'Mah ay sah SEH-dah TEH-hah', en: 'I cannot do it (action blocked -> seda).' },
                { target: 'Ma saan seda teha.', pron: 'Mah sahn SEH-dah TEH-hah', en: 'I can do it.' }
              ],
              parts: [
                { text: 'Teacher Insight: The One Slice and Broken Pizza Rule in Estonian.', lang: 'en' },
                { text: 'Whenever an action is ongoing or you say NO with ei, you broke the pizza! The word for it switches to seda, and items take -t. Compare both cases: I am eating pizza right now:', lang: 'en' },
                { text: 'Ma söön pitsat.', lang: 'et' },
                { text: 'Versus: I ate the whole pizza completely:', lang: 'en' },
                { text: 'Ma sõin pitsa ära.', lang: 'et' },
                { text: 'I am reading a book:', lang: 'en' },
                { text: 'Ma loen raamatut.', lang: 'et' },
                { text: 'Versus: I read the whole book:', lang: 'en' },
                { text: 'Ma lugesin raamatu läbi.', lang: 'et' },
                { text: 'And when you say NO, the pizza is broken: I cannot do it:', lang: 'en' },
                { text: 'Ma ei saa seda teha.', lang: 'et' },
                { text: 'Versus: I can do it:', lang: 'en' },
                { text: 'Ma saan seda teha.', lang: 'et' }
              ]
            };
          }
          if (a.match(/\b(sõin pitsa ära|söön pitsa ära|lugesin raamatu läbi|ostsin pileti|jõin kohvi ära)\b/)) {
            return {
              key: 'et_total_object_genitive',
              grammar: 'A completed, bounded action on a countable direct object takes the total genitive case (pileti, pitsa ära, raamatu läbi), contrasting with ongoing or negated partitive objects.',
              child: 'The Whole Pizza Rule: When you finish the action completely from start to finish, Estonian uses the clean total form (often reinforced with "ära" or "läbi"). The whole pizza is finished! Compare both cases: "Ma sõin pitsa ära" (finished whole pizza) vs "Ma söön pitsat" (eating slice / in progress); "Ma ostsin pileti" (bought ticket) vs "Ma ei osta piletit" (not buying ticket).',
              text: 'Teacher Insight: The Whole Pizza Rule in Estonian. Compare both cases: Ma sõin pitsa ära (I ate the whole pizza) versus Ma söön pitsat (I am eating pizza). And Ma ostsin pileti (I bought the ticket) versus Ma ei osta piletit (I do not buy the ticket).',
              examples: [
                { target: 'Ma sõin pitsa ära.', pron: 'Mah suh-een PEET-sah AH-rah', en: 'I ate the whole pizza completely (total object)!' },
                { target: 'Ma söön pitsat.', pron: 'Mah suh-urn PEET-saht', en: 'I am eating pizza (slice in progress -> pitsat).' },
                { target: 'Ma lugesin raamatu läbi.', pron: 'Mah LOO-gheh-seen RAH-mah-too LAH-bee', en: 'I read the book completely (total object)!' },
                { target: 'Ma loen raamatut.', pron: 'Mah loh-ehn RAH-mah-toot', en: 'I am reading a book (in progress -> raamatut).' },
                { target: 'Ma ostsin pileti.', pron: 'Mah OHST-seen PEE-leh-tee', en: 'I bought the ticket completely (total object)!' },
                { target: 'Ma ei osta piletit.', pron: 'Mah ay OHST-tah PEE-leh-teet', en: 'I do not buy the ticket (saying NO -> piletit).' }
              ],
              parts: [
                { text: 'Teacher Insight: The Whole Pizza Rule in Estonian.', lang: 'en' },
                { text: 'When you complete the action from start to finish, the whole pizza is done. Compare both cases: I ate the whole pizza completely:', lang: 'en' },
                { text: 'Ma sõin pitsa ära.', lang: 'et' },
                { text: 'Versus eating a slice right now:', lang: 'en' },
                { text: 'Ma söön pitsat.', lang: 'et' },
                { text: 'I read the book completely:', lang: 'en' },
                { text: 'Ma lugesin raamatu läbi.', lang: 'et' },
                { text: 'Versus reading in progress:', lang: 'en' },
                { text: 'Ma loen raamatut.', lang: 'et' },
                { text: 'And: I bought the ticket:', lang: 'en' },
                { text: 'Ma ostsin pileti.', lang: 'et' },
                { text: 'Versus I do not buy the ticket:', lang: 'en' },
                { text: 'Ma ei osta piletit.', lang: 'et' }
              ]
            };
          }

          // 8. Estonian Conditional: -ks- (would)
          if (a.indexOf('ks') !== -1 && a.match(/\b(oleks|tahaks|saaks|teeks|tahaksin|oleksin)\b/)) {
            return {
              key: 'et_conditional_ks',
              grammar: 'The Estonian conditional mood is marked by the suffix -ks- immediately preceding the personal ending, contrasting with direct indicative present verbs.',
              child: 'The Polite Wish Marker: Whenever you hear "-ks-", think of polite wishing or English "would". Compare both cases: "Ma tahan" (I want) vs "Tahaksin" (I would like); "Ma olen" (I am) vs "Oleksin" (I would be).',
              text: 'Teacher Insight: Notice the "-ks-" marker for polite wishing or "would". Compare both cases: Ma tahan (I want) versus Tahaksin (I would like). And Ma olen (I am) versus Oleksin (I would be).',
              examples: [
                { target: 'Ma tahan', pron: 'Mah TAH-hahn', en: 'I want (direct present)' },
                { target: 'Tahaksin', pron: 'TAH-hahk-seen', en: 'I would like (polite wish with -ks-)' },
                { target: 'Ma olen', pron: 'Mah OH-lehn', en: 'I am (direct present)' },
                { target: 'Oleksin', pron: 'OH-lehk-seen', en: 'I would be (conditional with -ks-)' },
                { target: 'Ma saan', pron: 'Mah sahn', en: 'I can (direct present)' },
                { target: 'Saaksin', pron: 'SAH-ahk-seen', en: 'I could / I would get (with -ks-)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Polite Wish Marker in Estonian.', lang: 'en' },
                { text: 'Whenever you hear the sound -ks, think of polite wishing or English would. Compare both cases: I want is:', lang: 'en' },
                { text: 'Ma tahan,', lang: 'et' },
                { text: 'versus I would like:', lang: 'en' },
                { text: 'Tahaksin.', lang: 'et' },
                { text: 'I am is:', lang: 'en' },
                { text: 'Ma olen,', lang: 'et' },
                { text: 'versus I would be:', lang: 'en' },
                { text: 'Oleksin.', lang: 'et' },
                { text: 'I can is:', lang: 'en' },
                { text: 'Ma saan,', lang: 'et' },
                { text: 'versus I could:', lang: 'en' },
                { text: 'Saaksin.', lang: 'et' }
              ]
            };
          }

          // 9. Estonian Location Cases: in (-s) vs from (-st)
          if (a.match(/\b([a-zõäöü]+s)\b/) && a.match(/\b(tallinnas|tartus|eestis|linnas|toas|autos)\b/)) {
            return {
              key: 'et_inessive_s',
              grammar: 'The inessive case (-s) expresses interior spatial location ("inside"), contrasting with the elative (-st) expressing origin or motion out of.',
              child: 'The In-The-Box Sticker: Instead of loose prepositions like "in", Estonian sticks "-s" right onto the end: "Tallinnas" (in Tallinn). Compare with the exit sticker "-st": "Tallinnast" (from Tallinn).',
              text: 'Teacher Insight: Case stickers in Estonian instead of prepositions. Compare both cases: Tallinnas (in Tallinn) versus Tallinnast (from Tallinn). And Eestis (in Estonia) versus Eestist (from Estonia).',
              examples: [
                { target: 'Tallinnas', pron: 'TAHL-leen-nahs', en: 'in Tallinn (inside: -s)' },
                { target: 'Tallinnast', pron: 'TAHL-leen-nahst', en: 'from Tallinn (origin / out of: -st)' },
                { target: 'toas', pron: 'TOH-ahs', en: 'in the room (inside: -s)' },
                { target: 'toast', pron: 'TOH-ahst', en: 'out of the room (origin / out of: -st)' },
                { target: 'Eestis', pron: 'EHS-tees', en: 'in Estonia (inside: -s)' },
                { target: 'Eestist', pron: 'EHS-teest', en: 'from Estonia (origin / out of: -st)' }
              ],
              parts: [
                { text: 'Teacher Insight: Case stickers in Estonian.', lang: 'en' },
                { text: 'Estonian sticks case endings directly to the end of the word. Compare both cases: in Tallinn:', lang: 'en' },
                { text: 'Tallinnas,', lang: 'et' },
                { text: 'versus from Tallinn:', lang: 'en' },
                { text: 'Tallinnast.', lang: 'et' },
                { text: 'In the room:', lang: 'en' },
                { text: 'toas,', lang: 'et' },
                { text: 'versus out of the room:', lang: 'en' },
                { text: 'toast.', lang: 'et' },
                { text: 'In Estonia:', lang: 'en' },
                { text: 'Eestis,', lang: 'et' },
                { text: 'versus from Estonia:', lang: 'en' },
                { text: 'Eestist.', lang: 'et' }
              ]
            };
          }

          // 10. Estonian Numbers requiring singular partitive: kaks raamatut, kolm piletit
          if (a.match(/\b(kaks|kolm|neli|viis|kuus|seitse|kaheksa|üheksa|kümme)\s+([a-zõäöü]+t)\b/)) {
            return {
              key: 'et_numbers_partitive',
              grammar: 'All cardinal numerals greater than one obligatorily govern the singular partitive case (-t), contrasting with singular numeral "üks" which takes the plain nominative.',
              child: 'The Counting Rule: In Estonian, 1 is plain ("üks raamat"), but from 2 and up you must put "-t" on the end: "kaks raamatut" (two books). Compare both cases: "üks raamat" vs "kaks raamatut"; "üks pilet" vs "kaks piletit".',
              text: 'Teacher Insight: The Counting Rule in Estonian. Compare both cases: üks raamat (one book / plain 1) versus kaks raamatut (two books / 2+ forces -t). And üks pilet (one ticket) versus kaks piletit (two tickets).',
              examples: [
                { target: 'üks raamat', pron: 'EWKS RAH-maht', en: 'one book (plain 1: base form)' },
                { target: 'kaks raamatut', pron: 'KAHKS RAH-mah-toot', en: 'two books (2+ forces -t ending)' },
                { target: 'üks pilet', pron: 'EWKS PEE-leht', en: 'one ticket (plain 1: base form)' },
                { target: 'kaks piletit', pron: 'KAHKS PEE-leh-teet', en: 'two tickets (2+ forces -t ending)' },
                { target: 'üks euro', pron: 'EWKS EH-oo-roh', en: 'one euro (plain 1)' },
                { target: 'viis eurot', pron: 'VEES EH-oo-roht', en: 'five euros (2+ forces -t ending)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Counting Rule in Estonian.', lang: 'en' },
                { text: 'Compare both cases: one is plain: one book is', lang: 'en' },
                { text: 'üks raamat.', lang: 'et' },
                { text: 'Versus two books with a -t ending:', lang: 'en' },
                { text: 'kaks raamatut.', lang: 'et' },
                { text: 'One ticket is:', lang: 'en' },
                { text: 'üks pilet,', lang: 'et' },
                { text: 'versus two tickets:', lang: 'en' },
                { text: 'kaks piletit.', lang: 'et' },
                { text: 'And one euro is:', lang: 'en' },
                { text: 'üks euro,', lang: 'et' },
                { text: 'versus five euros:', lang: 'en' },
                { text: 'viis eurot.', lang: 'et' }
              ]
            };
          }

          // 11. The Smiling õ: õhtu, õun, või — Sound & Numbers toolkit
          if (a.match(/\b(õhtu|õun|või)\b/)) {
            return {
              key: 'et_smiling_oo',
              grammar: 'The Estonian letter õ is a central vowel, distinct from both o and ö: it is produced with unrounded lips in the mid-central region and is a full letter that appears at the end of the alphabet (õ, ä, ö, ü).',
              child: 'The Surprised Smile: start saying a normal O, then stop rounding your lips — let them spread into a wide, surprised smile without moving your tongue. Practise: õhtu (evening), õun (apple), või (butter).',
              text: 'Teacher Insight: The Smiling õ. Say O, then smile wide without rounding your lips: õhtu (evening), õun (apple), või (butter).',
              examples: [
                { target: 'õhtu', pron: 'UHH-too', en: 'evening (unrounded, wide smile)' },
                { target: 'õun', pron: 'UHH-oon', en: 'apple' },
                { target: 'või', pron: 'VUHH-ee', en: 'butter (also: or)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Smiling o in Estonian.', lang: 'en' },
                { text: 'Say O, then smile wide without rounding your lips. Evening is', lang: 'en' },
                { text: 'õhtu,', lang: 'et' },
                { text: 'apple is', lang: 'en' },
                { text: 'õun,', lang: 'et' },
                { text: 'and butter is', lang: 'en' },
                { text: 'või.', lang: 'et' }
              ]
            };
          }

          // 12. The Whistled ü: tühi, süda, küla
          if (a.match(/\b(tühi|süda|küla|külas)\b/)) {
            return {
              key: 'et_whistle_uu',
              grammar: 'The Estonian letter ü is a high front rounded vowel: lip rounding is combined with a front (ee-like) tongue position, unlike plain u which is back and rounded.',
              child: 'The Whistle With An EE Inside: shape your lips into a tight whistling circle, then, without changing your lips, try to say EE from your throat. That buzzy sound is ü: tühi (empty), süda (heart), küla (village).',
              text: 'Teacher Insight: The Whistled ü. Round your lips like a whistle, then say EE inside: tühi (empty), süda (heart), küla (village).',
              examples: [
                { target: 'tühi', pron: 'TEW-hee', en: 'empty (whistled ü)' },
                { target: 'süda', pron: 'SEW-dah', en: 'heart' },
                { target: 'küla', pron: 'KEW-lah', en: 'village' },
                { target: 'külas', pron: 'KEW-lahs', en: 'in the village' }
              ],
              parts: [
                { text: 'Teacher Insight: The Whistled u in Estonian.', lang: 'en' },
                { text: 'Round your lips like a whistle, then say EE inside. Empty is', lang: 'en' },
                { text: 'tühi,', lang: 'et' },
                { text: 'heart is', lang: 'en' },
                { text: 'süda,', lang: 'et' },
                { text: 'and village is', lang: 'en' },
                { text: 'küla.', lang: 'et' }
              ]
            };
          }

          // 13. The Beat Rule: short vs. long (tuli vs. tuul)
          if (/\btuul\b/.test(a) || (/\btuli\b/.test(a) && /\bfire\b/.test(e))) {
            return {
              key: 'et_beat_long',
              grammar: 'Estonian distinguishes sound quantity: a short vowel (tuli) and its long counterpart (tuul) belong to distinct words, and duration rather than stress carries the contrast.',
              child: 'The Drum Beat Rule: every syllable is one drum hit. A single vowel is a quick tap (tuli = fire), but a long sound is a held drum roll (tuul = wind) — keep it going for a full extra beat. Compare both cases: tuli (tap) versus tuul (hold).',
              text: 'Teacher Insight: The Beat Rule in Estonian. Compare both cases: tuli (fire, one quick beat) versus tuul (wind, hold for two beats).',
              examples: [
                { target: 'tuli', pron: 'TOO-lee', en: 'fire (short vowel: one quick tap)' },
                { target: 'tuul', pron: 'TOO-ol', en: 'wind (long sound: hold for two beats)' },
                { target: 'Tuul on külm.', pron: 'TOO-ol ohn KEWLM', en: 'The wind is cold.' },
                { target: 'Tuli on kuum.', pron: 'TOO-lee ohn KOO-om', en: 'The fire is hot.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Beat Rule in Estonian.', lang: 'en' },
                { text: 'Compare both cases: a single vowel is one quick tap. Fire is', lang: 'en' },
                { text: 'tuli.', lang: 'et' },
                { text: 'A long sound is a held drum roll. Wind is', lang: 'en' },
                { text: 'tuul.', lang: 'et' },
                { text: 'So: The wind is cold:', lang: 'en' },
                { text: 'Tuul on külm.', lang: 'et' }
              ]
            };
          }

          // 14. The Trampoline Stop: double consonants (kass, sokk, kott)
          if (a.match(/\b(kass|sokk|kott|lill)\b/)) {
            return {
              key: 'et_geminate_trampoline',
              grammar: 'Consonant quantity is phonemic in Estonian: a single consonant (kas) and its long counterpart (kass) contrast in duration, realised as an extended hold of the same sound, never as two separate articulations.',
              child: 'The Trampoline Rule: do not say two letters. Imagine a trampoline — you land, rest for half a beat, then bounce off. So kass (cat) is KAHSS: land on the s, rest, bounce.',
              text: 'Teacher Insight: The Trampoline Stop in Estonian. A long consonant is a bounce, not two letters: kass (cat), sokk (sock), kott (bag).',
              examples: [
                { target: 'kass', pron: 'KAHSS', en: 'a cat (land on s, rest, bounce off)' },
                { target: 'sokk', pron: 'SOHK', en: 'a sock (hold the k)' },
                { target: 'kott', pron: 'KOHT', en: 'a bag (hold the t)' },
                { target: 'lill', pron: 'LEEL', en: 'a flower' },
                { target: 'Kass on väike loom.', pron: 'KAHSS ohn VY-keh LOH-om', en: 'The cat is a small animal.' }
              ],
              parts: [
                { text: 'Teacher Insight: The Trampoline Stop in Estonian.', lang: 'en' },
                { text: 'A long consonant is a bounce, not two letters. Land, rest half a beat, and off: a cat is', lang: 'en' },
                { text: 'kass,', lang: 'et' },
                { text: 'a sock is', lang: 'en' },
                { text: 'sokk,', lang: 'et' },
                { text: 'and a bag is', lang: 'en' },
                { text: 'kott.', lang: 'et' }
              ]
            };
          }

          // 15. The Spoken Alphabet: letter names & oral spelling
          if (a.match(/\b(kaa|emm|enn|err|ess|iks|igrek|tsee|jott|haa|ell|kaksisvee|tsett)\b/) || /[a-zäöõü](-[a-zäöõü]){2,}/.test(a)) {
            return {
              key: 'et_spoken_alphabet',
              grammar: 'Estonian letter names are compact, typically a consonant plus a short supporting vowel (kaa, emm, err, ess, iks). A spelling drill reads the letters aloud in sequence, including the extra tail letters š, ž, õ, ä, ö, ü.',
              child: 'The Snap Names: Estonian letter names are quick snaps, not long singsong words — kaa, emm, err, ess, iks. To spell a word, read the names straight through: kodU is K-O-D-U, that is kaa-oo-dee-uu.',
              text: 'Teacher Insight: The Spoken Alphabet in Estonian. Each letter is a quick snap: kaa for K, emm for M, err for R, ess for S. Spell a word by reading the names aloud.',
              examples: [
                { target: 'kaa', pron: 'KAH', en: 'the letter K' },
                { target: 'emm', pron: 'EHMM', en: 'the letter M' },
                { target: 'err', pron: 'EHRR', en: 'the letter R (rolled tongue)' },
                { target: 'ess', pron: 'EHSS', en: 'the letter S' },
                { target: 'K-O-D-U', pron: 'kaa-oo-dee-uu', en: 'spelling "kodu" (home)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Spoken Alphabet in Estonian.', lang: 'en' },
                { text: 'Each letter name is a quick snap. K is', lang: 'en' },
                { text: 'kaa,', lang: 'et' },
                { text: 'M is', lang: 'en' },
                { text: 'emm,', lang: 'et' },
                { text: 'and S is', lang: 'en' },
                { text: 'ess.', lang: 'et' },
                { text: 'To spell home, just read the names:', lang: 'en' },
                { text: 'K-O-D-U.', lang: 'et' }
              ]
            };
          }

          // 16. Digital symbols: @ . - / _
          if (a.match(/\b(ätt|punkt|kriips|kaldkriips|alakriips)\b/)) {
            return {
              key: 'et_email_symbols',
              grammar: 'Digital characters are read with dedicated names in Estonian: @ is ätt, . is punkt, - is kriips, / is kaldkriips, and _ is alakriips.',
              child: 'The Address Pieces: when you read an email aloud, name each piece: ätt for at, punkt for dot, kriips for hyphen. Read it piece by piece, then as one string.',
              text: 'Teacher Insight: Digital Symbols in Estonian. Read an email aloud piece by piece: maria ätt example punkt ee.',
              examples: [
                { target: 'ätt', pron: 'AHTT', en: 'at sign (@)' },
                { target: 'punkt', pron: 'POONKT', en: 'dot (.)' },
                { target: 'kriips', pron: 'KREEPS', en: 'hyphen (-)' },
                { target: 'kaldkriips', pron: 'KAHLD-kreeps', en: 'slash (/)' },
                { target: 'alakriips', pron: 'AH-lah-kreeps', en: 'underscore (_)' }
              ],
              parts: [
                { text: 'Teacher Insight: Digital Symbols in Estonian.', lang: 'en' },
                { text: 'The at sign is', lang: 'en' },
                { text: 'ätt,', lang: 'et' },
                { text: 'the dot is', lang: 'en' },
                { text: 'punkt,', lang: 'et' },
                { text: 'and the hyphen is', lang: 'en' },
                { text: 'kriips.', lang: 'et' }
              ]
            };
          }

          // 17. The Teens suffix -teist (The Second Shelf)
          if (a.match(/\b(üksteist|kaksteist|kolmteist|neliteist|viisteist|kuusteist|seitseteist|kaheksateist|üheksateist)\b/)) {
            return {
              key: 'et_teens_teist',
              grammar: 'The numerals 11-19 are formed as the unit digit plus the postpositional element -teist, a fossilised partitive of teine ("the second"), meaning "of the second ten". The digit keeps its basic form.',
              child: 'The Second Shelf: imagine one shelf holding a complete box of ten. To count 11, 12, 13, you reach onto the second shelf and say what you take: üks teist means one of the second ten. So üksteist is eleven, kaksteist is twelve, kolmteist is thirteen.',
              text: 'Teacher Insight: The Teen Suffix in Estonian. Reach onto the second shelf of ten and say the digit: üksteist (11), kaksteist (12), kolmteist (13).',
              examples: [
                { target: 'üksteist', pron: 'EWKS-tayst', en: 'eleven (one from the second ten)' },
                { target: 'kaksteist', pron: 'KAHKS-tayst', en: 'twelve (two from the second ten)' },
                { target: 'kolmteist', pron: 'KOHLM-tayst', en: 'thirteen' },
                { target: 'viisteist', pron: 'VEES-tayst', en: 'fifteen' }
              ],
              parts: [
                { text: 'Teacher Insight: The Teen Suffix in Estonian.', lang: 'en' },
                { text: 'Reach onto the second shelf of ten and say the digit. Eleven is', lang: 'en' },
                { text: 'üksteist,', lang: 'et' },
                { text: 'twelve is', lang: 'en' },
                { text: 'kaksteist,', lang: 'et' },
                { text: 'and fifteen is', lang: 'en' },
                { text: 'viisteist.', lang: 'et' }
              ]
            };
          }

          // 18. The Tens element kümmend (The Sticker on Ten)
          if (/kümmend\b/.test(a)) {
            return {
              key: 'et_tens_kummend',
              grammar: 'The tens 20-90 are formed as the unit digit plus kümmend, a shortened partitive form of kümme ("ten"). Because the quantity is greater than one, the counting law forces kümme into its partitive shape inside the compound.',
              child: 'The Sticker Strikes Again: you already know that from 2 upward the item wears a -t sticker. Here the item is the word ten itself, so kümme shrinks into its compound form: kaks + kümmend = kakskümmend. The same law that gave you kaks raamatut gives you kakskümmend.',
              text: 'Teacher Insight: The Tens Element in Estonian. Two tens is more than one ten, so ten shrinks: kakskümmend (20), kolmkümmend (30), viiskümmend (50).',
              examples: [
                { target: 'kakskümmend', pron: 'KAHKS-kewm-mend', en: 'twenty (two tens)' },
                { target: 'kolmkümmend', pron: 'KOHLM-kewm-mend', en: 'thirty (three tens)' },
                { target: 'viiskümmend', pron: 'VEES-kewm-mend', en: 'fifty (five tens)' },
                { target: 'kakskümmend eurot', pron: 'KAHKS-kewm-mend EH-oo-roht', en: 'twenty euros' }
              ],
              parts: [
                { text: 'Teacher Insight: The Tens Element in Estonian.', lang: 'en' },
                { text: 'Two tens is more than one ten, so ten shrinks. Twenty is', lang: 'en' },
                { text: 'kakskümmend,', lang: 'et' },
                { text: 'thirty is', lang: 'en' },
                { text: 'kolmkümmend,', lang: 'et' },
                { text: 'and fifty is', lang: 'en' },
                { text: 'viiskümmend.', lang: 'et' }
              ]
            };
          }

          // 19. Hundreds & thousands: sada, kakssada, tuhat
          if (a.match(/\b(sada|kakssada|kolmsada|tuhat)\b/)) {
            return {
              key: 'et_hundreds_thousands',
              grammar: 'The units sada (100) and tuhat (1000) follow the same law: they take their compound forms after any numeral greater than one (kakssada, kaks tuhat), while remaining basic after üks.',
              child: 'The Same Old Sticker: this is the exact sticker you put on a book (kaks raamatut) and on ten (kakskümmend). Now it goes onto a hundred: kaks sada = kakssada, and onto a thousand: kaks tuhat. One rule, used again and again.',
              text: 'Teacher Insight: Hundreds and Thousands in Estonian. The sticker never changes: kaks raamatut, kakskümmend, kakssada, kaks tuhat.',
              examples: [
                { target: 'sada', pron: 'SAH-dah', en: 'one hundred (plain, after one)' },
                { target: 'kakssada', pron: 'KAHKS-sah-dah', en: 'two hundred' },
                { target: 'tuhat', pron: 'TOO-haht', en: 'one thousand (plain, after one)' },
                { target: 'kaks tuhat', pron: 'KAHKS TOO-haht', en: 'two thousand (two words)' },
                { target: 'kolmsada viiskümmend', pron: 'KOHLM-sah-dah VEES-kewm-mend', en: 'three hundred fifty' }
              ],
              parts: [
                { text: 'Teacher Insight: Hundreds and Thousands in Estonian.', lang: 'en' },
                { text: 'The same sticker you know goes onto a hundred. One hundred is', lang: 'en' },
                { text: 'sada,', lang: 'et' },
                { text: 'two hundred is', lang: 'en' },
                { text: 'kakssada.', lang: 'et' },
                { text: 'One thousand is', lang: 'en' },
                { text: 'tuhat,', lang: 'et' },
                { text: 'and two thousand is', lang: 'en' },
                { text: 'kaks tuhat.', lang: 'et' }
              ]
            };
          }

          // 20. The Ordinal Ladder: esimene, teine, kolmas...
          if (a.match(/\b(esimene|teine|kolmas|neljas|viies|esimest|teisel|kolmandal|neljandal)\b/)) {
            return {
              key: 'et_ordinals',
              grammar: 'Estonian ordinals are a separate word family: üks to esimene and kaks to teine are suppletive, while kolm to kolmas, neli to neljas and viis to viies follow the -s ordinal pattern. Ordinals also inflect in the case the sentence requires (teisel korrusel).',
              child: 'The Race Podium: the runner at the very front is esimene (first), the one behind is teine (second), then kolmas, neljas, viies. The first two are special little words you simply learn; from third onward they all end in -s.',
              text: 'Teacher Insight: The Ordinal Ladder in Estonian. The race podium words: esimene (first), teine (second), kolmas (third), neljas (fourth), viies (fifth).',
              examples: [
                { target: 'esimene', pron: 'EH-see-meh-neh', en: 'first' },
                { target: 'teine', pron: 'TAY-neh', en: 'second' },
                { target: 'kolmas', pron: 'KOHL-mahs', en: 'third' },
                { target: 'neljas', pron: 'NEHL-yahs', en: 'fourth' },
                { target: 'viies', pron: 'VEE-ehs', en: 'fifth' },
                { target: 'teisel korrusel', pron: 'TAY-sehl KOHR-roo-sehl', en: 'on the second floor' }
              ],
              parts: [
                { text: 'Teacher Insight: The Ordinal Ladder in Estonian.', lang: 'en' },
                { text: 'Think of a race podium. First is', lang: 'en' },
                { text: 'esimene,', lang: 'et' },
                { text: 'second is', lang: 'en' },
                { text: 'teine,', lang: 'et' },
                { text: 'third is', lang: 'en' },
                { text: 'kolmas,', lang: 'et' },
                { text: 'and on the second floor is', lang: 'en' },
                { text: 'teisel korrusel.', lang: 'et' }
              ]
            };
          }

          // 21. Estonian Spoken Past Participle Clipping: -nud -> -nd (olnd, teind, läind, tulnd, näind, saand, polnd)
          if (a.match(/\b(olnd|teind|läind|tulnd|näind|kuulnd|saand|söönd|joond|polnd)\b/)) {
            return {
              key: 'et_register_participle_nd',
              grammar: 'In spontaneous colloquial Estonian (kõnekeel), the past active participle suffix -nud undergoes syncope, losing the unstressed vowel -u- and contracting into the consonant cluster -nd (olnud -> olnd, teinud -> teind, ei olnud -> polnud -> polnd).',
              child: 'The Clipped Cape Rule (-nud -> -nd): In a formal storybook, the past participle wears a long flowing cape ending in -nud (olnud, teinud, läinud). Out on the street, the middle -u- gets clipped off so the word can run faster: olnd, teind, läind, polnd!',
              text: 'Teacher Insight: The Clipped Cape Rule in spoken Estonian. In fast conversation, the past ending -nud drops its u and clips into -nd. Compare: Ma olen seda näinud becomes Ma olen seda näind. And Ma ei ole seda teinud becomes Ma pole seda teind.',
              examples: [
                { target: 'Ma olen seda näinud.', pron: 'Mah OH-lehn SEH-dah NÄI-nood', en: 'I have seen that (standard kirjakeel: -nud).' },
                { target: 'Ma olen seda näind.', pron: 'Mah OH-lehn SEH-dah NÄIND', en: 'I have seen that (colloquial kõnekeel: -nd).' },
                { target: 'Ma ei ole seda teinud.', pron: 'Mah ay OH-leh SEH-dah TAY-nood', en: 'I have not done that (standard).' },
                { target: 'Ma pole seda teind.', pron: 'Mah POH-leh SEH-dah TAYND', en: 'I haven\'t done that (colloquial).' }
              ],
              parts: [
                { text: 'Teacher Insight: The Clipped Cape Rule in spoken Estonian.', lang: 'en' },
                { text: 'In fast conversation, the past ending -nud clips off its vowel and becomes -nd. Compare standard Estonian:', lang: 'en' },
                { text: 'Ma olen seda näinud.', lang: 'et' },
                { text: 'Versus colloquial spoken Estonian:', lang: 'en' },
                { text: 'Ma olen seda näind.', lang: 'et' },
                { text: 'And in the negative:', lang: 'en' },
                { text: 'Ma pole seda teind.', lang: 'et' }
              ]
            };
          }

          // 22. Estonian Colloquial Conditional Flattening (-ks across all persons)
          if (a.match(/\b(ma|sa|me|te|nad)\s+(oleks|teeks|tahaks|saaks|läheks|tuleks)\b/)) {
            return {
              key: 'et_register_conditional_ks',
              grammar: 'While literary Estonian inflects the conditional mood for person (oleksin, oleksid, oleksime, oleksite), colloquial spoken Estonian commonly uses the bare -ks stem across all persons alongside an overt subject pronoun (ma oleks, sa tahaks, me teeks).',
              child: 'The One-Size-Fits-All Hoodie (-ks): In formal writing, every person sews a personal nametag onto the -ks conditional (ma tahaksin, me teeksime). In casual speech, everyone wears the exact same comfortable -ks hoodie — the pronoun (ma, sa, me) already tells who is speaking!',
              text: 'Teacher Insight: The One-Size-Fits-All Conditional in spoken Estonian. In casual speech, personal endings drop off the conditional -ks: Ma tahaksin minna becomes Ma tahaks minna, and Me teeksime seda becomes Me teeks seda.',
              examples: [
                { target: 'Ma tahaksin minna.', pron: 'Mah TAH-hahk-seen MEEN-nah', en: 'I would like to go (formal written: -ksin).' },
                { target: 'Ma tahaks minna.', pron: 'Mah TAH-hahks MEEN-nah', en: 'I would like to go (colloquial spoken: bare -ks).' },
                { target: 'Me teeksime seda.', pron: 'Meh TEHK-see-meh SEH-dah', en: 'We would do that (formal written: -ksime).' },
                { target: 'Me teeks seda.', pron: 'Meh TEHKS SEH-dah', en: 'We would do that (colloquial spoken: bare -ks).' }
              ],
              parts: [
                { text: 'Teacher Insight: The One-Size-Fits-All Conditional in Estonian.', lang: 'en' },
                { text: 'In casual speech, personal endings drop off the -ks conditional. Compare formal:', lang: 'en' },
                { text: 'Ma tahaksin minna.', lang: 'et' },
                { text: 'Versus colloquial spoken:', lang: 'en' },
                { text: 'Ma tahaks minna.', lang: 'et' },
                { text: 'And for we:', lang: 'en' },
                { text: 'Me teeks seda.', lang: 'et' }
              ]
            };
          }

          // 23. Estonian Spoken Tens Contraction (-kümmend -> -kend)
          if (a.match(/\b(kakskend|kolmkend|nelikend|viiskend|kuuskend|seitsekend|kaheksakend|üheksakend)\b/)) {
            return {
              key: 'et_register_tens_kend',
              grammar: 'In spoken Estonian, the tens suffix -kümmend contracts to -kend (kakskümmend -> kakskend, kolmkümmend -> kolmkend, viiskümmend -> viiskend) in rapid counting, prices, and digital clock expressions.',
              child: 'The Fast Cashier Rule (-kümmend -> -kend): At the market or on the bus, nobody wants to pronounce all three syllables of -küm-mend. Speakers zip it shut into one crisp syllable: -kend! Kakskend (20), kolmkend (30), viiskend (50).',
              text: 'Teacher Insight: The Fast Cashier Rule in spoken Estonian. In everyday prices and clock times, -kümmend contracts to -kend: kakskümmend becomes kakskend, and viiskümmend becomes viiskend.',
              examples: [
                { target: 'See maksab kakskümmend eurot.', pron: 'See MAHK-sahb KAHKS-kewm-mend EH-oo-roht', en: 'That costs twenty euros (standard).' },
                { target: 'See maksab kakskend eurot.', pron: 'See MAHK-sahb KAHKS-kehnd EH-oo-roht', en: 'That costs twenty euros (spoken -kend).' },
                { target: 'Viiskend senti.', pron: 'VEES-kehnd SEHN-tee', en: 'Fifty cents (spoken -kend).' }
              ],
              parts: [
                { text: 'Teacher Insight: The Fast Cashier Rule in spoken Estonian.', lang: 'en' },
                { text: 'In everyday prices and clock times, -kümmend contracts to -kend. Compare standard:', lang: 'en' },
                { text: 'See maksab kakskümmend eurot.', lang: 'et' },
                { text: 'Versus spoken:', lang: 'en' },
                { text: 'See maksab kakskend eurot.', lang: 'et' }
              ]
            };
          }

          // 11. Estonian Negative Contraction: pole (ei ole -> pole)
          if (a.match(/\b(pole|pole siin|pole kodus|pole aega|pole raha)\b/)) {
            return {
              key: 'et_spoken_neg_pole',
              grammar: 'In standard written Estonian (kirjakeel), negation of the verb olema uses two words: "ei ole" (is not / am not / are not). In spoken and informal Estonian (kõnekeel), these merge into the single contraction "pole".',
              child: 'The Quick Snap Rule: In everyday conversational Estonian, instead of saying two separate words "ei ole", Estonians snap them together into one quick, friendly word: "pole"! Compare: "Ma ei ole siin" -> "Ma pole siin!"',
              text: 'Teacher Insight: The Universal Negative Contraction in Estonian. In spoken Estonian, ei ole snaps into pole! Ma ei ole siin becomes Ma pole siin! And Mul ei ole aega becomes Mul pole aega!',
              examples: [
                { target: 'Ma ei ole siin.', pron: 'Mah ay OH-leh seen', en: 'I am not here (formal book Estonian: kirjakeel)' },
                { target: 'Ma pole siin!', pron: 'Mah POH-leh seen', en: 'I am not here (living spoken Estonian: kõnekeel)' },
                { target: 'Ta ei ole kodus.', pron: 'Tah ay OH-leh KOH-doos', en: 'She is not at home (formal book Estonian)' },
                { target: 'Ta pole kodus.', pron: 'Tah POH-leh KOH-doos', en: 'She is not at home (living spoken Estonian)' },
                { target: 'Mul ei ole aega.', pron: 'Mool ay OH-leh EYE-gah', en: 'I have no time (formal book Estonian)' },
                { target: 'Mul pole aega.', pron: 'Mool POH-leh EYE-gah', en: 'I don\'t have time (living spoken Estonian)' }
              ],
              parts: [
                { text: 'Teacher Insight: The Quick Snap Rule in Estonian.', lang: 'en' },
                { text: 'In everyday conversational Estonian, instead of two separate words ei ole, Estonians snap them into one friendly word: pole. Compare: formal book Estonian is', lang: 'en' },
                { text: 'Ma ei ole siin.', lang: 'et' },
                { text: 'Versus living spoken Estonian:', lang: 'en' },
                { text: 'Ma pole siin!', lang: 'et' },
                { text: 'She is not at home in book Estonian is:', lang: 'en' },
                { text: 'Ta ei ole kodus.', lang: 'et' },
                { text: 'Versus living spoken Estonian:', lang: 'en' },
                { text: 'Ta pole kodus.', lang: 'et' },
                { text: 'And I don\'t have time:', lang: 'en' },
                { text: 'Mul pole aega.', lang: 'et' }
              ]
            };
          }
        } else if (coachKey === 'ne') {
          /* Nepali insights are matched on the Devanagari answer, and the order matters:
             the negations come before the copulas they negate, and the drill material that
             is **not a sentence** — a single letter, a digit, a bare pronoun, a bare copula
             form (Levels 1.1 and 1.2) — is matched before the word-order rule, which only
             fits a sentence. An unmatched prompt returns null and gets the plain stress
             line, rather than a lecture about a sentence it is not. */
          /* 1. The perfect and the ongoing form first, because a perfect sentence also
             contains छु/छौ/छन् and would otherwise be read as a plain state sentence
             (`मैले गरेको छु` is not "I am here"). Level 2's headline pattern. */
          if (/ेको छ|ेको छैन|ेको थियो|िरहेको|िरहेकी|दै छ/.test(a)) {
            return {
              key: 'ne_perfect_aspect',
              grammar: 'Nepali builds the perfect from the `-एको` participle plus the copula: `…ेको छ` (have done / is done), `…ेको थियो` (had done), `…ेको छैन` (have not). The ongoing form is `…िरहेको छ` or the shorter `…दै छ`. The participle agrees with the noun it describes, not with the subject.',
              child: 'The Finished Box and the Running Film: `…ेको छ` puts the action in a box that is already closed — गरेको छ, it is done. `…िरहेको छ` shows the film still running — गरिरहेको छ, it is going on right now. The box never opens again; the film keeps moving.',
              text: 'Teacher Insight: the perfect is a participle plus the to-be verb. I have done it is मैले गरेको छु — the participle गरेको carries the action and छु carries the person. For the past it becomes थियो: मैले गरेको थियो. And when it is still going on, Nepali uses the running form: ऊ काम गरिरहेको छ.',
              examples: [
                { target: 'मैले काम गरेको छु।', pron: 'MAI-le KAAM GA-re-ko chhu', en: 'I have done the work — the box is closed' },
                { target: 'मैले काम गरेको थिएँ।', pron: 'MAI-le KAAM GA-re-ko THI-en', en: 'I had done the work' },
                { target: 'ऊ काम गरिरहेको छ।', pron: 'oo KAAM GA-ri-ra-he-ko chha', en: 'He/she is working right now — the film is running' },
                { target: 'मैले खाना खाएको छैन।', pron: 'MAI-le KHAA-naa KHAA-e-ko CHAI-na', en: 'I have not eaten' }
              ],
              parts: [
                { text: 'Teacher Insight: the perfect puts the action in a closed box — the participle plus the to-be verb.', lang: 'en' },
                { text: 'मैले काम गरेको छु।', lang: 'ne' },
                { text: 'I have done the work. Still going on uses the running form instead:', lang: 'en' },
                { text: 'ऊ काम गरिरहेको छ।', lang: 'ne' },
                { text: 'He or she is working right now.', lang: 'en' }
              ]
            };
          }

          // 1. The two negatives: होइन (identity) vs छैन (state), with its person forms
          if (a.indexOf('होइन') !== -1 || a.indexOf('छैन') !== -1) {
            return {
              key: 'ne_negation_hoina_chaina',
              grammar: 'होइन negates the identifying copula (हो/हुन्) and never changes; छैन negates the existential copula (छ) and inflects for person: छैन, छैनौ, छैनौं, छैनन् (respectful हुनुहुन्न).',
              child: 'Tearing the Badge or Reading Zero: to say what something is not, you tear up the badge with होइन. To say someone is not here or not in that state, the thermometer reads zero with छैन.',
              text: 'Teacher Insight: two negatives, because Nepali has two verbs for is. This is not a house is यो घर होइन। He is not at home is ऊ घरमा छैन। The zero form also changes with the person: I am not here is छैन, you are not here is छैनौ, they are not here is छैनन्.',
              examples: [
                { target: 'यो घर होइन।', pron: 'yo GHAR HOI-na', en: 'This is not a house. (badge torn)' },
                { target: 'ऊ घरमा छैन।', pron: 'oo GHAR-maa CHAI-na', en: 'He/she is not at home. (zero reading)' },
                { target: 'तिमी यहाँ छैनौ।', pron: 'ti-MEE ya-HAAN CHAI-nau', en: 'You are not here. (person form)' },
                { target: 'उनीहरू यहाँ छैनन्।', pron: 'u-NEE-ha-roo ya-HAAN CHAI-nan', en: 'They are not here. (plural form)' },
                { target: 'उहाँ घरमा हुनुहुन्न।', pron: 'u-HAAN GHAR-maa hu-nu-HUN-na', en: 'He/she is not at home. (respectful)' }
              ],
              parts: [
                { text: 'Teacher Insight: two negatives in Nepali.', lang: 'en' },
                { text: 'To say what something is not, tear up the badge:', lang: 'en' },
                { text: 'यो घर होइन।', lang: 'ne' },
                { text: 'This is not a house. To say someone is not here, the thermometer reads zero:', lang: 'en' },
                { text: 'ऊ घरमा छैन।', lang: 'ne' },
                { text: 'He is not at home. And the zero reading changes with the person — you are not here:', lang: 'en' },
                { text: 'तिमी यहाँ छैनौ।', lang: 'ne' },
                { text: 'They are not here:', lang: 'en' },
                { text: 'उनीहरू यहाँ छैनन्।', lang: 'ne' }
              ]
            };
          }

          // 2. The respect ladder
          if (a.indexOf('हुनुहुन्छ') !== -1 || a.indexOf('हुनुहुन्न') !== -1 || a.indexOf('उहाँ') !== -1 || a.indexOf('तपाईं') !== -1) {
            return {
              key: 'ne_respect_ladder',
              grammar: 'Nepali marks honorificity, not gender: तिमी/छौ (familiar) → तपाईं/हुनुहुन्छ (respectful), and in the third person ऊ/छ → उहाँ/हुनुहुन्छ.',
              child: 'The Respect Ladder: the higher the rung, the longer the verb. A friend gets छ, an elder gets हुनुहुन्छ — respect is literally extra syllables.',
              text: 'Teacher Insight: the respect ladder in Nepali. He is at home, to a friend, is ऊ घरमा छ। To someone you respect, it becomes उहाँ घरमा हुनुहुन्छ। When you are unsure, choose तपाईं and हुनुहुन्छ — those can never offend.',
              examples: [
                { target: 'ऊ घरमा छ।', pron: 'oo GHAR-maa chha', en: 'He/she is at home. (friend)' },
                { target: 'उहाँ घरमा हुनुहुन्छ।', pron: 'u-HAAN GHAR-maa hu-nu-HUN-chha', en: 'He/she is at home. (respected)' },
                { target: 'तपाईं यहाँ हुनुहुन्छ?', pron: 'ta-PAA-een ya-HAAN hu-nu-HUN-chha', en: 'Are you here? (polite)' },
                { target: 'तिमी यहाँ छौ?', pron: 'ti-MEE ya-HAAN chhau', en: 'Are you here? (friendly)' }
              ],
              parts: [
                { text: 'Teacher Insight: the respect ladder in Nepali.', lang: 'en' },
                { text: 'To a friend, he is at home is:', lang: 'en' },
                { text: 'ऊ घरमा छ।', lang: 'ne' },
                { text: 'To someone you respect, the same sentence grows a longer verb:', lang: 'en' },
                { text: 'उहाँ घरमा हुनुहुन्छ।', lang: 'ne' },
                { text: 'Are you here, asked politely:', lang: 'en' },
                { text: 'तपाईं यहाँ हुनुहुन्छ?', lang: 'ne' },
                { text: 'And between friends:', lang: 'en' },
                { text: 'तिमी यहाँ छौ?', lang: 'ne' }
              ]
            };
          }

          // 3. The possessive coats
          if (a.indexOf('मेरो') !== -1 || a.indexOf('मेरी') !== -1 || a.indexOf('मेरा') !== -1 || a.indexOf('तिम्रो') !== -1 || a.indexOf('तिम्री') !== -1 || a.indexOf('उसको') !== -1 || a.indexOf('उनको') !== -1) {
            return {
              key: 'ne_possessive_coats',
              grammar: 'A possessive agrees with the thing possessed, not with the owner: मेरो before an ordinary noun, मेरी before a feminine noun, मेरा before a plural.',
              child: 'Three Coats: my puts on a coat that matches what it owns — a plain coat for my house, a pink coat for my sister, a wide coat for my friends.',
              text: 'Teacher Insight: three coats of my. My house is मेरो घर। My elder sister is मेरी दिदी। My friends is मेरा साथीहरू। The owner never changes the coat — the thing owned does.',
              examples: [
                { target: 'मेरो घर', pron: 'MEH-ro GHAR', en: 'my house (ordinary)' },
                { target: 'मेरी दिदी', pron: 'MEH-ree DEE-dee', en: 'my elder sister (feminine)' },
                { target: 'मेरा साथीहरू', pron: 'MEH-raa SAA-thee-ha-roo', en: 'my friends (plural)' },
                { target: 'उनको किताब', pron: 'UN-ko ki-TAAB', en: 'his/her book (respectful)' }
              ],
              parts: [
                { text: 'Teacher Insight: the three coats of my in Nepali.', lang: 'en' },
                { text: 'An ordinary thing takes the plain coat. My house:', lang: 'en' },
                { text: 'मेरो घर।', lang: 'ne' },
                { text: 'A feminine thing takes the pink coat. My elder sister:', lang: 'en' },
                { text: 'मेरी दिदी।', lang: 'ne' },
                { text: 'More than one thing takes the wide coat. My friends:', lang: 'en' },
                { text: 'मेरा साथीहरू।', lang: 'ne' }
              ]
            };
          }

          // 4. The existential copula and its person forms
          /* The copula must be a **word** of the sentence, not a fragment inside one:
             `चाहन्छु` ends in छु but is not a copula, and reading it as one told a learner
             drilling "I want to go home" about the thermometer. */
          if (a.split(/\s+/).some(function (w) {
            return /^(छु|छौ|छ|छौं|छन्|हुनुहुन्छ|हुनुहुन्न|छैन|छैनौ|छैनौं|छैनन्|छिन्|छस्)$/.test(w.replace(/[।,.!?]/g, ''));
          })) {
            return {
              key: 'ne_state_chha',
              grammar: 'The existential copula agrees with the subject person: छु (I), छौ (you, familiar), छ (he/she), छौं (we), छन् (they); a respected subject takes हुनुहुन्छ.',
              child: 'The Thermometer Changes Numbers: the reading depends on who is being read. I am here is छु, you are here is छौ, they are here is छन् — one thermometer, a different number each time.',
              text: 'Teacher Insight: the thermometer in Nepali. It reports where someone is or how they are, and it changes with the person: I am here is म यहाँ छु, you are here is तिमी यहाँ छौ, we are here is हामी यहाँ छौं, they are here is उनीहरू यहाँ छन्.',
              examples: [
                { target: 'म यहाँ छु।', pron: 'ma ya-HAAN chhu', en: 'I am here.' },
                { target: 'तिमी यहाँ छौ।', pron: 'ti-MEE ya-HAAN chhau', en: 'You are here.' },
                { target: 'ऊ यहाँ छ।', pron: 'oo ya-HAAN chha', en: 'He/she is here.' },
                { target: 'हामी यहाँ छौं।', pron: 'HAA-mee ya-HAAN chhaun', en: 'We are here.' },
                { target: 'उनीहरू यहाँ छन्।', pron: 'u-NEE-ha-roo ya-HAAN chhan', en: 'They are here.' }
              ],
              parts: [
                { text: 'Teacher Insight: the thermometer verb in Nepali.', lang: 'en' },
                { text: 'It tells you where or how someone is, and it changes with the person. I am here:', lang: 'en' },
                { text: 'म यहाँ छु।', lang: 'ne' },
                { text: 'You are here:', lang: 'en' },
                { text: 'तिमी यहाँ छौ।', lang: 'ne' },
                { text: 'We are here:', lang: 'en' },
                { text: 'हामी यहाँ छौं।', lang: 'ne' },
                { text: 'They are here:', lang: 'en' },
                { text: 'उनीहरू यहाँ छन्।', lang: 'ne' }
              ]
            };
          }

          /* 6. Levels 1.1 and 1.2 drill material that is not a sentence at all — a single
             letter, a digit, a bare pronoun or a bare copula form. Each of those has its
             own mental model, and the word-order rule below is simply wrong for them
             (`अ` is not a sentence). Match them first; the tail rule is then guarded so a
             non-sentence gets no lecture rather than a misleading one. */
          if (/^[\u0900-\u097f\u0966-\u096f]{1,3}$/.test(a.trim()) && !/[\u0966-\u096f]/.test(a)) {
            return {
              key: 'ne_script_letter',
              grammar: 'In Devanagari the letter carries both shape and sound. A consonant is a full syllable with an inherent ‘a’ (क = ka); a vowel sign (matra) replaces that ‘a’ (कि = ki). Aspiration (क/ख) and retroflexion (त/ट) are different letters, not accents — they change the word.',
              child: 'The Letter Factory: the shape you see IS the sound you say. Every consonant comes off the line already holding an ‘a’ — put a vowel sign on it and you swap that ‘a’ for the new vowel, keeping the consonant exactly as it was.',
              text: 'Teacher Insight: one letter, one sound. This consonant comes with a built-in a, so क is ka. Change the vowel sign and only the vowel changes: कि is ki, कु is ku. Aspiration and the curled tongue are separate letters too — क and ख are different sounds, and त (tongue on the teeth) is not ट (tongue curled back).',
              examples: [
                { target: 'क', pron: 'ka', en: 'the consonant alone — it already contains an a' },
                { target: 'कि', pron: 'ki', en: 'the same consonant, vowel sign changed' },
                { target: 'ख', pron: 'kha', en: 'the aspirated partner — say it with a puff of air' },
                { target: 'ट', pron: 'ta', en: 'the curled-tongue (retroflex) t — not the same as त' }
              ],
              parts: [
                { text: 'Teacher Insight: in Devanagari one letter is one sound, and a consonant already holds an a.', lang: 'en' },
                { text: 'क', lang: 'ne' },
                { text: 'That is ka — the consonant plus its built-in a. Change the vowel sign and only the vowel moves:', lang: 'en' },
                { text: 'कि', lang: 'ne' },
                { text: 'ki. And two letters that look close are different sounds. This one is aspirated:', lang: 'en' },
                { text: 'ख', lang: 'ne' },
                { text: 'kha, with a puff of air. This one puts the tongue on the teeth:', lang: 'en' },
                { text: 'त', lang: 'ne' },
                { text: 'and this one curls it back:', lang: 'en' },
                { text: 'ट', lang: 'ne' }
              ]
            };
          }

          if (/[\u0966-\u096f]/.test(a)) {
            return {
              key: 'ne_dev_digits',
              grammar: 'Devanagari has its own digits (० १ २ ३ ४ ५ ६ ७ ८ ९) — what you read on a price board or a bus is not what you say. The written digit and the spoken word are two separate things a learner must join.',
              child: 'Two Racks, One Number: the digit is the shelf label you READ, the word is what you SAY out loud. Prices, bus numbers and dates are all written in these digits, so learn to read them as shapes: १ is one stroke, २ is a curve with a tail.',
              text: 'Teacher Insight: these are the Devanagari digits — read them as shapes, then say the number. १ is one, २ is two, ३ is three. Prices, dates and bus numbers in Nepal are written with them, so recognising the shape is enough to start with; the number word is what you say aloud.',
              examples: [
                { target: '१', pron: 'ek', en: 'the digit one — a single stroke' },
                { target: '२', pron: 'dui', en: 'the digit two — a curve with a tail' },
                { target: '५', pron: 'paanch', en: 'the digit five — like the letter स with a top bar' },
                { target: '९', pron: 'nau', en: 'the digit nine — ३ turned around' }
              ],
              parts: [
                { text: 'Teacher Insight: Devanagari writes its own digits, and they are still everywhere in Nepal — prices, bus numbers and dates.', lang: 'en' },
                { text: '१', lang: 'ne' },
                { text: 'One, a single stroke. This is two, a curve with a tail:', lang: 'en' },
                { text: '२', lang: 'ne' },
                { text: 'Two. Read the shape first, then say the word.', lang: 'en' }
              ]
            };
          }

          if (/^(म|हामी|तँ|तिमी|तपाईं|तपाईंहरू|ऊ|उनी|उहाँ|यो|त्यो|यी|ती|उनीहरू|यिनीहरू|तिनीहरू|उहाँहरू|मेरो|तिम्रो|उसको|उनको|हाम्रो|तपाईंको)$/.test(a.trim())) {
            return {
              key: 'ne_pronoun_rack',
              grammar: 'Nepali pronouns encode respect and distance, not gender: तँ (intimate) → तिमी (familiar) → तपाईं (respectful) → तपाईंहरू (respectful plural), and the third person mirrors it, ऊ → उनी → उहाँ. The verb must climb to the same rung.',
              child: 'The Respect Ladder: the same you changes its coat depending on who you speak to. A friend gets a short coat — तिमी with छौ. An elder gets a long one — तपाईं with हुनुहुन्छ. Climb the ladder as high as you are unsure.',
              text: 'Teacher Insight: the pronoun is a rung on the respect ladder, and the verb climbs with it. To a friend, you are तिमी and the verb is छौ. To someone you respect, you are तपाईं and the verb becomes हुनुहुन्छ. In the third person, ऊ is plain he or she, and उहाँ is the respectful one — Nepali marks respect where English marks gender.',
              examples: [
                { target: 'तिमी', pron: 'ti-MEE', en: 'you — familiar, a friend your age' },
                { target: 'तपाईं', pron: 'ta-PAA-een', en: 'you — respectful, and the safe choice' },
                { target: 'ऊ', pron: 'oo', en: 'he or she — neutral, no gender inside' },
                { target: 'उहाँ', pron: 'u-HAAN', en: 'he or she — respectful' }
              ],
              parts: [
                { text: 'Teacher Insight: Nepali pronouns show respect, not gender.', lang: 'en' },
                { text: 'तिमी', lang: 'ne' },
                { text: 'is you to a friend. To someone you respect it is this one:', lang: 'en' },
                { text: 'तपाईं', lang: 'ne' },
                { text: 'And in the third person there is no he or she — the same word covers both:', lang: 'en' },
                { text: 'ऊ', lang: 'ne' },
                { text: 'and with respect, this one:', lang: 'en' },
                { text: 'उहाँ', lang: 'ne' }
              ]
            };
          }

          if (/^(छु|छौ|छ|छौं|छन्|हो|हुँ|हौ|हौं|हुन्|हुनुहुन्छ|हुनुहुन्न|छैन|होइन|होइनन्|छैनौ|छैनौं|छैनन्)$/.test(a.trim())) {
            return {
              key: 'ne_copula_matrix',
              grammar: 'छ reports state or place and takes the person (छु, छौ, छ, छौं, छन्); हुनु marks identity and does the same (हुँ, हौ, हो, हौं, हुन्). One verb changes shape with the speaker, the other labels what something is.',
              child: 'Badge or Thermometer: the thermometer reading belongs to a person, so it changes shape — I am is छु, you are is छौ, they are is छन्. The badge does not belong to the speaker, so it stays हो while the person changes around it.',
              text: 'Teacher Insight: one verb, five coats. The person ending changes the whole verb: I am is छु, you are is छौ, he or she is is छ, we are is छौं, they are is छन्. Identity works the same way with हुनु — I am (a teacher) is हुँ, you are is हौ, he or she is is हो.',
              examples: [
                { target: 'म यहाँ छु।', pron: 'ma ya-HAAN chhu', en: 'I am here — the person ending is छु' },
                { target: 'तिमी यहाँ छौ।', pron: 'ti-MEE ya-HAAN chhau', en: 'you are here — छौ' },
                { target: 'उनीहरू यहाँ छन्।', pron: 'u-NEE-ha-roo ya-HAAN chhan', en: 'they are here — छन्' },
                { target: 'म शिक्षक हुँ।', pron: 'ma SHIK-shak hun', en: 'I am a teacher — identity uses हुँ' }
              ],
              parts: [
                { text: 'Teacher Insight: the to-be verb changes shape with the person.', lang: 'en' },
                { text: 'म यहाँ छु।', lang: 'ne' },
                { text: 'I am here. For you it becomes:', lang: 'en' },
                { text: 'तिमी यहाँ छौ।', lang: 'ne' },
                { text: 'And for they:', lang: 'en' },
                { text: 'उनीहरू यहाँ छन्।', lang: 'ne' }
              ]
            };
          }

          // 5. Level 3's frame: a verb in its -न form plus a helper that carries the mood
          if (/(^|\s)चाहन्छु|(^|\s)चाहन्छ|(^|\s)सक्छु|(^|\s)सक्छौ|(^|\s)सक्छ|(^|\s)सक्दिनँ|(^|\s)सक्दैन|(^|\s)मन लाग्छ|(^|\s)थाल्छु|(^|\s)छोड्छु/.test(a) && /(^|\s)जान|(^|\s)खान|(^|\s)गर्न|(^|\s)पढ्न|(^|\s)लेख्न|(^|\s)बोल्न|(^|\s)आउन|(^|\s)हेर्न|(^|\s)सिक्न|(^|\s)भन्न|(^|\s)किन्न|(^|\s)दिन|(^|\s)लिन|(^|\s)बस्न|(^|\s)फर्क|(^|\s)कुरा/.test(a)) {
            return {
              key: 'ne_infinitive_frame',
              grammar: 'When a second verb carries the mood, the first verb goes into its `-न` form and stops agreeing with anyone: `जानु` becomes `जान` before `चाहन्छु`, `सक्छु`, `पर्छ`, `मिल्छ`. The helper is the only word that takes the person ending.',
              child: 'The Tugboat and the Barge: the helper — want, can, must — is the tugboat, and it carries the person. The other verb rides behind as a barge with no ending of its own: I want to go is जान चाहन्छु — go, I want. The barge never changes, only the tug does.',
              text: 'Teacher Insight: two verbs in a row, and only the second one changes. Take the dictionary coat off the first verb — जानु becomes जान — and let the helper do all the work: जान चाहन्छु (I want to go), जान सक्छु (I can go), जान सक्दिनँ (I cannot go). Change the person and only the helper moves: उ जान चाहन्छ.',
              examples: [
                { target: 'म घर जान चाहन्छु।', pron: 'ma GHAR JAA-na CHAA-han-chhu', en: 'I want to go home — the barge does not change' },
                { target: 'म जान सक्दिनँ।', pron: 'ma JAA-na SAK-di-na', en: 'I cannot go — the helper carries the negative' },
                { target: 'उ पढ्न चाहन्छ।', pron: 'oo PADH-na CHAA-han-chha', en: 'He wants to read — the person ending moved to the helper' },
                { target: 'हामी कुरा गर्न सक्छौं।', pron: 'HAA-mee KU-raa GAR-na SAK-chhaun', en: 'We can talk' }
              ],
              parts: [
                { text: 'Teacher Insight: two verbs, and only the helper takes the person ending.', lang: 'en' },
                { text: 'म घर जान चाहन्छु।', lang: 'ne' },
                { text: 'I want to go home. The first verb loses its dictionary ending and never moves again. I cannot go:', lang: 'en' },
                { text: 'म जान सक्दिनँ।', lang: 'ne' },
                { text: 'The helper carries both the person and the negative.', lang: 'en' }
              ]
            };
          }

          // 6. Level 3's other frame: comparison
          if (a.indexOf('भन्दा') !== -1 || a.indexOf('सबैभन्दा') !== -1 || a.indexOf('जस्तै') !== -1 || a.indexOf('जत्तिकै') !== -1) {
            return {
              key: 'ne_comparison',
              grammar: 'Comparison uses `भन्दा` (“than”) after the thing being compared with, and the adjective stays unchanged: `यो त्यो भन्दा ठूलो छ` — this, than that, big is. The superlative is `सबैभन्दा` (“than all”). Equality uses `जस्तै` / `जत्तिकै`, and `भन्दा` also covers “more than” with quantity.',
              child: 'The Measuring Stick: put the second thing first, hand it the stick — भन्दा — and then say how the first one is. Bigger than that house is, literally, this, than that house, big is. The word bigger never changes; only the stick moves.',
              text: 'Teacher Insight: mark the comparison with भन्दा and leave the adjective alone. Bigger than my house is मेरो घर भन्दा ठूलो — the ठूलो stays exactly as it was. The best of all takes the whole set: सबैभन्दा राम्रो. And “like” is a different word: जस्तै, as in ऊ तिमी जस्तै छ.',
              examples: [
                { target: 'यो त्यो भन्दा ठूलो छ।', pron: 'yo TYO BHAN-daa THOO-lo chha', en: 'This is bigger than that — the stick is भन्दा' },
                { target: 'यो सबैभन्दा राम्रो छ।', pron: 'yo SAB-bai-bhan-daa RAAM-ro chha', en: 'This is the best of all' },
                { target: 'ऊ तिमी जस्तै छ।', pron: 'oo ti-MEE JAS-tai chha', en: 'He/she is like you — a different word from than' },
                { target: 'म तिमी जत्तिकै अग्लो छु।', pron: 'ma ti-MEE JAT-ti-kai AG-lo chhu', en: 'I am as tall as you' }
              ],
              parts: [
                { text: 'Teacher Insight: the comparison stick in Nepali is भन्दा, and the adjective itself never changes.', lang: 'en' },
                { text: 'यो त्यो भन्दा ठूलो छ।', lang: 'ne' },
                { text: 'This is bigger than that. The best of all takes the whole set:', lang: 'en' },
                { text: 'यो सबैभन्दा राम्रो छ।', lang: 'ne' },
                { text: 'And “like” is a separate word:', lang: 'en' },
                { text: 'ऊ तिमी जस्तै छ।', lang: 'ne' }
              ]
            };
          }

          if (/नुपर्छ|नु पर्छ|नुपर्थ्यो|न हुन्छ|न मिल्छ|न हुँदैन|बन्देज/.test(a)) {
            return {
              key: 'ne_obligation_permission',
              grammar: 'Necessity and permission hang off the `-न` form of the verb: `…नुपर्छ` must, `…न हुन्छ` may / is allowed, `…न मिल्छ` is possible-or-permitted, `…न हुँदैन` must not. The short `-नु` before `पर्छ` (`जानु पर्छ`) and the fused `जानुपर्छ` are the same thing.',
              child: 'The Gate and the Permission Slip: `नुपर्छ` is the gate that only opens one way — you must. `न हुन्छ` is the permission slip — you may. And `न हुँदैन` bolts the gate shut — you must not. The verb wears the same `-न` coat in all three.',
              text: 'Teacher Insight: put the verb in its -न form and let the second word decide the rule. I must go is म जानुपर्छ — or म जानु पर्छ, the same thing written apart. May I come in is म भित्र आउन हुन्छ? You must not is गर्न हुँदैन. The gate word carries the whole meaning; the verb never changes.',
              examples: [
                { target: 'म भोलि जानुपर्छ।', pron: 'ma BHO-li JAA-nu-par-chha', en: 'I must go tomorrow — the one-way gate' },
                { target: 'म भित्र आउन हुन्छ?', pron: 'ma BHI-tra AA-u-na HUN-chha', en: 'May I come in? — the permission slip' },
                { target: 'यहाँ धुम्रपान गर्न हुँदैन।', pron: 'ya-HAAN DHUM-ra-paan GAR-na HUN-dai-na', en: 'Smoking is not allowed here — the gate is bolted' },
                { target: 'मैले भोलि जानुपर्थ्यो।', pron: 'MAI-le BHO-li JAA-nu-par-thyo', en: 'I had to go tomorrow — the same gate in the past' }
              ],
              parts: [
                { text: 'Teacher Insight: necessity and permission come from the verb plus one gate word.', lang: 'en' },
                { text: 'म भोलि जानुपर्छ।', lang: 'ne' },
                { text: 'I must go tomorrow. For permission the gate word changes:', lang: 'en' },
                { text: 'म भित्र आउन हुन्छ?', lang: 'ne' },
                { text: 'May I come in? And to forbid it:', lang: 'en' },
                { text: 'यहाँ धुम्रपान गर्न हुँदैन।', lang: 'ne' }
              ]
            };
          }

          // 6. The identifying copula (and any other Nepali sentence): word order
          if (a.split(/\s+/).length >= 2) return {
            key: 'ne_verb_caboose',
            grammar: 'Nepali is Subject–Object–Verb: the finite verb is the last element of the sentence, and the identifying copula हो (plural हुन्) closes identity sentences.',
            child: 'The Verb Caboose: the engine is the person, the wagons are the things, and the verb is always the caboose at the end. This is a house is यो घर हो — this, house, is.',
            text: 'Teacher Insight: the verb rides the caboose. English says this is a house, Nepali says यो घर हो — this house is. Build the sentence first, then hang the verb on the back. And when you name what something is, the badge verb is हो, with हुन् for more than one.',
            examples: [
              { target: 'यो घर हो।', pron: 'yo GHAR ho', en: 'This is a house. (this house is)' },
              { target: 'यो चिया हो।', pron: 'yo CHEE-ya ho', en: 'This is tea. (this tea is)' },
              { target: 'यी मेरा साथीहरू हुन्।', pron: 'yee MEH-raa SAA-thee-ha-roo hun', en: 'These are my friends. (plural badge)' }
            ],
            parts: [
              { text: 'Teacher Insight: the verb rides the caboose in Nepali.', lang: 'en' },
              { text: 'English puts the verb early. Nepali saves it for the end. This is a house:', lang: 'en' },
              { text: 'यो घर हो।', lang: 'ne' },
              { text: 'This house is. Change house to tea, and the same verb stays at the end. This is tea:', lang: 'en' },
              { text: 'यो चिया हो।', lang: 'ne' }
            ]
          };
        } else if (coachKey === 'es') {
          /* Spanish insights: matched on the answer (a) or the English prompt (e). Order
             matters: register and specific constructions before the broad ser/estar,
             negation and question rules. Every target fragment is its own es-voiced part. */
          if (/\((colloquial|chat message|relaxed speech|fast speech)\)/.test(e)) {
            return {
              key: "es_register_colloquial",
              grammar: "Colloquial Peninsular Spanish changes sounds (cansado → cansao, para → pa), vocabulary (trabajo → curro) and adds fillers (tío, vale, venga), but keeps the same grammar. Chat writing drops the opening ¿ ¡ marks, accents and long words (porque → xq). Recognise these forms; produce the standard ones in writing and with strangers.",
              child: "Suit and Pyjamas: the same person wears a suit at the office and pyjamas at home. The grammar is the person; the register is the clothes.",
              text: "Teacher Insight: Two registers, one grammar. The same sentence, first in the standard: Estoy cansado. (I am tired (standard).) Estoy cansao. (I am tired (relaxed speech).) Me voy para casa. (I am going home (standard).) Me voy pa casa. (I am going home (colloquial).)",
              examples: [
                { target: "Estoy cansado.", pron: "ehs-TOY kahn-SAH-doh.", en: "I am tired (standard)." },
                { target: "Estoy cansao.", pron: "ehs-TOY kahn-SAH-oh.", en: "I am tired (relaxed speech)." },
                { target: "Me voy para casa.", pron: "meh boy PAH-rah KAH-sah.", en: "I am going home (standard)." },
                { target: "Me voy pa casa.", pron: "meh boy pah KAH-sah.", en: "I am going home (colloquial)." }
              ],
              parts: [
                { text: 'Teacher Insight: Two registers, one grammar.', lang: 'en' },
                { text: 'The same sentence, first in the standard:', lang: 'en' },
                { text: 'Estoy cansado.', lang: 'es' },
                { text: 'Then in relaxed speech, where the `d` falls asleep:', lang: 'en' },
                { text: 'Estoy cansao.', lang: 'es' },
                { text: 'Standard again:', lang: 'en' },
                { text: 'Me voy para casa.', lang: 'es' },
                { text: 'And colloquial:', lang: 'en' },
                { text: 'Me voy pa casa.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])sino(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_pero_sino",
              grammar: "After a negative clause, Spanish uses sino when the second element replaces the first (No es médico, sino enfermero) and pero when it only adds a contrast (No es caro, pero es bueno).",
              child: "The Eraser and the Pencil: sino rubs out the first idea and writes the right one; pero only adds a note.",
              text: "Teacher Insight: Pero adds, sino replaces. With `sino`, the second idea replaces the first: No es barato, sino caro. (It is not cheap but expensive.) No es barato, pero es bueno. (It is not cheap, but it is good.)",
              examples: [
                { target: "No es barato, sino caro.", pron: "noh ehs bah-RAH-toh, SEE-noh KAH-roh.", en: "It is not cheap but expensive." },
                { target: "No es barato, pero es bueno.", pron: "noh ehs bah-RAH-toh, PEH-roh ehs BWEH-noh.", en: "It is not cheap, but it is good." }
              ],
              parts: [
                { text: 'Teacher Insight: `Pero` adds, `sino` replaces.', lang: 'en' },
                { text: 'With `sino`, the second idea replaces the first:', lang: 'en' },
                { text: 'No es barato, sino caro.', lang: 'es' },
                { text: 'With `pero`, it only adds a note:', lang: 'en' },
                { text: 'No es barato, pero es bueno.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(quiero|quieres|quiere|queremos|espero|esperamos|ojalá|es importante|es posible|es probable|no creo|me alegro de|siento|me molesta|pido|necesito) que(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_subjunctive_que",
              grammar: "Verbs of wishing, hoping, feeling, doubting and value judgements take que + subjunctive when the subordinate clause has a different subject: Quiero que vengas. With the same subject Spanish uses the infinitive: Quiero venir. Facts keep the indicative: Sé que vienes.",
              child: "The Wish Bubble: when you wish for someone else's action, a dream bubble forms around it and the verb's vowel flips inside it: vienes → vengas.",
              text: "Teacher Insight: The wish bubble after que. Same person, no bubble: Quiero venir. (I want to come (same person).) Quiero que vengas. (I want you to come (bubble).) Sé que vienes. (I know you are coming (fact).) Espero que te guste. (I hope you like it (bubble).)",
              examples: [
                { target: "Quiero venir.", pron: "KYEH-roh beh-NEER.", en: "I want to come (same person)." },
                { target: "Quiero que vengas.", pron: "KYEH-roh keh BEHN-gahs.", en: "I want you to come (bubble)." },
                { target: "Sé que vienes.", pron: "seh keh BYEH-nehs.", en: "I know you are coming (fact)." },
                { target: "Espero que te guste.", pron: "ehs-PEH-roh keh teh GOOS-teh.", en: "I hope you like it (bubble)." }
              ],
              parts: [
                { text: 'Teacher Insight: The wish bubble after `que`.', lang: 'en' },
                { text: 'Same person, no bubble:', lang: 'en' },
                { text: 'Quiero venir.', lang: 'es' },
                { text: 'A different person, inside the bubble:', lang: 'en' },
                { text: 'Quiero que vengas.', lang: 'es' },
                { text: 'A fact has no bubble:', lang: 'en' },
                { text: 'Sé que vienes.', lang: 'es' },
                { text: 'A hope does:', lang: 'en' },
                { text: 'Espero que te guste.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])[a-záéíóúñü]+(ría|rías|ríamos|ríais|rían)(?![a-záéíóúñü])/.test(a) && !/(?:^|[^a-záéíóúñü])(librería|panadería|frutería|zapatería|peluquería|cafetería|todavía|día|sería posible)(?![a-záéíóúñü])/.test(a) || /(?:^|[^a-záéíóúñü])(podría|podrías|gustaría|sería)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_conditional",
              grammar: "The conditional adds -ía endings to the whole infinitive: hablaría, comería, viviría; irregular stems are shared with the future (podría, tendría, haría). It expresses what would happen and softens requests: ¿Podrías ayudarme? Me gustaría ir.",
              child: "The Volume Knob: the present is normal volume; the conditional turns the request down to a soft, polite voice.",
              text: "Teacher Insight: The conditional: the soft voice. Normal volume: ¿Puedes ayudarme? (Can you help me?) ¿Podrías ayudarme? (Could you help me?) Quiero un café. (I want a coffee.) Me gustaría un café. (I would like a coffee.)",
              examples: [
                { target: "¿Puedes ayudarme?", pron: "PWEH-dehs ah-yoo-DAHR-meh?", en: "Can you help me?" },
                { target: "¿Podrías ayudarme?", pron: "poh-DREE-ahs ah-yoo-DAHR-meh?", en: "Could you help me?" },
                { target: "Quiero un café.", pron: "KYEH-roh oon kah-FEH.", en: "I want a coffee." },
                { target: "Me gustaría un café.", pron: "meh goos-tah-REE-ah oon kah-FEH.", en: "I would like a coffee." }
              ],
              parts: [
                { text: 'Teacher Insight: The conditional: the soft voice.', lang: 'en' },
                { text: 'Normal volume:', lang: 'en' },
                { text: '¿Puedes ayudarme?', lang: 'es' },
                { text: 'Turned down, softer and politer:', lang: 'en' },
                { text: '¿Podrías ayudarme?', lang: 'es' },
                { text: 'Direct:', lang: 'en' },
                { text: 'Quiero un café.', lang: 'es' },
                { text: 'Soft:', lang: 'en' },
                { text: 'Me gustaría un café.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(he|has|ha|hemos|habéis|han)\s+[a-záéíóúñü]+(ado|ido|ído|to|cho|so)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_present_perfect",
              grammar: "Peninsular Spanish uses the present perfect (haber + participle) for actions inside a time period that is still open (hoy, esta semana, este año, nunca, alguna vez) and the preterite for closed periods (ayer, el año pasado). The participle never changes: he comido, ella ha comido.",
              child: "The Open and Closed Box: if the box of time is still open, use he; if the lid is closed, use the simple past.",
              text: "Teacher Insight: He hablado: the open time box. The box is still open: Hoy he comido mucho. (Today I have eaten a lot (open box).) Ayer comí mucho. (Yesterday I ate a lot (closed box).) ¿Has estado en Sevilla? (Have you been to Sevilla?) Nunca he estado allí. (I have never been there.)",
              examples: [
                { target: "Hoy he comido mucho.", pron: "oy eh koh-MEE-doh MOO-choh.", en: "Today I have eaten a lot (open box)." },
                { target: "Ayer comí mucho.", pron: "ah-YEHR koh-MEE MOO-choh.", en: "Yesterday I ate a lot (closed box)." },
                { target: "¿Has estado en Sevilla?", pron: "ahs ehs-TAH-doh ehn seh-BEE-yah?", en: "Have you been to Sevilla?" },
                { target: "Nunca he estado allí.", pron: "NOON-kah eh ehs-TAH-doh ah-YEE.", en: "I have never been there." }
              ],
              parts: [
                { text: 'Teacher Insight: `He hablado`: the open time box.', lang: 'en' },
                { text: 'The box is still open:', lang: 'en' },
                { text: 'Hoy he comido mucho.', lang: 'es' },
                { text: 'The lid is closed:', lang: 'en' },
                { text: 'Ayer comí mucho.', lang: 'es' },
                { text: 'Ever, an open box:', lang: 'en' },
                { text: '¿Has estado en Sevilla?', lang: 'es' },
                { text: 'Never, still open:', lang: 'en' },
                { text: 'Nunca he estado allí.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(tengo|tienes|tiene|tenemos|tenéis|tienen|tuve|tenía) que(?![a-záéíóúñü])|(?:^|[^a-záéíóúñü])hay que(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_obligation",
              grammar: "tener que + infinitive is a personal obligation (Tengo que trabajar); hay que + infinitive is an impersonal, general one with no subject (Hay que reservar). deber + infinitive means should.",
              child: "The Personal Note and the Public Sign: tengo que is a note on your own fridge; hay que is a sign for everybody.",
              text: "Teacher Insight: Tener que and hay que. A note on your own fridge: Tengo que trabajar. (I have to work (my note).) Hay que reservar. (You need to book (public sign).) Debes descansar. (You should rest.)",
              examples: [
                { target: "Tengo que trabajar.", pron: "TEHN-goh keh trah-bah-KHAHR.", en: "I have to work (my note)." },
                { target: "Hay que reservar.", pron: "eye keh rreh-sehr-BAHR.", en: "You need to book (public sign)." },
                { target: "Debes descansar.", pron: "DEH-behs dehs-kahn-SAHR.", en: "You should rest." }
              ],
              parts: [
                { text: 'Teacher Insight: `Tener que` and `hay que`.', lang: 'en' },
                { text: 'A note on your own fridge:', lang: 'en' },
                { text: 'Tengo que trabajar.', lang: 'es' },
                { text: 'A sign for everybody:', lang: 'en' },
                { text: 'Hay que reservar.', lang: 'es' },
                { text: 'Advice:', lang: 'en' },
                { text: 'Debes descansar.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(voy|vas|va|vamos|vais|van) a [a-záéíóúñ]+(ar|er|ir)(lo|la|le|me|te|se|nos)?(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_ir_a_future",
              grammar: "ir a + infinitive expresses plans and the near future: Voy a comer. The simple future (comeré) is more formal or more distant. ir is irregular: voy, vas, va, vamos, vais, van.",
              child: "The Departure Board: voy a + verb is a train already on the board, about to leave.",
              text: "Teacher Insight: Ir a: the near future. A plan: Voy a comer. (I am going to eat.) No voy a comer. (I am not going to eat.) ¿Vas a venir? (Are you going to come?) Ella va a llamar. (She is going to call.)",
              examples: [
                { target: "Voy a comer.", pron: "boy ah koh-MEHR.", en: "I am going to eat." },
                { target: "No voy a comer.", pron: "noh boy ah koh-MEHR.", en: "I am not going to eat." },
                { target: "¿Vas a venir?", pron: "bahs ah beh-NEER?", en: "Are you going to come?" },
                { target: "Ella va a llamar.", pron: "EH-yah bah ah yah-MAHR.", en: "She is going to call." }
              ],
              parts: [
                { text: 'Teacher Insight: `Ir a`: the near future.', lang: 'en' },
                { text: 'A plan:', lang: 'en' },
                { text: 'Voy a comer.', lang: 'es' },
                { text: 'Its negative:', lang: 'en' },
                { text: 'No voy a comer.', lang: 'es' },
                { text: 'A question:', lang: 'en' },
                { text: '¿Vas a venir?', lang: 'es' },
                { text: 'About her:', lang: 'en' },
                { text: 'Ella va a llamar.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(me|te|le|nos|os|les) (gusta|gustan|gustó|gustaba|encanta|encantan|apetece|duele|duelen|mola|molan|importa|parece)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_gustar",
              grammar: "gustar-type verbs (gustar, encantar, apetecer, doler, importar) work backwards from English: the thing liked is the subject and the person is the indirect object: Me gusta el café. Me gustan los libros. The verb agrees with the thing, not the person.",
              child: "The Pleasing Arrow: in Spanish the coffee pleases you. The arrow flies from the thing to the person, so the verb counts the things.",
              text: "Teacher Insight: Gustar: the thing pleases you. One thing pleases me: Me gusta el café. (I like coffee (one thing).) Me gustan los libros. (I like books (several things).) A ella no le gusta. (She does not like it.) Me duele la cabeza. (My head hurts.)",
              examples: [
                { target: "Me gusta el café.", pron: "meh GOOS-tah ehl kah-FEH.", en: "I like coffee (one thing)." },
                { target: "Me gustan los libros.", pron: "meh GOOS-tahn lohs LEE-brohs.", en: "I like books (several things)." },
                { target: "A ella no le gusta.", pron: "ah EH-yah noh leh GOOS-tah.", en: "She does not like it." },
                { target: "Me duele la cabeza.", pron: "meh DWEH-leh lah kah-BEH-thah.", en: "My head hurts." }
              ],
              parts: [
                { text: 'Teacher Insight: `Gustar`: the thing pleases you.', lang: 'en' },
                { text: 'One thing pleases me:', lang: 'en' },
                { text: 'Me gusta el café.', lang: 'es' },
                { text: 'Several things please me:', lang: 'en' },
                { text: 'Me gustan los libros.', lang: 'es' },
                { text: 'About her, in the negative:', lang: 'en' },
                { text: 'A ella no le gusta.', lang: 'es' },
                { text: 'The same pattern for pain:', lang: 'en' },
                { text: 'Me duele la cabeza.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(tengo|tienes|tiene|tenemos|tenéis|tienen|tenía) (hambre|sed|frío|calor|sueño|miedo|prisa|razón|suerte|[a-záéíóúñü]+ años)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_tener_idioms",
              grammar: "Spanish expresses many physical states and age with tener + noun: tengo hambre, tengo sed, tengo frío, tengo prisa, tengo razón, tengo treinta años. English uses be + adjective for the same ideas.",
              child: "The Backpack: Spanish puts hunger, cold and your years into a backpack you carry around: you have them.",
              text: "Teacher Insight: Tener: hunger, thirst and age you have. Hunger goes in the backpack: Tengo hambre. (I am hungry.) No tengo hambre. (I am not hungry.) Tengo treinta años. (I am thirty years old.) Ella tiene razón. (She is right.)",
              examples: [
                { target: "Tengo hambre.", pron: "TEHN-goh AHM-breh.", en: "I am hungry." },
                { target: "No tengo hambre.", pron: "noh TEHN-goh AHM-breh.", en: "I am not hungry." },
                { target: "Tengo treinta años.", pron: "TEHN-goh TRAYN-tah AH-nyohs.", en: "I am thirty years old." },
                { target: "Ella tiene razón.", pron: "EH-yah TYEH-neh rrah-THOHN.", en: "She is right." }
              ],
              parts: [
                { text: 'Teacher Insight: `Tener`: hunger, thirst and age you have.', lang: 'en' },
                { text: 'Hunger goes in the backpack:', lang: 'en' },
                { text: 'Tengo hambre.', lang: 'es' },
                { text: 'Its negative:', lang: 'en' },
                { text: 'No tengo hambre.', lang: 'es' },
                { text: 'So do your years:', lang: 'en' },
                { text: 'Tengo treinta años.', lang: 'es' },
                { text: 'And being right:', lang: 'en' },
                { text: 'Ella tiene razón.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])hay(?![a-záéíóúñü])/.test(a) && !/(?:^|[^a-záéíóúñü])hay que(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_hay",
              grammar: "hay (there is / there are, one form for singular and plural) introduces something new or unspecified: Hay un banco aquí. estar locates something already known: El banco está aquí. hay takes indefinite nouns, está definite ones.",
              child: "The First Mention and the Pin: hay announces something for the first time; está puts a pin on the map for something we already know.",
              text: "Teacher Insight: Hay versus está. First mention: Hay un banco cerca. (There is a bank nearby (first mention).) El banco está cerca. (The bank is nearby (known).) No hay agua. (There is no water.)",
              examples: [
                { target: "Hay un banco cerca.", pron: "eye oon BAHN-koh THEHR-kah.", en: "There is a bank nearby (first mention)." },
                { target: "El banco está cerca.", pron: "ehl BAHN-koh ehs-TAH THEHR-kah.", en: "The bank is nearby (known)." },
                { target: "No hay agua.", pron: "noh eye AH-gwah.", en: "There is no water." }
              ],
              parts: [
                { text: 'Teacher Insight: `Hay` versus `está`.', lang: 'en' },
                { text: 'First mention:', lang: 'en' },
                { text: 'Hay un banco cerca.', lang: 'es' },
                { text: 'Already known, pinned on the map:', lang: 'en' },
                { text: 'El banco está cerca.', lang: 'es' },
                { text: 'And in the negative:', lang: 'en' },
                { text: 'No hay agua.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(me|te|se|nos|os) (levanto|levantas|levanta|levantamos|levantan|llamo|llamas|llama|llaman|ducho|acuesto|acuestas|acuesta|quedo|quedamos|queda|quedan|siento|sientes|siente|despierto|despierta|voy|vas|va|vamos|van)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_reflexive",
              grammar: "Reflexive and pronominal verbs carry a pronoun that matches the subject: me levanto, te levantas, se levanta. Without the pronoun the action goes to someone else (levanto la mano, despierto a mi hijo); with it the action returns to the subject. Some verbs change meaning: ir (go) / irse (leave).",
              child: "The Boomerang: without se the action flies away; with se it comes back to the subject.",
              text: "Teacher Insight: The boomerang se. The action flies away: Despierto a mi hijo. (I wake my son (flies away).) Me despierto a las siete. (I wake up at seven (boomerang).) Voy a Málaga. (I am going to Málaga.) Me voy. (I am leaving.)",
              examples: [
                { target: "Despierto a mi hijo.", pron: "dehs-PYEHR-toh ah mee EE-khoh.", en: "I wake my son (flies away)." },
                { target: "Me despierto a las siete.", pron: "meh dehs-PYEHR-toh ah lahs SYEH-teh.", en: "I wake up at seven (boomerang)." },
                { target: "Voy a Málaga.", pron: "boy ah MAH-lah-gah.", en: "I am going to Málaga." },
                { target: "Me voy.", pron: "meh boy.", en: "I am leaving." }
              ],
              parts: [
                { text: 'Teacher Insight: The boomerang `se`.', lang: 'en' },
                { text: 'The action flies away:', lang: 'en' },
                { text: 'Despierto a mi hijo.', lang: 'es' },
                { text: 'It comes back:', lang: 'en' },
                { text: 'Me despierto a las siete.', lang: 'es' },
                { text: 'Going somewhere:', lang: 'en' },
                { text: 'Voy a Málaga.', lang: 'es' },
                { text: 'Leaving:', lang: 'en' },
                { text: 'Me voy.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(lo|la|los|las) (quiero|tengo|veo|compro|necesito|sé|conozco|entiendo|hago|llevo|uso)(?![a-záéíóúñü])/.test(a) || /(?:^|[^a-záéíóúñü])(no )?(lo|la|los|las) (tengo|quiero)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_object_pronouns",
              grammar: "Direct object pronouns (lo, la, los, las) go before a conjugated verb, after no: Lo tengo. No lo tengo. They attach to an infinitive, a gerund or a positive command: Quiero comprarlo. Cómpralo. lo replaces a masculine noun, la a feminine one.",
              child: "The Little Shadow: the pronoun is the shadow of the noun and walks in front of the verb.",
              text: "Teacher Insight: Object pronouns before the verb. The full noun: Tengo el libro. (I have the book.) Lo tengo. (I have it.) No lo tengo. (I do not have it.) Quiero comprarlo. (I want to buy it.)",
              examples: [
                { target: "Tengo el libro.", pron: "TEHN-goh ehl LEE-broh.", en: "I have the book." },
                { target: "Lo tengo.", pron: "loh TEHN-goh.", en: "I have it." },
                { target: "No lo tengo.", pron: "noh loh TEHN-goh.", en: "I do not have it." },
                { target: "Quiero comprarlo.", pron: "KYEH-roh kohm-PRAHR-loh.", en: "I want to buy it." }
              ],
              parts: [
                { text: 'Teacher Insight: Object pronouns before the verb.', lang: 'en' },
                { text: 'The full noun:', lang: 'en' },
                { text: 'Tengo el libro.', lang: 'es' },
                { text: 'Its shadow walks in front:', lang: 'en' },
                { text: 'Lo tengo.', lang: 'es' },
                { text: 'The negative goes before the shadow:', lang: 'en' },
                { text: 'No lo tengo.', lang: 'es' },
                { text: 'With an infinitive it hooks on the end:', lang: 'en' },
                { text: 'Quiero comprarlo.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(era|eras|éramos|eran|había|tenía|tenías|teníamos|estaba|estabas|estábamos|estaban|vivía|vivíamos|hacía|[a-záéíóúñü]+aba|[a-záéíóúñü]+abas|[a-záéíóúñü]+ábamos|[a-záéíóúñü]+aban)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_imperfect_preterite",
              grammar: "The imperfect (hablaba, comía, era, estaba) describes the background, habits and what was in progress; the preterite (hablé, comí, fue) reports completed events that move the story forward. Often they meet in one sentence: Estaba cocinando cuando llamó.",
              child: "The Stage and the Actors: the imperfect paints the scenery; the preterite is the actor who steps forward and does something.",
              text: "Teacher Insight: Two past tenses: scenery and action. Scenery, the way things were: Cuando era joven, vivía en un pueblo. (When I was young, I lived in a town (scenery).) Un día fui a Madrid. (One day I went to Madrid (action).) Llovía cuando salimos. (It was raining when we went out.)",
              examples: [
                { target: "Cuando era joven, vivía en un pueblo.", pron: "KWAHN-doh EH-rah KHOH-behn, bee-BEE-ah ehn oon PWEH-bloh.", en: "When I was young, I lived in a town (scenery)." },
                { target: "Un día fui a Madrid.", pron: "oon DEE-ah fwee ah mah-DREED.", en: "One day I went to Madrid (action)." },
                { target: "Llovía cuando salimos.", pron: "yoh-BEE-ah KWAHN-doh sah-LEE-mohs.", en: "It was raining when we went out." }
              ],
              parts: [
                { text: 'Teacher Insight: Two past tenses: scenery and action.', lang: 'en' },
                { text: 'Scenery, the way things were:', lang: 'en' },
                { text: 'Cuando era joven, vivía en un pueblo.', lang: 'es' },
                { text: 'Action, one day something happened:', lang: 'en' },
                { text: 'Un día fui a Madrid.', lang: 'es' },
                { text: 'Both together:', lang: 'en' },
                { text: 'Llovía cuando salimos.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(por|para)(?![a-záéíóúñü])/.test(a) && !/(?:^|[^a-záéíóúñü])por favor(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_por_para",
              grammar: "para points forward to a goal, recipient, destination or deadline (para ti, para Madrid, para el lunes, para aprender). por looks back at a cause or covers a route, means, exchange or a period (por la lluvia, por el parque, por teléfono, por diez euros, por la mañana).",
              child: "The Arrow and the Tunnel: para is an arrow flying to a target; por is a tunnel you pass through, or the reason behind you.",
              text: "Teacher Insight: Por and para. The arrow to a target: Este regalo es para ti. (This present is for you (target).) Gracias por el regalo. (Thanks for the present (reason).) Salgo para Madrid. (I leave for Madrid (destination).) Paseo por el parque. (I walk through the park (route).)",
              examples: [
                { target: "Este regalo es para ti.", pron: "EHS-teh rreh-GAH-loh ehs PAH-rah tee.", en: "This present is for you (target)." },
                { target: "Gracias por el regalo.", pron: "GRAH-thyahs pohr ehl rreh-GAH-loh.", en: "Thanks for the present (reason)." },
                { target: "Salgo para Madrid.", pron: "SAHL-goh PAH-rah mah-DREED.", en: "I leave for Madrid (destination)." },
                { target: "Paseo por el parque.", pron: "pah-SEH-oh pohr ehl PAHR-keh.", en: "I walk through the park (route)." }
              ],
              parts: [
                { text: 'Teacher Insight: `Por` and `para`.', lang: 'en' },
                { text: 'The arrow to a target:', lang: 'en' },
                { text: 'Este regalo es para ti.', lang: 'es' },
                { text: 'The reason behind it:', lang: 'en' },
                { text: 'Gracias por el regalo.', lang: 'es' },
                { text: 'A destination:', lang: 'en' },
                { text: 'Salgo para Madrid.', lang: 'es' },
                { text: 'A route through:', lang: 'en' },
                { text: 'Paseo por el parque.', lang: 'es' }
              ]
            };
          }
          if (/\(formal\)/.test(e)) {
            return {
              key: "es_formal_usted",
              grammar: "usted (formal you) takes third-person verb forms: ¿Cómo está usted? ¿Puede ayudarme? Its pronouns are le / lo / la and su. In Spain tú is the everyday default; usted is kept for older people, officials and deliberate respect. ustedes is the formal plural, vosotros the informal one.",
              child: "The Distance Dial: usted steps you one metre back and borrows the he/she form of the verb.",
              text: "Teacher Insight: Usted: the formal you. Close: ¿Puedes ayudarme? (Can you help me? (informal)) ¿Puede ayudarme? (Can you help me? (formal)) ¿Cómo estás? (How are you? (informal)) ¿Cómo está usted? (How are you? (formal))",
              examples: [
                { target: "¿Puedes ayudarme?", pron: "PWEH-dehs ah-yoo-DAHR-meh?", en: "Can you help me? (informal)" },
                { target: "¿Puede ayudarme?", pron: "PWEH-deh ah-yoo-DAHR-meh?", en: "Can you help me? (formal)" },
                { target: "¿Cómo estás?", pron: "KOH-moh ehs-TAHS?", en: "How are you? (informal)" },
                { target: "¿Cómo está usted?", pron: "KOH-moh ehs-TAH oos-TEHD?", en: "How are you? (formal)" }
              ],
              parts: [
                { text: 'Teacher Insight: `Usted`: the formal you.', lang: 'en' },
                { text: 'Close:', lang: 'en' },
                { text: '¿Puedes ayudarme?', lang: 'es' },
                { text: 'One step back, with the third-person verb:', lang: 'en' },
                { text: '¿Puede ayudarme?', lang: 'es' },
                { text: 'Close again:', lang: 'en' },
                { text: '¿Cómo estás?', lang: 'es' },
                { text: 'And formal:', lang: 'en' },
                { text: '¿Cómo está usted?', lang: 'es' }
              ]
            };
          }
          if (/\((man|woman) speaking|to a (man|woman)|all women\)/.test(e) || /(?:^|[^a-záéíóúñü])(cansada|lista|contenta|ocupada|casada|nerviosa|preparada|enferma)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_gender_agreement",
              grammar: "Spanish adjectives agree in gender and number with the person they describe: a man says Estoy cansado, a woman says Estoy cansada; a group says cansados, a group of women cansadas. Adjectives ending in -e or a consonant (feliz, alegre) do not change for gender.",
              child: "The Matching Outfit: the adjective dresses to match the person: -o for him, -a for her, -s for a group.",
              text: "Teacher Insight: Adjectives agree with the person. A man says: Estoy cansado. (I am tired (man speaking).) Estoy cansada. (I am tired (woman speaking).) Estamos cansados. (We are tired.) Ella está feliz. (She is happy (no change).)",
              examples: [
                { target: "Estoy cansado.", pron: "ehs-TOY kahn-SAH-doh.", en: "I am tired (man speaking)." },
                { target: "Estoy cansada.", pron: "ehs-TOY kahn-SAH-dah.", en: "I am tired (woman speaking)." },
                { target: "Estamos cansados.", pron: "ehs-TAH-mohs kahn-SAH-dohs.", en: "We are tired." },
                { target: "Ella está feliz.", pron: "EH-yah ehs-TAH feh-LEETH.", en: "She is happy (no change)." }
              ],
              parts: [
                { text: 'Teacher Insight: Adjectives agree with the person.', lang: 'en' },
                { text: 'A man says:', lang: 'en' },
                { text: 'Estoy cansado.', lang: 'es' },
                { text: 'A woman says:', lang: 'en' },
                { text: 'Estoy cansada.', lang: 'es' },
                { text: 'A group says:', lang: 'en' },
                { text: 'Estamos cansados.', lang: 'es' },
                { text: 'Some adjectives never change:', lang: 'en' },
                { text: 'Ella está feliz.', lang: 'es' }
              ]
            };
          }
          if (/(?:^|[^a-záéíóúñü])(estoy|estás|está|estamos|estáis|están)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_ser_estar",
              grammar: "Spanish has two verbs for be. ser gives identity, origin, profession and lasting characteristics (Soy de Valencia, Es profesora, Es alto). estar gives location, temporary states and results (Estoy en casa, Estoy cansado, La sopa está fría).",
              child: "The Passport and the Weather Report: ser is your passport, who you are; estar is today's weather report, how and where you are right now.",
              text: "Teacher Insight: Ser versus estar. The passport: Soy de Valencia. (I am from Valencia (passport).) Estoy en Valencia. (I am in Valencia (right now).) Ella es simpática. (She is nice (character).) Ella está cansada. (She is tired (today).)",
              examples: [
                { target: "Soy de Valencia.", pron: "soy deh bah-LEHN-thyah.", en: "I am from Valencia (passport)." },
                { target: "Estoy en Valencia.", pron: "ehs-TOY ehn bah-LEHN-thyah.", en: "I am in Valencia (right now)." },
                { target: "Ella es simpática.", pron: "EH-yah ehs seem-PAH-tee-kah.", en: "She is nice (character)." },
                { target: "Ella está cansada.", pron: "EH-yah ehs-TAH kahn-SAH-dah.", en: "She is tired (today)." }
              ],
              parts: [
                { text: 'Teacher Insight: `Ser` versus `estar`.', lang: 'en' },
                { text: 'The passport:', lang: 'en' },
                { text: 'Soy de Valencia.', lang: 'es' },
                { text: 'The weather report:', lang: 'en' },
                { text: 'Estoy en Valencia.', lang: 'es' },
                { text: 'Character:', lang: 'en' },
                { text: 'Ella es simpática.', lang: 'es' },
                { text: 'Today\'s state:', lang: 'en' },
                { text: 'Ella está cansada.', lang: 'es' }
              ]
            };
          }
          if (/^(¿|¡)?no(?![a-záéíóúñü])/.test(a) || /(?:^|[^a-záéíóúñü])(nunca|nada|nadie|tampoco)(?![a-záéíóúñü])/.test(a)) {
            return {
              key: "es_negation",
              grammar: "Negation puts no directly before the conjugated verb (and before any object pronouns): No hablo. No lo sé. Negative words after the verb keep the no, a double negative: No quiero nada. No veo a nadie. Before the verb they replace it: Nunca como carne.",
              child: "The Gatekeeper: no stands at the gate in front of the verb. If nunca or nadie arrive first, they take the gatekeeper's place.",
              text: "Teacher Insight: No goes before the verb. Positive: Hablo español. (I speak Spanish.) No hablo español. (I do not speak Spanish.) No quiero nada. (I do not want anything.) Nunca como carne. (I never eat meat.)",
              examples: [
                { target: "Hablo español.", pron: "AH-bloh ehs-pah-NYOHL.", en: "I speak Spanish." },
                { target: "No hablo español.", pron: "noh AH-bloh ehs-pah-NYOHL.", en: "I do not speak Spanish." },
                { target: "No quiero nada.", pron: "noh KYEH-roh NAH-dah.", en: "I do not want anything." },
                { target: "Nunca como carne.", pron: "NOON-kah KOH-moh KAHR-neh.", en: "I never eat meat." }
              ],
              parts: [
                { text: 'Teacher Insight: `No` goes before the verb.', lang: 'en' },
                { text: 'Positive:', lang: 'en' },
                { text: 'Hablo español.', lang: 'es' },
                { text: 'The gatekeeper `no` comes in front:', lang: 'en' },
                { text: 'No hablo español.', lang: 'es' },
                { text: 'A double negative is normal:', lang: 'en' },
                { text: 'No quiero nada.', lang: 'es' },
                { text: 'A negative word first replaces `no`:', lang: 'en' },
                { text: 'Nunca como carne.', lang: 'es' }
              ]
            };
          }
          if (/^¿/.test(a)) {
            return {
              key: "es_questions",
              grammar: "Spanish yes/no questions often keep the statement word order and change only the intonation, which rises at the end; writing marks them with an opening ¿ and closing ?. With a question word (qué, dónde, cuándo, cómo) the verb usually follows it directly: ¿Dónde vives?",
              child: "The Rising Voice: the words stay in place; your voice climbs a little hill at the end.",
              text: "Teacher Insight: Questions by intonation. A statement, voice flat: Tienes tiempo. (You have time.) ¿Tienes tiempo? (Do you have time?) ¿Dónde vives? (Where do you live?)",
              examples: [
                { target: "Tienes tiempo.", pron: "TYEH-nehs TYEHM-poh.", en: "You have time." },
                { target: "¿Tienes tiempo?", pron: "TYEH-nehs TYEHM-poh?", en: "Do you have time?" },
                { target: "¿Dónde vives?", pron: "DOHN-deh BEE-behs?", en: "Where do you live?" }
              ],
              parts: [
                { text: 'Teacher Insight: Questions by intonation.', lang: 'en' },
                { text: 'A statement, voice flat:', lang: 'en' },
                { text: 'Tienes tiempo.', lang: 'es' },
                { text: 'The same words, voice rising:', lang: 'en' },
                { text: '¿Tienes tiempo?', lang: 'es' },
                { text: 'With a question word, the verb follows it:', lang: 'en' },
                { text: '¿Dónde vives?', lang: 'es' }
              ]
            };
          }
        } else if (coachKey === 'az') {
          var azB = '(?:^|[\\s.,!?;:«»"“”\'’()—–\\-])';
          var azE = '(?=$|[\\s.,!?;:«»"“”\'’()—–\\-])';

          // 1. Having & Existence: var vs yoxdur
          if (new RegExp(azB + '(?:var|yoxdur|yox)' + azE).test(a)) {
            return {
              key: 'az_var_yoxdur',
              grammar: 'Azerbaijani expresses having with the existential words `var` (exists / there is) and `yoxdur` (does not exist / there is not), paired with the possessor in the locative (`Məndə kitab var`) or genitive + possessive (`Mənim kitabım var`).',
              child: 'The Exists / Missing Switch: Azerbaijani does not use a verb "to have". You simply say "on me a book exists" (`var`) or "on me a book is missing" (`yoxdur`). Flip `var` to `yoxdur` to say no!',
              text: 'Teacher Insight: Azerbaijani expresses having with var (exists) and yoxdur (missing). Flip var to yoxdur to negate.',
              examples: [
                { target: 'Məndə kitab var.', pron: 'man-DA kee-TAHB vahr', en: 'I have a book. (exists)' },
                { target: 'Məndə kitab yoxdur.', pron: 'man-DA kee-TAHB yokh-DOOR', en: 'I do not have a book. (missing)' }
              ],
              parts: [
                { text: 'Teacher Insight: Azerbaijani has no verb to have. You say a thing exists with `var`, or is missing with `yoxdur`. I have a book:', lang: 'en' },
                { text: 'Məndə kitab var.', lang: 'az' },
                { text: 'And I do not have a book:', lang: 'en' },
                { text: 'Məndə kitab yoxdur.', lang: 'az' }
              ]
            };
          }

          // 2. Nominal negation: deyil
          if (new RegExp(azB + 'deyil' + '(?:əm|sən|ik|siniz|lər)?' + azE).test(a)) {
            return {
              key: 'az_deyil',
              grammar: 'To negate nouns and adjectives ("is not possible", "I am not tired"), Azerbaijani places the negative copula `deyil` after the predicate and attaches person endings to `deyil` (`deyiləm`, `deyilsən`, `deyil`).',
              child: 'The Label Eraser: `deyil` erases a description or identity. Put `deyil` right after the adjective or noun (`Bu mümkün deyil` = This is not possible).',
              text: 'Teacher Insight: Use deyil after an adjective or noun to say is not.',
              examples: [
                { target: 'Bu mümkündür. ↔ Bu mümkün deyil.', pron: 'boo muem-KUEN-duer ↔ boo muem-KUEN de-YEEL', en: 'It is possible. ↔ It is not possible.' },
                { target: 'Mən buradayam. ↔ Mən burada deyiləm.', pron: 'man boo-rah-DAH-yahm ↔ man boo-rah-DAH de-YEE-lam', en: 'I am here. ↔ I am not here.' }
              ],
              parts: [
                { text: 'Teacher Insight: to negate an adjective or noun, put `deyil` right after it. It is possible:', lang: 'en' },
                { text: 'Bu mümkündür.', lang: 'az' },
                { text: 'And it is not possible:', lang: 'en' },
                { text: 'Bu mümkün deyil.', lang: 'az' }
              ]
            };
          }

          // 3. Evidential / Resultative past (-mış / -miş / -muş / -müş)
          if (/m[ıiuü]ş(?:am|əm|san|sən|ıq|ik|uq|ük|sınız|siniz|sunuz|sünüz|lar|lər)?(?=$|[\s.,!?])/.test(a)) {
            return {
              key: 'az_evidential',
              grammar: 'Azerbaijani distinguishes witnessed past (`-dı/-di/-du/-dü`) from evidential or resultative past (`-mış/-miş/-muş/-müş`), used when you heard about an event, inferred it from evidence, or state a completed result.',
              child: 'Eyewitness vs. Detective Past: use `-dı` when you saw it happen with your own eyes (`O gəldi`). Use `-mış` when you heard about it or see the clue afterwards (`O gəlmişdir`).',
              text: 'Teacher Insight: The ending -mış marks something you heard about or discovered from evidence, unlike the witnessed past -dı.',
              examples: [
                { target: 'O gəldi. ↔ O gəlmişdir.', pron: 'oh gal-DEE ↔ oh gal-MEESH-deer', en: 'She came (I saw her) ↔ Apparently she came / has arrived.' }
              ],
              parts: [
                { text: 'Teacher Insight: Azerbaijani separates what you witnessed from what you heard or deduced. Witnessed past:', lang: 'en' },
                { text: 'O gəldi.', lang: 'az' },
                { text: 'And evidential past:', lang: 'en' },
                { text: 'O gəlmişdir.', lang: 'az' }
              ]
            };
          }

          // 4. Question particle (-mı / -mi / -mu / -mü)
          if (/m[ıiuü]\?/.test(a)) {
            return {
              key: 'az_question_particle',
              grammar: 'Yes/no questions attach the four-way vowel-harmony particle `-mı / -mi / -mu / -mü` directly to the end of the questioned word, matching the last vowel of the stem.',
              child: 'The Question Sticker: snap `-mı`, `-mi`, `-mu`, or `-mü` onto the end of the word you are asking about — its vowel always matches the last vowel in the word!',
              text: 'Teacher Insight: Snap the question sticker -mı, -mi, -mu, or -mü onto the end of the word, matching the last vowel.',
              examples: [
                { target: 'Bu mümkündür. ↔ Bu mümkündürmü?', pron: 'boo muem-KUEN-duer ↔ boo muem-KUEN-duer-mue', en: 'It is possible. ↔ Is it possible?' },
                { target: 'Bu yaxşıdır. ↔ Bu yaxşıdırmı?', pron: 'boo yahkh-SHUH-duhr ↔ boo yahkh-SHUH-duhr-muh', en: 'It is good. ↔ Is it good?' }
              ],
              parts: [
                { text: 'Teacher Insight: yes or no questions attach a matching vowel-harmony sticker to the end. Statement:', lang: 'en' },
                { text: 'Bu mümkündür.', lang: 'az' },
                { text: 'And the question:', lang: 'en' },
                { text: 'Bu mümkündürmü?', lang: 'az' }
              ]
            };
          }

          // 5. Definite Future (-acaq / -əcək)
          if (/(?:acaq|əcək|acağ|əcəy)/.test(a)) {
            return {
              key: 'az_future',
              grammar: 'The definite future attaches `-acaq` (after back vowels) or `-əcək` (after front vowels) to the verb stem. Before vowel-initial person endings (`-am/-əm`), final `q` softens to `ğ` (`alacağam`) and `k` softens to `y` (`gedəcəyəm`).',
              child: 'Matching Future Outfit + Softening: add `-acaq` for back-vowel verbs (`almaq → alacağam`) and `-əcək` for front-vowel verbs (`getmək → gedəcəyəm`). Notice how hard `q` softens to `ğ` and `k` softens to `y` before a vowel!',
              text: 'Teacher Insight: Definite future uses -acaq after back vowels and -əcək after front vowels, softening q to ğ and k to y before vowels.',
              examples: [
                { target: 'Mən sabah alacağam.', pron: 'man sah-BAH ah-lah-JAH-gahm', en: 'I will buy it tomorrow. (back-vowel -acaq)' },
                { target: 'Mən sabah gedəcəyəm.', pron: 'man sah-BAH ge-da-JA-yam', en: 'I will go tomorrow. (front-vowel -əcək)' }
              ],
              parts: [
                { text: 'Teacher Insight: definite future matches the verb vowel with `-acaq` or `-əcək`. I will buy tomorrow:', lang: 'en' },
                { text: 'Mən sabah alacağam.', lang: 'az' },
                { text: 'And I will go tomorrow:', lang: 'en' },
                { text: 'Mən sabah gedəcəyəm.', lang: 'az' }
              ]
            };
          }

          // 6. Location cases (-da/-də, -dan/-dən)
          if (/d[aə]n?(?=$|[\s.,!?])/.test(a)) {
            return {
              key: 'az_locations',
              grammar: 'Azerbaijani attaches location suffixes directly to the noun using two-way vowel harmony: `-da / -də` means in/at/on, `-dan / -dən` means from/out of, and `-a / -ə` means to/into.',
              child: 'Three Location Stickers: instead of separate prepositions before the word, stick `-da/-də` (in/at), `-dan/-dən` (from), or `-a/-ə` (to) onto the end — matching the last vowel!',
              text: 'Teacher Insight: Attach -da or -də for in/at, and -dan or -dən for from, matching the last vowel of the noun.',
              examples: [
                { target: 'evdə ↔ evdən ↔ evə', pron: 'ev-DA ↔ ev-DAN ↔ e-VA', en: 'at home ↔ from home ↔ to home (front vowels)' },
                { target: 'Bakıda ↔ Bakıdan ↔ Bakıya', pron: 'bah-kuh-DAH ↔ bah-kuh-DAHN ↔ bah-kuh-YAH', en: 'in Baku ↔ from Baku ↔ to Baku (back vowels)' }
              ],
              parts: [
                { text: 'Teacher Insight: location stickers snap onto the end of the noun and match its vowels. At home, from home, to home:', lang: 'en' },
                { text: 'evdə, evdən, evə', lang: 'az' },
                { text: 'And in Baku, from Baku:', lang: 'en' },
                { text: 'Bakıda, Bakıdan', lang: 'az' }
              ]
            };
          }

          // 7. Definite vs Indefinite Object (Name-Tag Rule: kitabı vs kitab)
          if (/\b(?:kitabı|evi|çayı|qəhvəni|suyu|çörəyi|məktubu|filmi|açarları)\b/.test(a)) {
            return {
              key: 'az_name_tag',
              grammar: 'Only a specific, definite direct object takes the four-way accusative suffix (`-ı / -i / -u / -ü`, or `-nı/-ni/-nu/-nü` after a vowel). A general or indefinite object stays bare (`Kitab oxuyuram` = I am reading a book vs. `Kitabı oxuyuram` = I am reading the book).',
              child: 'The Name-Tag Rule: when you mean *the* specific book both speakers know, give it a name-tag (`kitabı`). When you mean *a* book in general, leave the tag off (`kitab`)!',
              text: 'Teacher Insight: Give a specific, known object the accusative name-tag ending, like kitabı for the book, while a general book stays bare kitab.',
              examples: [
                { target: 'Kitab oxuyuram.', pron: 'kee-TAHB oh-khoo-YOO-rahm', en: 'I am reading a book. (general — no tag)' },
                { target: 'Kitabı oxuyuram.', pron: 'kee-tah-BUH oh-khoo-YOO-rahm', en: 'I am reading the book. (specific — Name-Tag -ı!)' }
              ],
              parts: [
                { text: 'Teacher Insight: the Name-Tag Rule. Reading a book in general takes no ending:', lang: 'en' },
                { text: 'Kitab oxuyuram.', lang: 'az' },
                { text: 'Reading the specific book adds the name-tag:', lang: 'en' },
                { text: 'Kitabı oxuyuram.', lang: 'az' }
              ]
            };
          }

          // 8. Present Tense & SOV Word Order (default foundation insight)
          if (/(?:ır|ir|ur|ür)(?:am|əm|san|sən|ıq|ik|uq|ük|sınız|siniz|sunuz|sünüz|lar|lər)?(?=$|[\s.,!?])/.test(a)) {
            return {
              key: 'az_present_sov',
              grammar: 'Azerbaijani places the verb at the **end** of the sentence (Subject – Object – Verb). Present tense attaches four-way `-ır / -ir / -ur / -ür` plus the person ending directly to the verb stem.',
              child: 'The Verb Waits at the End: build who (`Mən`), then what (`çay`), and save the action for the very end (`içirəm`). To say no, slip `-m-` right before the present ending (`içmirəm`)!',
              text: 'Teacher Insight: Azerbaijani saves the verb for the very end of the sentence, and adds -ır, -ir, -ur, or -ür plus the person ending.',
              examples: [
                { target: 'Mən çay içirəm.', pron: 'man chai ee-CHEE-ram', en: 'I drink tea / I am drinking tea.' },
                { target: 'Mən çay içmirəm.', pron: 'man chai EECH-mee-ram', en: 'I do not drink tea.' }
              ],
              parts: [
                { text: 'Teacher Insight: Azerbaijani puts the verb last. I am drinking tea:', lang: 'en' },
                { text: 'Mən çay içirəm.', lang: 'az' },
                { text: 'And I do not drink tea:', lang: 'en' },
                { text: 'Mən çay içmirəm.', lang: 'az' }
              ]
            };
          }
        } else if (coachKey === 'fi-en') {
          // 1. Spoken contractions & reductions (Register Lens)
          if (/\b(gonna|wanna|gotta|kinda|'cause)\b/.test(a)) {
            return {
              key: 'fien_spoken_reductions',
              grammar: 'Puhekielisessä englannissa nopeat apuverbiyhdistelmät sulautuvat: `going to` → `gonna`, `want to` → `wanna`, `have got to` → `gotta`, `kind of` → `kinda`. Nämä ovat tunnistettavia puhekielen muotoja — virallisessa kirjoituksessa käytetään täyttä muotoa.',
              child: 'Pikajuna-sääntö: arjen nopeassa puheessa englanti pyöristää terävät kulmat (`going to` → `gonna`). Opettele ensin tunnistamaan ne korvalla ja valitse tilanteeseen sopiva rekisteri.',
              text: 'Opettajan vinkki: arkisessa puhekielessä going to lyhenee muotoon gonna ja want to muotoon wanna. Virallisessa tekstissä käytetään aina täyttä muotoa.',
              examples: [
                { target: 'I am going to call you. ↔ I’m gonna call you.', pron: 'aim GOH-ing tuu kool juu ↔ aim GON-uh kool juu', en: 'Aion soittaa sinulle. (yleiskieli ↔ puhekieli)' },
                { target: 'I want to go home. ↔ I wanna go home.', pron: 'ai wont tuu gou houm ↔ ai WON-uh gou houm', en: 'Haluan mennä kotiin. (yleiskieli ↔ puhekieli)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: arkisessa puhekielessä sanat sulautuvat nopeasti yhteen. Yleiskieli:', lang: 'fi' },
                { text: 'I am going to call you.', lang: 'en' },
                { text: 'Ja rennossa puhekielessä:', lang: 'fi' },
                { text: 'I am gonna call you.', lang: 'en' },
                { text: 'Tunnista molemmat, mutta kirjoita virallisesti täysi muoto.', lang: 'fi' }
              ]
            };
          }

          // 2. Did-Magnet Past Tense (did steals the past ending!)
          if (/\b(did|didn't|did not)\b/.test(a)) {
            return {
              key: 'fien_did_magnet',
              grammar: 'Englannin imperfektin kysymyksissä ja kieltolauseissa apuverbi `did` / `didn\'t` kantaa menneen ajan merkin, ja pääverbi palaa aina perusmuotoon (`Did you go?`, `I didn\'t buy it` — ei koskaan `Did you went?`).',
              child: 'Menneen ajan magneetti: `did` vetää kaiken menneen ajan itseensä kuin magneetti! Kun `did` tai `didn\'t` tulee lauseeseen, pääverbi riisuu menneen ajan puvun ja on tavallinen perusmuoto.',
              text: 'Opettajan vinkki: did on menneen ajan magneetti. Kun sanot Did you go tai I did not buy it, pääverbi pysyy perusmuodossa.',
              examples: [
                { target: 'I went home. ↔ I didn’t go home.', pron: 'ai went houm ↔ ai DID-uhnt gou houm', en: 'Menin kotiin. ↔ En mennyt kotiin.' },
                { target: 'She bought a book. ↔ Did she buy a book?', pron: 'shii boot uh buk ↔ did shii bai uh buk', en: 'Hän osti kirjan. ↔ Ostiko hän kirjan?' }
              ],
              parts: [
                { text: 'Opettajan vinkki: `did` on menneen ajan magneetti. Myönteinen lause käyttää menneen ajan muotoa:', lang: 'fi' },
                { text: 'I went home.', lang: 'en' },
                { text: 'Mutta kysymyksessä ja kiellossa magneetti imee menneen ajan itseensä, ja pääverbi on perusmuodossa:', lang: 'fi' },
                { text: 'Did you go home? I did not go home.', lang: 'en' }
              ]
            };
          }

          // 3. Present Perfect vs Past Simple (have/has + participle)
          if (/\b(have|has|haven't|hasn't)\s+(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|read)\b/.test(a)) {
            return {
              key: 'fien_present_perfect',
              grammar: 'Englannin perfekti (`have/has` + 3. muoto) yhdistää menneen tapahtuman nykyhetkeen (kokemus, tulos nyt, tai yhä jatkuva tila). Jos lauseessa on tarkka päättynyt aika (`yesterday`, `last year`), englanti vaatii imperfektin.',
              child: 'Silta nykyhetkeen: `have done` rakentaa sillan menneestä tähän hetkeen ("olen tehnyt — tulos näkyy nyt"). Jos kerrot tarkan menneen ajan (`yesterday`), silta katkeaa ja käytät imperfektiä (`I did`).',
              text: 'Opettajan vinkki: have plus verbin kolmas muoto on silta nykyhetkeen. Jos mukana on tarkka mennyt aika kuten yesterday, käytä imperfektiä.',
              examples: [
                { target: 'I have been to London.', pron: 'ai häv biin tuu LAN-duhn', en: 'Olen käynyt Lontoossa. (elämänkokemus nyt)' },
                { target: 'I went to London yesterday.', pron: 'ai went tuu LAN-duhn JES-tö-dei', en: 'Kävin Lontoossa eilen. (tarkka mennyt aika)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: perfekti rakentaa sillan nykyhetkeen. Elämänkokemus ilman tarkkaa aikaa:', lang: 'fi' },
                { text: 'I have been to London.', lang: 'en' },
                { text: 'Mutta jos mukana on tarkka mennyt aika, englanti vaihtaa imperfektiin:', lang: 'fi' },
                { text: 'I went to London yesterday.', lang: 'en' }
              ]
            };
          }

          // 4. Do / Does Helper Engine (questions & negation)
          if (/\b(do|does|don't|doesn't|do not|does not)\b/.test(a)) {
            return {
              key: 'fien_do_support',
              grammar: 'Tavalliset englannin verbit tarvitsevat preesensin kysymyksissä ja kielloissa apuverbin `do` / `does` (`Do you speak…?`, `Does she live…?`, `He doesn\'t want`). Kun `does` ottaa `-s`-päätteen, pääverbi pysyy perusmuodossa.',
              child: 'Do-apumoottori: suomi liittää kysymykseen `-ko`-päätteen, mutta englanti käynnistää lauseen eteen pienen apumoottorin (`Do` tai `Does`). `he/she/it`-muodossa `-s` hyppää `does`-sanaan — vain yksi `-s` per lause!',
              text: 'Opettajan vinkki: tavallinen englannin verbi tarvitsee kysymyksessä ja kiellossa do- tai does-apumoottorin. Does ottaa s-päätteen, joten pääverbi on perusmuodossa.',
              examples: [
                { target: 'You speak English. ↔ Do you speak English?', pron: 'juu spiik ING-lish ↔ duu juu spiik ING-lish', en: 'Puhut englantia. ↔ Puhutko englantia?' },
                { target: 'She wants tea. ↔ She doesn’t want tea.', pron: 'shii wonts tii ↔ shii DAZ-uhnt wont tii', en: 'Hän haluaa teetä. ↔ Hän ei halua teetä.' }
              ],
              parts: [
                { text: 'Opettajan vinkki: englanti ei liitä kysymyspäätettä verbiin vaan käynnistää eteen apumoottorin:', lang: 'fi' },
                { text: 'Do you speak English?', lang: 'en' },
                { text: 'Ja kolmannessa persoonassa s-pääte siirtyy apuverbiin:', lang: 'fi' },
                { text: 'Does she want tea? No, she does not want tea.', lang: 'en' }
              ]
            };
          }

          // 5. He vs. She (Breaking Finnish gender-neutral hän!)
          if (/\b(he|she|him|her|his|hers|he's|she's)\b/.test(a)) {
            return {
              key: 'fien_he_vs_she',
              grammar: 'Suomen sukupuolineutraali `hän` jakautuu englannissa kahteen sarjaan: miespuolinen `he / him / his` ja naispuolinen `she / her / hers`. Lisäksi preesensin pääverbi saa kolmannessa persoonassa `-s`-päätteen (`he speaks`, `she works`).',
              child: 'Kaksi ovea yhdelle sanalle: suomen `hän` jakautuu englannissa kahteen oveen — `he` (mies) ja `she` (nainen). Harjoittele sanomaan molemmat heti ääneen, jotta ne eivät mene arjessa ristiin!',
              text: 'Opettajan vinkki: suomen hän jakautuu englannissa sanoihin he ja she. Muista myös s-pääte verbin lopussa, kuten he speaks ja she works.',
              examples: [
                { target: 'He is ready. ↔ She is ready.', pron: 'hii iz RED-i ↔ shii iz RED-i', en: 'Hän (mies) on valmis. ↔ Hän (nainen) on valmis.' },
                { target: 'His book ↔ Her book', pron: 'hiz buk ↔ höö buk', en: 'Hänen (miehen) kirjansa ↔ Hänen (naisen) kirjansa' }
              ],
              parts: [
                { text: 'Opettajan vinkki: suomen yksi sana hän jakautuu englannissa kahtia. Miehestä sanotaan:', lang: 'fi' },
                { text: 'He is ready. His book.', lang: 'en' },
                { text: 'Naisesta sanotaan:', lang: 'fi' },
                { text: 'She is ready. Her book.', lang: 'en' }
              ]
            };
          }

          // 6. Don't have to vs Must not (classic Finnish learner trap!)
          if (/\b(don't have to|doesn't have to|do not have to|mustn't|must not)\b/.test(a)) {
            return {
              key: 'fien_must_vs_dont_have_to',
              grammar: '`must not` (`mustn\'t`) tarkoittaa ehdotonta kieltoa ("ei saa"), kun taas `don\'t have to` tarkoittaa pakon puuttumista ("ei tarvitse"). Suomen "ei tarvitse" ei koskaan käänny `must not`!',
              child: 'Punainen stop-merkki vs. Vapaa valinta: `must not` on punainen stop-merkki (kielletty!). `don\'t have to` on vapaa valinta (saat tehdä, mutta ei ole pakko).',
              text: 'Opettajan vinkki: must not tarkoittaa ei saa, ja do not have to tarkoittaa ei tarvitse. Älä sekoita näitä kahta!',
              examples: [
                { target: 'You don’t have to wait.', pron: 'juu dount häv tuu weit', en: 'Sinun ei tarvitse odottaa. (vapaa valinta)' },
                { target: 'You must not smoke here.', pron: 'juu mast not smouk hiö', en: 'Täällä ei saa tupakoida. (ehdoton kielto)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: tärkeä ero suomalaiselle. Ei tarvitse on englanniksi:', lang: 'fi' },
                { text: 'You do not have to wait.', lang: 'en' },
                { text: 'Mutta ehdoton kielto, ei saa, on:', lang: 'fi' },
                { text: 'You must not smoke here.', lang: 'en' }
              ]
            };
          }

          // 6b. Conditionals (if + past simple -> would; never "if I would"!)
          if (/\bif\b/.test(a) && /\b(would|wouldn't|could)\b/.test(a)) {
            return {
              key: 'fien_conditionals',
              grammar: 'Englannin toisessa konditionaalissa `if`-sivulauseessa käytetään imperfektiä (`If I had time`, `If I were you`) ja päälauseessa `would` + perusmuotoa (`I would travel`). Toisin kuin suomessa ("jos minulla olisi…"), `if`-lauseeseen ei koskaan laiteta `would`-sanaa!',
              child: 'Kaksi ovea, yksi `would`: suomessa molemmat puolet ovat isi-muodossa ("jos olisi, tekisin"), mutta englanti jakaa työt — `if`-puoli käyttää mennyttä aikaa (`If I had`), ja vasta tulos-puoli käyttää `would`-sanaa (`I would go`).',
              text: 'Opettajan vinkki: älä laita would-sanaa if-lauseeseen. Sano If I had time, I would go.',
              examples: [
                { target: 'If I had more time, I would travel.', pron: 'if ai häd moo taim, ai wud TRÄV-öl', en: 'Jos minulla olisi enemmän aikaa, matkustaisin.' },
                { target: 'If I were you, I would ask.', pron: 'if ai wöö juu, ai wud aask', en: 'Jos olisin sinä, kysyisin.' }
              ],
              parts: [
                { text: 'Opettajan vinkki: tärkeä ero suomeen. Ehtolauseeseen ei koskaan laiteta `would`-sanaa, vaan mennyt muoto:', lang: 'fi' },
                { text: 'If I had more time, I would travel.', lang: 'en' },
                { text: 'Ja neuvoa antaessa:', lang: 'fi' },
                { text: 'If I were you, I would ask.', lang: 'en' }
              ]
            };
          }

          // 6c. Past Perfect (had + 3rd form — flashback layer)
          if (/\b(had|hadn't)\s+(already\s+|never\s+|just\s+)?(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|heard|left|found|lost|started|arrived|told)\b/.test(a)) {
            return {
              key: 'fien_past_perfect',
              grammar: 'Englannin pluskvamperfekti (`had` + verbin 3. muoto) kertoo tapahtumasta, joka tapahtui *vielä aikaisemmin* kuin toinen menneen ajan tapahtuma (`When I arrived, the train had already left`). `had` pysyy samana kaikissa persoonissa.',
              child: 'Tarinan takauma: tavallinen mennyt aika kuljettaa tarinaa eteenpäin (`I arrived`). `had + 3. muoto` on takauma, joka kurkistaa vielä kauemmas taaksepäin ennen tuota hetkeä (`the train had left`)!',
              text: 'Opettajan vinkki: had plus verbin kolmas muoto on tarinan takauma. Se kertoo, mitä oli tapahtunut jo ennen menneen ajan hetkeä.',
              examples: [
                { target: 'The train had already left.', pron: 'dhö trein häd ool-RED-i left', en: 'Juna oli jo lähtenyt. (ennen saapumista)' },
                { target: 'He had heard stories about London.', pron: 'hii häd hööd STOO-riz ö-BAUT LAN-dön', en: 'Hän oli kuullut tarinoita Lontoosta.' }
              ],
              parts: [
                { text: 'Opettajan vinkki: pluskvamperfekti on tarinan takauma, ja apuverbi `had` on sama kaikissa persoonissa:', lang: 'fi' },
                { text: 'The train had already left.', lang: 'en' },
                { text: 'Toinen esimerkki tarinasta:', lang: 'fi' },
                { text: 'He had heard stories about London.', lang: 'en' }
              ]
            };
          }

          // 6d. Passive Voice (be + past participle)
          if (/\b(is|are|was|were|been|be)\s+(made|built|written|spoken|sent|sold|used|known|called|held|found|taken|given|shown|opened|closed|served|delivered|designed|produced|finished)\b/.test(a)) {
            return {
              key: 'fien_passive_voice',
              grammar: 'Englannin passiivi rakentuu aina kaavalla `be` (oikeassa aikamuodossa) + pääverbin 3. muoto (`is made`, `was built`, `has been sent`). Tekijän voi tarvittaessa lisätä loppuun `by`-sanalla.',
              child: 'Kohde valokeilassa: kun tärkeintä on *mitä tapahtuu* eikä *kuka sen teki*, nosta kohde lauseen alkuun ja käytä kaavaa `be + 3. muoto` (`English is spoken here` = Täällä puhutaan englantia).',
              text: 'Opettajan vinkki: englannin passiivi on aina be-verbi plus pääverbin kolmas muoto, kuten is made tai was built.',
              examples: [
                { target: 'English is spoken here.', pron: 'ING-lish iz SPOU-kön hiö', en: 'Täällä puhutaan englantia. (preesensin passiivi)' },
                { target: 'This bridge was built in 1890.', pron: 'dhis bridzh woz bilt in ei-TIIN NAIN-ti', en: 'Tämä silta rakennettiin vuonna 1890. (menneen ajan passiivi)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: suomen passiivin paikalla englanti käyttää `be`-verbiä ja kolmatta muotoa. Preesens:', lang: 'fi' },
                { text: 'English is spoken here.', lang: 'en' },
                { text: 'Ja mennyt aika:', lang: 'fi' },
                { text: 'The message was sent yesterday.', lang: 'en' }
              ]
            };
          }

          // 6e. Uncountable Nouns (information, advice, feedback, news, luggage, furniture)
          if (/\b(information|advice|feedback|news|luggage|furniture|equipment)\b/.test(a)) {
            return {
              key: 'fien_uncountable_nouns',
              grammar: 'Sanat `information`, `advice`, `feedback`, `news`, `luggage` ja `furniture` ovat englannissa ainesanoja (laskemattomia). Ne eivät koskaan saa `a/an`-artikkelia eivätkä monikon `-s`-päätettä (`useful information`, `some advice`, `the news is good`).',
              child: 'Vesi-sääntö: englanti kohtelee sanoja `advice`, `information` ja `feedback` aivan kuin vettä — et sano "yksi vesi" etkä "neuvot", vaan `some advice`, `a piece of advice` tai `helpful feedback`!',
              text: 'Opettajan vinkki: sanat information, advice, feedback ja news ovat englannissa laskemattomia. Älä laita niiden eteen a-artikkelia äläkä loppuun monikon s-päätettä.',
              examples: [
                { target: 'some useful information', pron: 'sam JUUS-föl in-fö-MEI-shön', en: 'hyödyllistä tietoa (ei koskaan an information / informations)' },
                { target: 'a piece of good advice', pron: 'ö piis ov gud öd-VAIS', en: 'hyvä neuvo (yksittäinen kappale: a piece of)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: suomalaisen klassinen kompastuskivi! Nämä sanat ovat englannissa laskemattomia ilman artikkelia:', lang: 'fi' },
                { text: 'useful information, helpful feedback, good advice', lang: 'en' },
                { text: 'Ja uutinen ottaa yksikön verbin:', lang: 'fi' },
                { text: 'The news is very good.', lang: 'en' }
              ]
            };
          }

          // 6f. Phrasal Verbs (verb + particle shifts meaning)
          if (/\b(look up|give up|turn down|put off|run out of|find out|pick up|set up|carry on|figure out|come across|break down)\b/.test(a)) {
            return {
              key: 'fien_phrasal_verbs',
              grammar: 'Englannin fraasiverbi (`verbi + partikkeli`, esim. `give up`, `put off`, `find out`) muodostaa yhdessä uuden merkityksen, jota ei voi arvata pelkästä perusverbistä. Arkikielessä fraasiverbi on usein luontevampi kuin muodollinen lainaverbi (`put off` ↔ `postpone`).',
              child: 'Kaksi palikkaa, yksi uusi taika: `give` on antaa, mutta `give up` tarkoittaa luovuttaa! Opi fraasiverbit aina valmiina pareina lauseen sisällä.',
              text: 'Opettajan vinkki: fraasiverbit kuten give up, find out ja put off kannattaa oppia kokonaisina sanapareina, koska pikkuinen partikkeli muuttaa koko merkityksen.',
              examples: [
                { target: 'Never give up!', pron: 'NEV-ö giv ap', en: 'Älä koskaan luovuta!' },
                { target: 'Let’s find out the answer.', pron: 'lets faind aut dhii AAN-sö', en: 'Otetaan selvää vastauksesta.' }
              ],
              parts: [
                { text: 'Opettajan vinkki: fraasiverbissä pieni partikkeli muuttaa koko merkityksen. Kuuntele kaksi arjen suosikkia:', lang: 'fi' },
                { text: 'Never give up. Let us find out the answer.', lang: 'en' }
              ]
            };
          }

          // 6g. Comparatives & Superlatives (-er/-est vs more/most)
          if (/\b(better|worse|bigger|smaller|faster|slower|cheaper|easier|harder|more\s+[a-z]{4,}|most\s+[a-z]{4,}|the\s+best|the\s+worst)\b/.test(a)) {
            return {
              key: 'fien_comparatives',
              grammar: 'Lyhyet (1-tavuiset ja `-y`-loppuiset) adjektiivit vertaillaan päätteillä `-er / the -est` (`faster`, `easier`, `the cheapest`). Pitkät adjektiivit vertaillaan sanoilla `more / the most` (`more expensive`, `the most important`). Älä yhdistä molempia (`more faster` on virhe)!',
              child: 'Lyhyt saa hännän, pitkä saa apusanan: lyhyet sanat kasvattavat lyhyen hännän (`fast → faster → the fastest`). Pitkät sanat pysyvät ennallaan ja ottavat eteen apusanan (`more important → the most important`).',
              text: 'Opettajan vinkki: lyhyet adjektiivit ottavat er- ja est-päätteen, pitkät adjektiivit sanat more ja most. Älä käytä molempia samaan aikaan.',
              examples: [
                { target: 'faster ↔ the fastest', pron: 'FAAS-tö ↔ dhö FAAS-tist', en: 'nopeampi ↔ nopein (lyhyt sana)' },
                { target: 'more important ↔ the most important', pron: 'moo im-POO-tönt ↔ dhö moust im-POO-tönt', en: 'tärkeämpi ↔ tärkein (pitkä sana)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: lyhyt adjektiivi saa päätteen, pitkä saa eteen apusanan. Lyhyt sana:', lang: 'fi' },
                { text: 'faster, the fastest', lang: 'en' },
                { text: 'Ja pitkä sana:', lang: 'fi' },
                { text: 'more important, the most important', lang: 'en' }
              ]
            };
          }

          // 7. Present Continuous vs Present Simple (Snapshot vs Movie)
          if (/\b(am|is|are|'m|'re|'s)\s+[a-z]{3,}ing\b/.test(a) && !/\bgoing to\b/.test(a)) {
            return {
              key: 'fien_continuous_vs_simple',
              grammar: 'Englanti erottaa yleisen tavan (yleispreesens: `I read every day`) ja juuri nyt käynnissä olevan tekemisen (kestopreesens: `I am reading right now`). Kestomuoto muodostetaan aina `am/is/are` + `-ing`.',
              child: 'Rutiini vs. Elokuva käynnissä: kun puhut tavasta tai faktasta, käytä lyhyttä muotoa (`I work`). Kun kamera kuvaa tekemistä juuri nyt, kytke `be + -ing` päälle (`I am working right now`).',
              text: 'Opettajan vinkki: englanti erottaa tavan ja juuri nyt tapahtuvan. Yleinen tapa on I work, juuri nyt käynnissä oleva on I am working.',
              examples: [
                { target: 'I read every evening.', pron: 'ai riid EV-ri IIV-ning', en: 'Luen joka ilta. (tapa)' },
                { target: 'I am reading a book now.', pron: 'ai äm RIID-ing uh buk nau', en: 'Luen kirjaa juuri nyt. (käynnissä)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: suomessa molemmat ovat luen, mutta englanti erottaa tavan ja tämän hetken. Tapa:', lang: 'fi' },
                { text: 'I read every evening.', lang: 'en' },
                { text: 'Juuri nyt käynnissä:', lang: 'fi' },
                { text: 'I am reading a book now.', lang: 'en' }
              ]
            };
          }

          // 8. There is / There are (replacing Finnish existential word order)
          if (/\b(there is|there are|there's|there isn't|there aren't|is there|are there)\b/.test(a)) {
            return {
              key: 'fien_there_is',
              grammar: 'Kun sanotaan että jossakin on jotakin (suomen eksistentiaalilause "Pöydällä on kirja"), englanti aloittaa muodollisella subjektilla `There is` (yksikkö) tai `There are` (monikko).',
              child: 'Osoittava sormi: suomi kääntää sanajärjestyksen ("Pöydällä on kirja"), mutta englanti aloittaa aina sanaparilla `There is` (yksi) tai `There are` (monta) — älä käännä sitä sanalla `It is`!',
              text: 'Opettajan vinkki: kun jossakin on jotakin, aloita sanoilla there is yhdelle ja there are monelle.',
              examples: [
                { target: 'There is a book on the table.', pron: 'dhäär iz uh buk on dhö TEI-böl', en: 'Pöydällä on kirja. (yksi)' },
                { target: 'There are two cafés near here.', pron: 'dhäär aa tuu KÄF-eiz niö hiö', en: 'Tässä lähellä on kaksi kahvilaa. (monta)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: suomen eksistentiaalilause alkaa englanniksi sanoilla `There is` tai `There are`. Yhdestä asiasta:', lang: 'fi' },
                { text: 'There is a book on the table.', lang: 'en' },
                { text: 'Useammasta asiasta:', lang: 'fi' },
                { text: 'There are two cafés near here.', lang: 'en' }
              ]
            };
          }

          // 9. Prepositions (in / on / at — Box, Surface, Point)
          if (/\b(in|on|at)\s+(the|a|an|my|your|home|work|school|london|helsinki|monday|friday|morning|evening|night)\b/.test(a)) {
            return {
              key: 'fien_prepositions_in_on_at',
              grammar: 'Suomen paikallissijat (`-ssa`, `-lla`) korvataan englannissa prepositioilla ennen substantiivia: `in` (sisällä / kaupungissa / kuukaudessa), `on` (pinnalla / viikonpäivänä), `at` (pisteessä / kellonajassa / kotona, töissä).',
              child: 'Laatikko, Pinta ja Piste: `in` = laatikon sisällä (`in the room`, `in London`), `on` = pinnan päällä (`on the table`, `on Monday`), `at` = kartan pisteessä (`at home`, `at five o\'clock`).',
              text: 'Opettajan vinkki: muista kolmio laatikko, pinta ja piste. In on sisällä, on on pinnalla ja at on tarkka piste.',
              examples: [
                { target: 'in the room / in London', pron: 'in dhö ruum / in LAN-duhn', en: 'huoneessa / Lontoossa (sisällä)' },
                { target: 'on the table / on Monday', pron: 'on dhö TEI-böl / on MAN-dei', en: 'pöydällä / maanantaina (pinnalla / päivä)' },
                { target: 'at home / at three o’clock', pron: 'ät houm / ät thrii uh-KLOK', en: 'kotona / kello kolme (piste)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: suomen sijapäätteet muuttuvat englannissa prepositioiksi. Laatikko sisällä:', lang: 'fi' },
                { text: 'in London', lang: 'en' },
                { text: 'Pinta päällä:', lang: 'fi' },
                { text: 'on the table', lang: 'en' },
                { text: 'Ja tarkka piste:', lang: 'fi' },
                { text: 'at home', lang: 'en' }
              ]
            };
          }

          // 10. Articles (a / an / the — The Spotlight Rule)
          if (/\b(a|an|the)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'fien_articles',
              grammar: 'Englannin yksiköllinen laskettava substantiivi vaatii artikkelin: `a` (konsonanttiäänteen edellä) tai `an` (vokaaliäänteen edellä) uudelle tai yleiselle asialle; `the` molemmille tutulle tai tietylle asialle.',
              child: 'Valokeilasääntö: `a / an` = "jokin, ensimmäinen maininta" (`a book` = jokin kirja). `the` = valokeila osoittaa juuri siihen tiettyyn asiaan, jonka molemmat tietävät (`the book` = se kirja). Vokaaliäänteen edessä `a` muuttuu muotoon `an` (`an apple`, `an hour`)!',
              text: 'Opettajan vinkki: suomessa ei ole artikkeleita, mutta englannissa ne ovat tärkeitä. A ja an esittelevät uuden asian, the osoittaa tuttuun asiaan kuin valokeila.',
              examples: [
                { target: 'a book ↔ the book', pron: 'uh buk ↔ dhö buk', en: 'jokin kirja ↔ se tietty kirja' },
                { target: 'an apple ↔ an hour', pron: 'än ÄP-öl ↔ än AU-ö', en: 'omena ↔ tunti (vokaaliäänne → an!)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: artikkelien valokeilasääntö. Kun asia mainitaan ensi kertaa:', lang: 'fi' },
                { text: 'a book', lang: 'en' },
                { text: 'Kun molemmat tietävät mikä kirja:', lang: 'fi' },
                { text: 'the book', lang: 'en' },
                { text: 'Ja vokaaliäänteen edessä käytetään muotoa:', lang: 'fi' },
                { text: 'an apple', lang: 'en' }
              ]
            };
          }

          // 11. Modal verbs (no -s, no to)
          if (/\b(can|could|would|should|must|will)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'fien_modals',
              grammar: 'Modaaliset apuverbit (`can`, `could`, `would`, `should`, `must`, `will`) eivät taivu persoonan mukaan (ei koskaan `he cans`), ja niiden jälkeen tulee pelkkä pääverbin perusmuoto ilman `to`-sanaa (`I can speak`, ei `I can to speak`).',
              child: 'Vahva apuverbi: `can`, `would`, `should` ja `must` ovat niin vahvoja, etteivät ne tarvitse `-s`-päätettä eivätkä `to`-sanaa peräänsä. Pelkkä apuverbi + verbi: `She can speak`.',
              text: 'Opettajan vinkki: apuverbit can, would, should ja must eivät ota s-päätettä eivätkä to-sanaa. Sano suoraan She can speak.',
              examples: [
                { target: 'She can speak English.', pron: 'shii kän spiik ING-lish', en: 'Hän osaa puhua englantia. (ei s-päätettä, ei to-sanaa)' },
                { target: 'I would like a coffee.', pron: 'ai wud laik uh KOF-i', en: 'Haluaisin kahvin. (kohtelias konditionaali)' }
              ],
              parts: [
                { text: 'Opettajan vinkki: modaaliverbit eivät koskaan ota s-päätettä eivätkä to-sanaa. Kuuntele:', lang: 'fi' },
                { text: 'She can speak English. I would like a coffee.', lang: 'en' }
              ]
            };
          }

          // 12. Verb To Be (am / is / are)
          if (/\b(i am|you are|he is|she is|it is|we are|they are|are you|is it|is he|is she)\b/.test(a)) {
            return {
              key: 'fien_to_be',
              grammar: '`be`-verbi taipuu englannissa kolmeen preesensmuotoon: `I am`, `he/she/it is`, `you/we/they are`. Kysymys syntyy yksinkertaisesti vaihtamalla subjektin ja `be`-verbin paikkaa (`You are ready` → `Are you ready?`).',
              child: 'Kolme palikkaa ja kääntötemppu: `am` kuuluu vain minulle (`I am`), `is` yhdelle (`it is`, `she is`), ja `are` sinulle ja monikolle (`you are`, `we are`). Kysymyksessä vain käännät kaksi ensimmäistä sanaa toisin päin!',
              text: 'Opettajan vinkki: be-verbin kolme muotoa ovat am, is ja are. Kysymyksessä käännä vain järjestys, esimerkiksi You are ready muuttuu muotoon Are you ready?',
              examples: [
                { target: 'You are ready. ↔ Are you ready?', pron: 'juu aa RED-i ↔ aa juu RED-i', en: 'Olet valmis. ↔ Oletko valmis?' },
                { target: 'It is possible. ↔ Is it possible?', pron: 'it iz POS-uh-böl ↔ iz it POS-uh-böl', en: 'Se on mahdollista. ↔ Onko se mahdollista?' }
              ],
              parts: [
                { text: 'Opettajan vinkki: `be`-verbissä kysymys syntyy kääntämällä kaksi ensimmäistä sanaa:', lang: 'fi' },
                { text: 'You are ready. Are you ready?', lang: 'en' },
                { text: 'Samoin sanalla `it`:', lang: 'fi' },
                { text: 'It is possible. Is it possible?', lang: 'en' }
              ]
            };
          }
        } else if (coachKey === 'et-en') {
          // 1. Spoken contractions & reductions (Register Lens)
          if (/\b(gonna|wanna|gotta|kinda|'cause)\b/.test(a)) {
            return {
              key: 'eten_spoken_reductions',
              grammar: 'Kõnekeelses inglise keeles sulavad kiired abitegusõnade ühendid kokku: `going to` → `gonna`, `want to` → `wanna`, `have got to` → `gotta`, `kind of` → `kinda`. Tunne need kõrvaga ära, aga ametlikus kirjakeeles kasuta alati täisvormi.',
              child: 'Kiirrongi reegel: igapäevases kiires kõnes ümardab inglise keel teravad nurgad (`going to` → `gonna`). Õpi neid esmalt kuuldes ära tundma ja vali olukorrale sobiv register.',
              text: 'Õpetaja nipp: kõnekeeles lüheneb going to vormiks gonna ja want to vormiks wanna. Ametlikus kirjakeeles kasuta täisvormi.',
              examples: [
                { target: 'I am going to call you. ↔ I’m gonna call you.', pron: 'aim GOH-ing tuu kool juu ↔ aim GON-uh kool juu', en: 'Ma helistan sulle. (kirjakeel ↔ kõnekeel)' },
                { target: 'I want to go home. ↔ I wanna go home.', pron: 'ai wont tuu gou houm ↔ ai WON-uh gou houm', en: 'Ma tahan koju minna. (kirjakeel ↔ kõnekeel)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: igapäevases kõnekeeles sulavad sõnad kiiresti kokku. Kirjakeel:', lang: 'et' },
                { text: 'I am going to call you.', lang: 'en' },
                { text: 'Ja vabas kõnekeeles:', lang: 'et' },
                { text: 'I am gonna call you.', lang: 'en' },
                { text: 'Tunne mõlemat, kuid kirjuta ametlikult täisvorm.', lang: 'et' }
              ]
            };
          }

          // 2. Did-Magnet Past Tense
          if (/\b(did|didn't|did not)\b/.test(a)) {
            return {
              key: 'eten_did_magnet',
              grammar: 'Inglise lihtmineviku küsimustes ja eituses kannab abitegusõna `did` / `didn\'t` mineviku märki ning põhiverb jääb alati algvormi (`Did you go?`, `I didn\'t buy it` — mitte kunagi `Did you went?`).',
              child: 'Mineviku magnet: `did` tõmbab kogu mineviku enda külge nagu magnet! Kui `did` või `didn\'t` tuleb lausesse, võtab põhiverb mineviku kuue seljast ja on tavalises algvormis.',
              text: 'Õpetaja nipp: did on mineviku magnet. Kui ütled Did you go või I did not buy it, jääb põhiverb algvormi.',
              examples: [
                { target: 'I went home. ↔ I didn’t go home.', pron: 'ai went houm ↔ ai DID-uhnt gou houm', en: 'Ma läksin koju. ↔ Ma ei läinud koju.' },
                { target: 'She bought a book. ↔ Did she buy a book?', pron: 'shii boot uh buk ↔ did shii bai uh buk', en: 'Ta ostis raamatu. ↔ Kas ta ostis raamatu?' }
              ],
              parts: [
                { text: 'Õpetaja nipp: `did` on mineviku magnet. Jaatav lause kasutab minevikuvormi:', lang: 'et' },
                { text: 'I went home.', lang: 'en' },
                { text: 'Aga küsimuses ja eituses tõmbab magnet mineviku endale ja põhiverb on algvormis:', lang: 'et' },
                { text: 'Did you go home? I did not go home.', lang: 'en' }
              ]
            };
          }

          // 3. Present Perfect vs Past Simple
          if (/\b(have|has|haven't|hasn't)\s+(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|read)\b/.test(a)) {
            return {
              key: 'eten_present_perfect',
              grammar: 'Inglise täisminevik (`have/has` + 3. põhivorm) seob minevikusündmuse olevikuga (kogemus, tulemus praegu või kestev seisund). Kui lauses on kindel lõppenud aeg (`yesterday`, `last year`), nõuab inglise keel lihtminevikku.',
              child: 'Sild olevikku: `have done` ehitab silla minevikust praegusesse hetke ("olen teinud — tulemus on nüüd käes"). Kui lisad täpse minevikuaja (`yesterday`), sild katkeb ja kasutad lihtminevikku (`I did`).',
              text: 'Õpetaja nipp: have pluss tegusõna kolmas vorm on sild olevikku. Kui lauses on täpne minevikuaeg nagu yesterday, kasuta lihtminevikku.',
              examples: [
                { target: 'I have been to London.', pron: 'ai häv biin tuu LAN-duhn', en: 'Ma olen Londonis käinud. (elukogemus nüüd)' },
                { target: 'I went to London yesterday.', pron: 'ai went tuu LAN-duhn JES-tö-dei', en: 'Ma käisin eile Londonis. (täpne minevikuaeg)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: täisminevik ehitab silla olevikku. Elukogemus ilma täpse ajata:', lang: 'et' },
                { text: 'I have been to London.', lang: 'en' },
                { text: 'Kui aga lisad kindla minevikuaja, vahetab inglise keel lihtminevikule:', lang: 'et' },
                { text: 'I went to London yesterday.', lang: 'en' }
              ]
            };
          }

          // 4. Do / Does Helper Engine
          if (/\b(do|does|don't|doesn't|do not|does not)\b/.test(a)) {
            return {
              key: 'eten_do_support',
              grammar: 'Tavalised inglise tegusõnad vajavad oleviku küsimustes ja eituses abitegusõna `do` / `does` (`Do you speak…?`, `Does she live…?`, `He doesn\'t want`). Kui `does` võtab `-s`-lõpu, jääb põhiverb algvormi.',
              child: 'Do-abimootor: eesti keel paneb küsimuse ette sõna `kas`, aga inglise keel käivitab lause ees väikese abimootori (`Do` või `Does`). `he/she/it` puhul hüppab `-s` sõnasse `does` — ainult üks `-s` lause kohta!',
              text: 'Õpetaja nipp: tavaline inglise tegusõna vajab küsimuses ja eituses abitegusõna do või does. Does võtab s-lõpu, nii et põhiverb jääb algvormi.',
              examples: [
                { target: 'You speak English. ↔ Do you speak English?', pron: 'juu spiik ING-lish ↔ duu juu spiik ING-lish', en: 'Sa räägid inglise keelt. ↔ Kas sa räägid inglise keelt?' },
                { target: 'She wants tea. ↔ She doesn’t want tea.', pron: 'shii wonts tii ↔ shii DAZ-uhnt wont tii', en: 'Ta tahab teed. ↔ Ta ei taha teed.' }
              ],
              parts: [
                { text: 'Õpetaja nipp: eesti sõna kas asemel käivitab inglise keel küsimuse ees abimootori:', lang: 'et' },
                { text: 'Do you speak English?', lang: 'en' },
                { text: 'Ja kolmandas isikus liigub s-lõpp abitegusõnasse:', lang: 'et' },
                { text: 'Does she want tea? No, she does not want tea.', lang: 'en' }
              ]
            };
          }

          // 5. He vs. She (Breaking Estonian gender-neutral ta/tema!)
          if (/\b(he|she|him|her|his|hers|he's|she's)\b/.test(a)) {
            return {
              key: 'eten_he_vs_she',
              grammar: 'Eesti sooneutraalne `tema / ta` jaguneb inglise keeles kaheks reaks: meessoost `he / him / his` ja naissoost `she / her / hers`. Lisaks saab oleviku põhiverb kolmandas isikus `-s`-lõpu (`he speaks`, `she works`).',
              child: 'Kaks ust ühele sõnale: eesti `ta` jaguneb inglise keeles kaheks ukseks — `he` (mees) ja `she` (naine). Harjuta mõlemat kohe valjusti, et nad vestluses segi ei läheks!',
              text: 'Õpetaja nipp: eesti ta jaguneb inglise keeles sõnadeks he ja she. Pea meeles ka s-lõpp tegusõna lõpus, nagu he speaks ja she works.',
              examples: [
                { target: 'He is ready. ↔ She is ready.', pron: 'hii iz RED-i ↔ shii iz RED-i', en: 'Ta (mees) on valmis. ↔ Ta (naine) on valmis.' },
                { target: 'His book ↔ Her book', pron: 'hiz buk ↔ höö buk', en: 'Tema (mehe) raamat ↔ Tema (naise) raamat' }
              ],
              parts: [
                { text: 'Õpetaja nipp: eesti üks sõna ta jaguneb inglise keeles kaheks. Mehe kohta öeldakse:', lang: 'et' },
                { text: 'He is ready. His book.', lang: 'en' },
                { text: 'Naise kohta öeldakse:', lang: 'et' },
                { text: 'She is ready. Her book.', lang: 'en' }
              ]
            };
          }

          // 6. Don't have to vs Must not (ei pea vs ei tohi!)
          if (/\b(don't have to|doesn't have to|do not have to|mustn't|must not)\b/.test(a)) {
            return {
              key: 'eten_must_vs_dont_have_to',
              grammar: '`must not` (`mustn\'t`) tähendab ranget keeldu ("ei tohi"), samas kui `don\'t have to` tähendab kohustuse puudumist ("ei pea"). Eesti "sa ei pea" ei tõlgu kunagi `must not`!',
              child: 'Punane stoppmärk vs. Vaba valik: `must not` on punane stoppmärk (keelatud!). `don\'t have to` on vaba valik (võid teha, aga ei pea).',
              text: 'Õpetaja nipp: must not tähendab ei tohi ja do not have to tähendab ei pea. Ära aja neid kahte segi!',
              examples: [
                { target: 'You don’t have to wait.', pron: 'juu dount häv tuu weit', en: 'Sa ei pea ootama. (vaba valik)' },
                { target: 'You must not smoke here.', pron: 'juu mast not smouk hiö', en: 'Siin ei tohi suitsetada. (range keeld)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: tähtis vahe eesti keele kõnelejale. Ei pea on inglise keeles:', lang: 'et' },
                { text: 'You do not have to wait.', lang: 'en' },
                { text: 'Aga range keeld, ei tohi, on:', lang: 'et' },
                { text: 'You must not smoke here.', lang: 'en' }
              ]
            };
          }

          // 6b. Conditionals (if + past simple -> would)
          if (/\bif\b/.test(a) && /\b(would|wouldn't|could)\b/.test(a)) {
            return {
              key: 'eten_conditionals',
              grammar: 'Inglise teises tingimuslauses kasutatakse `if`-osalauses lihtminevikku (`If I had time`, `If I were you`) ja pealauses `would` + algvormi (`I would travel`). Erinevalt eesti keelest ("kui mul oleks…") ei panda `if`-lause sisse kunagi sõna `would`!',
              child: 'Kaks ust, üks `would`: eesti keeles on mõlemal poolel `-ks`-vorm ("kui oleks, läheksin"), kuid inglise keel jagab töö ära — `if`-pool võtab minevikuvormi (`If I had`) ja alles tulemus-pool kasutab sõna `would` (`I would go`).',
              text: 'Õpetaja nipp: ära pane sõna would if-lausesse. Ütle If I had time, I would go.',
              examples: [
                { target: 'If I had more time, I would travel.', pron: 'if ai häd moo taim, ai wud TRÄV-öl', en: 'Kui mul oleks rohkem aega, reisiksin.' },
                { target: 'If I were you, I would ask.', pron: 'if ai wöö juu, ai wud aask', en: 'Kui ma oleksin sina, küsiksin.' }
              ],
              parts: [
                { text: 'Õpetaja nipp: tähtis erinevus eesti keelest. Tingimuslausesse ei panda kunagi `would`, vaid minevikuvorm:', lang: 'et' },
                { text: 'If I had more time, I would travel.', lang: 'en' },
                { text: 'Ja nõu andes:', lang: 'et' },
                { text: 'If I were you, I would ask.', lang: 'en' }
              ]
            };
          }

          // 6c. Past Perfect (had + 3rd form)
          if (/\b(had|hadn't)\s+(already\s+|never\s+|just\s+)?(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|heard|left|found|lost|started|arrived|told)\b/.test(a)) {
            return {
              key: 'eten_past_perfect',
              grammar: 'Inglise enneminevik (`had` + 3. põhivorm) kirjeldab sündmust, mis toimus *veel varem* kui teine minevikusündmus (`When I arrived, the train had already left`). Abitegusõna `had` on kõigis isikutes sama.',
              child: 'Loo tagasivaade: tavaline minevik viib lugu sammhaaval edasi (`I arrived`). `had + 3. vorm` on tagasivaade, mis piilub veel kaugemale minevikku enne seda hetke (`the train had left`)!',
              text: 'Õpetaja nipp: had pluss tegusõna kolmas vorm on loo tagasivaade. See näitab, mis oli juhtunud juba enne minevikuhetke.',
              examples: [
                { target: 'The train had already left.', pron: 'dhö trein häd ool-RED-i left', en: 'Rong oli juba väljunud. (enne saabumist)' },
                { target: 'He had heard stories about London.', pron: 'hii häd hööd STOO-riz ö-BAUT LAN-dön', en: 'Ta oli kuulnud lugusid Londonist.' }
              ],
              parts: [
                { text: 'Õpetaja nipp: enneminevik on loo tagasivaade ja abitegusõna `had` on kõigis isikutes sama:', lang: 'et' },
                { text: 'The train had already left.', lang: 'en' },
                { text: 'Veel üks näide loost:', lang: 'et' },
                { text: 'He had heard stories about London.', lang: 'en' }
              ]
            };
          }

          // 6d. Passive Voice (be + past participle)
          if (/\b(is|are|was|were|been|be)\s+(made|built|written|spoken|sent|sold|used|known|called|held|found|taken|given|shown|opened|closed|served|delivered|designed|produced|finished)\b/.test(a)) {
            return {
              key: 'eten_passive_voice',
              grammar: 'Inglise passiiv (umbisikuline tegumood) moodustatakse alati valemiga `be` (õiges ajavormis) + põhiverbi 3. vorm (`is made`, `was built`, `has been sent`). Tegija saab vajadusel lisada lõppu sõnaga `by`.',
              child: 'Ese prožektoris: kui kõige tähtsam on *mis toimub*, mitte *kes seda tegi*, tõsta objekt lause algusesse ja kasuta valemit `be + 3. vorm` (`English is spoken here` = Siin räägitakse inglise keelt).',
              text: 'Õpetaja nipp: inglise passiiv on alati be-verbi vorm pluss põhiverbi kolmas vorm, nagu is made või was built.',
              examples: [
                { target: 'English is spoken here.', pron: 'ING-lish iz SPOU-kön hiö', en: 'Siin räägitakse inglise keelt. (oleviku passiiv)' },
                { target: 'This bridge was built in 1890.', pron: 'dhis bridzh woz bilt in ei-TIIN NAIN-ti', en: 'See sild ehitati aastal 1890. (mineviku passiiv)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: eesti umbisikulise tegumoe asemel kasutab inglise keel `be`-verbi ja kolmandat vormi. Olevik:', lang: 'et' },
                { text: 'English is spoken here.', lang: 'en' },
                { text: 'Ja minevik:', lang: 'et' },
                { text: 'The message was sent yesterday.', lang: 'en' }
              ]
            };
          }

          // 6e. Uncountable Nouns
          if (/\b(information|advice|feedback|news|luggage|furniture|equipment)\b/.test(a)) {
            return {
              key: 'eten_uncountable_nouns',
              grammar: 'Sõnad `information`, `advice`, `feedback`, `news`, `luggage` ja `furniture` on inglise keeles loendamatud ainesõnad. Neile ei lisata kunagi `a/an`-artiklit ega mitmuse `-s`-lõppu (`useful information`, `some advice`, `the news is good`).',
              child: 'Vee-reegel: inglise keel kohtleb sõnu `advice`, `information` ja `feedback` täpselt nagu vett — sa ei ütle "üks vesi" ega "nõuanded", vaid `some advice`, `a piece of advice` või `helpful feedback`!',
              text: 'Õpetaja nipp: sõnad information, advice, feedback ja news on inglise keeles loendamatud. Ära pane nende ette a-artiklit ega lõppu mitmuse s-i.',
              examples: [
                { target: 'some useful information', pron: 'sam JUUS-föl in-fö-MEI-shön', en: 'kasulikku teavet (mitte kunagi an information / informations)' },
                { target: 'a piece of good advice', pron: 'ö piis ov gud öd-VAIS', en: 'hea nõuanne (üksik tükk: a piece of)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: klassikaline komistuskivi! Need sõnad on inglise keeles loendamatud ja ilma artiklita:', lang: 'et' },
                { text: 'useful information, helpful feedback, good advice', lang: 'en' },
                { text: 'Ja uudis võtab ainsuse tegusõna:', lang: 'et' },
                { text: 'The news is very good.', lang: 'en' }
              ]
            };
          }

          // 6f. Phrasal Verbs
          if (/\b(look up|give up|turn down|put off|run out of|find out|pick up|set up|carry on|figure out|come across|break down)\b/.test(a)) {
            return {
              key: 'eten_phrasal_verbs',
              grammar: 'Inglise ühendverb (`tegusõna + abisõna`, nt `give up`, `put off`, `find out`) loob koos uue tähenduse, mida ei saa arvata ainult põhisõnast. Igapäevakeeles on ühendverb sageli loomulikum kui ametlik laensõna (`put off` ↔ `postpone`).',
              child: 'Kaks klotsi, üks uus tähendus: `give` on andma, aga `give up` tähendab alla andma! Õpi ühendverbe alati valmis paaridena lause sees.',
              text: 'Õpetaja nipp: ühendverbe nagu give up, find out ja put off tasub õppida tervikpaaridena, sest väike abisõna muudab kogu tähenduse.',
              examples: [
                { target: 'Never give up!', pron: 'NEV-ö giv ap', en: 'Ära kunagi anna alla!' },
                { target: 'Let’s find out the answer.', pron: 'lets faind aut dhii AAN-sö', en: 'Uurime vastuse välja.' }
              ],
              parts: [
                { text: 'Õpetaja nipp: ühendverbis muudab väike abisõna kogu tähenduse. Kuula kahte igapäevast lemmikut:', lang: 'et' },
                { text: 'Never give up. Let us find out the answer.', lang: 'en' }
              ]
            };
          }

          // 6g. Comparatives & Superlatives
          if (/\b(better|worse|bigger|smaller|faster|slower|cheaper|easier|harder|more\s+[a-z]{4,}|most\s+[a-z]{4,}|the\s+best|the\s+worst)\b/.test(a)) {
            return {
              key: 'eten_comparatives',
              grammar: 'Lühikesed (1-silbilised ja `-y`-lõpulised) omadussõnad võrdlevad lõppudega `-er / the -est` (`faster`, `easier`, `the cheapest`). Pikad omadussõnad võrdlevad sõnadega `more / the most` (`more expensive`, `the most important`). Ära kasuta mõlemat korraga!',
              child: 'Lühike saab saba, pikk saab abisõna: lühikesed sõnad kasvatavad saba (`fast → faster → the fastest`). Pikad sõnad jäävad samaks ja võtavad ette abisõna (`more important → the most important`).',
              text: 'Õpetaja nipp: lühikesed omadussõnad võtavad er- ja est-lõpu, pikad sõnad more ja most. Ära pane neid kokku.',
              examples: [
                { target: 'faster ↔ the fastest', pron: 'FAAS-tö ↔ dhö FAAS-tist', en: 'kiirem ↔ kõige kiirem (lühike sõna)' },
                { target: 'more important ↔ the most important', pron: 'moo im-POO-tönt ↔ dhö moust im-POO-tönt', en: 'tähtsam ↔ kõige tähtsam (pikk sõna)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: lühike omadussõna saab lõpu, pikk saab ette abisõna. Lühike sõna:', lang: 'et' },
                { text: 'faster, the fastest', lang: 'en' },
                { text: 'Ja pikk sõna:', lang: 'et' },
                { text: 'more important, the most important', lang: 'en' }
              ]
            };
          }

          // 7. Present Continuous vs Present Simple
          if (/\b(am|is|are|'m|'re|'s)\s+[a-z]{3,}ing\b/.test(a) && !/\bgoing to\b/.test(a)) {
            return {
              key: 'eten_continuous_vs_simple',
              grammar: 'Inglise keel eristab üldist harjumust (lihtolevik: `I read every day`) ja just praegu toimuvat tegevust (kestev olevik: `I am reading right now`). Kestev vorm koosneb alati osadest `am/is/are` + `-ing`.',
              child: 'Rutiin vs. Film käib: kui räägid harjumusest või faktist, kasuta lühikest vormi (`I work`). Kui kaamera filmib tegevust just praegu, lülita `be + -ing` sisse (`I am working right now`).',
              text: 'Õpetaja nipp: inglise keel eristab harjumust ja praegust hetke. Harjumus on I work, just praegu toimuv on I am working.',
              examples: [
                { target: 'I read every evening.', pron: 'ai riid EV-ri IIV-ning', en: 'Ma loen igal õhtul. (harjumus)' },
                { target: 'I am reading a book now.', pron: 'ai äm RIID-ing uh buk nau', en: 'Ma loen praegu raamatut. (käimas)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: eesti keeles on mõlemad loen, aga inglise keel eristab harjumust ja praegust hetke. Harjumus:', lang: 'et' },
                { text: 'I read every evening.', lang: 'en' },
                { text: 'Just praegu käimas:', lang: 'et' },
                { text: 'I am reading a book now.', lang: 'en' }
              ]
            };
          }

          // 8. There is / There are
          if (/\b(there is|there are|there's|there isn't|there aren't|is there|are there)\b/.test(a)) {
            return {
              key: 'eten_there_is',
              grammar: 'Kui ütled, et kuskil on midagi (eesti olemasolulause "Laual on raamat"), alustab inglise keel vormilise alusega `There is` (ainsus) või `There are` (mitmus).',
              child: 'Osutav sõrm: eesti keel pöörab sõnajärje ümber ("Laual on raamat"), aga inglise keel alustab alati paariga `There is` (üks) või `There are` (mitu) — ära tõlgi seda sõnaga `It is`!',
              text: 'Õpetaja nipp: kui kuskil on midagi, alusta sõnadega there is ühe asja ja there are mitme asja puhul.',
              examples: [
                { target: 'There is a book on the table.', pron: 'dhäär iz uh buk on dhö TEI-böl', en: 'Laual on raamat. (üks)' },
                { target: 'There are two cafés near here.', pron: 'dhäär aa tuu KÄF-eiz niö hiö', en: 'Siin lähedal on kaks kohvikut. (mitu)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: eesti olemasolulause algab inglise keeles sõnadega `There is` või `There are`. Ühest asjast:', lang: 'et' },
                { text: 'There is a book on the table.', lang: 'en' },
                { text: 'Mitmest asjast:', lang: 'et' },
                { text: 'There are two cafés near here.', lang: 'en' }
              ]
            };
          }

          // 9. Prepositions (in / on / at)
          if (/\b(in|on|at)\s+(the|a|an|my|your|home|work|school|london|tallinn|monday|friday|morning|evening|night)\b/.test(a)) {
            return {
              key: 'eten_prepositions_in_on_at',
              grammar: 'Eesti kohakäänded (`-s`, `-l`) asenduvad inglise keeles eessõnadega nimisõna ees: `in` (sees / linnas / kuus), `on` (pinnal / nädalapäeval), `at` (punktis / kellaajal / kodus, tööl).',
              child: 'Kast, Pind ja Punkt: `in` = kasti sees (`in the room`, `in London`), `on` = pinna peal (`on the table`, `on Monday`), `at` = kaardipunktis (`at home`, `at five o\'clock`).',
              text: 'Õpetaja nipp: jäta meelde kolmnurk kast, pind ja punkt. In on sees, on on peal ja at on täpne punkt.',
              examples: [
                { target: 'in the room / in London', pron: 'in dhö ruum / in LAN-duhn', en: 'toas / Londonis (sees)' },
                { target: 'on the table / on Monday', pron: 'on dhö TEI-böl / on MAN-dei', en: 'laual / esmaspäeval (pinnal / päev)' },
                { target: 'at home / at three o’clock', pron: 'ät houm / ät thrii uh-KLOK', en: 'kodus / kell kolm (punkt)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: eesti käändelõpud muutuvad inglise keeles eessõnadeks. Kasti sees:', lang: 'et' },
                { text: 'in London', lang: 'en' },
                { text: 'Pinna peal:', lang: 'et' },
                { text: 'on the table', lang: 'en' },
                { text: 'Ja täpne punkt:', lang: 'et' },
                { text: 'at home', lang: 'en' }
              ]
            };
          }

          // 10. Articles (a / an / the)
          if (/\b(a|an|the)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'eten_articles',
              grammar: 'Inglise ainsuslik loendatav nimisõna nõuab artiklit: `a` (kaashääliku ees) või `an` (täishääliku ees) uue või üldise asja korral; `the` mõlemale tuttava või kindla asja korral.',
              child: 'Prožektori reegel: `a / an` = "mingi, esimene mainimine" (`a book` = üks raamat). `the` = prožektor osutab just sellele kindlale asjale, mida mõlemad teavad (`the book` = see raamat). Täishääliku ees muutub `a` vormiks `an` (`an apple`, `an hour`)!',
              text: 'Õpetaja nipp: eesti keeles artikleid ei ole, kuid inglise keeles on need tähtsad. A ja an tutvustavad uut asja, the osutab tuttavale asjale nagu prožektor.',
              examples: [
                { target: 'a book ↔ the book', pron: 'uh buk ↔ dhö buk', en: 'üks raamat ↔ see kindel raamat' },
                { target: 'an apple ↔ an hour', pron: 'än ÄP-öl ↔ än AU-ö', en: 'õun ↔ tund (täishääliku hääl → an!)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: artiklite prožektori reegel. Kui asi tuleb jutuks esimest korda:', lang: 'et' },
                { text: 'a book', lang: 'en' },
                { text: 'Kui mõlemad teavad, milline raamat:', lang: 'et' },
                { text: 'the book', lang: 'en' },
                { text: 'Ja täishääliku ees kasutatakse vormi:', lang: 'et' },
                { text: 'an apple', lang: 'en' }
              ]
            };
          }

          // 11. Modal verbs (no -s, no to)
          if (/\b(can|could|would|should|must|will)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'eten_modals',
              grammar: 'Modaalsed abitegusõnad (`can`, `could`, `would`, `should`, `must`, `will`) ei pöördu isiku järgi (mitte kunagi `he cans`) ja nende järel tuleb põhiverbi puhas algvorm ilma sõnata `to` (`I can speak`, mitte `I can to speak`).',
              child: 'Tugev abitegusõna: `can`, `would`, `should` ja `must` on nii tugevad, et nad ei vaja `-s`-lõppu ega `to`-sõna. Otse abitegusõna + põhiverb: `She can speak`.',
              text: 'Õpetaja nipp: abitegusõnad can, would, should ja must ei võta s-lõppu ega to-sõna. Ütle otse She can speak.',
              examples: [
                { target: 'She can speak English.', pron: 'shii kän spiik ING-lish', en: 'Ta oskab inglise keelt rääkida. (ei s-lõppu, ei to-sõna)' },
                { target: 'I would like a coffee.', pron: 'ai wud laik uh KOF-i', en: 'Ma sooviksin ühe kohvi. (viisakas tingiv kõneviis)' }
              ],
              parts: [
                { text: 'Õpetaja nipp: modaalverbid ei võta kunagi s-lõppu ega to-sõna. Kuula:', lang: 'et' },
                { text: 'She can speak English. I would like a coffee.', lang: 'en' }
              ]
            };
          }

          // 12. Verb To Be (am / is / are)
          if (/\b(i am|you are|he is|she is|it is|we are|they are|are you|is it|is he|is she)\b/.test(a)) {
            return {
              key: 'eten_to_be',
              grammar: '`be`-verbi olevikul on kolm vormi: `I am`, `he/she/it is`, `you/we/they are`. Küsimus tekib lihtsalt aluse ja `be`-verbi kohavahetusega (`You are ready` → `Are you ready?`).',
              child: 'Kolm klotsi ja pööramistrikk: `am` kuulub ainult minule (`I am`), `is` ühele (`it is`, `she is`) ning `are` sinule ja mitmusele (`you are`, `we are`). Küsimuses vaheta lihtsalt kahe esimese sõna kohad!',
              text: 'Õpetaja nipp: be-verbi kolm vormi on am, is ja are. Küsimuses vaheta lihtsalt kahe esimese sõna kohad, näiteks You are ready muutub vormiks Are you ready?',
              examples: [
                { target: 'You are ready. ↔ Are you ready?', pron: 'juu aa RED-i ↔ aa juu RED-i', en: 'Sa oled valmis. ↔ Kas sa oled valmis?' },
                { target: 'It is possible. ↔ Is it possible?', pron: 'it iz POS-uh-böl ↔ iz it POS-uh-böl', en: 'See on võimalik. ↔ Kas see on võimalik?' }
              ],
              parts: [
                { text: 'Õpetaja nipp: `be`-verbi puhul tekib küsimus kahe esimese sõna kohavahetusega:', lang: 'et' },
                { text: 'You are ready. Are you ready?', lang: 'en' },
                { text: 'Sama kehtib sõnaga `it`:', lang: 'et' },
                { text: 'It is possible. Is it possible?', lang: 'en' }
              ]
            };
          }
        } else if (coachKey === 'es-en') {
          // 1. Spoken contractions & reductions (Register Lens)
          if (/\b(gonna|wanna|gotta|kinda|'cause)\b/.test(a)) {
            return {
              key: 'esen_spoken_reductions',
              grammar: 'En el inglés hablado rápido, algunos grupos de palabras se funden: `going to` → `gonna`, `want to` → `wanna`, `have got to` → `gotta`, `kind of` → `kinda`. Reconócelos de oído, pero en la escritura formal usa siempre la forma completa.',
              child: 'La regla del tren rápido: igual que en español decimos *pa\' casa* en vez de *para casa*, el inglés rápido redondea las esquinas (`going to` → `gonna`). Primero aprende a reconocerlo y luego elige el registro según la situación.',
              text: 'Truco del profesor: en el inglés hablado, going to se convierte en gonna y want to en wanna. En la escritura formal, usa la forma completa.',
              examples: [
                { target: 'I am going to call you. ↔ I’m gonna call you.', pron: 'aim GOU-ing tu kool yuu ↔ aim GO-në kool yuu', en: 'Voy a llamarte. (estándar ↔ coloquial)' },
                { target: 'I want to go home. ↔ I wanna go home.', pron: 'ai wont tu gou joum ↔ ai WO-në gou joum', en: 'Quiero irme a casa. (estándar ↔ coloquial)' }
              ],
              parts: [
                { text: 'Truco del profesor: en el habla rápida las palabras se funden. Forma estándar:', lang: 'es' },
                { text: 'I am going to call you.', lang: 'en' },
                { text: 'Y en el habla coloquial:', lang: 'es' },
                { text: 'I am gonna call you.', lang: 'en' },
                { text: 'Reconoce las dos, pero escribe la forma completa en textos formales.', lang: 'es' }
              ]
            };
          }

          // 2. Did-Magnet Past Tense
          if (/\b(did|didn't|did not)\b/.test(a)) {
            return {
              key: 'esen_did_magnet',
              grammar: 'En las preguntas y negaciones del pasado simple, el auxiliar `did` / `didn\'t` lleva la marca de pasado y el verbo principal vuelve siempre a su forma base (`Did you go?`, `I didn\'t buy it`, nunca *Did you went?*). El español no tiene auxiliar: el pasado va en el propio verbo (*fuiste*, *no compré*).',
              child: 'El imán del pasado: `did` atrae todo el pasado hacia sí, como un imán. En cuanto aparece `did` o `didn\'t`, el verbo principal se quita el traje de pasado y vuelve a su forma sencilla.',
              text: 'Truco del profesor: did es el imán del pasado. Si dices Did you go o I did not buy it, el verbo principal se queda en su forma base.',
              examples: [
                { target: 'I went home. ↔ I didn’t go home.', pron: 'ai went joum ↔ ai DID-ënt gou joum', en: 'Me fui a casa. ↔ No me fui a casa.' },
                { target: 'She bought a book. ↔ Did she buy a book?', pron: 'shii boot ë buk ↔ did shii bai ë buk', en: 'Ella compró un libro. ↔ ¿Compró ella un libro?' }
              ],
              parts: [
                { text: 'Truco del profesor: `did` es el imán del pasado. En la afirmación, el verbo va en pasado:', lang: 'es' },
                { text: 'I went home.', lang: 'en' },
                { text: 'Pero en la pregunta y la negación, el imán se lleva el pasado y el verbo vuelve a su forma base:', lang: 'es' },
                { text: 'Did you go home? I did not go home.', lang: 'en' }
              ]
            };
          }

          // 3. Present Perfect vs Past Simple
          if (/\b(have|has|haven't|hasn't)\s+(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|read)\b/.test(a)) {
            return {
              key: 'esen_present_perfect',
              grammar: 'El present perfect (`have/has` + participio) une el pasado con el presente: experiencia, resultado visible ahora o situación que continúa. Con un momento terminado y concreto (`yesterday`, `last year`, `in 2019`) el inglés exige el pasado simple, aunque en España se diga *Hoy he ido*. Y para lo que sigue ocurriendo usa `for` / `since` donde el español usa el presente: *Vivo aquí desde hace seis años* = `I have lived here for six years`.',
              child: 'El puente al presente: `have done` tiende un puente del pasado hasta ahora (*lo he hecho y el resultado está aquí*). Si nombras un momento concreto del pasado (`yesterday`), el puente se rompe y vuelves al pasado simple (`I did`).',
              text: 'Truco del profesor: have más participio es un puente al presente. Si la frase tiene un momento pasado concreto como yesterday, usa el pasado simple.',
              examples: [
                { target: 'I have been to London.', pron: 'ai jav biin tu LAN-dën', en: 'He estado en Londres. (experiencia de vida)' },
                { target: 'I went to London yesterday.', pron: 'ai went tu LAN-dën YES-të-dei', en: 'Ayer fui a Londres. (momento concreto)' }
              ],
              parts: [
                { text: 'Truco del profesor: el present perfect tiende un puente al presente. Experiencia sin fecha:', lang: 'es' },
                { text: 'I have been to London.', lang: 'en' },
                { text: 'Pero si añades un momento concreto del pasado, el inglés pasa al pasado simple:', lang: 'es' },
                { text: 'I went to London yesterday.', lang: 'en' }
              ]
            };
          }

          // 4. Do / Does Helper Engine
          if (/\b(do|does|don't|doesn't|do not|does not)\b/.test(a)) {
            return {
              key: 'esen_do_support',
              grammar: 'Los verbos normales del inglés necesitan el auxiliar `do` / `does` para preguntar y negar en presente (`Do you speak…?`, `Does she live…?`, `He doesn\'t want`). En español basta con la entonación (*¿Hablas inglés?*) o con *no* delante del verbo; en inglés, *You speak English?* o *I no want* son errores. Cuando `does` se lleva la `-s`, el verbo principal queda en forma base.',
              child: 'El motorcito do: el español pregunta solo subiendo la voz, pero el inglés enciende un pequeño motor delante (`Do` o `Does`). Con `he/she/it` la `-s` salta al motor `does`: ¡solo una `-s` por frase!',
              text: 'Truco del profesor: los verbos normales necesitan do o does para preguntar y negar. Does se lleva la s, así que el verbo principal queda en su forma base.',
              examples: [
                { target: 'You speak English. ↔ Do you speak English?', pron: 'yuu spiik ING-glish ↔ duu yuu spiik ING-glish', en: 'Hablas inglés. ↔ ¿Hablas inglés?' },
                { target: 'She wants tea. ↔ She doesn’t want tea.', pron: 'shii wonts tii ↔ shii DAS-ënt wont tii', en: 'Ella quiere té. ↔ Ella no quiere té.' }
              ],
              parts: [
                { text: 'Truco del profesor: donde el español solo sube la voz, el inglés enciende un motorcito delante:', lang: 'es' },
                { text: 'Do you speak English?', lang: 'en' },
                { text: 'Y en tercera persona la `s` salta al auxiliar:', lang: 'es' },
                { text: 'Does she want tea? No, she does not want tea.', lang: 'en' }
              ]
            };
          }

          // 5. He vs. She + obligatory subject + su → his/her
          if (/\b(he|she|him|her|his|hers|he's|she's)\b/.test(a)) {
            return {
              key: 'esen_he_vs_she',
              grammar: 'El español suele omitir el sujeto (*Está lista*) y usa un único posesivo *su* para *de él*, *de ella*, *de ellos* y *de usted*. El inglés exige siempre el sujeto (`She is ready`) y elige el posesivo según el poseedor, no según la cosa: `his` (de él) y `her` (de ella). Y en presente, la tercera persona añade `-s` (`he speaks`, `she works`).',
              child: 'Las dos puertas de *su*: el *su* español se abre en dos puertas en inglés — `his` si el dueño es un hombre y `her` si es una mujer. Mira al dueño, no al objeto: *su coche* (de ella) es `her car`.',
              text: 'Truco del profesor: en inglés el sujeto nunca desaparece, y su se divide en his para él y her para ella. Recuerda también la s del verbo: he speaks, she works.',
              examples: [
                { target: 'He is ready. ↔ She is ready.', pron: 'jii iz RED-ii ↔ shii iz RED-ii', en: 'Él está listo. ↔ Ella está lista.' },
                { target: 'His book ↔ Her book', pron: 'jiz buk ↔ jer buk', en: 'Su libro (de él) ↔ Su libro (de ella)' }
              ],
              parts: [
                { text: 'Truco del profesor: el *su* español se divide en dos palabras. Si el dueño es un hombre:', lang: 'es' },
                { text: 'He is ready. His book.', lang: 'en' },
                { text: 'Si la dueña es una mujer:', lang: 'es' },
                { text: 'She is ready. Her book.', lang: 'en' }
              ]
            };
          }

          // 6. Don't have to vs Must not (no hace falta vs está prohibido)
          if (/\b(don't have to|doesn't have to|do not have to|mustn't|must not)\b/.test(a)) {
            return {
              key: 'esen_must_vs_dont_have_to',
              grammar: '`must not` (`mustn\'t`) es una prohibición (*no debes, está prohibido*), mientras que `don\'t have to` indica que no hay obligación (*no hace falta, no tienes que*). Ojo: *No tienes que esperar* se traduce `You don\'t have to wait`, nunca `You must not wait`.',
              child: 'Señal de stop o vía libre: `must not` es una señal roja de stop (¡prohibido!). `don\'t have to` es vía libre: puedes hacerlo si quieres, pero no hace falta.',
              text: 'Truco del profesor: must not significa está prohibido y do not have to significa no hace falta. ¡No los confundas!',
              examples: [
                { target: 'You don’t have to wait.', pron: 'yuu dount jav tu weit', en: 'No hace falta que esperes. (libre elección)' },
                { target: 'You must not smoke here.', pron: 'yuu mast not smouk jiir', en: 'Aquí no se puede fumar. (prohibición)' }
              ],
              parts: [
                { text: 'Truco del profesor: una diferencia clave. *No hace falta* se dice:', lang: 'es' },
                { text: 'You do not have to wait.', lang: 'en' },
                { text: 'Pero una prohibición, *está prohibido*, se dice:', lang: 'es' },
                { text: 'You must not smoke here.', lang: 'en' }
              ]
            };
          }

          // 6b. Conditionals (if + past simple -> would)
          if (/\bif\b/.test(a) && /\b(would|wouldn't|could)\b/.test(a)) {
            return {
              key: 'esen_conditionals',
              grammar: 'En el segundo condicional, la parte con `if` lleva pasado simple (`If I had time`, `If I were you`) y la consecuencia lleva `would` + forma base (`I would travel`). Es el mismo esquema que el español *Si tuviera tiempo, viajaría*: el subjuntivo *tuviera* se convierte en el pasado `had`, y `would` nunca entra en la parte del `if`.',
              child: 'Dos puertas, un solo would: igual que en español no dices *si tendría*, en inglés no dices *if I would have*. La puerta del `if` lleva pasado (`If I had`) y solo la puerta del resultado lleva `would` (`I would go`).',
              text: 'Truco del profesor: igual que no dices si tendría, no pongas would en la parte del if. Di If I had time, I would go.',
              examples: [
                { target: 'If I had more time, I would travel.', pron: 'if ai jad mor taim, ai wud TRA-vël', en: 'Si tuviera más tiempo, viajaría.' },
                { target: 'If I were you, I would ask.', pron: 'if ai wer yuu, ai wud aask', en: 'Yo que tú, preguntaría.' }
              ],
              parts: [
                { text: 'Truco del profesor: como en español no dices *si tendría*, la parte del `if` lleva pasado y nunca `would`:', lang: 'es' },
                { text: 'If I had more time, I would travel.', lang: 'en' },
                { text: 'Y para dar un consejo:', lang: 'es' },
                { text: 'If I were you, I would ask.', lang: 'en' }
              ]
            };
          }

          // 6c. Past Perfect (had + 3rd form)
          if (/\b(had|hadn't)\s+(already\s+|never\s+|just\s+)?(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|heard|left|found|lost|started|arrived|told)\b/.test(a)) {
            return {
              key: 'esen_past_perfect',
              grammar: 'El past perfect (`had` + participio) equivale al pluscuamperfecto español (*había salido*): describe algo que ocurrió antes de otro momento del pasado (`When I arrived, the train had already left`). El auxiliar `had` es igual para todas las personas.',
              child: 'El flashback de la historia: el pasado simple hace avanzar la historia paso a paso (`I arrived`). `had` + participio es un flashback que mira todavía más atrás (`the train had left` = *el tren ya había salido*).',
              text: 'Truco del profesor: had más participio es el flashback de la historia, como había salido en español. Muestra lo que ya había pasado antes.',
              examples: [
                { target: 'The train had already left.', pron: 'dhë trein jad ool-RED-ii left', en: 'El tren ya había salido. (antes de llegar yo)' },
                { target: 'He had heard stories about London.', pron: 'jii jad jerd STO-riis ë-BAUT LAN-dën', en: 'Él había oído historias sobre Londres.' }
              ],
              parts: [
                { text: 'Truco del profesor: el past perfect es como *había salido* y el auxiliar `had` es igual para todos:', lang: 'es' },
                { text: 'The train had already left.', lang: 'en' },
                { text: 'Otro ejemplo de una historia:', lang: 'es' },
                { text: 'He had heard stories about London.', lang: 'en' }
              ]
            };
          }

          // 6d. Passive Voice (be + past participle)
          if (/\b(is|are|was|were|been|be)\s+(made|built|written|spoken|sent|sold|used|known|called|held|found|taken|given|shown|opened|closed|served|delivered|designed|produced|finished)\b/.test(a)) {
            return {
              key: 'esen_passive_voice',
              grammar: 'Donde el español prefiere la pasiva refleja con *se* (*Aquí se habla inglés*, *Se construyó en 1890*), el inglés usa la pasiva con `be` en el tiempo adecuado + participio (`is spoken`, `was built`, `has been sent`). Si hace falta decir quién lo hizo, se añade `by` al final.',
              child: 'El foco en el objeto: cuando lo importante es *qué pasa* y no *quién lo hace*, el objeto se pone al principio con la fórmula `be + participio`. El *se* español no existe en inglés: *Se habla inglés* es `English is spoken`.',
              text: 'Truco del profesor: el se español se convierte en inglés en be más participio, como is made o was built.',
              examples: [
                { target: 'English is spoken here.', pron: 'ING-glish iz SPOU-kën jiir', en: 'Aquí se habla inglés. (pasiva en presente)' },
                { target: 'This bridge was built in 1890.', pron: 'dhis bridy woz bilt in ei-TIIN NAIN-tii', en: 'Este puente se construyó en 1890. (pasiva en pasado)' }
              ],
              parts: [
                { text: 'Truco del profesor: el *se* español se convierte en `be` más participio. En presente:', lang: 'es' },
                { text: 'English is spoken here.', lang: 'en' },
                { text: 'Y en pasado:', lang: 'es' },
                { text: 'The message was sent yesterday.', lang: 'en' }
              ]
            };
          }

          // 6e. Uncountable Nouns
          if (/\b(information|advice|feedback|news|luggage|furniture|equipment)\b/.test(a)) {
            return {
              key: 'esen_uncountable_nouns',
              grammar: '`information`, `advice`, `feedback`, `news`, `luggage` y `furniture` son incontables en inglés, aunque en español sí se cuenten (*informaciones*, *consejos*, *noticias*, *muebles*). Nunca llevan `a/an` ni `-s` de plural (`useful information`, `some advice`, `the news is good`). Para contar se usa `a piece of`.',
              child: 'La regla del agua: el inglés trata `advice`, `information` y `furniture` como si fueran agua. No dices *un agua* ni *dos aguas*: dices `some advice` o `a piece of advice` (*un consejo*).',
              text: 'Truco del profesor: information, advice, furniture y news son incontables en inglés. Nunca les pongas a ni la s del plural, aunque en español digas consejos o muebles.',
              examples: [
                { target: 'some useful information', pron: 'sam YUUS-fël in-fër-MEI-shën', en: 'información útil (nunca *an information* ni *informations*)' },
                { target: 'a piece of good advice', pron: 'ë piis ëv gud ëd-VAIS', en: 'un buen consejo (uno solo: a piece of)' }
              ],
              parts: [
                { text: 'Truco del profesor: un error clásico. Estas palabras no se cuentan en inglés y van sin artículo:', lang: 'es' },
                { text: 'useful information, helpful feedback, good advice', lang: 'en' },
                { text: 'Y `news` lleva el verbo en singular:', lang: 'es' },
                { text: 'The news is very good.', lang: 'en' }
              ]
            };
          }

          // 6f. Phrasal Verbs
          if (/\b(look up|give up|turn down|put off|run out of|find out|pick up|set up|carry on|figure out|come across|break down)\b/.test(a)) {
            return {
              key: 'esen_phrasal_verbs',
              grammar: 'Un phrasal verb (`verbo + partícula`, como `give up`, `put off`, `find out`) forma un significado nuevo que no se adivina por el verbo solo. En la conversación diaria suele sonar más natural que el sinónimo de origen latino, aunque este se parezca al español (`put off` ↔ `postpone`, *posponer*).',
              child: 'Dos piezas, un significado nuevo: `give` es *dar*, pero `give up` es *rendirse*. Aprende los phrasal verbs siempre como una pareja completa dentro de una frase.',
              text: 'Truco del profesor: aprende give up, find out y put off como parejas completas, porque la partícula cambia todo el significado.',
              examples: [
                { target: 'Never give up!', pron: 'NE-vër giv ap', en: '¡No te rindas nunca!' },
                { target: 'Let’s find out the answer.', pron: 'lets faind aut dhi AAN-sër', en: 'Averigüemos la respuesta.' }
              ],
              parts: [
                { text: 'Truco del profesor: en un phrasal verb, la partícula cambia todo el significado. Escucha dos de los más usados:', lang: 'es' },
                { text: 'Never give up. Let us find out the answer.', lang: 'en' }
              ]
            };
          }

          // 6g. Comparatives & Superlatives
          if (/\b(better|worse|bigger|smaller|faster|slower|cheaper|easier|harder|more\s+[a-z]{4,}|most\s+[a-z]{4,}|the\s+best|the\s+worst)\b/.test(a)) {
            return {
              key: 'esen_comparatives',
              grammar: 'El español compara siempre con *más* (*más rápido*, *el más barato*). El inglés solo hace eso con los adjetivos largos (`more expensive`, `the most important`); los cortos (de una sílaba o acabados en `-y`) llevan las terminaciones `-er` / `the -est` (`faster`, `easier`, `the cheapest`). Nunca uses las dos cosas a la vez (*more faster*) y el *que* de la comparación es `than`.',
              child: 'El corto lleva cola, el largo lleva ayudante: las palabras cortas crecen con una cola (`fast → faster → the fastest`). Las largas no cambian y llevan un ayudante delante (`more important → the most important`).',
              text: 'Truco del profesor: los adjetivos cortos llevan er y est, los largos more y most. No los juntes nunca, nada de more faster.',
              examples: [
                { target: 'faster ↔ the fastest', pron: 'FAAS-tër ↔ dhë FAAS-tist', en: 'más rápido ↔ el más rápido (palabra corta)' },
                { target: 'more important ↔ the most important', pron: 'mor im-POR-tënt ↔ dhë moust im-POR-tënt', en: 'más importante ↔ el más importante (palabra larga)' }
              ],
              parts: [
                { text: 'Truco del profesor: la palabra corta lleva cola y la larga lleva ayudante. Palabra corta:', lang: 'es' },
                { text: 'faster, the fastest', lang: 'en' },
                { text: 'Y palabra larga:', lang: 'es' },
                { text: 'more important, the most important', lang: 'en' }
              ]
            };
          }

          // 7. Present Continuous vs Present Simple
          if (/\b(am|is|are|'m|'re|'s)\s+[a-z]{3,}ing\b/.test(a) && !/\bgoing to\b/.test(a)) {
            return {
              key: 'esen_continuous_vs_simple',
              grammar: 'El inglés separa con más rigor que el español el hábito (presente simple: `I read every day`) de la acción en curso (presente continuo: `I am reading right now`). En español *Leo un libro* puede valer para ahora mismo; en inglés, para lo que está pasando en este momento hay que usar `am/is/are` + `-ing` (= *estoy leyendo*).',
              child: 'Rutina o película en marcha: para hábitos y hechos usa la forma corta (`I work`). Si la cámara está grabando la acción ahora mismo, enciende `be + -ing` (`I am working right now`), igual que *estoy trabajando*.',
              text: 'Truco del profesor: el inglés separa el hábito del momento presente. El hábito es I work; lo que pasa ahora es I am working.',
              examples: [
                { target: 'I read every evening.', pron: 'ai riid EV-rii IIV-ning', en: 'Leo todas las tardes. (hábito)' },
                { target: 'I am reading a book now.', pron: 'ai am RII-ding ë buk nau', en: 'Estoy leyendo un libro ahora. (en curso)' }
              ],
              parts: [
                { text: 'Truco del profesor: en español *leo* puede servir para las dos cosas, pero el inglés separa el hábito del momento actual. Hábito:', lang: 'es' },
                { text: 'I read every evening.', lang: 'en' },
                { text: 'Ahora mismo, en curso:', lang: 'es' },
                { text: 'I am reading a book now.', lang: 'en' }
              ]
            };
          }

          // 8. There is / There are
          if (/\b(there is|there are|there's|there isn't|there aren't|is there|are there)\b/.test(a)) {
            return {
              key: 'esen_there_is',
              grammar: 'El *hay* español, que no cambia, se divide en inglés en `There is` (singular) y `There are` (plural). Como el inglés necesita sujeto, `there` ocupa ese lugar. Nunca lo traduzcas como *It has* o *It is*.',
              child: 'El dedo que señala: *hay* sirve para todo en español, pero en inglés el dedo cambia de forma — `There is` para una cosa y `There are` para varias. ¡Y nunca *It has a book*!',
              text: 'Truco del profesor: hay se dice there is para una cosa y there are para varias.',
              examples: [
                { target: 'There is a book on the table.', pron: 'dheer iz ë buk on dhë TEI-bël', en: 'Hay un libro en la mesa. (uno)' },
                { target: 'There are two cafés near here.', pron: 'dheer ar tuu KA-feis niir jiir', en: 'Hay dos cafeterías cerca de aquí. (varios)' }
              ],
              parts: [
                { text: 'Truco del profesor: el *hay* español se dice `There is` o `There are`. Una sola cosa:', lang: 'es' },
                { text: 'There is a book on the table.', lang: 'en' },
                { text: 'Varias cosas:', lang: 'es' },
                { text: 'There are two cafés near here.', lang: 'en' }
              ]
            };
          }

          // 9. Prepositions (in / on / at)
          if (/\b(in|on|at)\s+(the|a|an|my|your|home|work|school|london|madrid|monday|friday|morning|evening|night)\b/.test(a)) {
            return {
              key: 'esen_prepositions_in_on_at',
              grammar: 'La preposición española *en* se reparte en inglés entre tres: `in` (dentro, ciudades, meses, años), `on` (sobre una superficie, días de la semana) y `at` (un punto concreto, la hora, `at home`, `at work`). *En la mesa* es `on the table`; *en casa* es `at home`; *a las tres* es `at three o\'clock`.',
              child: 'Caja, superficie y punto: `in` = dentro de una caja (`in the room`, `in London`), `on` = encima de una superficie (`on the table`, `on Monday`), `at` = un punto en el mapa o en el reloj (`at home`, `at five o\'clock`).',
              text: 'Truco del profesor: tu en se divide en tres. In es dentro, on es encima y at es un punto concreto.',
              examples: [
                { target: 'in the room / in London', pron: 'in dhë ruum / in LAN-dën', en: 'en la habitación / en Londres (dentro)' },
                { target: 'on the table / on Monday', pron: 'on dhë TEI-bël / on MAN-dei', en: 'en la mesa / el lunes (superficie / día)' },
                { target: 'at home / at three o’clock', pron: 'at joum / at thrii ë-KLOK', en: 'en casa / a las tres (punto)' }
              ],
              parts: [
                { text: 'Truco del profesor: la preposición *en* se reparte entre tres palabras. Dentro de una caja:', lang: 'es' },
                { text: 'in London', lang: 'en' },
                { text: 'Encima de una superficie:', lang: 'es' },
                { text: 'on the table', lang: 'en' },
                { text: 'Y un punto concreto:', lang: 'es' },
                { text: 'at home', lang: 'en' }
              ]
            };
          }

          // 10. Articles (a / an / the) — zero article for generalisations, a/an with jobs
          if (/\b(a|an|the)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'esen_articles',
              grammar: 'El inglés usa `a` / `an` para algo nuevo o no concreto (`an` delante de sonido vocálico) y `the` para algo ya conocido. Dos diferencias con el español: las profesiones llevan `a/an` (*Soy profesora* = `I am a teacher`), y las generalizaciones van sin artículo (*Me gusta el café* = `I like coffee`, no *I like the coffee*).',
              child: 'La regla del foco: `a / an` = *uno cualquiera, lo menciono por primera vez* (`a book`). `the` = el foco apunta a ese que ya conocemos (`the book`). Y si hablas de algo en general, como *el café* o *la música*, ¡apaga el foco y no pongas nada!',
              text: 'Truco del profesor: a y an presentan algo nuevo, the señala algo conocido. Y para hablar en general, sin artículo: I like coffee.',
              examples: [
                { target: 'a book ↔ the book', pron: 'ë buk ↔ dhë buk', en: 'un libro ↔ el libro (ese que conocemos)' },
                { target: 'I am a teacher. ↔ I like coffee.', pron: 'ai am ë TII-chër ↔ ai laik KO-fii', en: 'Soy profesor. ↔ Me gusta el café. (profesión con a; generalización sin artículo)' }
              ],
              parts: [
                { text: 'Truco del profesor: la regla del foco. Cuando algo aparece por primera vez:', lang: 'es' },
                { text: 'a book', lang: 'en' },
                { text: 'Cuando los dos sabemos de qué libro hablamos:', lang: 'es' },
                { text: 'the book', lang: 'en' },
                { text: 'Y cuidado: la profesión lleva artículo, pero lo general no:', lang: 'es' },
                { text: 'I am a teacher. I like coffee.', lang: 'en' }
              ]
            };
          }

          // 11. Modal verbs (no -s, no to)
          if (/\b(can|could|would|should|must|will)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'esen_modals',
              grammar: 'Los verbos modales (`can`, `could`, `would`, `should`, `must`, `will`) no cambian con la persona (nunca *he cans*) y van seguidos del verbo en forma base sin `to` (`I can speak`, no *I can to speak*). Aunque *puedo hablar* tenga dos verbos en español, en inglés no hay `to` en medio.',
              child: 'El auxiliar fuerte: `can`, `would`, `should` y `must` son tan fuertes que no necesitan ni la `-s` ni el `to`. Va directo: auxiliar + verbo, `She can speak`.',
              text: 'Truco del profesor: can, would, should y must nunca llevan s ni to. Di directamente She can speak.',
              examples: [
                { target: 'She can speak English.', pron: 'shii kan spiik ING-glish', en: 'Ella sabe hablar inglés. (sin -s, sin to)' },
                { target: 'I would like a coffee.', pron: 'ai wud laik ë KO-fii', en: 'Me gustaría un café. (petición educada)' }
              ],
              parts: [
                { text: 'Truco del profesor: los modales nunca llevan `s` ni `to`. Escucha:', lang: 'es' },
                { text: 'She can speak English. I would like a coffee.', lang: 'en' }
              ]
            };
          }

          // 12. Verb To Be (am / is / are) — ser + estar in one verb
          if (/\b(i am|you are|he is|she is|it is|we are|they are|are you|is it|is he|is she)\b/.test(a)) {
            return {
              key: 'esen_to_be',
              grammar: 'El inglés tiene un solo verbo `be` para *ser* y *estar* (`I am tired` = *estoy cansado*; `I am a doctor` = *soy médico*). En presente tiene tres formas: `I am`, `he/she/it is`, `you/we/they are`. Para preguntar basta con invertir el sujeto y el verbo (`You are ready` → `Are you ready?`).',
              child: 'Dos verbos en una sola caja: *ser* y *estar* viven juntos en `be`. Tiene tres piezas — `am` solo para mí (`I am`), `is` para uno (`it is`, `she is`) y `are` para ti y para varios (`you are`, `we are`). Para preguntar, ¡intercambia las dos primeras palabras!',
              text: 'Truco del profesor: be es ser y estar a la vez, con tres formas: am, is y are. Para preguntar, intercambia las dos primeras palabras: You are ready pasa a Are you ready?',
              examples: [
                { target: 'You are ready. ↔ Are you ready?', pron: 'yuu ar RED-ii ↔ ar yuu RED-ii', en: 'Estás listo. ↔ ¿Estás listo?' },
                { target: 'It is possible. ↔ Is it possible?', pron: 'it iz POS-ë-bël ↔ iz it POS-ë-bël', en: 'Es posible. ↔ ¿Es posible?' }
              ],
              parts: [
                { text: 'Truco del profesor: *ser* y *estar* son el mismo verbo `be`. Para preguntar, intercambia las dos primeras palabras:', lang: 'es' },
                { text: 'You are ready. Are you ready?', lang: 'en' },
                { text: 'Lo mismo con `it`:', lang: 'es' },
                { text: 'It is possible. Is it possible?', lang: 'en' }
              ]
            };
          }
        } else if (coachKey === 'ne-en') {
          if (/\b(gonna|wanna|gotta|kinda|'cause)\b/.test(a)) {
            return {
              key: 'nen_spoken_reductions',
              grammar: 'छिटो बोलिने अङ्ग्रेजीमा केही शब्द-समूह गाभिन्छन्: `going to` → `gonna`, `want to` → `wanna`, `have got to` → `gotta`, `kind of` → `kinda`। यिनलाई सुनेर चिन्नुहोस्, तर औपचारिक लेखनमा सधैँ पूरा रूप प्रयोग गर्नुहोस्।',
              child: 'छिटो रेलको नियम: नेपालीमा पनि बोल्दा *गर्दै छु* → *गर्दैछु* जस्तो गाभिन्छ; छिटो अङ्ग्रेजीले पनि कुना गोलो पार्छ (`going to` → `gonna`)। पहिले चिन्न सिक, अनि परिस्थितिअनुसार शैली छान।',
              text: 'शिक्षकको सुझाव: बोलिने अङ्ग्रेजीमा going to गन्ना र want to वान्ना बन्छ। औपचारिक लेखनमा पूरा रूप प्रयोग गर्नुहोस्।',
              examples: [
                { target: 'I am going to call you. ↔ I’m gonna call you.', pron: 'ai am GOH-ing too kawl yoo ↔ aim GUH-nuh kawl yuh', en: 'म तिमीलाई फोन गर्नेछु। (मानक ↔ बोलचाल)' },
                { target: 'I want to go home. ↔ I wanna go home.', pron: 'ai wont too goh hohm ↔ ai WAW-nuh goh hohm', en: 'म घर जान चाहन्छु। (मानक ↔ बोलचाल)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: छिटो बोलीमा शब्दहरू गाभिन्छन्। मानक रूप:', lang: 'ne' },
                { text: 'I am going to call you.', lang: 'en' },
                { text: 'अनि बोलचालमा:', lang: 'ne' },
                { text: 'I am gonna call you.', lang: 'en' },
                { text: 'दुवै चिन्नुहोस्, तर औपचारिक लेखनमा पूरा रूप लेख्नुहोस्।', lang: 'ne' }
              ]
            };
          }

          if (/\b(did|didn't|did not)\b/.test(a)) {
            return {
              key: 'nen_did_magnet',
              grammar: 'सामान्य भूतकालको प्रश्न र नकारमा सहायक `did` / `didn\'t` ले भूतकालको चिनो बोक्छ, र मूल क्रिया सधैँ आधार रूपमा फर्किन्छ (`Did you go?`, `I didn\'t buy it`, कहिल्यै *Did you went?* होइन)। नेपालीमा भूतकाल क्रियामै रहन्छ (*गयौ?*, *किनिनँ*)।',
              child: 'भूतकालको चुम्बक: `did` ले सबै भूतकाल चुम्बकझैँ आफूतिर तान्छ। `did` वा `didn\'t` आउनासाथ मूल क्रियाले भूतकालको लुगा फुकालेर सादा रूपमा फर्किन्छ।',
              text: 'शिक्षकको सुझाव: did भूतकालको चुम्बक हो। Did you go वा I did not buy it भन्दा मूल क्रिया आधार रूपमै रहन्छ।',
              examples: [
                { target: 'I went home. ↔ I didn’t go home.', pron: 'ai went hohm ↔ ai DID-uhnt goh hohm', en: 'म घर गएँ। ↔ म घर गइनँ।' },
                { target: 'She bought a book. ↔ Did she buy a book?', pron: 'shee bawt uh buuk ↔ did shee bai uh buuk', en: 'उसले (महिलाले) किताब किनी। ↔ के उसले किताब किनी?' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: `did` भूतकालको चुम्बक हो। सकारात्मक वाक्यमा क्रिया भूतकालमा हुन्छ:', lang: 'ne' },
                { text: 'I went home.', lang: 'en' },
                { text: 'तर प्रश्न र नकारमा चुम्बकले भूतकाल तान्छ, र क्रिया आधार रूपमा फर्किन्छ:', lang: 'ne' },
                { text: 'Did you go home? I did not go home.', lang: 'en' }
              ]
            };
          }

          if (/\b(have|has|haven't|hasn't)\s+(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|read)\b/.test(a)) {
            return {
              key: 'nen_present_perfect',
              grammar: 'पूर्ण वर्तमान (`have/has` + तेस्रो रूप) ले विगतलाई वर्तमानसँग जोड्छ: अनुभव, अहिले देखिने नतिजा वा अझै चलिरहेको अवस्था। नेपालीको *-एको छु* सँग मिल्छ। तर `yesterday`, `last year`, `ago` जस्तो सकिएको समय उल्लेख भएपछि अङ्ग्रेजीमा सामान्य भूतकाल अनिवार्य हुन्छ।',
              child: 'वर्तमानसम्मको पुल: `I have seen` भनेको आजसम्म आइपुग्ने पुल हो। क्यालेन्डरमा पिन गाडियो (`yesterday`) भने पुल भाँचिन्छ, र सामान्य भूतकाल आउँछ: `I saw it yesterday`।',
              text: 'शिक्षकको सुझाव: पूर्ण वर्तमानले आजसम्म पुल बनाउँछ। मिति भन्यौ भने सामान्य भूतकालमा फर्क।',
              examples: [
                { target: 'I have been to London.', pron: 'ai hav bin too LUN-duhn', en: 'म लन्डन गइसकेको छु। (मिति बिनाको अनुभव)' },
                { target: 'I went to London last summer.', pron: 'ai went too LUN-duhn last SUM-ur', en: 'म गत गर्मीमा लन्डन गएँ। (निश्चित समय)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: पूर्ण वर्तमानले वर्तमानसम्म पुल बनाउँछ। मिति बिनाको अनुभव:', lang: 'ne' },
                { text: 'I have been to London.', lang: 'en' },
                { text: 'तर विगतको निश्चित समय थप्यौ भने अङ्ग्रेजी सामान्य भूतकालमा सर्छ:', lang: 'ne' },
                { text: 'I went to London last summer.', lang: 'en' }
              ]
            };
          }

          if (/\b(do|does|don't|doesn't|do not|does not)\b/.test(a)) {
            return {
              key: 'nen_do_support',
              grammar: 'अङ्ग्रेजीका सामान्य क्रियालाई वर्तमानमा प्रश्न र नकार बनाउन सहायक `do` / `does` चाहिन्छ (`Do you speak…?`, `Does she live…?`, `He doesn\'t want`)। नेपालीमा प्रश्न *के* वा स्वरले र नकार क्रियाको प्रत्ययले बन्छ (*बोल्छौ?*, *चाहँदैन*)।',
              child: 'सानो `do` इन्जिन: नेपाली प्रश्नले *के* थप्छ वा स्वर उठाउँछ, तर अङ्ग्रेजीले अगाडि सानो इन्जिन (`Do` वा `Does`) चलाउँछ। `he/she/it` सँग `-s` इन्जिनमा उफ्रिन्छ: `Does she want…?`, `She wants…` होइन।',
              text: 'शिक्षकको सुझाव: अङ्ग्रेजीमा प्रश्न र नकारका लागि do वा does को सानो इन्जिन चाहिन्छ।',
              examples: [
                { target: 'You speak English. ↔ Do you speak English?', pron: 'yoo speek ING-glish ↔ doo yoo speek ING-glish', en: 'तिमी अङ्ग्रेजी बोल्छौ। ↔ के तिमी अङ्ग्रेजी बोल्छौ?' },
                { target: 'She wants tea. ↔ She doesn’t want tea.', pron: 'shee wonts tee ↔ shee DUZ-uhnt wont tee', en: 'उसलाई (महिलालाई) चिया चाहिन्छ। ↔ उसलाई चिया चाहिँदैन।' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: नेपालीले *के* थप्ने ठाउँमा अङ्ग्रेजी अगाडि सानो इन्जिन चलाउँछ:', lang: 'ne' },
                { text: 'Do you speak English?', lang: 'en' },
                { text: 'अनि तेस्रो पुरुषमा `s` सहायकमा उफ्रिन्छ:', lang: 'ne' },
                { text: 'Does she want tea? No, she does not want tea.', lang: 'en' }
              ]
            };
          }

          if (/\b(he|she|him|her|his|hers|he's|she's)\b/.test(a)) {
            return {
              key: 'nen_he_vs_she',
              grammar: 'नेपाली सर्वनाम *ऊ*, *उनी*, *उहाँ* र *उसको* लिङ्गनिरपेक्ष छन् (लिङ्ग कहिलेकाहीँ क्रियामा मात्र देखिन्छ: *गयो* / *गई*)। अङ्ग्रेजीमा सर्वनाम आफैँ लिङ्ग बोक्छ: `he` / `she`, `him` / `her`, `his` / `her`। सधैँ वस्तु होइन, *व्यक्ति* को लिङ्ग हेर्नुहोस्।',
              child: '*उसको* का दुई ढोका: नेपालीको एउटै *उसको* अङ्ग्रेजीमा दुई ढोकामा खुल्छ — मालिक पुरुष भए `his`, महिला भए `her`। वस्तु होइन, मालिक हेर: `her book`, `his car`।',
              text: 'शिक्षकको सुझाव: उसको अङ्ग्रेजीमा दुई हुन्छ। पुरुष भए his, महिला भए her।',
              examples: [
                { target: 'He is ready. ↔ She is ready.', pron: 'hee iz RED-ee ↔ shee iz RED-ee', en: 'ऊ (पुरुष) तयार छ। ↔ ऊ (महिला) तयार छे।' },
                { target: 'His book ↔ Her book', pron: 'hiz buuk ↔ hur buuk', en: 'उसको (पुरुषको) किताब ↔ उसको (महिलाको) किताब' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: नेपालीको *उसको* दुई शब्दमा छुट्टिन्छ। मालिक पुरुष भए:', lang: 'ne' },
                { text: 'He is ready. His book.', lang: 'en' },
                { text: 'मालिक महिला भए:', lang: 'ne' },
                { text: 'She is ready. Her book.', lang: 'en' }
              ]
            };
          }

          if (/\b(don't have to|doesn't have to|do not have to|mustn't|must not)\b/.test(a)) {
            return {
              key: 'nen_must_vs_dont_have_to',
              grammar: '`don\'t have to` को अर्थ *गर्नुपर्दैन (चाहे गर, चाहे नगर)* हो, तर `must not` को अर्थ *गर्नै हुँदैन (मनाही)*। नेपालीमा पनि *-नुपर्दैन* र *-नै हुँदैन* फरक छन् — अङ्ग्रेजीमा यी दुई नकार कहिल्यै साट्न मिल्दैन।',
              child: 'पहेँलो र रातो बत्ती: `don\'t have to` पहेँलो बत्ती हो — छनोट तिम्रो। `must not` रातो बत्ती हो — रोक! गर्नै हुँदैन।',
              text: 'शिक्षकको सुझाव: डन्ट ह्याभ टु भनेको गर्नुपर्दैन, मस्ट नट भनेको गर्नै हुँदैन।',
              examples: [
                { target: 'You don’t have to wait.', pron: 'yoo dohnt hav too wayt', en: 'तिमीले पर्खनुपर्दैन। (स्वतन्त्र छनोट)' },
                { target: 'You must not smoke here.', pron: 'yoo must not smohk heer', en: 'यहाँ चुरोट खानै हुँदैन। (मनाही)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: मुख्य भेद। *गर्नुपर्दैन* लाई भनिन्छ:', lang: 'ne' },
                { text: 'You do not have to wait.', lang: 'en' },
                { text: 'तर मनाही, *गर्नै हुँदैन*, लाई भनिन्छ:', lang: 'ne' },
                { text: 'You must not smoke here.', lang: 'en' }
              ]
            };
          }

          if (/\bif\b/.test(a) && /\b(would|wouldn't|could)\b/.test(a)) {
            return {
              key: 'nen_conditionals',
              grammar: 'दोस्रो सर्तमा `if` भागमा सामान्य भूतकाल (`If I had time`, `If I were you`) र परिणाममा `would` + आधार क्रिया (`I would travel`) आउँछ। नेपालीको *समय भए यात्रा गर्थेँ* सँग मिल्छ — तर `if` भागमा `would` कहिल्यै राखिँदैन।',
              child: 'सपनाको बुलबुला: `if` को ढोका भूतकालको चाबी (`had`) ले खुल्छ, र `would` ढोकापछिको कोठामा मात्र बस्छ। *If I would have* गलत।',
              text: 'शिक्षकको सुझाव: इफ भागमा भूतकाल राख, वुड चाहिँ परिणाममा मात्र।',
              examples: [
                { target: 'If I had more time, I would travel.', pron: 'if ai had mor taim, ai wud TRAV-uhl', en: 'मसँग अझ समय भए म यात्रा गर्थेँ।' },
                { target: 'If I were you, I would ask.', pron: 'if ai wur yoo, ai wud ahsk', en: 'म तिम्रो ठाउँमा भए सोध्थेँ।' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: `if` भागमा भूतकाल आउँछ, `would` कहिल्यै होइन:', lang: 'ne' },
                { text: 'If I had more time, I would travel.', lang: 'en' },
                { text: 'अनि सल्लाह दिन:', lang: 'ne' },
                { text: 'If I were you, I would ask.', lang: 'en' }
              ]
            };
          }

          if (/\b(had|hadn't)\s+(already\s+|never\s+|just\s+)?(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|heard|left|found|lost|started|arrived|told)\b/.test(a)) {
            return {
              key: 'nen_past_perfect',
              grammar: 'पूर्ण भूतकाल (`had` + तेस्रो रूप) ले विगतको अर्को क्षणभन्दा पनि अघि भइसकेको कुरा बताउँछ (`When I arrived, the train had already left.`)। नेपालीको *छुटिसकेको थियो* सँग मिल्छ। `had` सबै व्यक्तिमा उस्तै।',
              child: 'कथाभित्रको फ्ल्यासब्याक: `had` + तेस्रो रूप कथाको पुरानो पाना हो — मुख्य घटनाभन्दा अघि नै भइसकेको।',
              text: 'शिक्षकको सुझाव: ह्याड र तेस्रो रूप कथाको फ्ल्यासब्याक हो। मुख्य घटनाभन्दा अघि भइसकेको कुरा।',
              examples: [
                { target: 'The train had already left.', pron: 'dhuh trayn had awl-RED-ee left', en: 'रेल पहिल्यै छुटिसकेको थियो। (म पुग्नुअघि)' },
                { target: 'He had heard stories about London.', pron: 'hee had hurd STOR-eez uh-BOWT LUN-duhn', en: 'उसले (पुरुषले) लन्डनबारे कथा सुनेको थियो।' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: पूर्ण भूतकाल *छुटिसकेको थियो* जस्तै हो, र `had` सबैका लागि उस्तै:', lang: 'ne' },
                { text: 'The train had already left.', lang: 'en' },
                { text: 'कथाको अर्को उदाहरण:', lang: 'ne' },
                { text: 'He had heard stories about London.', lang: 'en' }
              ]
            };
          }

          if (/\b(is|are|was|were|been|be)\s+(made|built|written|spoken|sent|sold|used|known|called|held|found|taken|given|shown|opened|closed|served|delivered|designed|produced|finished)\b/.test(a)) {
            return {
              key: 'nen_passive_voice',
              grammar: 'अङ्ग्रेजी कर्मवाच्य = `be` (कालअनुसार) + तेस्रो रूप: `is spoken`, `was built`, `has been sent`। नेपालीको *बोलिन्छ*, *बनाइयो*, *पठाइएको छ* ठ्याक्कै यही काम गर्छ — काल `be` मा, अर्थ तेस्रो रूपमा।',
              child: 'मञ्चमा वस्तु: काम गर्ने व्यक्तिभन्दा *के भयो* महत्त्वपूर्ण हुँदा वस्तु मञ्चमा आउँछ र `be + तेस्रो रूप` को सूत्र लाग्छ; व्यक्ति परदापछाडि जान्छ।',
              text: 'शिक्षकको सुझाव: नेपालीको बोलिन्छ र बनाइयो अङ्ग्रेजीमा बी र तेस्रो रूप बन्छ।',
              examples: [
                { target: 'English is spoken here.', pron: 'ING-glish iz SPOH-kuhn heer', en: 'यहाँ अङ्ग्रेजी बोलिन्छ। (वर्तमान कर्मवाच्य)' },
                { target: 'This bridge was built in 1890.', pron: 'dhis brij wuz bilt in AY-teen NAIN-tee', en: 'यो पुल १८९० मा बनाइयो। (भूत कर्मवाच्य)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: नेपालीको *-इन्छ* अङ्ग्रेजीमा `be` र तेस्रो रूप बन्छ। वर्तमानमा:', lang: 'ne' },
                { text: 'English is spoken here.', lang: 'en' },
                { text: 'अनि भूतकालमा:', lang: 'ne' },
                { text: 'The message was sent yesterday.', lang: 'en' }
              ]
            };
          }

          if (/\b(information|advice|feedback|news|luggage|furniture|equipment)\b/.test(a)) {
            return {
              key: 'nen_uncountable_nouns',
              grammar: '`information`, `advice`, `feedback`, `news`, `luggage`, `furniture` अङ्ग्रेजीमा गन्न नसकिने नाम हुन्: `a` / `an` र बहुवचनको `-s` लाग्दैन। एउटा भन्न `a piece of advice`। `news` सँग एकवचन क्रिया: `The news is good.`',
              child: 'नगनिने बालुवा: यी शब्द बालुवाजस्तै हुन् — मुठीमा लिन सकिन्छ (`some information`), तर एक-दुई गनेर होइन (*two informations* गलत)।',
              text: 'शिक्षकको सुझाव: इन्फर्मेसन, एड्भाइस, न्युज जस्ता शब्द गनिँदैनन्। ए र एसको बहुवचन नलगाउनुहोस्।',
              examples: [
                { target: 'some useful information', pron: 'sum YOOS-fuhl in-fur-MAY-shuhn', en: 'केही उपयोगी जानकारी (*an information* वा *informations* कहिल्यै होइन)' },
                { target: 'a piece of good advice', pron: 'uh pees uhv guud uhd-VAIS', en: 'एउटा राम्रो सल्लाह (एउटा मात्र: a piece of)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: सामान्य गल्ती। यी शब्द अङ्ग्रेजीमा गनिँदैनन् र आर्टिकल लाग्दैन:', lang: 'ne' },
                { text: 'useful information, helpful feedback, good advice', lang: 'en' },
                { text: 'अनि `news` सँग एकवचन क्रिया:', lang: 'ne' },
                { text: 'The news is very good.', lang: 'en' }
              ]
            };
          }

          if (/\b(look up|give up|turn down|put off|run out of|find out|pick up|set up|carry on|figure out|come across|break down)\b/.test(a)) {
            return {
              key: 'nen_phrasal_verbs',
              grammar: 'फ्रेजल क्रिया (`क्रिया + कण`, जस्तै `give up`, `put off`, `find out`) ले नयाँ अर्थ बनाउँछ जुन मूल क्रियाबाट अनुमान गर्न सकिँदैन। दैनिक कुराकानीमा यी औपचारिक एक-शब्दे क्रियाभन्दा (`postpone`, `discover`) धेरै स्वाभाविक सुनिन्छन्।',
              child: 'सानो शब्दले अर्थ फेर्छ: `give` = *दिनु*, तर `give up` = *हार मान्नु*। सानो कण नै चाबी हो — कणसहित पूरै टुक्रा सिक।',
              text: 'शिक्षकको सुझाव: फ्रेजल क्रियामा सानो कणले पूरै अर्थ फेर्छ।',
              examples: [
                { target: 'Never give up!', pron: 'NEV-ur giv up', en: 'कहिल्यै हार नमान!' },
                { target: 'Let’s find out the answer.', pron: 'lets faind owt dhee AHN-sur', en: 'उत्तर पत्ता लगाऔँ।' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: फ्रेजल क्रियामा कणले पूरै अर्थ फेर्छ। सबैभन्दा धेरै प्रयोग हुने दुई सुन्नुहोस्:', lang: 'ne' },
                { text: 'Never give up. Let us find out the answer.', lang: 'en' }
              ]
            };
          }

          if (/\b(better|worse|bigger|smaller|faster|slower|cheaper|easier|harder|more\s+[a-z]{4,}|most\s+[a-z]{4,}|the\s+best|the\s+worst)\b/.test(a)) {
            return {
              key: 'nen_comparatives',
              grammar: 'नेपालीमा तुलना *भन्दा* ले हुन्छ र विशेषण फेरिँदैन (*बसभन्दा छिटो*)। अङ्ग्रेजीमा छोटा विशेषणमा `-er` / `-est` (`faster`, `the fastest`) र लामामा `more` / `the most` (`more important`) लाग्छ; *भन्दा* को काम `than` ले गर्छ।',
              child: 'छोटो शब्दलाई पुच्छर, लामोलाई सहयोगी: छोटो शब्दले `-er` पुच्छर लगाउँछ, लामो शब्दलाई `more` को धक्का चाहिन्छ। दुवै सँगै कहिल्यै होइन (*more faster* गलत)।',
              text: 'शिक्षकको सुझाव: छोटो शब्दलाई ई आर पुच्छर, लामो शब्दलाई मोर सहयोगी।',
              examples: [
                { target: 'faster ↔ the fastest', pron: 'FAS-tur ↔ dhuh FAS-tist', en: 'अझ छिटो ↔ सबैभन्दा छिटो (छोटो शब्द)' },
                { target: 'more important ↔ the most important', pron: 'mor im-POR-tuhnt ↔ dhuh mohst im-POR-tuhnt', en: 'अझ महत्त्वपूर्ण ↔ सबैभन्दा महत्त्वपूर्ण (लामो शब्द)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: छोटो शब्दलाई पुच्छर, लामो शब्दलाई सहयोगी। छोटो शब्द:', lang: 'ne' },
                { text: 'faster, the fastest', lang: 'en' },
                { text: 'अनि लामो शब्द:', lang: 'ne' },
                { text: 'more important, the most important', lang: 'en' }
              ]
            };
          }

          if (/\b(am|is|are|'m|'re|'s)\s+[a-z]{3,}ing\b/.test(a) && !/\bgoing to\b/.test(a)) {
            return {
              key: 'nen_continuous_vs_simple',
              grammar: 'अङ्ग्रेजीले बानी (सामान्य वर्तमान: `I read every day`) र अहिले चलिरहेको काम (वर्तमान निरन्तर: `I am reading now`) कडाइका साथ छुट्याउँछ। नेपालीमा पनि *पढ्छु* र *पढ्दैछु* फरक छन् — अङ्ग्रेजीमा यो भेद कहिल्यै छुट्दैन।',
              child: 'फोटो र भिडियो: सामान्य वर्तमान बानीको फोटो हो (`every evening`); `am/is/are + -ing` अहिले चलिरहेको भिडियो (`right now`)।',
              text: 'शिक्षकको सुझाव: बानीका लागि सामान्य वर्तमान, अहिले चलिरहेको कामका लागि आइ एन जी।',
              examples: [
                { target: 'I read every evening.', pron: 'ai reed EV-ree EEV-ning', en: 'म हरेक बेलुका पढ्छु। (बानी)' },
                { target: 'I am reading a book now.', pron: 'ai am REE-ding uh buuk now', en: 'म अहिले किताब पढ्दैछु। (चलिरहेको)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: नेपालीको *पढ्छु* र *पढ्दैछु* जस्तै, अङ्ग्रेजीले बानी र अहिलेको कामलाई छुट्याउँछ। बानी:', lang: 'ne' },
                { text: 'I read every evening.', lang: 'en' },
                { text: 'अहिले चलिरहेको:', lang: 'ne' },
                { text: 'I am reading a book now.', lang: 'en' }
              ]
            };
          }

          if (/\b(there is|there are|there's|there isn't|there aren't|is there|are there)\b/.test(a)) {
            return {
              key: 'nen_there_is',
              grammar: 'नेपालीको *… छ* (*टेबलमा किताब छ*) अङ्ग्रेजीमा `There is` (एकवचन) / `There are` (बहुवचन) बन्छ। अङ्ग्रेजीलाई कर्ता चाहिने भएकाले `there` ले त्यो ठाउँ लिन्छ। *It has a book* वा *Have a book* होइन।',
              child: 'औँला देखाउने: *छ* नेपालीमा सधैँ एउटै, तर अङ्ग्रेजीमा औँलाको आकार फेरिन्छ — एउटा कुरामा `There is`, धेरैमा `There are`।',
              text: 'शिक्षकको सुझाव: नेपालीको छ अङ्ग्रेजीमा देयर इज वा देयर आर बन्छ।',
              examples: [
                { target: 'There is a book on the table.', pron: 'dhair iz uh buuk on dhuh TAY-buhl', en: 'टेबलमा एउटा किताब छ। (एउटा)' },
                { target: 'There are two cafés near here.', pron: 'dhair ar too KAF-ayz neer heer', en: 'यहाँ नजिकै दुईवटा क्याफे छन्। (धेरै)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: नेपालीको *छ* `There is` वा `There are` बन्छ। एउटा कुरा:', lang: 'ne' },
                { text: 'There is a book on the table.', lang: 'en' },
                { text: 'धेरै कुरा:', lang: 'ne' },
                { text: 'There are two cafés near here.', lang: 'en' }
              ]
            };
          }

          if (/\b(in|on|at)\s+(the|a|an|my|your|home|work|school|london|madrid|monday|friday|morning|evening|night)\b/.test(a)) {
            return {
              key: 'nen_prepositions_in_on_at',
              grammar: 'नेपालीको एउटै *मा* अङ्ग्रेजीमा तीन भागमा बाँडिन्छ: `in` (भित्र, सहर, महिना, वर्ष), `on` (सतहमाथि, हप्ताका दिन) र `at` (निश्चित बिन्दु, घडीको समय, `at home`, `at work`)। अनि नेपालीमा *मा* शब्दपछि आउँछ, अङ्ग्रेजीमा अघि।',
              child: 'बाकस, टेबल र पिन: `in` = बाकसभित्र, `on` = टेबलमाथि, `at` = नक्सामा गाडिएको पिन। *मा* लाई सधैँ अगाडि सार: *टेबलमा* → `on the table`।',
              text: 'शिक्षकको सुझाव: नेपालीको मा अङ्ग्रेजीमा इन, अन र एटमा बाँडिन्छ, र शब्दभन्दा अगाडि आउँछ।',
              examples: [
                { target: 'in the room / in London', pron: 'in dhuh room / in LUN-duhn', en: 'कोठामा / लन्डनमा (भित्र)' },
                { target: 'on the table / on Monday', pron: 'on dhuh TAY-buhl / on MUN-day', en: 'टेबलमा / सोमबार (सतह / दिन)' },
                { target: 'at home / at three o’clock', pron: 'at hohm / at three uh-KLOK', en: 'घरमा / तीन बजे (बिन्दु)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: *मा* तीन शब्दमा बाँडिन्छ। बाकसभित्र:', lang: 'ne' },
                { text: 'in London', lang: 'en' },
                { text: 'सतहमाथि:', lang: 'ne' },
                { text: 'on the table', lang: 'en' },
                { text: 'अनि निश्चित बिन्दु:', lang: 'ne' },
                { text: 'at home', lang: 'en' }
              ]
            };
          }

          if (/\b(a|an|the)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'nen_articles',
              grammar: 'नेपालीमा आर्टिकल छैन। अङ्ग्रेजीमा नयाँ वा अनिश्चित कुराका लागि `a` / `an` (स्वर-ध्वनिअघि `an`) र दुवैलाई थाहा भएको कुराका लागि `the`। पेसामा `a` अनिवार्य (`I am a teacher`), तर सामान्य कुरामा आर्टिकल लाग्दैन (`I like coffee`)।',
              child: 'टर्चको नियम: कुनै कुरा पहिलो पटक देखा पर्दा `a` (*एउटा*); दुवैले चिनेपछि टर्च त्यसैमा: `the` (*त्यो*)।',
              text: 'शिक्षकको सुझाव: नयाँ कुरामा ए, चिनेको कुरामा द।',
              examples: [
                { target: 'a book ↔ the book', pron: 'uh buuk ↔ dhuh buuk', en: 'एउटा किताब ↔ त्यो किताब (हामीले चिनेको)' },
                { target: 'I am a teacher. ↔ I like coffee.', pron: 'ai am uh TEE-chur ↔ ai laik KOF-ee', en: 'म शिक्षक हुँ। ↔ मलाई कफी मन पर्छ। (पेसामा a; सामान्य कुरामा आर्टिकल छैन)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: टर्चको नियम। कुनै कुरा पहिलो पटक आउँदा:', lang: 'ne' },
                { text: 'a book', lang: 'en' },
                { text: 'दुवैलाई कुन किताब थाहा भएपछि:', lang: 'ne' },
                { text: 'the book', lang: 'en' },
                { text: 'अनि ध्यान दिनुहोस्: पेसामा आर्टिकल लाग्छ, सामान्य कुरामा लाग्दैन:', lang: 'ne' },
                { text: 'I am a teacher. I like coffee.', lang: 'en' }
              ]
            };
          }

          if (/\b(can|could|would|should|must|will)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'nen_modals',
              grammar: 'मोडल क्रिया (`can`, `could`, `would`, `should`, `must`, `will`) व्यक्तिअनुसार फेरिँदैनन् (कहिल्यै *he cans* होइन) र पछि `to` बिनाको आधार क्रिया आउँछ (`She can speak`, *can to speak* होइन)। नेपालीमा *सक्छु / सक्छ / सक्छे* फेरिन्छ, अङ्ग्रेजीमा होइन।',
              child: 'नफेरिने राजा: मोडल राजा हुन् — `-s` लगाउँदैनन्, `to` लाई साथमा लैजाँदैनन्। पछाडिको क्रिया पनि सादा रूपमै रहन्छ।',
              text: 'शिक्षकको सुझाव: मोडल क्रियामा कहिल्यै एस वा टु लाग्दैन।',
              examples: [
                { target: 'She can speak English.', pron: 'shee kan speek ING-glish', en: 'ऊ (महिला) अङ्ग्रेजी बोल्न सक्छे। (-s छैन, to छैन)' },
                { target: 'I would like a coffee.', pron: 'ai wud laik uh KOF-ee', en: 'मलाई एउटा कफी पाऊँ। (नम्र अनुरोध)' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: मोडलमा कहिल्यै `s` वा `to` लाग्दैन। सुन्नुहोस्:', lang: 'ne' },
                { text: 'She can speak English. I would like a coffee.', lang: 'en' }
              ]
            };
          }

          if (/\b(i am|you are|he is|she is|it is|we are|they are|are you|is it|is he|is she)\b/.test(a)) {
            return {
              key: 'nen_to_be',
              grammar: 'नेपालीको *छ*, *हो*, *हुन्छ* सबै अङ्ग्रेजीमा एउटै क्रिया `be` बन्छन्, जुन व्यक्तिअनुसार फेरिन्छ: `I am`, `you are`, `he/she/it is`। प्रश्न बनाउन पहिलो दुई शब्दको ठाउँ साट्नुहोस्: `You are ready.` → `Are you ready?`',
              child: 'ठाउँ साट्ने खेल: `be` भएको वाक्यमा प्रश्न बनाउन *के* थप्नु पर्दैन — कर्ता र `be` ले ठाउँ साट्छन्: `It is possible.` → `Is it possible?`',
              text: 'शिक्षकको सुझाव: बी क्रियामा प्रश्न बनाउन पहिलो दुई शब्दको ठाउँ साट्नुहोस्।',
              examples: [
                { target: 'You are ready. ↔ Are you ready?', pron: 'yoo ar RED-ee ↔ ar yoo RED-ee', en: 'तिमी तयार छौ। ↔ के तिमी तयार छौ?' },
                { target: 'It is possible. ↔ Is it possible?', pron: 'it iz POS-uh-buhl ↔ iz it POS-uh-buhl', en: 'यो सम्भव छ। ↔ के यो सम्भव छ?' }
              ],
              parts: [
                { text: 'शिक्षकको सुझाव: *छ* र *हो* दुवै `be` हुन्। प्रश्न बनाउन पहिलो दुई शब्दको ठाउँ साट्नुहोस्:', lang: 'ne' },
                { text: 'You are ready. Are you ready?', lang: 'en' },
                { text: '`it` सँग पनि उस्तै:', lang: 'ne' },
                { text: 'It is possible. Is it possible?', lang: 'en' }
              ]
            };
          }
        } else if (coachKey === 'az-en') {
          // 1. Spoken contractions & reductions (Register Lens)
          if (/\b(gonna|wanna|gotta|kinda|'cause)\b/.test(a)) {
            return {
              key: 'azen_spoken_reductions',
              grammar: 'Danışıq ingilis dilində sürətli köməkçi birləşmələr qısalır: `going to` → `gonna`, `want to` → `wanna`, `have got to` → `gotta`, `kind of` → `kinda`. Onları qulaqla tanıyın, amma rəsmi yazıda həmişə tam formanı yazın.',
              child: 'Sürətli qatar qaydası: gündəlik sürətli danışıqda ingilis dili iti küncləri yumşaldır (`going to` → `gonna`). Əvvəlcə onları eşitdikdə tanıyın və vəziyyətə uyğun üslub seçin.',
              text: 'Müəllim məsləhəti: danışıq dilində going to qısalıb gonna, want to isə wanna olur. Rəsmi yazıda həmişə tam formanı istifadə edin.',
              examples: [
                { target: 'I am going to call you. ↔ I’m gonna call you.', pron: 'aim GOH-ing tuu kool yuu ↔ aim GON-a kool yuu', en: 'Sənə zəng edəcəyəm. (rəsmi ↔ danışıq)' },
                { target: 'I want to go home. ↔ I wanna go home.', pron: 'ai wont tuu gou houm ↔ ai WON-a gou houm', en: 'Evə getmək istəyirəm. (rəsmi ↔ danışıq)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: gündəlik danışıqda sözlər sürətlə birləşir. Rəsmi forma:', lang: 'az' },
                { text: 'I am going to call you.', lang: 'en' },
                { text: 'Rahat danışıqda isə:', lang: 'az' },
                { text: 'I am gonna call you.', lang: 'en' },
                { text: 'Hər ikisini tanıyın, amma rəsmi yazıda tam formanı yazın.', lang: 'az' }
              ]
            };
          }

          // 2. Did-Magnet Past Tense
          if (/\b(did|didn't|did not)\b/.test(a)) {
            return {
              key: 'azen_did_magnet',
              grammar: 'İngilis dilində sadə keçmiş zamanın sual və inkar cümlələrində `did` / `didn\'t` köməkçi feli keçmiş zamanı öz üzərinə götürür, əsas fel isə həmişə məsdər (1-ci) formada qalır (`Did you go?`, `I didn\'t buy it` — heç vaxt `Did you went?` deyil!).',
              child: 'Keçmiş zaman maqniti: `did` bütün keçmiş zamanı maqnit kimi özünə çəkir! Cümləyə `did` və ya `didn\'t` girəndə əsas fel keçmiş şəkilçisini çıxarır və adi əsas formada qalır.',
              text: 'Müəllim məsləhəti: did keçmiş zaman maqnitidir. Did you go və ya I did not buy it deyəndə əsas fel birinci formada qalır.',
              examples: [
                { target: 'I went home. ↔ I didn’t go home.', pron: 'ai went houm ↔ ai DID-nt gou houm', en: 'Evə getdim. ↔ Evə getmədim.' },
                { target: 'She bought a book. ↔ Did she buy a book?', pron: 'shii boot a buk ↔ did shii bai a buk', en: 'O (qadın) kitab aldı. ↔ O (qadın) kitab aldı?' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: `did` keçmiş zaman maqnitidir. Təsdiq cümləsi keçmiş formada olur:', lang: 'az' },
                { text: 'I went home.', lang: 'en' },
                { text: 'Amma sual və inkarda maqnit keçmiş zamanı özünə çəkir və əsas fel sadə qalır:', lang: 'az' },
                { text: 'Did you go home? I did not go home.', lang: 'en' }
              ]
            };
          }

          // 3. Present Perfect vs Past Simple
          if (/\b(have|has|haven't|hasn't)\s+(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|read)\b/.test(a)) {
            return {
              key: 'azen_present_perfect',
              grammar: 'İndiki bitmiş zaman (`have/has` + 3-cü forma) keçmiş hadisəni indi ilə bağlayır (təcrübə, indiki nəticə və ya davam edən hal). Cümlədə bitmiş dəqiq vaxt (`yesterday`, `last year`) varsa, ingilis dili sadə keçmiş zaman tələb edir.',
              child: 'İndiyə körpü: `have done` keçmişdən bu ana körpü salır ("etmişəm — nəticəsi indi göz önündədir"). Dəqiq keçmiş vaxt (`yesterday`) əlavə etdikdə körpü kəsilir və sadə keçmiş işlənir (`I did`).',
              text: 'Müəllim məsləhəti: have və felin üçüncü forması keçmişlə indini bağlayan körpüdür. Cümlədə yesterday kimi dəqiq keçmiş vaxt varsa, sadə keçmiş zaman işlədin.',
              examples: [
                { target: 'I have been to London.', pron: 'ai hav biin tuu LAN-dn', en: 'Mən Londonda olmuşam. (həyat təcrübəsi)' },
                { target: 'I went to London yesterday.', pron: 'ai went tuu LAN-dn YES-tə-dei', en: 'Dünən Londona getdim. (dəqiq keçmiş vaxt)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: indiki bitmiş zaman keçmişlə bu günü bağlayır. Dəqiq vaxt olmadan təcrübə:', lang: 'az' },
                { text: 'I have been to London.', lang: 'en' },
                { text: 'Dəqiq keçmiş vaxt əlavə etdikdə isə sadə keçmişə keçir:', lang: 'az' },
                { text: 'I went to London yesterday.', lang: 'en' }
              ]
            };
          }

          // 4. Do / Does Helper Engine
          if (/\b(do|does|don't|doesn't|do not|does not)\b/.test(a)) {
            return {
              key: 'azen_do_support',
              grammar: 'Adi ingilis felləri indiki zamanın sual və inkarında `do` / `does` köməkçi feli tələb edir (`Do you speak…?`, `Does she live…?`, `He doesn\'t want`). `does` `-s` şəkilçisini götürəndə əsas fel sadə formada qalır.',
              child: 'Do-köməkçi mühərrik: Azərbaycan dilində sual intonasiya və ya `-mı` ilə qurulur, amma ingilis dili cümlənin əvvəlində kiçik mühərrik işə salır (`Do` və ya `Does`). `he/she/it` olanda `-s` `does`-a keçir — bir cümlədə yalnız bir `-s`!',
              text: 'Müəllim məsləhəti: adi ingilis felləri sual və inkarda do və ya does köməkçi feli istəyir. Does s şəkilçisini götürdüyü üçün əsas fel sadə qalır.',
              examples: [
                { target: 'You speak English. ↔ Do you speak English?', pron: 'yuu spiik ING-lish ↔ duu yuu spiik ING-lish', en: 'Siz ingiliscə danışırsınız. ↔ Siz ingiliscə danışırsınız?' },
                { target: 'She wants tea. ↔ She doesn’t want tea.', pron: 'shii wonts tii ↔ shii DAZ-nt wont tii', en: 'O (qadın) çay istəyir. ↔ O (qadın) çay istəmir.' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: ingilis dilində adi fellərlə sual cümlənin əvvəlində köməkçi fellə başlayır:', lang: 'az' },
                { text: 'Do you speak English?', lang: 'en' },
                { text: 'Üçüncü şəxsdə isə s şəkilçisi köməkçi felə keçir:', lang: 'az' },
                { text: 'Does she want tea? No, she does not want tea.', lang: 'en' }
              ]
            };
          }

          // 5. He vs. She (Breaking Azerbaijani gender-neutral o!)
          if (/\b(he|she|him|her|his|hers|he's|she's)\b/.test(a)) {
            return {
              key: 'azen_he_vs_she',
              grammar: 'Azərbaycan dilindəki cinsə görə dəyişməyən `o` əvəzliyi ingilis dilində iki sıraya bölünür: kişi üçün `he / him / his` və qadın üçün `she / her / hers`. Üstəlik indiki zamanda 3-cü şəxs təkdə felə `-s` əlavə olunur (`he speaks`, `she works`).',
              child: 'Bir sözə iki qapı: Azərbaycan dilindəki tək `o` sözü ingilis dilində iki qapıya bölünür — `he` (kişi) və `she` (qadın). Danışıqda qarışmamaq üçün hər ikisini dərhal ucadan məşq edin!',
              text: 'Müəllim məsləhəti: Azərbaycan dilindəki o sözü ingilis dilində he və she olur. Felin sonundakı s şəkilçisini də unutmayın: he speaks, she works.',
              examples: [
                { target: 'He is ready. ↔ She is ready.', pron: 'hii iz RED-i ↔ shii iz RED-i', en: 'O (kişi) hazırdır. ↔ O (qadın) hazırdır.' },
                { target: 'His book ↔ Her book', pron: 'hiz buk ↔ höö buk', en: 'Onun (kişinin) kitabı ↔ Onun (qadının) kitabı' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: Azərbaycan dilindəki bir o sözü ingilis dilində ikiyə bölünür. Kişi haqqında:', lang: 'az' },
                { text: 'He is ready. His book.', lang: 'en' },
                { text: 'Qadın haqqında:', lang: 'az' },
                { text: 'She is ready. Her book.', lang: 'en' }
              ]
            };
          }

          // 6. Don't have to vs Must not
          if (/\b(don't have to|doesn't have to|do not have to|mustn't|must not)\b/.test(a)) {
            return {
              key: 'azen_must_vs_dont_have_to',
              grammar: '`must not` (`mustn\'t`) qəti qadağa deməkdir ("etmək olmaz"), `don\'t have to` isə məcburiyyətin olmaması deməkdir ("məcbur deyilsən / lazım deyil"). "Gözləmək lazım deyil" heç vaxt `must not` olmur!',
              child: 'Qırmızı dayan nişanı vs. Azad seçim: `must not` qırmızı qadağa nişanıdır (qadağandır!). `don\'t have to` isə azad seçimdir (istəsən et, amma məcbur deyilsən).',
              text: 'Müəllim məsləhəti: must not qəti qadağa, do not have to isə məcbur deyilsən deməkdir. Bu ikisini qarışdırmayın!',
              examples: [
                { target: 'You don’t have to wait.', pron: 'yuu dount hav tuu weit', en: 'Gözləməyə məcbur deyilsən. (azad seçim)' },
                { target: 'You must not smoke here.', pron: 'yuu mast not smouk hiə', en: 'Burada siqaret çəkmək olmaz. (qəti qadağa)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: çox vacib fərq. Məcbur deyilsən ingiliscə belədir:', lang: 'az' },
                { text: 'You do not have to wait.', lang: 'en' },
                { text: 'Amma qəti qadağa, yəni olmaz, belədir:', lang: 'az' },
                { text: 'You must not smoke here.', lang: 'en' }
              ]
            };
          }

          // 6b. Conditionals (if + past simple -> would)
          if (/\bif\b/.test(a) && /\b(would|wouldn't|could)\b/.test(a)) {
            return {
              key: 'azen_conditionals',
              grammar: 'İngilis dilində ikinci şərt cümləsində `if` hissəsində sadə keçmiş zaman (`If I had time`, `If I were you`), əsas hissədə isə `would` + sadə fel (`I would travel`) işlənir. `if` hissəsinin içinə heç vaxt `would` qoyulmur!',
              child: 'İki qapı, bir `would`: `if` tərəfi keçmiş zamanı götürür (`If I had`), nəticə tərəfi isə `would` sözünü (`I would go`). `If I would` səhvdir!',
              text: 'Müəllim məsləhəti: if hissəsinə heç vaxt would qoymayın. If I had time, I would go deyin.',
              examples: [
                { target: 'If I had more time, I would travel.', pron: 'if ai had moo taim, ai wud TRAV-əl', en: 'Daha çox vaxtım olsaydı, səyahət edərdim.' },
                { target: 'If I were you, I would ask.', pron: 'if ai wöö yuu, ai wud aask', en: 'Sənin yerində olsaydım, soruşardım.' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: şərt hissəsində heç vaxt `would` işlənmir, keçmiş forma işlənir:', lang: 'az' },
                { text: 'If I had more time, I would travel.', lang: 'en' },
                { text: 'Məsləhət verəndə isə:', lang: 'az' },
                { text: 'If I were you, I would ask.', lang: 'en' }
              ]
            };
          }

          // 6c. Past Perfect (had + 3rd form)
          if (/\b(had|hadn't)\s+(already\s+|never\s+|just\s+)?(been|gone|seen|done|made|taken|written|spoken|eaten|bought|known|worked|lived|visited|finished|met|heard|left|found|lost|started|arrived|told)\b/.test(a)) {
            return {
              key: 'azen_past_perfect',
              grammar: 'Keçmiş bitmiş zaman (`had` + 3-cü forma) başqa bir keçmiş hadisədən *daha əvvəl* baş vermiş işi göstərir (`When I arrived, the train had already left`). `had` bütün şəxslərdə eyni qalır.',
              child: 'Hekayədə geriyə baxış: adi keçmiş zaman hekayəni irəli aparır (`I arrived`). `had + 3-cü forma` isə həmin andan daha əvvələ baxır (`the train had left`)!',
              text: 'Müəllim məsləhəti: had və felin üçüncü forması keçmişdəki başqa bir andan daha əvvəl baş vermiş hadisəni göstərir.',
              examples: [
                { target: 'The train had already left.', pron: 'dhə trein had ool-RED-i left', en: 'Qatar artıq getmişdi. (çatmamışdan əvvəl)' },
                { target: 'He had heard stories about London.', pron: 'hii had hööd STOO-riz ə-BAUT LAN-dn', en: 'O, London haqqında hekayələr eşitmişdi.' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: keçmiş bitmiş zaman hekayədə geriyə baxışdır və `had` bütün şəxslərdə eynidir:', lang: 'az' },
                { text: 'The train had already left.', lang: 'en' },
                { text: 'Hekayədən başqa bir nümunə:', lang: 'az' },
                { text: 'He had heard stories about London.', lang: 'en' }
              ]
            };
          }

          // 6d. Passive Voice (be + past participle)
          if (/\b(is|are|was|were|been|be)\s+(made|built|written|spoken|sent|sold|used|known|called|held|found|taken|given|shown|opened|closed|served|delivered|designed|produced|finished)\b/.test(a)) {
            return {
              key: 'azen_passive_voice',
              grammar: 'İngilis dilində məchul növ həmişə `be` (uyğun zamanda) + əsas felin 3-cü forması ilə düzəlir (`is made`, `was built`, `has been sent`). İcraçını göstərmək üçün sona `by` əlavə edilir.',
              child: 'Obyekt diqqət mərkəzində: *kimin etdiyi* yox, *nəyin baş verdiyi* vacib olanda obyekti başa gətirin və `be + 3-cü forma` işlədin (`English is spoken here` = Burada ingiliscə danışılır).',
              text: 'Müəllim məsləhəti: ingilis dilində məchul növ həmişə be feli və əsas felin üçüncü formasıdır, məsələn is made və ya was built.',
              examples: [
                { target: 'English is spoken here.', pron: 'ING-lish iz SPOU-kn hiə', en: 'Burada ingiliscə danışılır. (indiki məchul)' },
                { target: 'This bridge was built in 1890.', pron: 'dhis brij woz bilt in ei-TIIN NAIN-ti', en: 'Bu körpü 1890-cı ildə tikilib. (keçmiş məchul)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: məchul növ üçün ingilis dili `be` feli və üçüncü formadan istifadə edir. İndiki zaman:', lang: 'az' },
                { text: 'English is spoken here.', lang: 'en' },
                { text: 'Keçmiş zaman:', lang: 'az' },
                { text: 'The message was sent yesterday.', lang: 'en' }
              ]
            };
          }

          // 6e. Uncountable Nouns
          if (/\b(information|advice|feedback|news|luggage|furniture|equipment)\b/.test(a)) {
            return {
              key: 'azen_uncountable_nouns',
              grammar: '`information`, `advice`, `feedback`, `news`, `luggage` və `furniture` sözləri ingilis dilində sayılmayan isimlərdir. Onlar heç vaxt `a/an` artikli və ya cəm `-s` şəkilçisi qəbul etmir (`useful information`, `some advice`, `the news is good`).',
              child: 'Su qaydası: ingilis dili `advice`, `information` və `feedback` sözlərinə su kimi yanaşır — "bir su" yox, `some advice`, `a piece of advice` və ya `helpful feedback` deyilir!',
              text: 'Müəllim məsləhəti: information, advice, feedback və news ingilis dilində sayılmır. Qarşısına a artikli və sonuna cəm s qoymayın.',
              examples: [
                { target: 'some useful information', pron: 'sam YUUS-ful in-fə-MEI-shn', en: 'faydalı məlumat (heç vaxt an information / informations)' },
                { target: 'a piece of good advice', pron: 'a piis ov gud əd-VAIS', en: 'bir yaxşı məsləhət (tək vahid: a piece of)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: bu sözlər ingilis dilində sayılmır və artiklsız işlənir:', lang: 'az' },
                { text: 'useful information, helpful feedback, good advice', lang: 'en' },
                { text: 'Xəbər sözü isə tək fel götürür:', lang: 'az' },
                { text: 'The news is very good.', lang: 'en' }
              ]
            };
          }

          // 6f. Phrasal Verbs
          if (/\b(look up|give up|turn down|put off|run out of|find out|pick up|set up|carry on|figure out|come across|break down)\b/.test(a)) {
            return {
              key: 'azen_phrasal_verbs',
              grammar: 'Frazal fel (`fel + ədat`, məs. `give up`, `put off`, `find out`) birlikdə yeni məna yaradır. Gündəlik danışıqda frazal fel rəsmi sözdən daha təbii səslənir (`put off` ↔ `postpone`).',
              child: 'İki blok, bir yeni məna: `give` verməkdir, amma `give up` təslim olmaq deməkdir! Frazal felləri həmişə cümlə içində hazır cütlük kimi öyrənin.',
              text: 'Müəllim məsləhəti: give up, find out və put off kimi frazal felləri bütöv cütlük kimi yadda saxlayın, çünki kiçik ədat bütün mənanı dəyişir.',
              examples: [
                { target: 'Never give up!', pron: 'NEV-ə giv ap', en: 'Heç vaxt təslim olma!' },
                { target: 'Let’s find out the answer.', pron: 'lets faind aut dhii AAN-sə', en: 'Gəl cavabı öyrənək.' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: frazal feldə kiçik hissəcik bütün mənanı dəyişir. İki məşhur nümunə:', lang: 'az' },
                { text: 'Never give up. Let us find out the answer.', lang: 'en' }
              ]
            };
          }

          // 6g. Comparatives & Superlatives
          if (/\b(better|worse|bigger|smaller|faster|slower|cheaper|easier|harder|more\s+[a-z]{4,}|most\s+[a-z]{4,}|the\s+best|the\s+worst)\b/.test(a)) {
            return {
              key: 'azen_comparatives',
              grammar: 'Qısa (1 hecalı və `-y` ilə bitən) sifətlər `-er / the -est` şəkilçisi ilə müqayisə olunur (`faster`, `easier`, `the cheapest`). Uzun sifətlər isə `more / the most` sözləri ilə (`more expensive`, `the most important`). İkisini birlikdə işlətməyin!',
              child: 'Qısaya quyruq, uzuna köməkçi: qısa sözlər sonuna şəkilçi alır (`fast → faster → the fastest`). Uzun sözlər dəyişmir, əvvəlinə köməkçi söz alır (`more important → the most important`).',
              text: 'Müəllim məsləhəti: qısa sifətlər er və est şəkilçisi, uzun sifətlər isə more və most alır. Hər ikisini eyni anda işlətməyin.',
              examples: [
                { target: 'faster ↔ the fastest', pron: 'FAAS-tə ↔ dhə FAAS-tist', en: 'daha sürətli ↔ ən sürətli (qısa söz)' },
                { target: 'more important ↔ the most important', pron: 'moo im-POO-tnt ↔ dhə moust im-POO-tnt', en: 'daha vacib ↔ ən vacib (uzun söz)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: qısa sifət şəkilçi alır, uzun sifət isə əvvəlinə köməkçi söz. Qısa söz:', lang: 'az' },
                { text: 'faster, the fastest', lang: 'en' },
                { text: 'Uzun söz:', lang: 'az' },
                { text: 'more important, the most important', lang: 'en' }
              ]
            };
          }

          // 7. Present Continuous vs Present Simple
          if (/\b(am|is|are|'m|'re|'s)\s+[a-z]{3,}ing\b/.test(a) && !/\bgoing to\b/.test(a)) {
            return {
              key: 'azen_continuous_vs_simple',
              grammar: 'İngilis dili daimi vərdişlə (sadə indiki zaman: `I read every day`) düz indi davam edən hərəkəti (davam edən indiki zaman: `I am reading right now`) ayırır. Davam edən forma həmişə `am/is/are` + `-ing` olur.',
              child: 'Vərdiş vs. Canlı kamera: vərdiş və ya faktdan danışanda qısa forma işlədin (`I work`). Kamera düz indi baş verəni çəkəndə `be + -ing` yandırın (`I am working right now`).',
              text: 'Müəllim məsləhəti: ingilis dili vərdişlə düz indi baş verən hərəkəti ayırır. Vərdiş I work, indi davam edən isə I am working olur.',
              examples: [
                { target: 'I read every evening.', pron: 'ai riid EV-ri IIV-ning', en: 'Hər axşam oxuyuram. (vərdiş)' },
                { target: 'I am reading a book now.', pron: 'ai am RIID-ing a buk nau', en: 'İndi kitab oxuyuram. (düz indi)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: Azərbaycan dilində hər ikisi oxuyuram olsa da, ingilis dili vərdişlə indiki anı ayırır. Vərdiş:', lang: 'az' },
                { text: 'I read every evening.', lang: 'en' },
                { text: 'Düz indi davam edən:', lang: 'az' },
                { text: 'I am reading a book now.', lang: 'en' }
              ]
            };
          }

          // 8. There is / There are
          if (/\b(there is|there are|there's|there isn't|there aren't|is there|are there)\b/.test(a)) {
            return {
              key: 'azen_there_is',
              grammar: 'Bir yerdə nəyinsə olduğunu deyəndə ("Masada kitab var") ingilis dili `There is` (tək) və ya `There are` (cəm) ilə başlayır.',
              child: 'Göstərən barmaq: Azərbaycan dilində cümlənin sonuna `var` gəlir ("Masada kitab var"), ingilis dili isə əvvəldən `There is` (bir dənə) və ya `There are` (çox) ilə başlayır — bunu `It is` kimi tərcümə etməyin!',
              text: 'Müəllim məsləhəti: bir yerdə nəyinsə olduğunu deyəndə tək üçün there is, cəm üçün there are ilə başlayın.',
              examples: [
                { target: 'There is a book on the table.', pron: 'dhəə iz a buk on dhə TEI-bl', en: 'Masada bir kitab var. (tək)' },
                { target: 'There are two cafés near here.', pron: 'dhəə aa tuu KAF-eiz niə hiə', en: 'Buraya yaxın iki kafe var. (cəm)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: bir yerdə nəyinsə olduğunu demək üçün `There is` və ya `There are` işlənir. Tək əşya üçün:', lang: 'az' },
                { text: 'There is a book on the table.', lang: 'en' },
                { text: 'Çox əşya üçün:', lang: 'az' },
                { text: 'There are two cafés near here.', lang: 'en' }
              ]
            };
          }

          // 9. Prepositions (in / on / at)
          if (/\b(in|on|at)\s+(the|a|an|my|your|home|work|school|london|baku|monday|friday|morning|evening|night)\b/.test(a)) {
            return {
              key: 'azen_prepositions_in_on_at',
              grammar: 'Azərbaycan dilindəki yerlik hal şəkilçiləri (`-da/-də`) ingilis dilində ismin əvvəlinə gələn sözönülərlə verilir: `in` (içində / şəhərdə / ayda), `on` (üstündə / həftənin günündə), `at` (nöqtədə / saatda / evdə, işdə).',
              child: 'Qutu, Səth və Nöqtə: `in` = qutunun içində (`in the room`, `in London`), `on` = səthin üstündə (`on the table`, `on Monday`), `at` = xəritədə dəqiq nöqtə (`at home`, `at five o\'clock`).',
              text: 'Müəllim məsləhəti: qutu, səth və nöqtə üçbucağını yadda saxlayın. In içində, on üstündə, at isə dəqiq nöqtədə deməkdir.',
              examples: [
                { target: 'in the room / in London', pron: 'in dhə ruum / in LAN-dn', en: 'otaqda / Londonda (içində)' },
                { target: 'on the table / on Monday', pron: 'on dhə TEI-bl / on MAN-dei', en: 'masada / bazar ertəsi (səth / gün)' },
                { target: 'at home / at three o’clock', pron: 'at houm / at thrii ə-KLOK', en: 'evdə / saat üçdə (nöqtə)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: Azərbaycan dilindəki şəkilçilər ingilis dilində sözönülərə çevrilir. Qutunun içində:', lang: 'az' },
                { text: 'in London', lang: 'en' },
                { text: 'Səthin üstündə:', lang: 'az' },
                { text: 'on the table', lang: 'en' },
                { text: 'Dəqiq nöqtə:', lang: 'az' },
                { text: 'at home', lang: 'en' }
              ]
            };
          }

          // 10. Articles (a / an / the)
          if (/\b(a|an|the)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'azen_articles',
              grammar: 'İngilis dilində tək sayılan isim artikl tələb edir: `a` (samit səsdən əvvəl) və ya `an` (sait səsdən əvvəl) yeni və ya qeyri-müəyyən əşya üçün; `the` isə hər iki tərəfə tanış olan müəyyən əşya üçün.',
              child: 'Projektor qaydası: `a / an` = "hər hansı bir, ilk dəfə çəkilən" (`a book` = bir kitab). `the` = projektor hər ikinizin bildiyi konkret əşyaya işıq salır (`the book` = həmin kitab). Sait səsdən əvvəl `a` `an` olur (`an apple`, `an hour`)!',
              text: 'Müəllim məsləhəti: Azərbaycan dilində artikl yoxdur, amma ingilis dilində vacibdir. A və an yeni əşyanı tanıdır, the isə projektor kimi tanış əşyanı göstərir.',
              examples: [
                { target: 'a book ↔ the book', pron: 'a buk ↔ dhə buk', en: 'bir kitab ↔ həmin kitab' },
                { target: 'an apple ↔ an hour', pron: 'an AP-əl ↔ an AU-ə', en: 'bir alma ↔ bir saat (sait səs → an!)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: artiklların projektor qaydası. İlk dəfə danışanda:', lang: 'az' },
                { text: 'a book', lang: 'en' },
                { text: 'Hər ikiniz hansı kitab olduğunu biləndə:', lang: 'az' },
                { text: 'the book', lang: 'en' },
                { text: 'Sait səsdən əvvəl isə:', lang: 'az' },
                { text: 'an apple', lang: 'en' }
              ]
            };
          }

          // 11. Modal verbs (no -s, no to)
          if (/\b(can|could|would|should|must|will)\s+[a-z]{2,}\b/.test(a)) {
            return {
              key: 'azen_modals',
              grammar: 'Modal fellər (`can`, `could`, `would`, `should`, `must`, `will`) şəxsə görə dəyişmir (heç vaxt `he cans` deyil) və onlardan sonra `to` olmadan sadə fel gəlir (`I can speak`, `I can to speak` deyil).',
              child: 'Güclü köməkçi fel: `can`, `would`, `should` və `must` o qədər güclüdür ki, nə `-s` şəkilçisi, nə də `to` sözü istəyir. Birbaşa modal + fel: `She can speak`.',
              text: 'Müəllim məsləhəti: can, would, should və must modal felləri nə s şəkilçisi, nə də to sözü qəbul edir. Birbaşa She can speak deyin.',
              examples: [
                { target: 'She can speak English.', pron: 'shii kan spiik ING-lish', en: 'O (qadın) ingiliscə danışa bilir. (s yoxdur, to yoxdur)' },
                { target: 'I would like a coffee.', pron: 'ai wud laik a KOF-i', en: 'Bir qəhvə istərdim. (nəzakətli xahiş)' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: modal fellər heç vaxt s şəkilçisi və to sözü götürmür. Dinləyin:', lang: 'az' },
                { text: 'She can speak English. I would like a coffee.', lang: 'en' }
              ]
            };
          }

          // 12. Verb To Be (am / is / are)
          if (/\b(i am|you are|he is|she is|it is|we are|they are|are you|is it|is he|is she)\b/.test(a)) {
            return {
              key: 'azen_to_be',
              grammar: '`be` feli indiki zamanda üç formada olur: `I am`, `he/she/it is`, `you/we/they are`. Sual yaratmaq üçün sadəcə mübtəda ilə `be` felinin yerini dəyişin (`You are ready` → `Are you ready?`).',
              child: 'Üç blok və yer dəyişmə: `am` yalnız mənim üçündür (`I am`), `is` bir nəfər/əşya üçündür (`it is`, `she is`), `are` isə sən və cəm üçündür (`you are`, `we are`). Sualda sadəcə ilk iki sözün yerini dəyişin!',
              text: 'Müəllim məsləhəti: be felinin üç forması am, is və are-dır. Sual üçün sadəcə ilk iki sözün yerini dəyişin: You are ready, Are you ready?',
              examples: [
                { target: 'You are ready. ↔ Are you ready?', pron: 'yuu aa RED-i ↔ aa yuu RED-i', en: 'Sən hazırsan. ↔ Sən hazırsan?' },
                { target: 'It is possible. ↔ Is it possible?', pron: 'it iz POS-ə-bl ↔ iz it POS-ə-bl', en: 'Bu mümkündür. ↔ Bu mümkündür?' }
              ],
              parts: [
                { text: 'Müəllim məsləhəti: `be` felində sual ilk iki sözün yerini dəyişməklə yaranır:', lang: 'az' },
                { text: 'You are ready. Are you ready?', lang: 'en' },
                { text: '`it` ilə də eynidir:', lang: 'az' },
                { text: 'It is possible. Is it possible?', lang: 'en' }
              ]
            };
          }
        }

        return null;
      }

      function getTeacherInsight(ans, en, prevAns, prevEn, promptId) {
        var specific = getSpecificGrammarInsight(ans, en, prevAns, prevEn, promptId);
        if (specific && specific.text) return specific.text;
        var overlay = coachOverlay();
        if (overlay && overlay.fallback) return overlay.fallback;
        /* Every generic tip below is written for a course into or out of English; a cross pair
           without its own fallback shows no tip rather than one about the wrong language. */
        if (coachIsCrossPair()) return '';
        if (typeof sourceLang === 'function' && sourceLang() === 'fi') {
          return 'Opettajan vinkki: Kuuntele englannin sanapaino ja rytmi tarkasti. Sano lause ensin kerran hitaasti rakenteen vuoksi, sitten kerran luontevasti normaalilla tempolla.';
        }
        if (typeof sourceLang === 'function' && sourceLang() === 'et') {
          return 'Õpetaja nipp: Kuula tähelepanelikult inglise keele sõnarõhku ja rütmi. Ütle lause esmalt kord aeglaselt struktuuri pärast, seejärel loomulikult tavatempos.';
        }
        if (typeof sourceLang === 'function' && sourceLang() === 'ne') {
          return 'शिक्षकको सुझाव: अङ्ग्रेजीको शब्द-बल र लय ध्यान दिएर सुन्नुहोस्। पहिले संरचनाका लागि वाक्य बिस्तारै एक पटक भन्नुहोस्, अनि सामान्य गतिमा स्वाभाविक रूपमा फेरि भन्नुहोस्।';
        }
        if (typeof sourceLang === 'function' && sourceLang() === 'es') {
          return 'Truco del profesor: Escucha con atención el acento y el ritmo del inglés. Di la frase primero despacio para fijar la estructura y luego otra vez con naturalidad, a velocidad normal.';
        }
        if (typeof sourceLang === 'function' && sourceLang() === 'az') {
          return 'Müəllim məsləhəti: İngilis dilinin vurğu və ritmini diqqətlə dinləyin. Cümləni əvvəlcə quruluş üçün bir dəfə yavaş, sonra normal sürətlə təbii deyin.';
        }
        if (typeof contentLang === 'function' && contentLang() === 'es') {
          return 'Teacher Insight: Stress sits on the capitalised syllable. Words ending in a vowel, n or s stress the second-to-last syllable; all others stress the last one; a written accent overrides both. Say it once slowly for structure, then once naturally.';
        }
        if (typeof contentLang === 'function' && contentLang() === 'az') {
          return 'Teacher Insight: Azerbaijani usually stresses the final syllable (moving right as suffixes attach), while negative verbs pull stress before the -m- marker. Say it once slowly for structure, then once naturally.';
        }
        return 'Teacher Insight: Keep the stress firmly on the very first syllable. Say it once slowly for structure, then once naturally for conversational rhythm.';
      }

