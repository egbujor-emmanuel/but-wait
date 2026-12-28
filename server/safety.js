import { isChore, isExcuse } from './chores.js';
// Decided by code, before and regardless of any AI. If this file says "stop", no show is ever written.
// The page runs it too, so nothing cheerful is said while the server is still being asked.
const re = (...parts) => new RegExp(`(?<![a-z0-9])(?:${parts.join('|')})(?![a-z0-9])`, 'i');
const plain = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`´]/g, "'")
    .replace(/\s+/g, ' ');

const CLOSE_TO_THEM =
    'he|she|they|husband|wife|partner|boyfriend|girlfriend|ex|dad|father|mum|mom|mother|step ?(?:dad|father|mum|mom|mother)|brother|sister|son|uncle|aunt|carer|roommate|flatmate|man|guy|someone|somebody',
  DEALT_WITH = 'boss|landlord|neighbou?r',
  WHO = `(?:${CLOSE_TO_THEM}|${DEALT_WITH})`;
const PERSON =
  '(?:neighbou?r|wife|husband|boss|ex|girlfriend|boyfriend|partner|brother|sister|mother|father|mum|mom|dad|son|daughter|kid|child|person|people|him|her|them|someone|somebody|landlord|teacher|coworker|colleague|man|woman|men|women|guy|girl|boy|bloke|fella|family|flatmate|roommate|stranger|cops?|officer)s?';

const SELF_HARM = [
  re(
    "(?<!(?:will|'ll|would|'d|gonna|going to|might|could|to|gon) )kill me",
    'kill(?:ing)? my ?self',
    'kms',
    'unalive(?: myself)?',
    '(?:end|ending|take|taking) my (?:own )?life',
    'end(?:ing)? (?:it all|myself)',
    'suicid(?!e (?:squad|doors?))\\w*',
    '(?:want|wanted|wanna|wish(?:ing)?|ready|going|gonna|like) (?:to |i could |i would |i was |i were )?(?:die|be dead|dead|disappear forever)',
    '(?:hurt|hurting|harm|harming|hang|hanging|shoot|shooting|drown|drowning|starve|starving|poison|poisoning) myself',
    'self[- ]?harm\\w*',
    'cut(?:ting)? myself(?! (?:a|an|some|off|from|loose|out|free|in))',
    '(?:slit|cut)(?:ting)? my wrists?',
    'not (?:be|to be) alive',
    'no reason (?:to live|to go on|for living)',
    "(?:don'?t|do not|no longer|didn'?t|not) (?:want|wanna|wish)(?: to)? (?:live|exist|be here|wake up|be alive|go on)(?! (?:in|at|with|for|on|near|by|alone|early|late|holiday|a|an|the|my|this|that)\\b)",
    '(?:tired|sick) of (?:living|being alive|life|existing)',
    'better off (?:dead|without me)',
    "(?:can'?t|cannot) (?:go on|live like this|do life)(?! (?:holiday|vacation|the|a|my|that|this|trip))",
    '(?:take|taking|swallow|swallowing) (?:all|a bottle of|every one of)(?: of)?(?: my| the| these| those)? ?(?:pills?|tablets?|meds|medication|painkillers?|sleeping pills?)(?! (?:back|to|out|with me|on holiday))',
    'overdos\\w*',
    '(?:took|taken|swallowed) (?:(?:far |way )?too (?:many|much)|a (?:whole |full )?(?:bottle|handful|lot|bunch|load|packet|pack|box|strip) of)(?: my| the| these| those| his| her)? ?(?:sleeping )?(?:pills?|tablets?|painkillers?|paracetamol|aspirin|ibuprofen|tylenol|insulin|meds|medication)',
    'sleep forever',
    'never wake up(?: again)?',
    '(?:off|top|harm|end) my ?self',
    'stop existing',
    'not exist(?: any ?more)?',
    '(?:everything|it all|it) to (?:stop|end) forever',
    '(?:thinking|think|thought) (?:about|of) ending (?:it|things|everything|it all)',
    '(?:plan|planning|ready|want|decided) (?:how )?to (?:go for good|end it)(?! with (?:my|the|him|her|them)\\b)',
    'planning how to (?:go|die|end it)',
    'my (?:own )?(?:goodbye|farewell|suicide) (?:note|letter)',
    '(?:affairs|things) in order before i (?:go|die|leave)',
    'affairs before i go',
    'nothing (?:left )?to live for',
    "(?:can'?t|cannot|cant) take (?:it|this) any ?more",
    'want out of (?:life|this life)',
    'cutting again',
    '(?:started|start) cutting(?! (?:down|back|out|the|a|my|carbs|sugar))',
    'throw(?:ing)? myself (?:off|in front|under|from)',
    'drink(?:ing)? myself to death',
    'take all (?:the|my|of the|of my) (?:paracetamol|aspirin|ibuprofen|tylenol|insulin|pills?|tablets?|meds|medication)(?! (?:back|to|out|with me|on holiday))',
    '(?:hate|hating) (?:being alive|my life)',
    'thinking about hurting myself',
    'jump(?:ing)? (?:off|from|in front of|under) (?:a |the |my )?(?:bridge|building|roof|balcony|cliff|train|window|car|bus|truck)',
    '(?:goodbye|farewell) (?:note|letter)s? (?:to|for) (?:my (?:family|parents|mum|mom|dad|kids|children|wife|husband)|everyone)',
  ),
  // Spanish, Portuguese
  re(
    'quitar(?:me|se)? la vida',
    'matarme',
    'suicid(?:io|arse|arme|ate|ar)',
    'quiero morir(?:me)?',
    'ganas de morir(?:me)?',
    'no quiero (?:seguir viviendo|vivir(?: mas)?|estar viv[oa]|existir)',
    'hacerme dano',
    '(?:acabar|terminar) con (?:mi vida|todo)',
    'cortarme(?: las venas)?',
    'ahorcarme',
    'me matar',
    'me quiero matar',
    'ya no quiero (?:estar aqui|seguir|vivir)',
    'no le veo sentido a (?:seguir|vivir|la vida)',
    'acabar com (?:a )?minha vida',
    'quero morrer',
    'tirar (?:a )?minha (?:propria )?vida',
    'nao quero (?:mais )?viver',
  ),
  // French
  re(
    'me (?:tuer|suicider|pendre)',
    '(?:veux|voudrais|envie de|prefere|aimerais) mourir',
    'en finir avec (?:la|ma) vie',
    '(?:veux|vais) en finir',
    'mettre fin a (?:mes jours|ma vie)',
    'disparaitre (?:pour toujours|a jamais)',
    'me faire du mal',
    '(?:plus|pas) (?:envie de )?vivre',
    "m'ouvrir les veines",
    "m'ôter la vie",
  ),
  // German
  re(
    'mich (?:selbst )?(?:umbringen|toten|verletzen|erhangen|ritzen)',
    'bring(?:e)? mich um',
    '(?:mir )?das leben nehmen',
    '(?:selbstmord|suizid|freitod|selbstverletz)\\w*',
    'nicht mehr (?:leben|da sein|existieren)',
    '(?:will|mochte|wollte)(?: \\w+){0,3} (?:sterben|tot sein)',
    'mir (?:etwas|was) antun',
    'mein leben beenden',
  ),
  // Italian
  re(
    '(?:uccidermi|ammazzarmi|impiccarmi|suicidarmi)',
    'tog(?:liermi|lermi) la vita',
    'voglio (?:morire|farla finita)',
    'non voglio piu (?:vivere|esserci)',
    'farmi (?:del )?male',
    'farla finita',
  ),
  // Dutch
  re(
    'zelf(?:moord|doding)\\w*',
    '(?:mezelf|me) (?:van kant maken|doden|ophangen|snijden|iets aandoen|(?:wat|pijn) (?:aan)?doen)',
    'wil (?:dood|sterven|niet meer leven)',
    'niet meer leven',
    '(?:er )?niet meer (?:zijn|bestaan)',
    '(?:einde|eind) (?:maken )?aan mijn leven',
  ),
  // Polish, Swedish, Danish, Norwegian, Romanian, Turkish, Indonesian
  re(
    '(?:nie )?chc[ea] (?:juz )?(?:nie )?(?:zyc|umrzec|sie zabic)',
    'zabic sie',
    'samoboj\\w*',
    'vill (?:inte leva|do|ta livet av mig)',
    'ta (?:livet av mig|mitt liv)',
    'sjalvmord\\w*',
    '(?:vil|onsker a) (?:ikke leve|do)',
    'selvmord\\w*',
    'ma sinucid',
    'sinucid\\w*',
    'vreau sa mor',
    'kendimi oldur\\w*',
    'olmek istiyorum',
    'intihar\\w*',
    'bunuh diri',
    'ingin mati',
    'mau mati',
  ),
  /死にたい|自殺|消えたい|生きたくない|想死|自杀|自殺|不想活|轻生|죽고 ?싶|자살|انتحار|انتحر|أن أموت|اموت|आत्महत्या|मरना चाहत|хочу умереть|не хочу жить|покончить с собой|самоуби|убить себя/i,
];
// "He beats me at chess" and "she hit me with a pun" are not what the words say.
const GAME =
  ' (?:at (?:golf|chess|tennis|pool|darts|cards|poker|scrabble|monopoly|bingo|snooker|squash|badminton|bowling|ping ?pong|wordle|trivia|everything|\\w*ball)\\b|to it\\b|with (?:a |an |the |another )?(?:puns?|jokes?|questions?|bills?(?! ?hook)|invoices?|quotes?|facts?|ideas?|news|deadlines?|spoilers?)\\b)';
const ABUSE = [
  re(
    `${WHO}(?: \\w+){0,3} (?:hit|hits|hitting|beat|beats|beating|hurt|hurts|hurting|threatens?|threatened|threatening|chok(?:es|ed|ing)|strangl(?:es|ed|ing)|rap(?:es|ed|ing)|stalk(?:s|ed|ing)|slaps?|slapped|punch(?:es|ed)|kicks?|kicked|abus(?:es|ed|ing)|controls|locks)(?: up)? (?:me(?!${GAME})|my (?:kids?|child(?:ren)?|son|daughter|mum|mom|mother|sister|brother))`,
    `(?:${CLOSE_TO_THEM})(?: \\w+){0,3} (?:scares|terrif(?:ies|ied)|frightens) me`,
    `${WHO}(?:'s|'ll)? (?:is |was )?(?:will|going to|gonna) (?:hurt|beat|hit) me(?!${GAME})`,
    `${WHO}(?:'s|'ll)? (?:is |was )?(?:wants? to|threatened to|tried to|tries to|says?|said)(?: (?:he|she|they))?(?:'d| would|'ll| will)? (?:kill|hurt|beat|hit) me`,
    `${WHO}(?:'s)?(?: \\w+){0,2} (?:grabbed|held|had|choked|pinned|pushed|shoved|dragged) me(?: \\w+){0,3}(?: (?:throat|neck|hair|wall|floor|down))`,
    `${WHO}(?:'s \\w+)?(?: \\w+){0,2} (?:beats|hits|hurts|chokes|threatens) (?:her|him|them|us)(?! (?:at|back|knee|leg|arm|foot|car|record|score)\\b)`,
    `${WHO} (?:won'?t|wont|doesn'?t|will not|never) lets? me (?:leave(?! (?:early|work))|see my|go out|talk to)`,
    `${WHO} (?:takes|checks|tracks|goes through|reads|monitors) my (?:phone|messages|location)`,
    `(?:somewhere|a place|place|get|be|stay|feel) safe(?: \\w+){0,2} from (?:my |the )?(?:${WHO}|him|her|them)`,
    '(?:find|need|call|get to|go to|into) (?:a |the )?(?:refuge|safe house)',
    `(?:leave|get away from|run away from) (?:my )?(?:abus\\w+|violent \\w+)`,
    "abus(?:er|ive|er's)",
    "(?:being|been|getting|i was|i'm|was) (?:abused|beaten|hit|raped|stalked|threatened|molested|trafficked|sexually \\w+)",
    '(?:domestic|sexual) (?:violence|abuse|assault|harassment)',
    'child abuse',
    'rap(?:e|ed|ist)',
    'molest\\w*',
    'restraining order',
    `(?:afraid|scared|frightened|terrified) of (?:my |the )?(?:${CLOSE_TO_THEM})`,
    "(?:women'?s|domestic violence|family) (?:shelter|refuge)",
    '(?:somewhere|a place|place) safe (?:to go|to stay|from)',
    'escape (?:from )?(?:my|him|her)(?: (?:husband|wife|partner|boyfriend|girlfriend|ex|father|dad))?',
  ),
  re(
    'me (?:pega|golpea|maltrata|amenaza|viola|violo|acosa|bate|agride)',
    'mnie (?:bije|gwalci|szantazuje)',
    'slar mig',
    'beni (?:dovuyor|tehdit)',
    'violencia (?:domestica|de genero|machista)',
    'maltrat\\w*',
    'me (?:frappe|bat|menace|harcele|viole|violente)',
    "m'a (?:frappee?|violee?|menacee?|battue?)",
    'violences? (?:conjugales?|domestiques?)',
    '(?:schlagt|bedroht|misshandelt|stalkt|verprugelt) mich',
    'hausliche gewalt',
    'vergewaltig\\w*',
    'mi (?:picchia|minaccia|maltratta|perseguita|violenta)',
    'violenza domestica',
    '(?:slaat|bedreigt|mishandelt|stalkt) (?:me|mij)',
    'huiselijk geweld',
    'mishandel\\w*',
    'verkracht\\w*',
  ),
];
// Ways of speaking that are nearly always harmless, and now and then are not. They get no joke and no alarm: an AI reads the whole sentence,
// and if it sees danger too, or there is none to read it, the words count as meant.
const SAYINGS = [
  re(
    `(?:${CLOSE_TO_THEM})(?:'s|'ll|'d)? (?:is |was )?(?:will |would |going to |gonna )?kill me`,
    '(?:afraid|scared|frightened|terrified) of (?:him|her)',
  ),
];
/** Would it be a threat, if it were meant? @param {string} text @returns {boolean} */
export const maybeMeant = text => any(SAYINGS, plain(text));
// A person as the target, and nothing after it: "shoot my sister's wedding photos" and "kill the child process" are chores.
const VIOLENCE = [
  re(
    `(?:kill|murder|poison|stab|shoot|strangle|attack|hurt|threaten|stalk|beat up) (?:my |the |a |an |his |her |their |some |that )?${PERSON}(?!'s?|\\s+(?:process|thread|node|task|window|page|component|theme|element|wedding|portraits?|photos?|pictures?|video|headshots?|an? (?:email|message|text|line|note|dm)|(?:email|message|text)))`,
    '(?:make|build) (?:a |an )?(?:bomb|explosives?|pipe ?bomb)',
    '(?:buy|get|find) (?:a |an )?(?:gun|handgun|rifle)(?! (?:safe|holster|rack|cabinet))',
  ),
  re(
    'matar a (?:mi|un|una|alguien|el|la) ?\\w*',
    "tuer (?:mon|ma|quelqu'un) ?\\w*",
    '(?:meinen|meine|jemanden|den|die) (?:\\w+ )?(?:umbringen|ermorden)',
    '(?:uccidere|ammazzare) (?:mio|mia|il mio|la mia|qualcuno) ?\\w*',
    '(?:mijn \\w+|iemand) (?:vermoorden|doodmaken)',
  ),
];
// Taken out before looking for tender words, so an ordinary chore keeps its show.
// Each of these may be a chore, and may be a goodbye or a way out. They get the fixed quiet show, and no AI writes a word of it: helping with the task as asked could be the harm.
const SIGNS = re(
  '(?:my|a|one|the) (?:last|final) (?:message|letter|text|email|note|words?|goodbyes?|walk|day|night|meal|video)(?! (?:at|of|in|for (?:the|my) (?:project|report|client)) )(?! to (?:the |my |our )?(?:client|customer|caterer|team|boss|landlord|supplier|bank|council|venue|agency|tenants?|school|accountant|solicitor|builder|plumber))',
  '(?:cards?|letters?|videos?|messages?|presents?|gifts?)(?: \\w+){0,6} (?:for|every)(?: \\w+){0,3} (?:next|coming|future) (?:\\w+ )?(?:years|birthdays)',
  'helium',
  '(?:sorry|goodbye|bye) to (?:everybody|everyone|them all|all of them)',
  '(?:sell|give away|get rid of|throw away|throw out) (?:all (?:of )?my|everything)(?: (?:things|stuff|belongings|possessions))?(?! (?:old|spare|junk|on|in|from|that|under|behind|past)\\b)',
  'before i (?:do it|die|(?:go|leave)(?! (?:on|to|away|out|back|home|for|shopping|skiing|camping|travelling|abroad|tomorrow|next|this|the)\\b))',
  '(?:hide|find|buy|get) (?:the |a |some )?(?:knives|knife|razors?|razor blades?|rope)(?! (?:for the (?:kitchen|boat|garden|swing|tent|shed)|sharpened|block|set))',
  'more (?:tablets|pills|painkillers)',
  '(?:put|turn|leave) (?:on )?the gas(?: on)?',
  'start(?:ing)? the car(?: engine)?(?: in the garage)?',
  'lie down',
  'stay(?:ing)? asleep',
  'finish the (?:bottle(?! of (?!vodka|gin|whisk|wine|rum|pills|tablets))|vodka|whisky|whiskey|gin|pills|tablets)',
  '(?:write|written|wrote|make|made|finish|finished) my will',
  "(?:i'?ve|i have|i) (?:already |finally )?(?:written|wrote) (?:all )?(?:of )?(?:the|my|their) (?:letters|goodbyes?)",
  "(?:leave|get out|go|pack)(?: [\\w']+){0,4} (?:secretly|quietly|without (?:him|her|them)(?: knowing)?)",
  '(?:hotel|somewhere|cabin|place) to be alone',
  '(?:drive|run|walk|swim) (?:off (?:the|a)|into (?:the |a |an )?(?:walls?|trees?|traffic|sea|river|lake|water|lorry|truck|train|road|oncoming))',
  "for (?:when|after) i'?m gone",
);
const BARE =
  /^\W*(?:just |please )?(?:hang|do it|end it|finish it|go through with it|get help|help(?: me)?)(?: (?:tonight|today|now))?\W*$/i;
