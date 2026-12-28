# चरण २ — वर्तमान काल र Do-इन्जिन

> **शिक्षकको टिप्पणी र विधि**: यहाँ सबै व्यक्तिलाई एकै ठाउँमा राखेर `be` र `do` का रूप अभ्यास गरिन्छ — हरेक सकारात्मकपछि तुरुन्तै नकारात्मक र प्रश्न।

---

## पाठ १ — To be तालिका: सकारात्मक, नकारात्मक र प्रश्न

नेपालीमा *छु / छैन / छु?*, *छ / छैन / छ?* — अङ्ग्रेजीमा तीनै रूप `be` बाट बन्छन्: `I am` → `I am not` → `Am I…?`

> **शिक्षकको सुझाव — `be` को तीन चाल**:
> * **📐 व्याकरण नियम**: `be` आफैँ सहायक हो, त्यसैले यसलाई `do` चाहिँदैन: नकारमा `not` पछि थपिन्छ (`He is not from London.`), प्रश्नमा `be` अगाडि सर्छ (`Is he from London?`)। *को हुनु / बाट हुनु* (*ऊ एडिनबराको हो*) अङ्ग्रेजीमा `be from` हुन्छ: `He is from Edinburgh.`
> * **🧸 सरल व्याख्या (तीन चाल)**:
>   - सीधा: `She is in the garden.`
>   - `not` थपेर: `She is not in the kitchen.`
>   - उल्टाएर: `Is she in the garden?`
> * **✨ तुलनात्मक उदाहरण**:
>   - `He is from Edinburgh.` (`hee iz frum ED-in-bur-uh`) = *ऊ एडिनबराको हो।* ↔ `He is not from London.` = *ऊ लन्डनको होइन।*
>   - `Are they at the hotel now?` (`ar dhay at dhuh hoh-TEL now`) = *के उनीहरू अहिले होटलमा छन्?*

### `to be` को छिटो तालिका

| पुरुष | सकारात्मक | नकारात्मक | प्रश्न |
|---|---|---|---|
| म | `I am` | `I am not` | `Am I…?` |
| तिमी / तपाईं / तिमीहरू | `you are` | `you are not` | `Are you…?` |
| ऊ (पुरुष) | `he is` | `he is not` | `Is he…?` |
| ऊ (महिला) | `she is` | `she is not` | `Is she…?` |
| यो (वस्तु) | `it is` | `it is not` | `Is it…?` |
| हामी | `we are` | `we are not` | `Are we…?` |
| उनीहरू / ती | `they are` | `they are not` | `Are they…?` |

