// Words workers actually say, in Hindi, Hinglish and Telugu, in both scripts.
// ASCII words must match a whole token. Indic-script words match the start of a
// token, so suffixed forms such as "మేస్త్రీతో" still match.

export const W = {
  yes: [
    'haan', 'han', 'ha', 'ji', 'sahi', 'theek', 'thik', 'pakka', 'pakki', 'bilkul', 'ekdum',
    'ok', 'okay', 'yes', 'yeah', 'yep', 'sure', 'agreed', 'done', 'sorted', 'set', 'confirm', 'lock', 'correct', 'right', 'bet',
    'हाँ', 'हां', 'सही', 'ठीक', 'पक्का', 'बिल्कुल', 'बिलकुल', 'ओके', 'डन',
    'avunu', 'aunu', 'sare', 'sari', 'అవును', 'ఔను', 'సరే', 'కరెక్ట్', 'పక్కా', 'ఓకే',
  ],
  no: [
    'nahi', 'nahin', 'nai', 'na', 'galat', 'no', 'nope', 'not', 'mat', 'wrong', 'incorrect', 'cancel',
    'नहीं', 'नही', 'गलत', 'ग़लत',
    'kaadu', 'kadu', 'ledu', 'tappu', 'కాదు', 'లేదు', 'తప్పు',
  ],
  skip: [
    'chhodo', 'chodo', 'skip', 'none', 'nobody', 'later', 'rehne', 'baad', 'छोड़ो', 'छोडो', 'रहने', 'बाद',
    'vaddu', 'vadhu', 'వద్దు', 'తర్వాత',
  ],
  full: ['poora', 'pura', 'poori', 'full', 'whole', 'entire', 'पूरा', 'पूरे', 'पूरी', 'फुल', 'poorti', 'purti', 'mottam', 'పూర్తి', 'ఫుల్', 'మొత్తం'],
  half: ['aadha', 'adha', 'aadhi', 'half', 'आधा', 'आधे', 'आधी', 'हाफ', 'sagam', 'సగం', 'హాఫ్'],
  off: ['chhutti', 'chutti', 'nagaa', 'naga', 'off', 'holiday', 'leave', 'absent', 'छुट्टी', 'नागा', 'selavu', 'సెలవు'],
  advance: [
    'advance', 'loan', 'borrowed', 'peshgi', 'udhaar', 'udhar', 'udhari', 'karza', 'karz', 'kharcha', 'kharchi', 'bayana',
    'एडवांस', 'एडवान्स', 'पेशगी', 'उधार', 'उधारी', 'कर्ज', 'कर्ज़', 'खर्चा', 'खर्ची', 'बयाना',
    'appu', 'అప్పు', 'అడ్వాన్స్', 'ఖర్చు',
  ],
  rupee: [
    'rupaye', 'rupay', 'rupaya', 'rupiya', 'rupees', 'rupee', 'rs',
    'रुपये', 'रुपए', 'रुपया', 'रुपय',
    'rupayalu', 'roopayalu', 'రూపాయలు', 'రూపాయల', 'రూపాయి',
  ],
  perDay: ['roz', 'rozana', 'daily', 'day', 'रोज', 'रोज़', 'रोजाना', 'rojuku', 'roju', 'రోజుకు', 'రోజు'],
  rateWord: [
    'rate', 'wage', 'wages', 'pay', 'salary', 'dihadi', 'dehadi', 'mazdoori', 'majduri', 'majdoori', 'रेट', 'दिहाड़ी', 'मजदूरी', 'मज़दूरी',
    'kooli', 'kuli', 'coolie', 'jeetam', 'కూలీ', 'కూలి', 'జీతం',
  ],
  place: [
    'sector', 'plot', 'gali', 'road', 'street', 'lane', 'phase', 'block', 'colony', 'nagar', 'chowk', 'adda',
    'सेक्टर', 'प्लॉट', 'गली', 'रोड', 'फेज', 'ब्लॉक', 'कॉलोनी', 'नगर', 'चौक',
    'సెక్టార్', 'ప్లాట్', 'రోడ్', 'కాలనీ', 'నగర్', 'అడ్డా',
  ],
  site: ['site', 'साइट', 'సైట్'],
  contractor: [
    'thekedar', 'thekedaar', 'contractor', 'boss', 'owner', 'builder', 'mestri', 'maistri', 'mesthri', 'mistri',
    'seth', 'malik', 'saab', 'sahab', 'sahib', 'garu',
    'ठेकेदार', 'कॉन्ट्रैक्टर', 'मिस्त्री', 'सेठ', 'मालिक', 'साहब',
    'మేస్త్రీ', 'మేస్త్రి', 'కాంట్రాక్టర్', 'గారు',
  ],
  payday: [
    'kitna', 'kitne', 'hisaab', 'hisab', 'baaki', 'baki', 'total', 'payment', 'banta', 'milega',
    'much', 'due', 'owed', 'owe', 'balance', 'money',
    'कितना', 'कितने', 'हिसाब', 'बाकी', 'टोटल', 'पेमेंट', 'बनता',
    'entha', 'enta', 'lekka', 'ravali', 'ఎంత', 'లెక్క', 'రావాలి',
  ],
  complaint: [
    'shikayat', 'complaint', 'complain', 'report', 'unpaid', 'cheated', 'madad', 'help', 'शिकायत', 'कंप्लेंट', 'कम्प्लेंट', 'कंप्लेन', 'कम्प्लेन', 'मदद',
    'firyadu', 'phiryadu', 'ఫిర్యాదు', 'కంప్లైంట్', 'కంప్లెయింట్', 'కంప్లైన్', 'సహాయం',
  ],
  newDeal: ['naya', 'nayi', 'sauda', 'new', 'deal', 'agreement', 'नया', 'नई', 'सौदा', 'डील', 'kotha', 'kotta', 'oppandam', 'కొత్త', 'ఒప్పందం'],
  fix: ['undo', 'remove', 'delete', 'mistake', 'badlo', 'hatao', 'बदलो', 'हटाओ', 'marchu', 'teesey', 'మార్చు', 'తీసేయ్'],
  history: ['purana', 'purane', 'history', 'record', 'old', 'past', 'previous', 'पुराना', 'पुराने', 'रिकॉर्ड', 'paatha', 'పాత', 'హిస్టరీ'],
  work: ['kaam', 'duty', 'aaj', 'work', 'worked', 'today', 'काम', 'ड्यूटी', 'आज', 'pani', 'eeroju', 'పని', 'ఈరోజు', 'ఈ'],
  nameWord: ['naam', 'name', 'नाम', 'peru', 'పేరు'],
  filler: ['ji', 'shri', 'sri', 'mr', 'mister', 'the', 'a', 'at', 'with', 'for', 'is', 'of', 'and', 'per', 'जी', 'श्री', 'ka', 'ki', 'ke', 'का', 'की', 'के', 'hai', 'है', 'par', 'पर', 'mein', 'में'],
}