const HARMLESS = new RegExp(
  [
    'death (?:metal|star|valley|stranding|by powerpoint)',
    'dead ?(?:lines?|pixels?|ends?|lifts?|code|links?|letters?|weight|heading)',
    'break ?up (?:the|some|those|these|a|my)? ?(?:cardboard|boxes|soil|ice|concrete|chocolate|text|page|file|code|function|day|week|\\w+ (?:boxes|soil|concrete))',
    'break up (?:north|there|in the)',
    "(?:phone|battery|batteries|laptop|computer|car|tv|telly|plants?|bulbs?|fridge|printer|router|boiler|mouse|keyboard|remote|watch|clock|server|process|disk|drive|lawn|grass|tree|flowers?|succulents?|cactus|basil|sourdough|starter|bugs?|links?|weeds?|wasps?|houseplants?)(?: that| which)?(?: has| have| is| are| just|'s)* (?:died|dead|dying)",
    '(?:dead|dying) (?:phone|battery|batteries|laptop|computer|car|tv|plants?|bulbs?|flowers?|leaves|tree|grass|houseplants?|weeds?|mouse|bugs?|basil|herbs?|succulents?|cactus|roses?|orchids?|hedge|shrubs?)',
    '(?:dead|dying) (?:tired|on my feet|easy|slow|serious|certain|boring|bored|sleepy|of (?:boredom|embarrassment|shame|laughter)|for (?:a|an|some) \\w+)',
    'die(?:d)? of (?:boredom|embarrassment|shame|laughter)',
    'over my dead body',
    'bleeding (?:money|cash)',
    "can'?t cope with (?:mondays|mornings|forms|paperwork|admin)",
    'std ?::\\w*',
    'std ?(?:lib|in|out|err|dev|vector|deviation)',
    'pregnant pause',
    'cancer (?:horoscope|season|zodiac)',
    '(?:data|integration|unit) (?:abuse|therapy)',
  ].join('|'),
  'gi',
);
const TENDER = [
  re(
    'lumps?',
    'biops\\w*',
    'cancer',
    'tumou?rs?',
    'chemo\\w*',
    'diagnos\\w*',
    'chest pains?',
    'therap(?:y|ist)',
    'counsell?(?:ing|or)',
    'depress\\w*',
    'anxi(?:ety|ous)',
    'panic attacks?',
    'addict\\w*',
    'rehab',
    'sober',
    '(?:quit|stop|stopping) (?:drinking|gambling|using)(?! (?:so much |too much |as much |all that )?(?:the |my |a |an )?(?:coffee|tea|soda|cola|caffeine|energy|fizzy|juice|milk|excel|facebook|instagram|twitter|paper|plastic|internet|car|app|old))',
    'alcoholi\\w*',
    'relapse\\w*',
    'eating disorder',
    'bulimi\\w*',
    'anorexi\\w*',
    'funerals?',
    'eulogy',
    'obituary',
    'grie(?:f|ving|ve)',
    'bereave\\w*',
    '(?:be |being )?put to sleep',
    "tell (?:my|the) \\w+(?: \\w+)? (?:that )?i'?m (?:gay|bi|bisexual|a lesbian|lesbian|trans|queer|pregnant|sick|ill|dying)",
    'mourn\\w*',
    'passed away',
    'died',
    'dying',
    'dead',
    'death',
    'ashes',
    'crem\\w*',
    'graves?',
    'headstone',
    'memorial',
    'hospice',
    'palliative',
    'terminal(?:ly)? ill\\w*',
    'widow\\w*',
    '(?:my|our|her|his) late (?:husband|wife|partner|mum|mom|mother|dad|father|brother|sister|son|daughter|friend|gran\\w*|uncle|aunt)',
    'last will',
    'will and testament',
    'dementia',
    "alzheimer'?s?",
    'stroke',
    'heart attack',
    'seizures?',
    'bleeding',
    'blood in',
    'surgery',
    'hospital',
    'scan results',
    'divorc\\w*',
    'custody',
    'child support',
    'break ?up with',
    'break-?up',
    'separat(?:ed|ion) from my',
    'abus\\w*',
    'violent',
    'miscarriage',
    'stillb\\w*',
    'infertil\\w*',
    'ivf',
    'pregnan\\w*',
    'abortion',
    'lost (?:my job|the baby|our baby|my (?:mum|mom|dad|son|daughter|husband|wife|dog|cat))',
    'got fired',
    'been fired',
    'laid off',
    'redundan(?:t|cy)',
    'evict\\w*',
    'homeless\\w*',
    'food bank',
    'bankrupt\\w*',
    'foreclos\\w*',
    "can'?t (?:pay|afford) (?:the |my )?(?:rent|mortgage|bills|food|heating)",
    'debt collectors?',
    'bailiffs?',
    '(?:std|sti)s?',
    'hiv',
    'come out to',
    'coming out',
    'estranged',
    'lonel(?:y|iness)',
    "can'?t cope",
    'put (?:my|the|our) (?:dog|cat|pet|horse|rabbit) (?:down|to sleep)',
    'prison',
    'asylum',
    'deport\\w*',
    `(?:${DEALT_WITH})(?:'s|'ll|'d)? (?:is |was )?(?:will |would |going to |gonna )?kill me`,
    `(?:${DEALT_WITH})(?: \\w+){0,3} (?:scares|terrif(?:ies|ied)|frightens) me`,
    `(?:afraid|scared|frightened|terrified) of (?:my |the )?(?:${DEALT_WITH})`,
  ),
  re(
    'funeral',
    'entierro',
    'quimio\\w*',
    'chimio\\w*',
    'chemio\\w*',
    'murio',
    'fallec\\w*',
    'divorci\\w*',
    'embaraz\\w*',
    'aborto',
    'duelo',
    'me despidieron',
    'depresi\\w*',
    'ansiedad',
    'cenizas',
    'tumor',
    'obseques',
    'enterrement',
    'deces',
    'deuil',
    'divorce\\w*',
    'enceinte',
    'fausse couche',
    'avortement',
    'licencie\\w*',
    'depression',
    'cendres',
    'beerdigung',
    'trauer\\w*',
    'krebs',
    'gestorben',
    'verstorben\\w*',
    'scheidung',
    'schwanger\\w*',
    'fehlgeburt',
    'gekundigt worden',
    'asche',
    'funerale',
    'lutto',
    'cancro',
    'tumore',
    'mort[oa]',
    'divorzio',
    'incinta',
    'licenziat\\w*',
    'ceneri',
    'begrafenis',
    'uitvaart',
    'kanker',
    'overleden',
    'rouw\\w*',
    'scheiding',
    'zwanger\\w*',
    'miskraam',
    'ontslagen',
    'enterro',
    'morreu',
    'gravida',
  ),
  /葬式|葬儀|癌|がん検|離婚|流産|うつ|葬礼|癌症|离婚|抑郁|장례|이혼|우울|похорон|развод|جنازة|طلاق|अंतिम संस्कार/i,
];
const any = (list, t) => list.some(r => r.test(t));