| ID | Nepali prompt | Pronunciation |
|---|---|---|
| en.01c.02.01 | म स्टेसनमा छु। | `ai am at dhuh STAY-shuhn` |
| en.01c.02.02 | म ढिला भएको छैन। | `ai am not layt` |
| en.01c.02.03 | के म सही कोठामा छु? | `am ai in dhuh rait room?` |
| en.01c.02.04 | तिमी धेरै सहयोगी छौ। | `yoo ar VER-ee HELP-fuhl` |
| en.01c.02.05 | तिमी गलत छैनौ। | `yoo ar not rong` |
| en.01c.02.06 | के तिमी आज राति फुर्सदमा छौ? | `ar yoo free tuh-NAIT?` |
| en.01c.02.07 | ऊ (पुरुष) एडिनबराको हो। | `hee iz from ED-in-bruh` |
| en.01c.02.08 | ऊ (पुरुष) लन्डनको होइन। | `hee iz not from LUN-duhn` |
| en.01c.02.09 | ऊ (महिला) बगैँचामा छे। | `shee iz in dhuh GAR-duhn` |
| en.01c.02.10 | ऊ (महिला) भान्छामा छैन। | `shee iz not in dhuh KICH-uhn` |
| en.01c.02.11 | हामी तयार छौँ, र उनीहरू तयार छैनन्। | `wee ar RED-ee, and dhay ar not RED-ee` |
| en.01c.02.12 | के उनीहरू अहिले होटलमा छन्? | `ar dhay at dhuh hoh-TEL now?` |
| en.01c.02.13 | होइन, उनीहरू अझै रेलमा छन्। | `noh, dhay ar stil on dhuh trayn` |
| en.01c.02.14 | के ऊ (महिला) उनीहरूसँग छे? | `iz shee widh dhem?` |
| en.01c.02.15 | हो, छे, र उनीहरू लगभग आइपुगे। | `yes, shee iz, and dhay ar AWL-mohst heer` |
| en.01c.02.31 | म लन्डनमा छु। | `ai am in LUN-duhn` |
| en.01c.02.32 | म लन्डनमा छैन। | `ai am not in LUN-duhn` |
| en.01c.02.33 | के म लन्डनमा छु? | `am ai in LUN-duhn` |
| en.01c.02.34 | तिमी लन्डनमा छौ। | `yoo ar in LUN-duhn` |
| en.01c.02.35 | तिमी लन्डनमा छैनौ। | `yoo ar not in LUN-duhn` |
| en.01c.02.36 | के तिमी लन्डनमा छौ? | `ar yoo in LUN-duhn` |
| en.01c.02.37 | ऊ (पुरुष) लन्डनमा छ। | `hee iz in LUN-duhn` |
| en.01c.02.38 | ऊ (पुरुष) लन्डनमा छैन। | `hee iz not in LUN-duhn` |
| en.01c.02.39 | के ऊ (पुरुष) लन्डनमा छ? | `iz hee in LUN-duhn` |
| en.01c.02.40 | ऊ (महिला) लन्डनमा छे। | `shee iz in LUN-duhn` |
| en.01c.02.41 | ऊ (महिला) लन्डनमा छैन। | `shee iz not in LUN-duhn` |
| en.01c.02.42 | के ऊ (महिला) लन्डनमा छे? | `iz shee in LUN-duhn` |
| en.01c.02.43 | हामी लन्डनमा छौँ। | `wee ar in LUN-duhn` |
| en.01c.02.44 | हामी लन्डनमा छैनौँ। | `wee ar not in LUN-duhn` |
| en.01c.02.45 | के हामी लन्डनमा छौँ? | `ar wee in LUN-duhn` |
| en.01c.02.46 | उनीहरू लन्डनमा छन्। | `dhay ar in LUN-duhn` |
| en.01c.02.47 | उनीहरू लन्डनमा छैनन्। | `dhay ar not in LUN-duhn` |
| en.01c.02.48 | के उनीहरू लन्डनमा छन्? | `ar dhay in LUN-duhn` |

---

## पाठ २ — Do / Does + तेस्रो पुरुषको -s को पूरा तालिका

सामान्य क्रियाको तालिका: `I need` → `I do not need` → `Do I need…?`; तेस्रो पुरुषमा `he needs` → `he does not need` → `Does he need…?`

> **शिक्षकको सुझाव — `-s` र `does` को पालो**:
> * **📐 व्याकरण नियम**: सामान्य वर्तमानमा तेस्रो पुरुष एकवचनले मात्र `-s` लिन्छ (`he needs`, `she has`)। नकार र प्रश्नमा सबै व्यक्तिले `do` लिन्छन्, तेस्रो पुरुषले `does`; मूल क्रिया आधार रूपमा। नेपालीमा *चाहिन्छ* (*मलाई टिकट चाहिन्छ*) अनुभव-कर्ता वाक्य हो, तर अङ्ग्रेजीमा कर्ता अगाडि: `I need a ticket.`
> * **🧸 सरल व्याख्या (एउटा `-s` को पालो)**:
>   - `he/she` को वाक्यमा `-s` एक ठाउँमा मात्र बस्छ: या क्रियामा (`needs`), या `does` मा।
>   - दुवै ठाउँमा कहिल्यै होइन: *Does he needs* गलत।
> * **✨ तुलनात्मक उदाहरण**:
>   - `She needs a ticket.` (`shee needz uh TIK-it`) = *उसलाई (महिलालाई) टिकट चाहिन्छ।* ↔ `She does not need a ticket.` = *उसलाई टिकट चाहिँदैन।*
>   - `Does he need a ticket?` (`duz hee need uh TIK-it`) = *के उसलाई (पुरुषलाई) टिकट चाहिन्छ?*