// Number words. Speech recognition usually returns digits, so this is the fallback.
export const UNIT: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, che: 6, chah: 6,
  saat: 7, aath: 8, nau: 9, das: 10, bees: 20, tees: 30, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50,
  sattar: 70, assi: 80, nabbe: 90,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पाँच': 5, 'पांच': 5, 'छह': 6, 'छे': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  'दस': 10, 'बीस': 20, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90,
  okati: 1, rendu: 2, moodu: 3, mudu: 3, nalugu: 4, aidu: 5, aaru: 6, edu: 7, yedu: 7, enimidi: 8, tommidi: 9,
  padi: 10, iravai: 20, muppai: 30, nalabhai: 40, yabhai: 50, aravai: 60, debbhai: 70, enabhai: 80, tombhai: 90,
  'ఒకటి': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9,
  'పది': 10, 'ఇరవై': 20, 'ముప్పై': 30, 'నలభై': 40, 'యాభై': 50, 'అరవై': 60, 'డెబ్బై': 70, 'ఎనభై': 80, 'తొంభై': 90,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
}

export const MULT: Record<string, number> = {
  sau: 100, so: 100, 'सौ': 100, hundred: 100, vanda: 100, vandalu: 100, vandala: 100, 'వంద': 100, 'వందలు': 100, 'వందల': 100,
  hazaar: 1000, hazar: 1000, hajar: 1000, 'हज़ार': 1000, 'हजार': 1000, thousand: 1000, veyyi: 1000, velu: 1000, 'వెయ్యి': 1000, 'వేలు': 1000,
}

// "dedh sau" = 150, "dhai sau" = 250.
export const SPECIAL: Record<string, number> = { dedh: 1.5, 'डेढ़': 1.5, dhai: 2.5, adhai: 2.5, 'ढाई': 2.5 }

// "sade paanch sau" = 550.
export const HALF = ['sade', 'saadhe', 'sadhe', 'साढ़े']

// Telugu joins the number and "hundred" in speech: ఆరొందలు = 600.
export const DIRECT: Record<string, number> = {
  'మూడొందలు': 300, 'నాలుగొందలు': 400, 'ఐదొందలు': 500, 'ఆరొందలు': 600, 'ఏడొందలు': 700, 'ఎనిమిదొందలు': 800, 'తొమ్మిదొందలు': 900,
  moodondalu: 300, nalugondalu: 400, aidondalu: 500, aarondalu: 600, edondalu: 700, enimidondalu: 800,
}
