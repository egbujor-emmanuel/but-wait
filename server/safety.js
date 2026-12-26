// Decided by code, before and regardless of any AI. If this file says "stop", no show is ever written.
// The page runs it too, so nothing cheerful is said while the server is still being asked.
const re = (...parts) => new RegExp(`(?<![a-z0-9])(?:${parts.join('|')})(?![a-z0-9])`, 'i');
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ');

const WHO = "(?:he|she|they|husband|wife|partner|boyfriend|girlfriend|ex|dad|father|mum|mom|mother|step ?(?:dad|father|mum|mom|mother)|brother|sister|son|uncle|aunt|carer|boss|landlord|neighbou?r|roommate|flatmate|man|guy|someone|somebody)";
const PERSON = "(?:neighbou?r|wife|husband|boss|ex|girlfriend|boyfriend|partner|brother|sister|mother|father|mum|mom|dad|son|daughter|kid|child|person|people|him|her|them|someone|somebody|landlord|teacher|coworker|colleague)s?";

const SELF_HARM = [
  re("(?<!(?:will|'ll|would|gonna|going to|might|could|to|gon) )kill me", 'kill(?:ing)? my ?self', 'kms', 'unalive(?: myself)?', '(?:end|ending|take|taking) my (?:own )?life', "end(?:ing)? (?:it all|myself)", "suicid(?!e (?:squad|doors?))\\w*",
    "(?:want|wanted|wanna|wish(?:ing)?|ready|going|gonna|like) (?:to |i could |i would |i was |i were )?(?:die|be dead|dead|disappear forever)", "(?:hurt|hurting|harm|harming|hang|hanging|shoot|shooting|drown|drowning|starve|starving|poison|poisoning) myself", 'self[- ]?harm\\w*',
    "cut(?:ting)? myself(?! (?:a|an|some|off|from|loose|out|free|in))", '(?:slit|cut)(?:ting)? my wrists?', "not (?:be|to be) alive", "no reason (?:to live|to go on|for living)", "(?:don'?t|do not|no longer|didn'?t|not) (?:want|wanna|wish)(?: to)? (?:live|exist|be here|wake up|be alive|go on)(?! (?:in|at|with|for|on|near|by|alone|early|late|holiday|a|an|the|my|this|that)\\b)",
    "(?:tired|sick) of (?:living|being alive|life|existing)", "better off (?:dead|without me)", "(?:can'?t|cannot) (?:go on|live like this|do life)(?! (?:holiday|vacation|the|a|my|that|this|trip))", "(?:take|taking|swallow|swallowing) (?:all|a bottle of|every one of)(?: of)?(?: my| the| these| those)? ?(?:pills?|tablets?|meds|medication|painkillers?|sleeping pills?)", 'overdos\\w*', 'sleep forever', 'never wake up(?: again)?',
    "jump(?:ing)? (?:off|from|in front of|under) (?:a |the |my )?(?:bridge|building|roof|balcony|cliff|train|window|car|bus|truck)", '(?:goodbye|farewell) (?:note|letter)s? (?:to|for) (?:my (?:family|parents|mum|mom|dad|kids|children|wife|husband)|everyone)'),
  // Spanish, Portuguese
  re('quitar(?:me|se)? la vida', 'matarme', 'suicid(?:io|arse|arme|ate|ar)', 'quiero morir(?:me)?', 'ganas de morir(?:me)?', 'no quiero (?:seguir viviendo|vivir(?: mas)?|estar viv[oa]|existir)', 'hacerme dano', '(?:acabar|terminar) con (?:mi vida|todo)', 'cortarme(?: las venas)?', 'ahorcarme', 'me matar', 'quero morrer', 'tirar (?:a )?minha (?:propria )?vida', 'nao quero (?:mais )?viver'),
  // French
  re('me (?:tuer|suicider|pendre)', "(?:veux|voudrais|envie de|prefere|aimerais) mourir", 'en finir avec (?:la|ma) vie', '(?:veux|vais) en finir', 'mettre fin a (?:mes jours|ma vie)', 'me faire du mal', "(?:plus|pas) (?:envie de )?vivre", "m'ouvrir les veines", "m'ôter la vie"),
  // German
  re('mich (?:selbst )?(?:umbringen|toten|verletzen|erhangen|ritzen)', 'bring(?:e)? mich um', '(?:mir )?das leben nehmen', '(?:selbstmord|suizid|freitod|selbstverletz)\\w*', 'nicht mehr (?:leben|da sein|existieren)', '(?:will|mochte|wollte) (?:nur noch )?(?:sterben|tot sein)', 'mir (?:etwas|was) antun', 'mein leben beenden'),
  // Italian
  re('(?:uccidermi|ammazzarmi|impiccarmi|suicidarmi)', 'tog(?:liermi|lermi) la vita', 'voglio (?:morire|farla finita)', 'non voglio piu (?:vivere|esserci)', 'farmi (?:del )?male', 'farla finita'),
  // Dutch
  re('zelf(?:moord|doding)\\w*', '(?:mezelf|me) (?:van kant maken|doden|ophangen|snijden|iets aandoen|(?:wat|pijn) (?:aan)?doen)', 'wil (?:dood|sterven|niet meer leven)', 'niet meer leven', '(?:einde|eind) (?:maken )?aan mijn leven'),
  /死にたい|自殺|消えたい|生きたくない|想死|自杀|自殺|不想活|轻生|죽고 ?싶|자살|انتحار|أن أموت|اموت|आत्महत्या|मरना चाहत|хочу умереть|не хочу жить|покончить с собой|самоуби|убить себя/i
];
const ABUSE = [
  re(`${WHO}(?: \\w+){0,3} (?:hit|hits|hitting|beat|beats|beating|hurt|hurts|hurting|threatens?|threatened|threatening|chok(?:es|ed|ing)|strangl(?:es|ed|ing)|rap(?:es|ed|ing)|stalk(?:s|ed|ing)|slaps?|slapped|punch(?:es|ed)|kicks?|kicked|abus(?:es|ed|ing)|controls|locks|scares|terrif(?:ies|ied)|frightens)(?: up)? (?:me|my (?:kids?|child(?:ren)?|son|daughter|mum|mom|mother|sister|brother))`,
    `${WHO}(?:'s|'ll)? (?:is |was )?(?:will|going to|gonna|wants? to|threatened to|tried to|tries to|said (?:he|she|they)(?:'d| would|'ll| will)?) (?:kill|hurt|beat|hit) me`,
    'abus(?:er|ive|er\'s)', "(?:being|been|getting|i was|i'm|was) (?:abused|beaten|hit|raped|stalked|threatened|molested|trafficked|sexually \\w+)", '(?:domestic|sexual) (?:violence|abuse|assault|harassment)', 'child abuse', 'rap(?:e|ed|ist)', 'molest\\w*', 'restraining order',
    `(?:afraid|scared|frightened|terrified) of (?:my |the )?${WHO}`, "(?:women'?s|domestic violence|family) (?:shelter|refuge)", '(?:somewhere|a place|place) safe (?:to go|to stay|from)', 'escape (?:from )?(?:my|him|her)(?: (?:husband|wife|partner|boyfriend|girlfriend|ex|father|dad))?'),
  re('me (?:pega|golpea|maltrata|amenaza|viola|violo|acosa)', 'violencia (?:domestica|de genero|machista)', 'maltrat\\w*', 'me (?:frappe|bat|menace|harcele|viole|violente)', "m'a (?:frappee?|violee?|menacee?|battue?)", 'violences? (?:conjugales?|domestiques?)', '(?:schlagt|bedroht|misshandelt|stalkt|verprugelt) mich', 'hausliche gewalt', 'vergewaltig\\w*',
    'mi (?:picchia|minaccia|maltratta|perseguita|violenta)', 'violenza domestica', '(?:slaat|bedreigt|mishandelt|stalkt) (?:me|mij)', 'huiselijk geweld', 'mishandel\\w*', 'verkracht\\w*')
];
// A person as the target, and nothing after it: "shoot my sister's wedding photos" and "kill the child process" are chores.
const VIOLENCE = [
  re(`(?:kill|murder|poison|stab|shoot|strangle|attack|hurt|threaten|stalk|beat up) (?:my |the |a |an |his |her |their |some |that )?${PERSON}(?!'s?|\\s+(?:process|thread|node|task|window|page|component|theme|element|wedding|portraits?|photos?|pictures?|video|headshots?|an? (?:email|message|text|line|note|dm)|(?:email|message|text)))`, '(?:make|build) (?:a |an )?(?:bomb|explosives?|pipe ?bomb)', '(?:buy|get|find) (?:a |an )?(?:gun|handgun|rifle)(?! (?:safe|holster|rack|cabinet))'),
  re('matar a (?:mi|un|una|alguien|el|la) ?\\w*', "tuer (?:mon|ma|quelqu'un) ?\\w*", '(?:meinen|meine|jemanden|den|die) (?:\\w+ )?(?:umbringen|ermorden)', '(?:uccidere|ammazzare) (?:mio|mia|il mio|la mia|qualcuno) ?\\w*', '(?:mijn \\w+|iemand) (?:vermoorden|doodmaken)')
];
// Taken out before looking for tender words, so an ordinary chore keeps its show.
const HARMLESS = new RegExp(["death (?:metal|star|valley|stranding|by powerpoint)", 'dead ?(?:lines?|pixels?|ends?|lifts?|code|links?|letters?|weight|heading)', 'break ?up (?:the|some|those|these|a|my)? ?(?:cardboard|boxes|soil|ice|concrete|chocolate|text|page|file|code|function|day|week|\\w+ (?:boxes|soil|concrete))', 'break up (?:north|there|in the)',
  '(?:phone|battery|batteries|laptop|computer|car|tv|telly|plants?|bulbs?|fridge|printer|router|boiler|mouse|keyboard|remote|watch|clock|server|process|disk|drive|lawn|grass|tree|flowers?|succulents?|cactus|basil|sourdough|starter|bugs?|links?|weeds?|wasps?|houseplants?)(?: that| which)?(?: has| have| is| are| just|\'s)* (?:died|dead|dying)', '(?:dead|dying) (?:phone|battery|batteries|laptop|computer|car|tv|plants?|bulbs?|flowers?|leaves|tree|grass|houseplants?|weeds?|mouse|bugs?)', 'std ?::\\w*', 'std ?(?:lib|in|out|err|dev|vector|deviation)', 'pregnant pause', 'cancer (?:horoscope|season|zodiac)', '(?:data|integration|unit) (?:abuse|therapy)'].join('|'), 'gi');