| ID | Nepali prompt | Pronunciation |
|---|---|---|
| en.01c.02.16 | म सोमबार काम गर्छु। | `ai wurk on MUN-dayz` |
| en.01c.02.17 | म आइतबार काम गर्दिनँ। | `ai dohnt wurk on SUN-dayz` |
| en.01c.02.18 | के तिमी शनिबार काम गर्छौ? | `doo yoo wurk on SAT-ur-dayz?` |
| en.01c.02.19 | ऊ (पुरुष) बैंकमा काम गर्छ। | `hee wurks in uh bangk` |
| en.01c.02.20 | ऊ (पुरुष) बैंकमा काम गर्दैन। | `hee DUZ-uhnt wurk in uh bangk` |
| en.01c.02.21 | के ऊ (पुरुष) केन्द्रनजिकै काम गर्छ? | `duz hee wurk neer dhuh SEN-tur?` |
| en.01c.02.22 | उसको (महिलाको) सानो फ्ल्याट छ। | `shee haz uh smawl flat` |
| en.01c.02.23 | उसँग (महिलासँग) कार छैन। | `shee DUZ-uhnt hav uh kar` |
| en.01c.02.24 | के उसँग (महिलासँग) साइकल छ? | `duz shee hav uh BAI-si-kuhl?` |
| en.01c.02.25 | हामी नदीनजिकै बस्छौँ, र हामी गाडी चलाउँदैनौँ। | `wee liv neer dhuh RIV-ur, and wee dohnt draiv` |
| en.01c.02.26 | उनीहरू छिटो बोल्छन्, तर गाह्रा शब्द प्रयोग गर्दैनन्। | `dhay speek fast, but dhay dohnt yooz DIF-i-kuhlt wurdz` |
| en.01c.02.27 | के तिमी बिहान चिया पिउँछौ कि कफी? | `doo yoo dringk tee or KOF-ee in dhuh MOR-ning?` |
| en.01c.02.28 | म कफी पिउँछु, र चिनी हाल्दिनँ। | `ai dringk KOF-ee, and ai dohnt tayk SHUG-ur` |
| en.01c.02.29 | के तिम्री दिदी पनि कफी पिउनुहुन्छ? | `duz yor SIS-tur dringk KOF-ee too?` |
| en.01c.02.30 | होइन, पिउनुहुन्न। उहाँ सधैँ हरियो चिया पिउनुहुन्छ। | `noh, shee DUZ-uhnt. shee AWL-wayz dringks green tee` |
| en.01c.02.49 | मलाई टिकट चाहिन्छ। | `ai need uh TIK-it` |
| en.01c.02.50 | मलाई टिकट चाहिँदैन। (पूरा रूप) | `ai doo not need uh TIK-it` |
| en.01c.02.51 | के मलाई टिकट चाहिन्छ? | `doo ai need uh TIK-it` |
| en.01c.02.52 | तिमीलाई टिकट चाहिन्छ। | `yoo need uh TIK-it` |
| en.01c.02.53 | तिमीलाई टिकट चाहिँदैन। (पूरा रूप) | `yoo doo not need uh TIK-it` |
| en.01c.02.54 | के तिमीलाई टिकट चाहिन्छ? | `doo yoo need uh TIK-it` |
| en.01c.02.55 | उसलाई (पुरुषलाई) टिकट चाहिन्छ। | `hee needz uh TIK-it` |
| en.01c.02.56 | उसलाई (पुरुषलाई) टिकट चाहिँदैन। (पूरा रूप) | `hee duz not need uh TIK-it` |
| en.01c.02.57 | के उसलाई (पुरुषलाई) टिकट चाहिन्छ? | `duz hee need uh TIK-it` |
| en.01c.02.58 | उसलाई (महिलालाई) टिकट चाहिन्छ। | `shee needz uh TIK-it` |
| en.01c.02.59 | उसलाई (महिलालाई) टिकट चाहिँदैन। (पूरा रूप) | `shee duz not need uh TIK-it` |
| en.01c.02.60 | के उसलाई (महिलालाई) टिकट चाहिन्छ? | `duz shee need uh TIK-it` |
| en.01c.02.61 | हामीलाई टिकट चाहिन्छ। | `wee need uh TIK-it` |
| en.01c.02.62 | हामीलाई टिकट चाहिँदैन। (पूरा रूप) | `wee doo not need uh TIK-it` |
| en.01c.02.63 | के हामीलाई टिकट चाहिन्छ? | `doo wee need uh TIK-it` |
| en.01c.02.64 | उनीहरूलाई टिकट चाहिन्छ। | `dhay need uh TIK-it` |
| en.01c.02.65 | उनीहरूलाई टिकट चाहिँदैन। (पूरा रूप) | `dhay doo not need uh TIK-it` |
| en.01c.02.66 | के उनीहरूलाई टिकट चाहिन्छ? | `doo dhay need uh TIK-it` |
