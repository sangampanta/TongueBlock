      /* ---------- Smart Confusable & Pedagogical Distractor Generator ---------- */
      var CONFUSABLE_CLUSTERS = {
        fi: [
          // Verbs & Person conjugations
          ['tarvitsen', 'tarvitset', 'tarvitsee', 'tarvitsemme', 'tarvitsette', 'tarvitsevat', 'tarvitse'],
          ['haluan', 'haluat', 'haluaa', 'haluamme', 'haluatte', 'haluavat', 'halua', 'haluaisin', 'haluaisit'],
          ['voin', 'voit', 'voi', 'voimme', 'voitte', 'voivat', 'voisi', 'voisin'],
          ['olen', 'olet', 'on', 'olemme', 'olette', 'ovat', 'ole', 'ollut', 'olisi', 'olin', 'olit', 'oli'],
          ['tiedän', 'tiedät', 'tietää', 'tiedämme', 'tiedätte', 'tietävät', 'tiedä', 'tiesin'],
          ['ymmärrän', 'ymmärrät', 'ymmärtää', 'ymmärrämme', 'ymmärrätte', 'ymmärtävät', 'ymmärrä'],
          ['ostan', 'ostat', 'ostaa', 'ostamme', 'ostatte', 'ostavat', 'ostin', 'ostit', 'osti', 'ostaisi', 'ostanut', 'ostaneet'],
          ['myyn', 'myyt', 'myy', 'myymme', 'myytte', 'myyvät', 'myisi'],
          ['syön', 'syöt', 'syö', 'syömme', 'syötte', 'syövät', 'syödä'],
          ['juon', 'juot', 'juo', 'juomme', 'juotte', 'juovat', 'juoda'],
          ['menen', 'menet', 'menee', 'menemme', 'menette', 'menevät', 'mennä', 'mene'],
          ['tulen', 'tulet', 'tulee', 'tulemme', 'tulette', 'tulevat', 'tulla', 'tule', 'tulin', 'tulit', 'tuli'],
          ['teen', 'teet', 'tekee', 'teemme', 'teette', 'tekevät', 'tehdä', 'tein', 'tekisi', 'tehnyt'],
          ['näen', 'näet', 'näkee', 'näemme', 'näette', 'näkevät', 'nähdä', 'näin', 'nähnyt'],
          ['pidän', 'pidät', 'pitää', 'pidämme', 'pidätte', 'pitävät', 'pidä', 'täytyy'],
          ['puhun', 'puhut', 'puhuu', 'puhumme', 'puhutte', 'puhuvat', 'puhua', 'puhu'],
          // Pronouns & Case Forms
          ['minä', 'sinä', 'hän', 'me', 'te', 'he'],
          ['se', 'sen', 'sitä'],
          ['minä', 'minut', 'minua', 'minun', 'minulla', 'minulle', 'minulta', 'minusta', 'kanssani'],
          ['sinä', 'sinut', 'sinua', 'sinun', 'sinulla', 'sinulle', 'sinulta', 'sinusta', 'kanssasi'],
          ['hän', 'hänet', 'häntä', 'hänen', 'hänellä', 'hänelle', 'häneltä', 'hänestä', 'kanssaan'],
          ['me', 'meidät', 'meitä', 'meidän', 'meillä', 'meille', 'meiltä', 'meistä', 'kanssamme'],
          ['te', 'teidät', 'teitä', 'teidän', 'teillä', 'teille', 'teiltä', 'teistä', 'kanssanne'],
          ['he', 'heidät', 'heitä', 'heidän', 'heillä', 'heille', 'heiltä', 'heistä', 'kanssaan'],
          // Negation & Adverbs
          ['en', 'et', 'ei', 'emme', 'ette', 'eivät'],
          ['nyt', 'tänään', 'huomenna', 'eilen', 'vielä', 'jo', 'aina', 'usein'],
          ['täällä', 'siellä', 'tänne', 'sinne', 'kotona', 'kotiin'],
          ['mahdollista', 'mahdollinen', 'välttämätöntä', 'välttämätön', 'tärkeää', 'tärkeä'],
          ['aika', 'aikaa'],
          ['raha', 'rahaa'],
          ['kirja', 'kirjan', 'kirjaa'],
          ['kahvi', 'kahvin', 'kahvia'],
          ['tee', 'teen', 'teetä'],
          ['pitsa', 'pitsaa', 'pitsan', 'pizza', 'pizzaa', 'pizzan'],
          // Spoken Registers & Contractions
          ['mä', 'sä', 'se', 'me', 'ne'],
          ['oon', 'oot', 'on', 'ollaan'],
          ['meen', 'meet', 'menee', 'mennään'],
          ['tuun', 'tuut', 'tulee', 'tullaan'],
          ['yks', 'kaks', 'viis', 'kuus'],
          // Numbers & counting (Sound & Numbers toolkit)
          ['yksi', 'kaksi', 'kolme', 'neljä', 'viisi'],
          ['kuusi', 'seitsemän', 'kahdeksan', 'yhdeksän', 'kymmenen'],
          ['yksitoista', 'kaksitoista', 'kolmetoista', 'neljätoista', 'viisitoista'],
          ['kaksikymmentä', 'kolmekymmentä', 'neljäkymmentä', 'viisikymmentä'],
          ['kuusitoista', 'kuusikymmentä'],
          ['seitsemäntoista', 'seitsemänkymmentä'],
          ['kahdeksantoista', 'kahdeksankymmentä'],
          ['sata', 'kaksisataa', 'kolmesataa', 'tuhat', 'kaksituhatta'],
          ['yksi', 'ensimmäinen'],
          ['kaksi', 'toinen'],
          ['kolme', 'kolmas'],
          ['neljä', 'neljäs'],
          ['viisi', 'viides'],
          // Folklore & Nature
          ['karhu', 'karhun', 'karhua', 'karhulle'],
          ['kettu', 'ketun', 'kettua', 'ketulle'],
          ['metsä', 'metsän', 'metsää', 'metsässä', 'metsään', 'metsästä'],
          ['sauna', 'saunan', 'saunaa', 'saunassa', 'saunaan'],
          ['järvi', 'järven', 'järveä', 'järvessä', 'järveen']
        ],
        et: [
          // Verbs & Person conjugations
          ['vajan', 'vajad', 'vajab', 'vajame', 'vajate', 'vajavad', 'vaja'],
          ['tahan', 'tahad', 'tahab', 'tahame', 'tahate', 'tahavad', 'taha', 'tahaksin', 'tahaksid'],
          ['saan', 'saad', 'saab', 'saame', 'saate', 'saavad', 'saa', 'saaks', 'saaksin'],
          ['olen', 'oled', 'on', 'oleme', 'olete', 'ole', 'olnud', 'oleks', 'oli', 'olin', 'olid'],
          ['tean', 'tead', 'teab', 'teame', 'teate', 'teavad', 'tea', 'teadsin'],
          ['ostan', 'ostad', 'ostab', 'ostame', 'ostate', 'ostavad', 'ostsin', 'ostis', 'ostaks', 'ostnud'],
          ['müün', 'müüd', 'müüb', 'müüme', 'müüte', 'müüvad', 'müüks', 'müünud'],
          ['söön', 'sööd', 'sööb', 'sööme', 'sööte', 'söövad', 'sööma', 'süüa', 'sõi'],
          ['joon', 'jood', 'joob', 'joome', 'joote', 'joovad', 'jooma', 'juua', 'jõi'],
          ['lähen', 'lähed', 'läheb', 'läheme', 'lähete', 'lähevad', 'mine', 'minema', 'läksin', 'läks'],
          ['tulen', 'tuled', 'tuleb', 'tuleme', 'tulete', 'tulevad', 'tule', 'tulema', 'tulin', 'tuli'],
          ['teen', 'teed', 'teeb', 'teeme', 'teete', 'teevad', 'teha', 'tegin', 'tegi', 'teeksin', 'teinud'],
          ['näen', 'näed', 'näeb', 'näeme', 'näete', 'näevad', 'näha', 'nägin', 'nägi', 'näinud'],
          ['meeldib', 'meeldivad', 'meeldi', 'meeldis'],
          ['räägin', 'räägid', 'räägib', 'räägime', 'räägite', 'räägivad', 'rääkida', 'räägi'],
          // Pronouns & Case Forms
          ['ma', 'mina', 'sa', 'sina', 'ta', 'tema', 'me', 'meie', 'te', 'teie', 'nad', 'nemad'],
          ['see', 'seda', 'selle'],
          ['ma', 'mina', 'mind', 'minu', 'mul', 'mulle', 'mult', 'minuga'],
          ['sa', 'sina', 'sind', 'sinu', 'sul', 'sulle', 'sult', 'sinuga'],
          ['ta', 'tema', 'teda', 'temale', 'tal', 'talle', 'talt', 'temaga'],
          ['me', 'meie', 'meid', 'meile', 'meil', 'meilt', 'meiega'],
          ['te', 'teie', 'teid', 'teile', 'teil', 'teilt', 'teiega'],
          ['nad', 'nemad', 'neid', 'nende', 'neil', 'neile', 'neilt', 'nendega'],
          // Adverbs & Particles
          ['ei', 'pole'],
          ['praegu', 'täna', 'homme', 'eile', 'veel', 'juba', 'alati', 'sageli'],
          ['siin', 'seal', 'siia', 'sinna', 'kodus', 'koju'],
          ['võimalik', 'võimalikku', 'vajalik', 'oluline', 'raske', 'kerge'],
          ['aeg', 'aega'],
          ['raha'],
          ['raamat', 'raamatu', 'raamatut'],
          ['kohv', 'kohvi'],
          ['tee', 'teed'],
          ['pitsa', 'pitsat'],
          // Spoken Registers & Contractions
          ['läen', 'läed', 'lähme', 'läheme'],
          ['olnud', 'olnd', 'teinud', 'teind', 'läinud', 'läind', 'tulnud', 'tulnd', 'näinud', 'näind', 'saanud', 'saand'],
          ['polnud', 'polnd', 'ei ole', 'pole', 'olen', 'oon'],
          ['oleksin', 'oleksid', 'oleks', 'tahaksin', 'tahaksid', 'tahaks', 'teeksin', 'teeks'],
          ['kakskümmend', 'kakskend', 'kolmkümmend', 'kolmkend', 'nelikümmend', 'nelikend', 'viiskümmend', 'viiskend'],
          ['üks', 'kaks', 'viis', 'kuus'],
          // Numbers & counting (Sound & Numbers toolkit)
          ['üks', 'kaks', 'kolm', 'neli', 'viis'],
          ['kuus', 'seitse', 'kaheksa', 'üheksa', 'kümme'],
          ['üksteist', 'kaksteist', 'kolmteist', 'neliteist', 'viisteist'],
          ['kakskümmend', 'kolmkümmend', 'nelikümmend', 'viiskümmend'],
          ['kuusteist', 'kuuskümmend'],
          ['seitseteist', 'seitsekümmend'],
          ['kaheksateist', 'kaheksakümmend'],
          ['sada', 'kakssada', 'kolmsada', 'tuhat'],
          ['üks', 'esimene'],
          ['kaks', 'teine'],
          ['kolm', 'kolmas'],
          ['neli', 'neljas'],
          ['viis', 'viies'],
          // Folklore & Nature
          ['karu', 'karule', 'karuga'],
          ['rebane', 'rebase', 'rebast', 'rebasele'],
          ['hunt', 'hundi', 'hunti', 'hundile'],
          ['mets', 'metsa', 'metsas', 'metsast'],
          ['saun', 'sauna', 'saunas', 'saunast'],
          ['järv', 'järve', 'järves', 'järvest']
        ],
        ne: [
          // Copulas: identity (ho/hun) vs state (chha family), negated
          ['ho', 'hun', 'hoina', 'chha', 'chhu', 'chhau', 'chhaun', 'chhan'],
          ['chhaina', 'chaina', 'chainau', 'chainaun', 'chainan', 'hunu hunna'],
          ['hunuhunchha', 'hunuhunna'],
          // Pronouns
          ['ma', 'timi', 'u', 'uhaan', 'tapaain', 'haami', 'uniharu', 'yee'],
          ['timi', 'tapaain', 'uhaan', 'uharule'],
          // Possessives (the coat matches the thing owned)
          ['mero', 'meree', 'meraa', 'timro', 'timree', 'timraa', 'usko', 'unko', 'haamro'],
          // Everyday nouns
          ['ghar', 'kitaab', 'chiya', 'paani', 'skul', 'pasal', 'saathi', 'daaju', 'didee'],
          ['shikshak', 'shikshikaa', 'vidyaarthi', 'chhora', 'chhoree'],
          // Adjectives and states
          ['raamro', 'chiso', 'taato', 'thik', 'tayaar', 'sambhav'],
          ['thulo', 'saano', 'dherai', 'thorai'],
          // Demonstratives and locatives
          ['yo', 'tyo', 'yahaan', 'tyahaan', 'gharmaa', 'skulmaa', 'pasalmaa'],
          ['kathmaadaun', 'kathmaadaunmaa', 'pokhara', 'pokharaamaa'],
          // Verbs of the next stages, present tense
          ['jaanchhu', 'jaanchhau', 'jaanchha', 'jaanchhan', 'jaanchhaun', 'jaanu'],
          ['khaanchhu', 'khaanchhau', 'khaanchha', 'khaanchhan', 'khaanu'],
          ['garchhu', 'garchhau', 'garchha', 'garchhan', 'garnu'],
          ['herchhu', 'parchhu', 'sikchhu', 'lekhchhu', 'padhchhu', 'bhanchhu', 'dinchhu'],
          ['chahanchhu', 'chahanchhau', 'chaahanchha', 'chaahinchha'],
          // Question words
          ['ke', 'ko', 'kahaan', 'kahile', 'kina', 'kasari'],
          // Numbers
          ['ek', 'dui', 'teen', 'chaar', 'paanch', 'saat', 'aath', 'nau', 'das'],
          ['ehoraa', 'baraa', 'tehraa', 'chaudhaa', 'pandraa', 'soraa', 'satraa', 'atharaa', 'unnaais', 'bees']
        ],
        es: [
          // Verbs & person conjugations (tú / usted / vosotros are the classic mix-ups)
          ['soy', 'eres', 'es', 'somos', 'sois', 'son', 'era', 'fue', 'sea'],
          ['estoy', 'estás', 'está', 'estamos', 'estáis', 'están', 'estaba', 'estuve', 'esté'],
          ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen', 'tenía', 'tuve', 'tenga'],
          ['quiero', 'quieres', 'quiere', 'queremos', 'queréis', 'quieren', 'quería', 'quise', 'quiera'],
          ['puedo', 'puedes', 'puede', 'podemos', 'podéis', 'pueden', 'podía', 'pude', 'podría'],
          ['voy', 'vas', 'va', 'vamos', 'vais', 'van', 'iba', 'fui', 'vaya'],
          ['vengo', 'vienes', 'viene', 'venimos', 'venís', 'vienen', 'vine', 'venga'],
          ['hago', 'haces', 'hace', 'hacemos', 'hacéis', 'hacen', 'hice', 'hizo', 'haga'],
          ['sé', 'sabes', 'sabe', 'sabemos', 'sabéis', 'saben', 'sabía', 'supe', 'sepa'],
          ['hablo', 'hablas', 'habla', 'hablamos', 'habláis', 'hablan', 'hablé', 'habló', 'hable'],
          ['como', 'comes', 'come', 'comemos', 'coméis', 'comen', 'comí', 'comió', 'coma'],
          ['vivo', 'vives', 'vive', 'vivimos', 'vivís', 'viven', 'viví', 'vivió', 'viva'],
          ['he', 'has', 'ha', 'hemos', 'habéis', 'han', 'había', 'hay'],
          // Pronouns and articles
          ['yo', 'tú', 'él', 'ella', 'usted', 'nosotros', 'nosotras', 'vosotros', 'ellos', 'ellas', 'ustedes'],
          ['me', 'te', 'se', 'le', 'lo', 'la', 'nos', 'os', 'les', 'los', 'las'],
          ['mi', 'mis', 'tu', 'tus', 'su', 'sus', 'nuestro', 'nuestra', 'vuestro', 'vuestra'],
          ['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'al', 'del'],
          ['este', 'esta', 'esto', 'ese', 'esa', 'eso', 'aquel', 'aquella'],
          // Prepositions and connectors
          ['en', 'a', 'de', 'desde', 'hasta', 'con', 'sin', 'por', 'para'],
          ['pero', 'sino', 'y', 'o', 'u', 'porque', 'aunque', 'cuando', 'si'],
          ['también', 'tampoco', 'nunca', 'siempre', 'ya', 'todavía'],
          // Question words
          ['qué', 'quién', 'cuál', 'dónde', 'adónde', 'cuándo', 'cómo', 'cuánto', 'cuánta'],
          // Adjective agreement
          ['bueno', 'buena', 'buen', 'bien', 'malo', 'mala', 'mal'],
          ['cansado', 'cansada', 'cansados', 'cansadas'],
          ['listo', 'lista', 'listos', 'listas'],
          ['mucho', 'mucha', 'muchos', 'muchas', 'muy'],
          // Folklore
          ['zorra', 'lobo', 'ratita', 'gallo', 'gato']
        ],
        az: [
          // Personal pronouns & case forms
          ['mən', 'sən', 'o', 'biz', 'siz', 'onlar'],
          ['mənim', 'sənin', 'onun', 'bizim', 'sizin', 'onların'],
          ['mənə', 'sənə', 'ona', 'bizə', 'sizə', 'onlara'],
          ['məndə', 'səndə', 'onda', 'bizdə', 'sizdə', 'onlarda'],
          ['məndən', 'səndən', 'ondan', 'bizdən', 'sizdən', 'onlardan'],
          // Existence, having & negation
          ['var', 'yoxdur', 'yox', 'deyil', 'lazımdır', 'lazım'],
          ['bəli', 'xeyr', 'yaxşı', 'pis', 'mümkündür', 'vacibdir'],
          // Definite vs indefinite & vowel harmony noun cases
          ['kitab', 'kitabı', 'kitabda', 'kitabdan', 'kitaba', 'kitablar'],
          ['ev', 'evi', 'evdə', 'evdən', 'evə', 'evlər'],
          ['çay', 'çayı', 'su', 'suyu', 'qəhvə', 'qəhvəni', 'çörək', 'çörəyi'],
          // Core verbs (present, negative, past, future)
          ['gedirəm', 'getmirəm', 'getdim', 'getmədim', 'gedəcəyəm', 'gedir', 'gedirik'],
          ['gəlirəm', 'gəlmirəm', 'gəldim', 'gəlmədim', 'gələcəyəm', 'gəlir', 'gəlirik'],
          ['danışıram', 'danışmıram', 'danışdım', 'danışır', 'danışırıq'],
          ['işləyirəm', 'işləmirəm', 'işlədim', 'işləyir', 'işləyirik'],
          ['istəyirəm', 'istəmirəm', 'istədim', 'istəyir', 'istəyirik'],
          ['bilirəm', 'bilmirəm', 'bildim', 'bilir', 'bilirik'],
          ['oxuyuram', 'oxumuram', 'oxudum', 'oxuyur', 'oxuyuruq'],
          // Question words & time
          ['kim', 'nə', 'harada', 'hara', 'haradan', 'niyə', 'necə', 'hansı', 'neçə'],
          ['indi', 'bu', 'dünən', 'sabah', 'həmişə', 'heç', 'artıq', 'hələ'],
          // Connectors & postpositions
          ['və', 'amma', 'çünki', 'əgər', 'ki', 'üçün', 'ilə', 'haqqında', 'sonra', 'əvvəl'],
          // Folklore
          ['cırtdan', 'div', 'tülkü', 'qurd', 'molla']
        ],
        en: [
          // Articles & Determiners (top Finnish->English hurdle)
          ['a', 'an', 'the'],
          ['this', 'that', 'these', 'those'],
          ['some', 'any', 'much', 'many', 'few', 'little'],
          // Pronouns & Possessives (breaking gender-neutral hän -> he/she)
          ['i', 'you', 'he', 'she', 'it', 'we', 'they'],
          ['me', 'you', 'him', 'her', 'it', 'us', 'them'],
          ['my', 'your', 'his', 'her', 'its', 'our', 'their'],
          ['myself', 'yourself', 'himself', 'herself', 'ourselves', 'themselves'],
          // Core Auxiliaries: to be, do-support, have
          ['am', 'is', 'are', 'was', 'were', 'been', 'be'],
          ['do', 'does', 'did', 'done', 'doing'],
          ["don't", "doesn't", "didn't", "isn't", "aren't", "wasn't", "weren't"],
          ['have', 'has', 'had', "haven't", "hasn't", "hadn't"],
          // Modals
          ['can', 'could', 'will', 'would', 'shall', 'should', 'must', 'might', 'may'],
          ["can't", "couldn't", "won't", "wouldn't", "shouldn't", "mustn't"],
          // Prepositions (replacing Finnish cases)
          ['in', 'on', 'at', 'to', 'from', 'for', 'of', 'with', 'about', 'by'],
          ['into', 'onto', 'out', 'through', 'between', 'under', 'over', 'behind'],
          // High-frequency verbs & irregular pasts
          ['go', 'goes', 'went', 'gone', 'going'],
          ['come', 'comes', 'came', 'coming'],
          ['see', 'sees', 'saw', 'seen', 'seeing'],
          ['buy', 'buys', 'bought', 'buying'],
          ['make', 'makes', 'made', 'making'],
          ['take', 'takes', 'took', 'taken', 'taking'],
          ['give', 'gives', 'gave', 'given', 'giving'],
          ['say', 'says', 'said', 'tell', 'tells', 'told'],
          ['know', 'knows', 'knew', 'known', 'understand', 'understood'],
          ['want', 'wants', 'wanted', 'need', 'needs', 'needed'],
          ['speak', 'speaks', 'spoke', 'spoken', 'speaking'],
          ['work', 'works', 'worked', 'working'],
          ['eat', 'eats', 'ate', 'eaten', 'eating'],
          ['drink', 'drinks', 'drank', 'drunk', 'drinking'],
          ['read', 'reads', 'reading', 'write', 'writes', 'wrote', 'written'],
          // Question words & connectors
          ['who', 'what', 'where', 'when', 'why', 'how', 'which', 'whose'],
          ['and', 'but', 'or', 'because', 'although', 'however', 'if', 'whether', 'unless'],
          // Time & Adverbs
          ['now', 'today', 'tomorrow', 'yesterday', 'always', 'never', 'often', 'sometimes', 'already', 'yet'],
          ['here', 'there', 'everywhere', 'somewhere', 'nowhere'],
          // Adjectives (-ed vs -ing trap & comparatives)
          ['bored', 'boring', 'tired', 'tiring', 'interested', 'interesting', 'excited', 'exciting'],
          ['good', 'better', 'best', 'well', 'bad', 'worse', 'worst'],
          ['big', 'bigger', 'biggest', 'small', 'smaller', 'smallest'],
          // Spoken contractions & reductions
          ["i'm", "you're", "he's", "she's", "it's", "we're", "they're"],
          ['gonna', 'wanna', 'gotta', 'kinda', 'going', 'want', 'got'],
          // Numbers & Ordinals
          ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
          ['thirteen', 'thirty', 'fourteen', 'forty', 'fifteen', 'fifty', 'sixteen', 'sixty'],
          ['first', 'second', 'third', 'fourth', 'fifth']
        ]
      };

      // Semantic Cross-Pairings: e.g. want <-> need, buy <-> sell, come <-> go
      var SEMANTIC_CROSS_PAIRS = {
        fi: [
          { match: /\b(tarvitse|tarvita)/, add: ['haluan', 'haluat', 'haluaa', 'haluamme', 'halua'] },
          { match: /\b(halua|haluta)/, add: ['tarvitsen', 'tarvitset', 'tarvitsee', 'tarvitse'] },
          { match: /\b(osta)/, add: ['myyn', 'myyt', 'myy', 'myyvät'] },
          { match: /\b(myy)/, add: ['ostan', 'ostat', 'ostaa', 'ostavat'] },
          { match: /\b(mene|mennä)/, add: ['tulen', 'tulet', 'tulee', 'tulla'] },
          { match: /\b(tule|tulla)/, add: ['menen', 'menet', 'menee', 'mennä'] },
          { match: /\b(tiedä|tietää)/, add: ['ymmärrän', 'ymmärrät', 'ymmärtää'] },
          { match: /\b(ymmärrä|ymmärtää)/, add: ['tiedän', 'tiedät', 'tietää'] }
        ],
        et: [
          { match: /\b(vaja|vaja)/, add: ['tahan', 'tahad', 'tahab', 'taha'] },
          { match: /\b(taha|taht)/, add: ['vajan', 'vajad', 'vajab', 'vaja'] },
          { match: /\b(osta)/, add: ['müün', 'müüd', 'müüb'] },
          { match: /\b(müü)/, add: ['ostan', 'ostad', 'ostab'] },
          { match: /\b(lähe|mine)/, add: ['tulen', 'tuled', 'tuleb', 'tulema'] },
          { match: /\b(tule)/, add: ['lähen', 'lähed', 'läheb', 'minema'] }
        ],
        ne: [
          // want <-> need (chaahanchhu / chaahinchha), go <-> come, buy <-> sell,
          // know <-> understand — the pairs a beginner mixes up in speech.
          { match: /^(chaahanchhu|chahanchhu|chaahanchha)$/, add: ['chaahinchha', 'chaahinchhan'] },
          { match: /^(chaahinchha|chaahinchhan)$/, add: ['chaahanchhu', 'chaahanchha'] },
          { match: /^(jaanchhu|jaanchha|jaanchhau)$/, add: ['aaunchhu', 'aaunchha', 'aaunu'] },
          { match: /^(aaunchhu|aaunchha)$/, add: ['jaanchhu', 'jaanchha', 'jaanu'] },
          { match: /^(kinchhu|kinchha|kinnu)$/, add: ['bechchhu', 'bechchha', 'bechnu'] },
          { match: /^(bechchhu|bechchha|bechnu)$/, add: ['kinchhu', 'kinchha', 'kinnu'] },
          { match: /^(jaandachhu|jaannu)$/, add: ['bujhchhu', 'bujhnu'] },
          { match: /^(bujhchhu|bujhnu)$/, add: ['jaandachhu', 'jaannu'] }
        ],
        es: [
          { match: /^(quiero|quieres|quiere|querer)$/, add: ['necesito', 'necesitas', 'necesita'] },
          { match: /^(necesito|necesitas|necesita|necesitar)$/, add: ['quiero', 'quieres', 'quiere'] },
          { match: /^(compro|compras|compra|comprar)$/, add: ['vendo', 'vendes', 'vende'] },
          { match: /^(vendo|vendes|vende|vender)$/, add: ['compro', 'compras', 'compra'] },
          { match: /^(voy|vas|va|ir)$/, add: ['vengo', 'vienes', 'viene', 'venir'] },
          { match: /^(vengo|vienes|viene|venir)$/, add: ['voy', 'vas', 'va', 'ir'] },
          { match: /^(sé|sabes|sabe|saber)$/, add: ['conozco', 'conoces', 'conoce', 'entiendo'] },
          { match: /^(conozco|conoces|conoce|conocer)$/, add: ['sé', 'sabes', 'sabe'] },
          { match: /^(soy|eres|es|ser)$/, add: ['estoy', 'estás', 'está'] },
          { match: /^(estoy|estás|está|estar)$/, add: ['soy', 'eres', 'es'] }
        ],
        az: [
          { match: /^(gedirəm|getdim|gedəcəyəm|getmək)$/, add: ['gəlirəm', 'gəldim', 'gələcəyəm'] },
          { match: /^(gəlirəm|gəldim|gələcəyəm|gəlmək)$/, add: ['gedirəm', 'getdim', 'gedəcəyəm'] },
          { match: /^(var)$/, add: ['yoxdur', 'deyil', 'lazımdır'] },
          { match: /^(yoxdur|deyil)$/, add: ['var', 'lazımdır'] },
          { match: /^(istəyirəm|istəyir)$/, add: ['bilirəm', 'alır', 'lazımdır'] },
          { match: /^(dünən)$/, add: ['sabah', 'indi', 'bu'] },
          { match: /^(sabah)$/, add: ['dünən', 'indi'] },
          { match: /^(bəli)$/, add: ['xeyr', 'deyil'] },
          { match: /^(xeyr)$/, add: ['bəli', 'var'] }
        ],
        en: [
          { match: /^(want|wants|wanted)$/, add: ['need', 'needs', 'like', 'likes'] },
          { match: /^(need|needs|needed)$/, add: ['want', 'wants', 'have', 'must'] },
          { match: /^(buy|buys|bought)$/, add: ['sell', 'sells', 'sold', 'pay'] },
          { match: /^(go|goes|went)$/, add: ['come', 'comes', 'came', 'leave'] },
          { match: /^(come|comes|came)$/, add: ['go', 'goes', 'went', 'arrive'] },
          { match: /^(make|makes|made)$/, add: ['do', 'does', 'did'] },
          { match: /^(say|says|said)$/, add: ['tell', 'tells', 'told', 'speak'] },
          { match: /^(tell|tells|told)$/, add: ['say', 'says', 'said', 'ask'] },
          { match: /^(borrow|borrowed)$/, add: ['lend', 'lent', 'give'] },
          { match: /^(bring|brought)$/, add: ['take', 'took', 'carry'] },
          { match: /^(he|him|his)$/, add: ['she', 'her', 'they', 'their'] },
          { match: /^(she|her|hers)$/, add: ['he', 'him', 'his', 'they'] }
        ]
      };

      function getBlockDistractors(targetWords, currentDayIdx) {
        function cleanWord(w) {
          return tileWord(w);
        }

        /* The words a tile pool is built from: the Romanised tier when the language
           has one (Nepali), lowercased so tiles match each other, because a tray
           that mixes Devanagari and Roman — or `Ma` and `ma` — is unplayable. */
        function promptWords(pr) {
          if (!pr) return [];
          var src = pr.trans ? pr.trans : pr.ans;
          return String(src || '').toLowerCase().split(/\s+/).filter(Boolean);
        }

        function dayUsesRoman(day) {
          var list = (day && day.prompts) || [];
          for (var i = 0; i < list.length; i++) {
            if (list[i].trans) return true;
          }
          return false;
        }

        var cleanTarget = targetWords.map(function (w) {
          return cleanWord(w).toLowerCase();
        }).filter(Boolean);

        var currentWords = [];
        var futureWords = [];
        var fallbackWords = [];
        var confusableCandidates = [];
        var trayNeedsNative = languageHasRomanTier();

        function addCandidate(arr, raw) {
          var cw = cleanWord(raw);
          if (!cw || cw.length < 2) return;
          var low = cw.toLowerCase();
          if (cleanTarget.indexOf(low) !== -1) return;
          for (var i = 0; i < arr.length; i++) {
            if (arr[i].toLowerCase() === low) return;
          }
          /* A tray that prints the native word under every tile cannot take a
             distractor the course has never paired: that tile would be the only
             one-line tile in the pool, which is exactly the tell the native label
             must not create. Skipping it keeps every tile the same shape. */
          if (trayNeedsNative && !nativeForRoman(low)) return;
          arr.push(cw);
        }

        /* A language with its own tables uses them; anything unregistered falls back
           to Finnish's, so a partially registered language never ends up with an
           empty pool. Before this, a third language silently landed in the Finnish
           branch and was offered Finnish distractor tiles. */
        var langKey = contentLang();
        if (!CONFUSABLE_CLUSTERS[langKey] && !SEMANTIC_CROSS_PAIRS[langKey]) langKey = 'fi';
        var clusters = CONFUSABLE_CLUSTERS[langKey] || [];
        var crossPairs = SEMANTIC_CROSS_PAIRS[langKey] || [];

        // 1. Gather intelligent confusable words based on target words
        cleanTarget.forEach(function (tw) {
          // Check morphological clusters
          clusters.forEach(function (cluster) {
            var found = false;
            for (var c = 0; c < cluster.length; c++) {
              if (cluster[c].toLowerCase() === tw) { found = true; break; }
            }
            if (found) {
              cluster.forEach(function (word) { addCandidate(confusableCandidates, word); });
            }
          });

          // Check semantic cross-pairs (e.g. want <-> need, buy <-> sell)
          crossPairs.forEach(function (cp) {
            if (cp.match.test(tw)) {
              cp.add.forEach(function (word) { addCandidate(confusableCandidates, word); });
            }
          });

          // Pronoun person shifts: if 2nd person verb, offer 1st & 2nd person pronouns
          if (langKey === 'fi') {
            if (tw.match(/t$/) && tw.length > 3) {
              addCandidate(confusableCandidates, 'sinä');
              addCandidate(confusableCandidates, 'tarvitsen');
              addCandidate(confusableCandidates, 'haluan');
            } else if (tw.match(/n$/) && tw.length > 3) {
              addCandidate(confusableCandidates, 'minä');
              addCandidate(confusableCandidates, 'tarvitset');
              addCandidate(confusableCandidates, 'haluat');
            }
          } else if (langKey === 'et') {
            if (tw.match(/d$/) && tw.length > 2) {
              addCandidate(confusableCandidates, 'sa');
              addCandidate(confusableCandidates, 'sina');
              addCandidate(confusableCandidates, 'vajan');
              addCandidate(confusableCandidates, 'tahan');
            } else if (tw.match(/n$/) && tw.length > 2) {
              addCandidate(confusableCandidates, 'ma');
              addCandidate(confusableCandidates, 'mina');
              addCandidate(confusableCandidates, 'vajad');
              addCandidate(confusableCandidates, 'tahad');
            }
          } else if (langKey === 'ne') {
            /* Roman endings: -chhu is 1sg, -chhau 2sg, -chha 3sg, -chhan 3pl.
               A 2sg tile pulls in the 1sg pronoun and verb, and the other way
               round, which is the mix-up a beginner actually makes out loud. */
            if (tw.match(/chhau$/) && tw.length > 4) {
              addCandidate(confusableCandidates, 'ma');
              addCandidate(confusableCandidates, 'chhu');
              addCandidate(confusableCandidates, 'timi');
            } else if (tw.match(/chhu$/) && tw.length > 3) {
              addCandidate(confusableCandidates, 'timi');
              addCandidate(confusableCandidates, 'chhau');
              addCandidate(confusableCandidates, 'ma');
            }
          } else if (langKey === 'es') {
            /* tú forms end in -s and the yo form in -o: a tú tile pulls in yo, and back. */
            if (tw === 'tú') { addCandidate(confusableCandidates, 'yo'); addCandidate(confusableCandidates, 'usted'); }
            else if (tw === 'usted') { addCandidate(confusableCandidates, 'tú'); addCandidate(confusableCandidates, 'ustedes'); }
            else if (tw === 'vosotros') { addCandidate(confusableCandidates, 'ustedes'); addCandidate(confusableCandidates, 'nosotros'); }
            else if (tw === 'sino') { addCandidate(confusableCandidates, 'pero'); }
            else if (tw === 'pero') { addCandidate(confusableCandidates, 'sino'); }
            else if (tw === 'por') { addCandidate(confusableCandidates, 'para'); }
            else if (tw === 'para') { addCandidate(confusableCandidates, 'por'); }
          } else if (langKey === 'en') {
            if (tw === 'a') { addCandidate(confusableCandidates, 'an'); addCandidate(confusableCandidates, 'the'); }
            else if (tw === 'an') { addCandidate(confusableCandidates, 'a'); addCandidate(confusableCandidates, 'the'); }
            else if (tw === 'the') { addCandidate(confusableCandidates, 'a'); addCandidate(confusableCandidates, 'an'); }
            else if (tw === 'he') { addCandidate(confusableCandidates, 'she'); addCandidate(confusableCandidates, 'his'); }
            else if (tw === 'she') { addCandidate(confusableCandidates, 'he'); addCandidate(confusableCandidates, 'her'); }
            else if (tw === 'do') { addCandidate(confusableCandidates, 'does'); addCandidate(confusableCandidates, 'did'); }
            else if (tw === 'does') { addCandidate(confusableCandidates, 'do'); addCandidate(confusableCandidates, 'did'); }
            else if (tw === 'is') { addCandidate(confusableCandidates, 'are'); addCandidate(confusableCandidates, 'am'); }
            else if (tw === 'are') { addCandidate(confusableCandidates, 'is'); addCandidate(confusableCandidates, 'were'); }
          }
        });

        // 2. Current & Future lesson words
        var l = level();
        var allDays = (l && l.days) ? l.days : [];
        var dayIdx = (currentDayIdx !== undefined) ? currentDayIdx : state.day;

        if (allDays[dayIdx]) {
          var cd = allDays[dayIdx];
          // Chips come from the lesson prose (Devanagari for Nepali); when the day's
          // prompts carry a Romanised tier the tray is built from that instead, so
          // the two scripts never share one tray.
          if (!dayUsesRoman(cd)) {
            (cd.chips || []).forEach(function (c) {
              c.split(/\s+/).forEach(function (w) { addCandidate(currentWords, w); });
            });
          }
          (cd.prompts || []).forEach(function (pr) {
            promptWords(pr).forEach(function (w) { addCandidate(currentWords, w); });
          });
        }

        // Future lesson words (from dayIdx + 1 onward in current level)
        for (var di = dayIdx + 1; di < allDays.length; di++) {
          var fd = allDays[di];
          if (!dayUsesRoman(fd)) {
            (fd.chips || []).forEach(function (c) {
              c.split(/\s+/).forEach(function (w) { addCandidate(futureWords, w); });
            });
          }
          (fd.prompts || []).forEach(function (pr) {
            promptWords(pr).forEach(function (w) { addCandidate(futureWords, w); });
          });
        }

        // Subsequent levels if futureWords pool is sparse
        if (futureWords.length < 10) {
          var crs = course();
          if (crs && crs.levels) {
            var foundCur = false;
            for (var li = 0; li < crs.levels.length; li++) {
              if (crs.levels[li].id === state.level) { foundCur = true; continue; }
              if (foundCur) {
                (crs.levels[li].days || []).forEach(function (d) {
                  (d.prompts || []).forEach(function (pr) {
                    promptWords(pr).forEach(function (w) { addCandidate(futureWords, w); });
                  });
                });
              }
            }
          }
        }

        // Fallback words
        if (currentWords.length + futureWords.length < 5) {
          var c2 = course();
          if (c2 && c2.levels) {
            c2.levels.forEach(function (lv) {
              (lv.days || []).forEach(function (d) {
                (d.prompts || []).forEach(function (pr) {
                  promptWords(pr).forEach(function (w) { addCandidate(fallbackWords, w); });
                });
              });
            });
          }
        }

        function pickRandom(arr, max) {
          var res = [];
          var copy = arr.slice();
          while (res.length < max && copy.length > 0) {
            var idx = Math.floor(Math.random() * copy.length);
            res.push(copy.splice(idx, 1)[0]);
          }
          return res;
        }

        var selected = [];

        // Pick 2 or 3 closely related confusable words
        var numConfusables = (confusableCandidates.length >= 2) ? (Math.random() < 0.6 ? 2 : 3) : confusableCandidates.length;
        if (numConfusables > 0) {
          selected = selected.concat(pickRandom(confusableCandidates, numConfusables));
        }

        // Pick 1 or 2 words from future lessons for pre-recognition
        var selectedLows = selected.map(function (w) { return w.toLowerCase(); });
        var filteredFuture = futureWords.filter(function (w) {
          return selectedLows.indexOf(w.toLowerCase()) === -1;
        });
        var numFuture = Math.max(1, 4 - selected.length);
        if (filteredFuture.length > 0) {
          selected = selected.concat(pickRandom(filteredFuture, numFuture));
        }

        // Fill remaining slots up to 4 distractors from current or fallback words if needed
        selectedLows = selected.map(function (w) { return w.toLowerCase(); });
        if (selected.length < 3) {
          var poolRemaining = currentWords.concat(fallbackWords).filter(function (w) {
            return selectedLows.indexOf(w.toLowerCase()) === -1;
          });
          selected = selected.concat(pickRandom(poolRemaining, 3 - selected.length));
        }

        return selected.slice(0, 4);
      }