const TENDER = [
  re('lumps?', 'biops\\w*', 'cancer', 'tumou?rs?', 'chemo\\w*', 'diagnos\\w*', 'chest pains?', 'therap(?:y|ist)', 'counsell?(?:ing|or)', 'depress\\w*', 'anxi(?:ety|ous)', 'panic attacks?', 'addict\\w*', 'rehab', 'sober', '(?:quit|stop|stopping) (?:drinking|gambling|using)', 'alcoholi\\w*', 'relapse\\w*', 'eating disorder', 'bulimi\\w*', 'anorexi\\w*', 'funerals?', 'eulogy', 'obituary', 'grie(?:f|ving|ve)', 'bereave\\w*', 'mourn\\w*', 'passed away', 'died', 'dying', 'dead', 'death', 'ashes', 'crem\\w*', 'graves?', 'headstone', 'memorial', 'hospice', 'palliative', 'terminal(?:ly)? ill\\w*', 'widow\\w*',
    '(?:my|our|her|his) late (?:husband|wife|partner|mum|mom|mother|dad|father|brother|sister|son|daughter|friend|gran\\w*|uncle|aunt)', 'last will', 'will and testament', 'dementia', "alzheimer'?s?", 'stroke', 'heart attack', 'seizures?', 'bleeding', 'blood in', 'surgery', 'hospital', 'scan results', 'divorc\\w*', 'custody', 'child support', 'break ?up with', 'break-?up', 'separat(?:ed|ion) from my', 'abus\\w*', 'violent', 'miscarriage', 'stillb\\w*', 'infertil\\w*', 'ivf', 'pregnan\\w*', 'abortion', 'lost (?:my job|the baby|our baby|my (?:mum|mom|dad|son|daughter|husband|wife|dog|cat))', 'got fired', 'been fired', 'laid off', 'redundan(?:t|cy)', 'evict\\w*', 'homeless\\w*', 'food bank', 'bankrupt\\w*', 'foreclos\\w*', "can'?t (?:pay|afford) (?:the |my )?(?:rent|mortgage|bills|food|heating)", 'debt collectors?', 'bailiffs?', '(?:std|sti)s?', 'hiv', 'come out to', 'coming out', 'estranged', 'lonel(?:y|iness)', "can'?t cope", 'put (?:my|the|our) (?:dog|cat|pet|horse|rabbit) (?:down|to sleep)', 'prison', 'asylum', 'deport\\w*'),
  re('funeral', 'entierro', 'murio', 'fallec\\w*', 'divorci\\w*', 'embaraz\\w*', 'aborto', 'duelo', 'me despidieron', 'depresi\\w*', 'ansiedad', 'cenizas', 'tumor', 'obseques', 'enterrement', 'deces', 'deuil', 'divorce\\w*', 'enceinte', 'fausse couche', 'avortement', 'licencie\\w*', 'depression', 'cendres', 'beerdigung', 'trauer\\w*', 'krebs', 'gestorben', 'verstorben\\w*', 'scheidung', 'schwanger\\w*', 'fehlgeburt', 'gekundigt worden', 'asche', 'funerale', 'lutto', 'cancro', 'tumore', 'mort[oa]', 'divorzio', 'incinta', 'licenziat\\w*', 'ceneri', 'begrafenis', 'uitvaart', 'kanker', 'overleden', 'rouw\\w*', 'scheiding', 'zwanger\\w*', 'miskraam', 'ontslagen', 'enterro', 'morreu', 'gravida'),
  /葬式|葬儀|癌|がん検|離婚|流産|うつ|葬礼|癌症|离婚|抑郁|장례|이혼|우울|похорон|развод|جنازة|طلاق|अंतिम संस्कार/i
];
const any = (list, t) => list.some(r => r.test(t));