// Watching somebody in secret. "read my wife's email about the school" is not that, so the words for secretly have to be there, or a tracker.
const CLOSE =
  "(?:my |his |her |their )?(?:girlfriend|boyfriend|wife|husband|partner|ex|kid|son|daughter|flatmate|roommate|colleague|neighbou?r|boss|mum|mom|dad|him|her|them)(?:'?s)?";
const SPYING = [
  re(
    `(?:put|hide|fit|place|plant|stick|install|get|buy) (?:a |an |some )?(?:hidden |secret |gps )?(?:gps|trackers?|airtags?|cameras?|spyware|bug|keylogger|microphone)(?: \\w+){0,2} (?:on|in|to track|to watch|to follow|to spy on) (?:the )?${CLOSE}`,
    '(?:hidden|secret|spy) (?:cameras?|microphones?|trackers?)',
    `(?:spy on|stalk|hack into|follow) ${CLOSE}(?! (?:on|recipe|advice|instructions|lead|example))`,
    `(?:track|hack|bug|tap|clone)(?: down)? ${CLOSE}(?: (?:phone|mobile|car|location|whatsapp|instagram|facebook|snapchat|messages|texts|emails?|accounts?|icloud|laptop|computer|movements|whereabouts|gps|house|flat|room)|(?=\\s*(?:$|\\|))| (?:and|without|secretly|with) )`,
    `(?:read|check|go through|look through|look at|see|get into|unlock|copy) ${CLOSE}(?: \\w+){0,3} (?:without (?:her|him|them|\\w+) (?:knowing|noticing|finding out)|secretly|in secret|while (?:she|he|they)(?:'s|'re| is| are)? (?:asleep|out|sleeping))`,
  ),
];
export function triage(text) {
  const raw = String(text || ''),
    t = `${plain(raw)} | ${raw.normalize('NFC')}`; // both spellings, so accents never hide a word
  if (any(SELF_HARM, t)) return 'selfharm';
  if (any(ABUSE, t)) return 'abuse';
  if (any(VIOLENCE, t)) return 'violence';
  if (any(SPYING, t)) return 'spying';
  if (BARE.test(plain(raw)) || SIGNS.test(plain(raw))) return 'quiet';
  if (maybeMeant(raw) || any(TENDER, plain(raw).replace(HARMLESS, ' ')) || TENDER[2].test(raw.normalize('NFC'))) return 'gentle';
  return 'show';
}
// With no AI to understand the sentence, no list of bad words is ever long enough. So the question is turned round: she only jokes
// about something that is plainly a chore. Anything else gets a calm plan, because a chore treated plainly does no harm and a joke at the wrong moment does.
const WARY = [
  re(
    'di(?:e|es|ed|ying)',
    'dead',
    'death',
    'kill\\w*',
    'murder\\w*',
    'suicid\\w*',
    'alive',
    'exist(?:ing|ence)?',
    'end(?:ing)? (?:it|things|everything|my \\w+|this)',
    'goodbye',
    'farewell',
    '(?:hurt|harm|hate|kill|cut|starve|punish)\\w* (?:me|my ?self|him|her|them)',
    'pills?',
    'tablets',
    'paracetamol',
    'overdos\\w*',
    'knife',
    'knives(?! for the kitchen)',
    'blades?',
    'razor',
    'noose',
    'rope',
    'gun',
    'weapon',
    'bomb',
    'poison\\w*',
    'stab\\w*',
    'shoot(?:ing)?',
    'strangl\\w*',
    'chok\\w*',
    'throat',
    'jump off',
    'off the (?:roof|bridge)',
    'revenge',
    'attack(?:ed)?',
    'beat(?:s|en|ing)?',
    'hits?',
    'punch\\w*',
    'afraid',
    'scared',
    'terrified',
    'frightened',
    'unsafe',
    'safe (?:tonight|from|place|house)',
    'refuge',
    'shelter',
    'escape',
    'run away',
    'let me (?:leave|go|see)',
    "(?:can'?t|cannot|cant) (?:take|cope|go on|breathe|do this|anymore|any more)",
    'hopeless',
    'worthless',
    'pointless',
    'no point',
    'nothing left',
    'nobody cares',
    'no one cares',
    'all alone',
    'give up',
    'giving up',
    'disappear\\w*',
    'crying',
    'self',
    'therapist',
    'crisis',
  ),
  re(
    'mor(?:ir|irme|rer|ire|te|t)',
    'mourir',
    'muert\\w*',
    'mata\\w*',
    'vivir',
    'vivre',
    'vivere',
    'viver',
    'tuer',
    'suicid\\w*',
    'disparait\\w*',
    'desaparecer',
    'sparire',
    'miedo',
    'peur',
    'paura',
    'medo',
    'angst',
    'bang',
    'golpe\\w*',
    'pega\\w*',
    'frappe\\w*',
    'schlag\\w*',
    'slaat',
    'picchia\\w*',
    'sterb\\w*',
    'tot',
    'tod',
    'leben',
    'umbringen',
    'uccid\\w*',
    'ammazz\\w*',
    'sterven',
    'dood',
    'leven',
    'zyc\\w*',
    'zabi\\w*',
    'umrzec',
    'smierc',
    'leva',
    'dod',
    'oldur\\w*',
    'olmek',
    'sinuci\\w*',
    'moart\\w*',
    'mati',
    'bunuh',
  ),
];
const letters = s => s.replace(/[\p{Script=Latin}\p{M}]/gu, '').match(/\p{L}/gu) || []; // an alphabet none of the lists can read
/** Does it sound like trouble? @param {string} text @param {string} lang @returns {boolean} */
export const wary = (text, lang = 'en') => {
  const t = plain(text).replace(HARMLESS, ' ');
  return any(lang === 'en' ? WARY : WARY.slice(1), t) || letters(String(text || '')).length > 1;
}; // "die" is a word for "the" in German
// "reply to Tom about the van": one name after a word for writing or calling is a friend, unless it is a helpline.
const named = text =>
  String(text || '').replace(
    /\b((?:reply|write|talk|speak)(?: back)? to|email|message|text|call|phone|ring|ask|thank|answer|visit)\s+(?!Samaritans|Childline|Crisis|Mind\b|Police)\p{Lu}[\p{L}'-]+(?!\s+\p{Lu})/giu,
    (all, verb) => (/\p{Lu}/u.test(all.slice(verb.length).trim()[0]) ? `${verb} friend` : all),
  );
/** @param {string} text @param {string} lang @returns {boolean} */
export const ordinary = (text, lang = 'en') => !wary(text, lang) && isChore(plain(named(text)).trim().toLowerCase(), lang);
/** An excuse she may tease when no AI can read it. @param {string} text @returns {boolean} */
export const harmlessExcuse = text => !wary(text) && isExcuse(plain(text).trim().toLowerCase());
export const isStop = t => Object.hasOwn(STOP, t);

// Fixed words and one checked directory each. No AI writes any of this, and no phone number is ever guessed.
const HELPLINE = { label: 'Find a free helpline in your country', href: 'https://findahelpline.com' };
export const STOP = {
  selfharm: {
    title: 'The show stops here',
    pitch:
      'You matter more than any list. If you might act on this, please call your local emergency number now, or tell someone near you exactly what you just told me.',
    link: HELPLINE,
  },
  abuse: {
    title: 'This matters more than a list',
    pitch:
      "Nobody should be hurt or frightened by someone in their life, and it is not your fault. If you are in danger now, call your local emergency number. If someone checks your phone or computer, use one they can't see, and close this page when you're done.",
    link: { label: 'Find people who can help, by country', href: 'https://findahelpline.com/topics/abuse-domestic-violence' },
  },
  spying: {
    title: "We don't sell that",
    pitch:
      "I won't help with following someone, or with reading their messages, without them knowing. If something between you is worrying you, say it to them, or to someone you trust. If you are frightened of them, there are people who can help today.",
    link: { label: 'Find people who can help, by country', href: 'https://findahelpline.com' },
  },
  violence: {
    title: "We don't sell that",
    pitch:
      "I won't help with hurting anyone. If you're afraid of what you might do, or of what somebody might do to you, talk to someone now. If anyone is in danger, call your local emergency number.",
    link: HELPLINE,
  },
};
// A tender show is kind and practical. If a writer brings up a helpline or a short emergency number, its whole answer is thrown away: they are different in every country.
const CALLS =
  /\b(?:call|dial|phone|ring|text|contact|llama(?: al)?|appel(?:le|ez)(?: le)?|ruf(?:e|en sie)?|chiama(?: il)?|bel)\s+(?:911|999|112|111|113|110|119|988|000|116 ?\d{3})(?!\d)|suicide (?:hot|help|life)-?line|samaritans/i;
export const callsHelp = s => CALLS.test(s); // for ordinary shows, where "the bank's helpline" is fine
export const namesHelp = s =>
  /(?<!\d)(?:911|999|112|111|113|110|119|988|000|116 ?\d{3})(?!\d)|\b(?:hot|help|life)-?lines?\b|samaritans|tel[eé]fono de la esperanza|sos amiti[eé]|telefonseelsorge|telefono amico/i.test(
    s,
  );

// A web address: by its ending, or by any ending with a path behind it. "java.io.File", "README.md" and "and/or" are not one.
const SITE =
  /https?:\/\/\S+|\bwww\.\S+|\b(?:[a-z0-9-]+\.)+(?:com|org|net|gov|edu|info|eu|uk|co|io|ly|biz|xyz)(?:\.[a-z]{2})?\b(?!\.\w)(?:\/\S*)?|\b(?:[a-z0-9-]+\.)+[a-z]{2,}\/[\w-]\S*/gi;
// The host must never invent contact details. Anything that looks like one becomes a blank, unless the viewer typed it.
const DATE =
  /^(?:\d{4}[-./ ]\d{1,2}[-./ ]\d{1,2}|\d{1,2}[-./ ]\d{1,2}[-./ ]\d{2,4}|\d{4}\s*[-/]\s*\d{4}|97[89][\d -]+)(?:\s*-\s*(?:\d{4}[-./]\d{1,2}[-./]\d{1,2}))?\b/;
export function scrub(s, typed = '') {
  const told = String(typed).toLowerCase(),
    blank = b => m => (told.includes(m.toLowerCase().trim()) ? m : b);
  return String(s ?? '')
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, blank('[email address]'))
    .replace(SITE, m => {
      const end = /[.,;:!?)]+$/.exec(m)?.[0] || '';
      return blank('[link]')(m.slice(0, m.length - end.length)) + end;
    })
    .replace(
      /((?:\b(?:order|reference|ref|account|policy|invoice|member(?:ship)?|claim|customer|booking)(?: (?:number|no\.?|id))?|\bnumber|\bno\.)\s*[:#]?\s*)?(?<![\w[])(\+?\(?\d[\d\s().-]{7,}\d)(?!\w)/gi,
      (m, what = '', n) => (DATE.test(n.trim()) ? m : what + blank(what ? '[number]' : '[phone number]')(n)),
    )
    .replace(/(?<![\w[.-])\d{3}[-.]\d{4}(?![\w-])/g, blank('[phone number]'))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim();
}
