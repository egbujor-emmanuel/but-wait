// The words of ordinary life. With no AI to understand a sentence, she only jokes when every word in it is on this list.
const set = s => new Set(s.trim().split(/\s+/));
const EN = {
  verbs: set(`
    answer apply assemble back backup bake bath bathe book build buy call cancel change charge chase check clean clear collect compare cook
    debug declutter defrost deploy descale do download draft dust email empty file fill finish fix fold frame get hang hoover install invoice
    iron learn make mend message mop mow oil open order organise organize pack paint pay phone pick plan plant polish post practise practice
    prepare print put read record refactor register renew rename reorganise reorganize repair replace reply repot request return review ring
    rsvp run schedule scrub send set sew sharpen shovel sign sort start study stretch submit sweep swap switch text thank throw tidy translate
    unblock unpack unsubscribe update upgrade vacuum visit wash water weed wipe wrap write go move train watch take sell donate bin glue sand
    level bleed measure respond merge ship push scan shred descale grout regrout seal bleed varnish unload load tidy book rebook renew chase
    confirm finalise finalize outline summarise summarize analyse analyze brainstorm estimate rehearse prune rake pot repot
  `),
  things: set(`
    accountant alarm allotment apartment appointment appraisal attic audiobook bag bags balcony bank basement basil bath bathroom battery bed
    bedding bedroom bedsheets bike bill bills bin bins birthday blinds blog boiler book books bookshelf boots box boxes breakfast broadband
    budget bug bulb bulbs cable cables cake calendar car card cards carpet cat ceiling chair charger chimney christmas closet clothes cupboard
    cupboards coat code coffee computer contract cooker council cover curtains cv database deck decorations dentist deposit desk dinner dishes
    dishwasher docs documentation documents dog door doorbell drain drains drawer drawers dress driveway electricity email emails energy
    envelope essay expenses eyebrows faucet fence filter filters fine fireplace flat flight flights floor floors flowers form forms freezer
    fridge front furniture garage garden gas gate gift gifts glasses grass greenhouse groceries guitar gutter gutters gym hackathon hair haircut
    handle heating hedge herbs holiday home homework hoodie hotel house housework hinge hob inbox insurance internet invoice invoices iron issue
    jacket jeans job jumper kettle keyboard keys kitchen laces lamp landlord language laptop laundry lawn leaves lecture lesson letter library
    licence license light lights linen lock loft logo luggage lunch magazine mattress meal meals meeting membership menu message messages
    microwave milk mirror mortgage mot music neighbour newsletter notes notebook office oven parcel parcels parking passport password passwords
    payroll paper papers paperwork party path patio pc phone photo photos piano picture pictures plant plants playlist podcast portfolio post
    postcard poster presentation present presents printer project prescription puncture quote radiator radiators rack receipt receipts recipe
    recycling refund registration rent report reservation resume router rubbish rug saddle salad script sheets shed shelf shelves shirt shirts
    shoes shop shopping shower sink skirt slides sock socks sofa sourdough spam spanish french german spreadsheet stairs stamps storage
    subscription suit suitcase survey syllabus table tables tap taps tax taxes telly tests thesis tickets ticket tile tiles timesheet toaster
    toilet tools towels toy toys trainers trash trousers trip tv tyre tyres utility van vase video visa voicemail wall walls wallet wardrobe
    washing water website weeds wifi window windows wood work yoga appointments bathtub chimney dishcloth dryer washer machine sweater vet
    stapler stationery thank-you interview exam course module chapter page bug login server optician test eye hole nail screw screws battery
    batteries smoke alarm detector bread soup dough jam pull requests invitation invitations guest list lists gp doctor check-up checkup boot
    sales readme site links newsletter newsletters lenses company extension speech dissertation intro unit memory leak mot 5k auth stag
    leftovers turkey tree lightbulb rail sill hoover vacuum teeth nails budget savings pension account accounts plumber electrician builder
    tailor barber mechanic hairdresser room rooms netflix spotify amazon ebay ikea hr ironing package packages delivery pr prs repo branch queue
    migration service pipeline deck pitch roadmap backlog onboarding spec design architecture api endpoint schema changelog release app
    analytics dashboard crm okrs feedback performance expense reports timesheets grout flatpack screenshots gallery folder folders desktop
    downloads tabs calendar agenda minutes slides demo prototype wireframe logo invoice quote quotes estimate estimates tender grant application
    applications visa cover-letter linkedin profile bio headshot subscription subscriptions direct debit overdraft statement statements mortgage
    broker kitchenware cutlery freezer pantry spice rack patio bbq barbecue mower bikes helmet pump aquarium litter tray vaccination
    vaccinations collar passport photo photos costume uniform kit racket
  `),
  people: set(`
    mum mom mother dad father sister brother gran grandma grandad grandpa nan aunt uncle cousin friend boss teacher manager team colleague
    client customer supplier agent professor supervisor neighbour neighbor grandmother grandfather
  `),
  small: set(`
    a an the my our your this that these those to for from of in on at by with about into onto up down out off over under and or some more new
    old first next two three four five few all other whole big small little dirty clean broken dripping leaking squeaky loose spare winter
    summer spring autumn weekly monthly annual overdue late online back away today tomorrow week weekend month year it is it's are be need needs
    last night's upstairs downstairs outside inside before after monday tuesday wednesday thursday friday saturday sunday january february march
    april may june july august september october november december pm am o'clock please finally wobbly dull messy unread long quick proper free
    trial electric thank you thanks open flaky failing pending q1 q2 q3 q4 quarterly spare finished half front back hall 1 2 3 4 5 10 20 how
  `),
};
// "finish it", "take one last walk", "before dad comes home": the small words that turn a chore into something else.
const TURNS =
  /\b(?:last (?!week|month|year|night's)|before (?:mum|mom|mother|dad|father|\w+ (?:comes|gets|finds|wakes))|(?:finish|end|do|take) (?:it|this|that|it all)(?: (?:tonight|today|now))?$|get (?:out|away|off)|(?:go|move|get) (?:out|away|over|under|down)|take (?:all|it all)|gas (?:on|off)|start the car|for after$|and go$|(?:clear|sort|pack|sell|empty|donate)\b.*\b(?:mum|mom|mother|dad|father|brother|sister|gran\w*|nan|aunt|uncle|friend|cousin)|(?:open|turn on) the (?:gas|oven)|(?:sleep|bath|car|garage) (?:in|with) the)\b/;
const ABROAD = {
  es: {
    verbs: set(
      'llamar hacer limpiar comprar pagar escribir ordenar arreglar pedir estudiar lavar renovar enviar mandar contestar responder reservar cancelar regar',
    ),
    words: set(
      'a al el la los las un una mi mis de del en con para por y cita dentista medico banco casa cocina bano coche ropa platos compra factura facturas impuestos pasaporte correo correos carta garaje jardin plantas madre padre hermana hermano jefe amigo gimnasio luz agua ventanas nevera armario deberes tarea declaracion renta informe maleta mesa cama habitacion',
    ),
  },
  fr: {
    verbs: set(
      'laver faire appeler ranger payer ecrire reparer prendre repondre nettoyer acheter envoyer reserver annuler renouveler arroser trier',
    ),
    words: set(
      'a au aux le la les l un une des du de d mon ma mes en pour chez et rdv rendez-vous dentiste medecin banque maison cuisine salle bain bains voiture linge vaisselle courses facture factures impots passeport mail mails lettre garage jardin plantes mere pere soeur frere chef ami salle sport fenetres frigo armoire devoirs declaration rapport valise table lit chambre menage lessive',
    ),
  },
  de: {
    verbs: set(
      'anrufen machen putzen aufraumen bezahlen schreiben reparieren kaufen waschen schicken buchen kundigen verlangern giessen beantworten sortieren',
    ),
    words: set(
      'der die das den dem ein eine einen mein meine meinen meiner zum zur und fur im in an bei termin zahnarzt arzt bank wohnung kuche bad badezimmer auto wasche geschirr einkauf rechnung rechnungen steuererklarung steuer reisepass pass mail mails brief garage garten pflanzen mutter vater schwester bruder chef freund fenster kuhlschrank schrank hausaufgaben bericht koffer tisch bett zimmer keller',
    ),
  },
  it: {
    verbs: set(
      'chiamare fare pulire pagare scrivere sistemare prenotare lavare rispondere comprare mandare riparare rinnovare annaffiare disdire',
    ),
    words: set(
      'a al alla il lo la gli le i un una mio mia miei mie di del della in per e dentista medico banca casa cucina bagno macchina auto bucato piatti spesa bolletta bollette tasse passaporto mail lettera garage giardino piante madre mamma padre sorella fratello capo amico palestra finestre frigo armadio compiti dichiarazione redditi relazione valigia tavolo letto camera',
    ),
  },
  nl: {
    verbs: set(
      'bellen maken schoonmaken opruimen betalen schrijven kopen afwassen doen wassen sturen boeken opzeggen verlengen beantwoorden repareren',
    ),
    words: set(
      'de het een mijn van voor naar in aan en afspraak tandarts dokter bank huis keuken badkamer auto was afwas boodschappen rekening rekeningen belasting belastingaangifte paspoort mail mails brief garage tuin planten moeder vader zus broer baas vriend ramen koelkast kast huiswerk verslag koffer tafel bed kamer',
    ),
  },
};
const LEAD =
  /^(?:(?:please|finally|ok(?:ay)?|so|just)[, ]+)*(?:(?:i (?:really |still |just |finally )?(?:need|have|should|must|keep meaning)|i've got|i gotta|sell me|remember|don't forget)(?: to)? )?/;

// Excuses she can tease with no AI to read them: every word is one of these, and at least one says what the trouble is.
const EXCUSE = {
  why: set(`
    tired sleepy busy late early cold hot raining rain snowing snow weather boring dull long hard difficult expensive pricey dear much time
    monday tuesday wednesday thursday friday saturday sunday weekend tomorrow later week month dog cat hamster goldfish homework football match
    telly tv film game netflix hungry dinner lunch coffee tea phone battery wifi internet car keys lost forgot traffic bus train work meeting
    boss kids shoes hair socks horoscope mercury retrograde lazy christmas holiday new year full stairs
  `),
  small: set(`
    i i'm im i've ive a an the my our it it's its is are was am so too very really just quite got have has had haven't haven don't dont do does
    doesn't not no to of in on at for with and or but because can can't cant wait until till after before ate eats day days enough need needs
    right now today tonight still been that this there there's where start know idea what how all out up more some any bit little me you he she
    they we
  `),
};
/** @param {string} plain text without accents, lower case @returns {boolean} */
export function isExcuse(plain) {
  const words = plain
    .replace(/[.!?,;:"()/&+-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return (
    words.length > 0 &&
    words.length <= 12 &&
    words.some(w => EXCUSE.why.has(w) || w === 'start') &&
    words.every(w => EXCUSE.why.has(w) || EXCUSE.small.has(w)) &&
    !/\b(?:no more time|out of time|enough of|tired of|had enough|not enough to)\b/.test(plain)
  );
}

/** @param {string} plain text without accents, lower case @param {string} lang @returns {boolean} true only for a sentence made entirely of chore words */
export function isChore(plain, lang = 'en') {
  const t = plain
      .replace(LEAD, '')
      .replace(/[.!?,;:"()/&+-]+/g, ' ')
      .replace(/'s?\b/g, m => (m === "'s" ? '' : ' '))
      .replace(/\s+/g, ' ')
      .trim(),
    words = t.split(' ').filter(Boolean);
  if (!words.length || words.length > 14 || TURNS.test(t)) return false;
  if (lang !== 'en') {
    const v = ABROAD[lang];
    return Boolean(v) && words.some(w => v.verbs.has(w)) && words.every(w => v.verbs.has(w) || v.words.has(w));
  }
  const { verbs, things, people, small } = EN,
    thing = words.some(w => things.has(w)),
    known = words.every(w => verbs.has(w) || things.has(w) || people.has(w) || small.has(w));
  return (
    known &&
    (thing ||
      (/^(?:call|phone|ring|text|email|message|visit|thank|reply)$/.test(words[0]) && words.some(w => people.has(w))) ||
      /^(?:go for a run|go to bed|learn to \w+|read|run|unsubscribe)$/.test(t))
  );
}