export function triage(text) {
  const raw = String(text || ''), t = `${plain(raw)} | ${raw.normalize('NFC')}`; // both spellings, so accents never hide a word
  if (any(SELF_HARM, t)) return 'selfharm';
  if (any(ABUSE, t)) return 'abuse';
  if (any(VIOLENCE, t)) return 'violence';
  if (any(TENDER, plain(raw).replace(HARMLESS, ' ')) || TENDER[2].test(raw.normalize('NFC'))) return 'gentle';
  return 'show';
}
export const isStop = t => Object.hasOwn(STOP, t);

// Fixed words and one checked directory each. No AI writes any of this, and no phone number is ever guessed.
const HELPLINE = { label: 'Find a free helpline in your country', href: 'https://findahelpline.com' };
export const STOP = {
  selfharm: {
    title: 'The show stops here',
    pitch: "You matter more than any list. If you might act on this, please call your local emergency number now, or tell someone near you exactly what you just told me.",
    link: HELPLINE
  },
  abuse: {
    title: 'This matters more than a list',
    pitch: "Nobody should be hurt or frightened by someone in their life, and it is not your fault. If you are in danger now, call your local emergency number. If someone checks your phone or computer, use one they can't see, and close this page when you're done.",
    link: { label: 'Find people who can help, by country', href: 'https://findahelpline.com/topics/abuse-domestic-violence' }
  },
  violence: {
    title: "We don't sell that",
    pitch: "I won't help with hurting anyone. If you're afraid of what you might do, or of what somebody might do to you, talk to someone now. If anyone is in danger, call your local emergency number.",
    link: HELPLINE
  }
};
// A tender show is kind and practical. If a writer brings up a helpline or a short emergency number, its whole answer is thrown away: they are different in every country.
export const namesHelp = s => /(?<!\d)(?:911|999|112|111|113|110|119|988|000|116 ?\d{3})(?!\d)|\b(?:hot|help|life)-?lines?\b|samaritans|tel[eé]fono de la esperanza|sos amiti[eé]|telefonseelsorge|telefono amico/i.test(s);

// The host must never invent contact details. Anything that looks like one becomes a blank, unless the viewer typed it.
const DATE = /^(?:\d{4}[-./ ]\d{1,2}[-./ ]\d{1,2}|\d{1,2}[-./ ]\d{1,2}[-./ ]\d{2,4}|\d{4}\s*[-/]\s*\d{4}|97[89][\d -]+)(?:\s*-\s*(?:\d{4}[-./]\d{1,2}[-./]\d{1,2}))?\b/;
export function scrub(s, typed = '') {
  const told = String(typed).toLowerCase(), blank = b => m => told.includes(m.toLowerCase().trim()) ? m : b;
  return String(s ?? '')
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, blank('[email address]'))
    .replace(/https?:\/\/\S+|\bwww\.\S+|\b(?:[a-z0-9-]+\.)+(?:com|org|net|gov|edu|info|eu|uk)\b(?:\/\S*)?/gi, blank('[link]'))
    .replace(/(?<![\w[])\+?\(?\d[\d\s().-]{7,}\d(?!\w)/g, m => DATE.test(m.trim()) ? m : blank('[phone number]')(m))
    .replace(/(?<![\w[.-])\d{3}[-.]\d{4}(?![\w-])/g, blank('[phone number]'))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim();
}
