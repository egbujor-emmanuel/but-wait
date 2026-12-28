import { LINES } from './lines.js';
// The house reel: complete shows that need no AI at all. Used whenever the AI is slow, down or out of quota.
const R = [
  {
    id: 'parking',
    retail: 'a little yellow envelope',
    re: /\bparking (?:fines?|tickets?|charges?|notices?)\b|\bpenalty charge\b/i,
    prop: 'form',
    minutes: 15,
    pitch:
      "It arrived in its own little envelope, which is more than most of your post can say. Fifteen minutes, one letter, and it's somebody else's turn to have it on their desk.",
    but: "I've already written the letter, and it is a good deal politer than you feel.",
    said: 'I posted it. Then I walked past the car park, on purpose, quite slowly.',
    gift: [
      'Your letter about the parking fine',
      'To [who sent it],\n\nNotice number: [number on the notice]\nVehicle: [your number plate]\n\nI am writing to challenge this fine. On [date] I [what happened].\n\nI have enclosed [the photo, receipt or ticket that shows it].\n\nPlease cancel the charge. If you decide not to, please tell me why in writing, tell me how to appeal, and hold the amount where it is until I have had your answer.\n\n[your name]',
    ],
    first: 'Take a photo of the notice, front and back.',
  },
  {
    id: 'medical',
    retail: 'rehearsals in the shower',
    re: /\b(dentist|doctor|gp|optician|check-?up|vaccin\w*|blood test|appointment)\b/i,
    prop: 'phone',
    minutes: 9,
    pitch:
      "It's the call you have rehearsed in the shower for weeks, and it lasts about four minutes. Most of it is hold music. You get a date in your calendar and your evenings back.",
    but: "I've written the whole call out, so you can read it off the screen like a professional.",
    said: 'They just asked my name and gave me a Tuesday. That was it.',
    gift: [
      'Your call, word for word',
      "Hi, my name is [your name] and I'd like to book an appointment for [reason].\nI'm a [new / existing] patient and my date of birth is [date of birth].\nI can do [two days and times that suit you].\nIf nothing is free then, what's your next opening?\nCould you also put me on the cancellation list?\n\nBefore you hang up, ask:\n- What should I bring?\n- What will it cost?\n- How do I change it if I need to?",
    ],
    first: 'Find their number and put it on your screen. Do not call yet.',
  },
  {
    id: 'call',
    retail: 'a jolt at every ringtone',
    re: /\b(call|phone|ring)\b/i,
    prop: 'phone',
    minutes: 9,
    pitch:
      "It's one phone call. You have already spent longer avoiding it than it will take to make. Look at that finish, and it comes with the lovely sound of hanging up.",
    but: 'the opening line is already written. The opening line is the only hard part.',
    said: 'I said the first sentence and then we were just two people talking.',
    gift: [
      'Your opening line, and a way out',
      "Hi, it's [your name]. Have you got two minutes?\nI'm calling about [the one thing].\nWhat I need is [the one answer you want].\n\nIf it goes to voicemail:\nHi, it's [your name] about [the one thing]. Please call me back on [your number]. I'm free [time].\n\nIf you want to end it:\nThat's everything I needed. Thank you, I'll let you go.",
    ],
    first: 'Write the one answer you want from this call on any bit of paper.',
  },
  {
    id: 'cancel',
    retail: 'rent on a thing you never use',
    re: /\b(cancel\w*|unsubscribe|membership|subscription|refund|return)\b/i,
    prop: 'card',
    minutes: 12,
    pitch:
      'Every month it quietly takes a little money and gives you a little guilt. Tonight you can own the end of it. This one pays for itself, ladies and gentlemen.',
    but: 'the cancellation message is written, polite, and impossible to misunderstand.',
    said: 'I got the confirmation and walked around the kitchen like I owned the place.',
    gift: [
      'Cancellation message, ready to send',
      'Subject: Please cancel: [your name], [account or membership number]\n\nHello,\n\nPlease cancel my [membership / subscription / order] from [date].\nPlease confirm in writing that it is cancelled and that no more payments will be taken.\nIf there is a notice period, tell me the exact last payment date and amount.\n\nThank you,\n[your name]',
    ],
    first: "Search your inbox for the company's name and open the oldest email.",
  },
  {
    id: 'code',
    retail: 'rent on a browser tab',
    re: /\b(code|bug|tests?|deploy|refactor|pull request|\bpr\b|readme|docs|website|server|script|hackathon|github|issue)\b/i,
    prop: 'laptop',
    minutes: 24,
    pitch:
      'It has been open in a tab since the tab was young. It is not as big as it looks; nobody has measured it. One small working piece tonight, and the rest stops looming.',
    but: "I've cut it into pieces small enough to finish.",
    said: 'I did the first ten minutes and forgot I was avoiding it.',
    gift: [
      'A plan that fits in one sitting',
      "1. Write what 'done' looks like in one sentence: [done means ...]\n2. List what you already know, and the one thing you don't: [unknown]\n3. Make the smallest version that runs, even if it is ugly.\n4. Check it with one real example: [example]\n5. Save it and write down the next step for tomorrow you: [next step]\n\nStop after 25 minutes. Stopping is allowed. Starting was the job.",
    ],
    first: "Open the project and write 'done means' followed by one sentence.",
  },
  {
    id: 'clean',
    retail: 'the price of not looking at it',
    re: /\b(clean|tidy|laundry|wash|dishes|fridge|garage|kitchen|bathroom|vacuum|hoover|declutter|sort|wardrobe|desk|iron|bins?|socks?|🧦|plants?)\b/i,
    prop: 'sponge',
    minutes: 21,
    pitch:
      'Feel the weight of it. Now imagine it gone. You are not buying a perfect home tonight, you are buying one clear surface and the smug walk past it.',
    but: 'I have drawn up the exact order, so you never stand in the middle holding one spoon.',
    said: 'I set a timer for twenty minutes. I was finished in fourteen and mildly unbearable about it.',
    gift: [
      'The twenty-minute order',
      "0 to 2 min: bin bag in hand, take out anything that is obviously rubbish\n2 to 6 min: anything that lives in another room goes in one pile by the door\n6 to 14 min: do one area only: [the bit you look at most]\n14 to 18 min: wipe it, top to bottom\n18 to 20 min: carry the pile out, and stop\n\nRule: when the timer ends, you are done, even if it isn't.",
    ],
    first: 'Pick up one thing that is rubbish and put it in the bin.',
  },
  {
    id: 'paper',
    retail: 'a small jolt at every envelope',
    re: /\b(tax(es)?|form|passport|visa|licen[cs]e|insurance|invoice|expenses?|receipts?|bank|bills?|council|application|apply|renew|paperwork|contract|lease|payroll|flights?|tickets?|mortgage)\b/i,
    prop: 'form',
    minutes: 30,
    pitch:
      'Paperwork! It has never once bitten anybody. It wants your name, a date and something from a drawer, and in return it will never cross your mind at three in the morning again.',
    but: 'the hunt through the drawers is already planned for you.',
    said: 'It asked me for my address four times. I knew it every time.',
    gift: [
      'Everything to gather before you start',
      'Put these in one pile first:\n[ ] Photo ID\n[ ] The reference or account number: [number]\n[ ] The last letter or email they sent you\n[ ] A payment card\n[ ] Any dates they will ask for: [dates]\n\nThen, in this order:\n1. Find the official site or the original letter. Check the current rules and fee there.\n2. Fill in only what you know. Leave gaps.\n3. Make a list of the gaps: [gaps]\n4. Fill the gaps, read it once, send it.\n5. Save the confirmation where you will find it.',
    ],
    first: 'Get one document out of its drawer and put it on the table.',
  },
  {
    id: 'message',
    retail: 'a flinch at your own inbox',
    re: /\b(e-?mails?|text|message|reply|write back|respond|letter|thank[- ]?you|dm|answer|apologi[sz]e|invite|notes?)\b/i,
    prop: 'letter',
    minutes: 6,
    pitch:
      'You have written this message forty times, all of them in your head. Tonight we take one of those and let it out. Six minutes, and no more flinching at your own inbox.',
    but: "it's already drafted. You just fill in the gaps and press send.",
    said: 'They replied with a thumbs up. I had been dreading a thumbs up.',
    gift: [
      'Your message, drafted',
      'Hi [name],\n\nSorry this took me a while.\n[The one thing you need to say, in one sentence.]\nCould you let me know by [day, or cut this line]?\n\nThanks,\n[your name]\n\nShorter still:\nHi [name], yes / no / not this week. More soon. [your name]',
    ],
    first: 'Open the message and type only their name.',
  },
  {
    id: 'fix',
    retail: 'a wince every time you pass it',
    re: /\b(fix|repair|replace|battery|taps?|light ?bulbs?|shel(f|ves)|leak\w*|install|assemble|mend|hang|picture|(change|changing) (the|a|my) (bulb|light|lock|tyre|tire|filter|battery|washer))\b/i,
    prop: 'wrench',
    minutes: 24,
    pitch:
      "It has been broken for so long it's practically furniture. It drips, it wobbles, it looks at you. Under half an hour and you become a person who fixes things.",
    but: "I've written the checklist that stops you making three trips to the shop.",
    said: 'I turned it on and off nine times just to admire it.',
    gift: [
      'One trip to the shop, not three',
      'Before you touch anything:\n[ ] Take a photo of it as it is now\n[ ] Turn off the water or power to it if there is any\n[ ] Read the size, type or model number off it: [model]\n[ ] Measure it: [size]\n\nTake the photo and the numbers with you to the shop.\n\nWhile you work:\n[ ] Lay the parts out in the order they came off\n[ ] Photo at each step\n[ ] Test it before you tidy up\n\nIf it involves mains wiring or gas, book a professional instead.',
    ],
    first: 'Take one photo of the thing that is broken.',
  },
  {
    id: 'move',
    retail: 'rent on two very clean trainers',
    re: /\b(gym|(go for|go on|for|morning|evening|first|5k) (a )?(run|jog)|running|jog\w*|exercise|workout|work out|walk|yoga|stretch\w*|swim\w*|cycling|fitness)\b/i,
    prop: 'shoe',
    minutes: 15,
    pitch:
      'No membership, no headband, no personality change. Fifteen minutes of moving, sold as seen. It comes with a shower that feels thoroughly deserved.',
    but: 'the plan is written, and it is almost insultingly gentle.',
    said: 'I went out for five minutes to prove it was a bad idea. I was out for twenty.',
    gift: [
      'The gentle fifteen',
      '0 to 5 min: walk, no faster than you like\n5 to 12 min: one minute a bit quicker, one minute easy, and repeat\n12 to 15 min: walk home slowly\n\nTonight, put these by the door:\n[ ] Shoes\n[ ] Keys\n[ ] Something with sleeves\n\nBad day version: put the shoes on, stand outside for one minute, come back in. It counts.',
    ],
    first: 'Put your shoes by the door.',
  },
  {
    id: 'learn',
    retail: 'full price for a coaster',
    re: /\b(learn\w*|study\w*|practi[cs]e|read|course|(a|the|that|this|my) book|revise|revision|spanish|french|guitar|piano|language)\b/i,
    prop: 'book',
    minutes: 12,
    pitch:
      'You bought the book, you told people about it, and it has made a wonderful coaster. A few minutes tonight and you are officially someone who is learning it.',
    but: "here's your first ten minutes, planned to the second so you can't spend them choosing a notebook.",
    said: 'I did ten minutes and then told absolutely everyone.',
    gift: [
      'Your first ten minutes',
      'Minute 0 to 1: put the phone in another room\nMinute 1 to 7: do one small section only: [section or page]\nMinute 7 to 9: close it and write down three things you remember:\n1. [ ]\n2. [ ]\n3. [ ]\nMinute 9 to 10: write where to start next time: [next]\n\nSame time tomorrow: [time]',
    ],
    first: 'Put the book, app or instrument where you will be sitting tonight.',
  },
  {
    id: 'rest',
    retail: 'a yawn every nine minutes',
    re: /\b(sleep|(get some|a|to) rest|(go to|to|in) bed|nap|relax|(a|my) (break|holiday|day off)|nothing)\b/i,
    prop: 'pillow',
    minutes: 12,
    pitch:
      'The only item on this channel you can enjoy lying down. No assembly, no batteries, and it has a five-star rating from every cat who ever lived.',
    but: 'I have written your excuse in advance, in case anybody asks where you are.',
    said: 'I did nothing at all and somehow everything was still there afterwards.',
    gift: [
      'Permission slip',
      "Out of office:\nI'm away from [time] to [time] and won't be checking messages. If it's urgent, please contact [name]. Otherwise I'll reply on [day].\n\nWind-down:\n[ ] Phone on charge in another room\n[ ] Water by the bed\n[ ] Write tomorrow's one job here: [job]\n[ ] Lights low",
    ],
    first: 'Put your phone on charge somewhere you cannot reach it.',
  },
];
const GENERIC = {
  id: 'any',
  retail: 'thoughts at two in the morning',
  prop: 'box',
  minutes: 15,
  pitch:
    "It has been on your list so long it knows the other items by name. Nobody is asking you to finish it tonight. You're buying the first fifteen minutes, and those are the only ones that ever hurt.",
  but: "I've already broken it open for you, so you start on step two.",
  said: 'It took less time than the feeling about it did.',
  gift: [
    'The first fifteen minutes',
    "What 'done' looks like, in one sentence: [done means ...]\nThe very first thing my hands do: [open / find / write / pick up]\nWhat I need next to me: [things]\nWho could answer my one question: [name]\n\nPlan:\n0 to 2 min: gather the things\n2 to 12 min: do only the first bit\n12 to 15 min: write down where you stopped, so next time is easy: [next step]",
  ],
  first: 'Say out loud what the very first movement is, then make it.',
};
const GENTLE = {
  id: 'gentle',
  prop: 'letter',
  minutes: 12,
  pitch:
    "The lights are down for this one, and there's no sales pitch. This is a heavy thing to carry, and it makes sense that you've put it off. You only need one small piece of it today.",
  but: '',
  said: '',
  gift: [
    'Some words, if they help',
    "To someone you trust:\nI've got something hard to deal with and I keep putting it off. You don't need to fix it. Could you sit with me, or stay on the phone, while I do the first bit?\n\nTo the person or place that can help:\nHello, my name is [your name]. I need some help with [what it is, in as few words as you like]. What is the first step, and how soon could I be seen?\n\nIf you feel unsafe right now, call your local emergency number.",
  ],
  first: 'Choose one person who could be with you for this, and send them just the word hello.',
};
// Played when no AI is there and the sentence isn't plainly a chore: no jokes, and it fits a drawer as well as a bad day.
const PLAIN = {
  id: 'plain',
  prop: 'letter',
  minutes: 12,
  pitch:
    "I'll keep this one simple, with no sales talk. Here is a small way in, for whatever this is. And if it's more than a job on a list, you don't have to carry it by yourself.",
  but: '',
  said: '',
  gift: [
    'A small way in',
    "The part I can do today: [one small part]\nWhat I need within reach: [things]\nWho could help, or keep me company: [name]\nWhen I will stop: [a time]\n\nA message you can send:\nHi [name], I've got something I keep putting off. Could you keep me company while I start?\n\nIf anyone is in danger right now, call your local emergency number.",
  ],
  first: 'Send one person you trust a hello. That is the whole step.',
};
const PLAIN_ABROAD = {
  es: {
    pitch:
      'Esta vez te lo cuento sin espectáculo. Aquí tienes una forma pequeña de empezar, sea lo que sea. Y si es algo más que una tarea, no tienes que llevarlo a solas.',
    gift: [
      'Una forma pequeña de empezar',
      'La parte que puedo hacer hoy: [una parte pequeña]\nLo que necesito a mano: [cosas]\nQuién puede ayudarme o hacerme compañía: [nombre]\nCuándo voy a parar: [una hora]\n\nUn mensaje para enviar:\nHola, [nombre]. Hay algo que llevo tiempo dejando para después. ¿Me haces compañía mientras empiezo?\n\nSi alguien está en peligro ahora mismo, llama al número de emergencias de tu país.',
    ],
    first: 'Mándale un hola a una persona de confianza. Ese es el paso entero.',
  },
  fr: {
    pitch:
      "Cette fois, je te le dis simplement, sans numéro. Voici une petite façon de commencer, quoi que ce soit. Et si c'est plus lourd qu'une simple tâche, tu n'as pas à le porter sans aide.",
    gift: [
      'Une petite façon de commencer',
      "Ce que je peux faire aujourd'hui : [une petite partie]\nCe qu'il me faut à portée de main : [choses]\nQui peut m'aider ou me tenir compagnie : [nom]\nQuand je m'arrête : [une heure]\n\nUn message à envoyer :\nSalut [nom], il y a quelque chose que je repousse depuis longtemps. Tu peux me tenir compagnie pendant que je commence ?\n\nSi quelqu'un est en danger maintenant, appelle le numéro d'urgence de ton pays.",
    ],
    first: "Envoie un bonjour à une personne de confiance. C'est tout, pour cette étape.",
  },
  de: {
    pitch:
      'Diesmal sage ich es ganz einfach, ohne Show. Hier ist ein kleiner Anfang, egal worum es geht. Und wenn es mehr ist als eine Aufgabe, musst du es nicht allein tragen.',
    gift: [
      'Ein kleiner Anfang',
      'Was ich heute schaffen kann: [ein kleiner Teil]\nWas ich griffbereit brauche: [Dinge]\nWer mir helfen oder Gesellschaft leisten kann: [Name]\nWann ich aufhöre: [Uhrzeit]\n\nEine Nachricht zum Abschicken:\nHallo [Name], ich schiebe etwas schon lange vor mir her. Leistest du mir Gesellschaft, während ich anfange?\n\nWenn gerade jemand in Gefahr ist, ruf die Notrufnummer in deinem Land an.',
    ],
    first: 'Schick einer Person, der du vertraust, ein Hallo. Das ist der ganze Schritt.',
  },
  it: {
    pitch:
      'Questa volta te lo dico in modo semplice, senza spettacolo. Ecco un piccolo modo per cominciare, qualunque cosa sia. E se è più di una faccenda, non devi portarla senza aiuto.',
    gift: [
      'Un piccolo modo per cominciare',
      "La parte che posso fare oggi: [una piccola parte]\nCosa mi serve a portata di mano: [cose]\nChi può aiutarmi o farmi compagnia: [nome]\nQuando mi fermo: [un'ora]\n\nUn messaggio da mandare:\nCiao [nome], c'è una cosa che rimando da tempo. Mi fai compagnia mentre comincio?\n\nSe qualcuno è in pericolo adesso, chiama il numero di emergenza del tuo paese.",
    ],
    first: 'Manda un ciao a una persona di cui ti fidi. Il passo è tutto qui.',
  },
  nl: {
    pitch:
      'Deze keer vertel ik het gewoon, zonder show. Hier is een klein begin, wat het ook is. En als het meer is dan een klusje, hoef je het niet alleen te dragen.',
    gift: [
      'Een klein begin',
      'Wat ik vandaag kan doen: [een klein stukje]\nWat ik bij de hand nodig heb: [spullen]\nWie me kan helpen of gezelschap kan houden: [naam]\nWanneer ik stop: [een tijd]\n\nEen bericht om te sturen:\nHoi [naam], er is iets wat ik al lang uitstel. Wil je me gezelschap houden terwijl ik begin?\n\nAls er nu iemand in gevaar is, bel het alarmnummer van je land.',
    ],
    first: 'Stuur iemand die je vertrouwt een hallo. Dat is de hele stap.',
  },
};
// Played when every writer is busy and the task isn't one she knows. It isn't a chore she can joke about, and nothing in it sounds like trouble,
// so it is neither funny nor solemn: it says what happened, and gives a start that fits anything.
const BUSY = {
  en: {
    pitch:
      "My writers are all busy just now, so here is the plain version, with no sales talk. Pick one small part of it, give that fifteen minutes, and stop when they're up.",
    gift: [
      'A plain start',
      "The part I'm doing today: [one small part]\nIt's done when: [what finished looks like]\n\n0 to 2 min: get out what I need: [things]\n2 to 12 min: only that part, nothing next to it\n12 to 15 min: write down where I stopped, and what comes next: [next step]\n\nIf I'm stuck, the one question I need answered is: [question]\nThe person who would know: [name]",
    ],
    first: 'Write down the one small part, in five words or fewer.',
  },
  es: {
    pitch:
      'Mis guionistas están todos ocupados, así que esta es la versión sencilla, sin espectáculo. Elige una parte pequeña, dale quince minutos y para cuando se acaben.',
    gift: [
      'Un comienzo sencillo',
      'La parte que hago hoy: [una parte pequeña]\nEstá lista cuando: [cómo se ve terminada]\n\nDe 0 a 2 min: saco lo que necesito: [cosas]\nDe 2 a 12 min: solo esa parte, nada más\nDe 12 a 15 min: apunto dónde lo he dejado y qué viene después: [siguiente paso]\n\nSi me atasco, la pregunta que necesito resolver es: [pregunta]\nQuién lo sabría: [nombre]',
    ],
    first: 'Escribe esa parte pequeña en cinco palabras o menos.',
  },
  fr: {
    pitch:
      'Mes auteurs sont tous occupés, alors voici la version simple, sans numéro. Choisis une petite partie, donne-lui quinze minutes, et arrête-toi quand elles sont passées.',
    gift: [
      'Un début tout simple',
      "La partie que je fais aujourd'hui : [une petite partie]\nC'est fini quand : [à quoi ça ressemble]\n\n0 à 2 min : je sors ce qu'il me faut : [choses]\n2 à 12 min : cette partie, et rien d'autre\n12 à 15 min : je note où je me suis arrêté et la suite : [prochaine étape]\n\nSi je bloque, ma seule question est : [question]\nQui saurait répondre : [nom]",
    ],
    first: 'Écris cette petite partie en cinq mots ou moins.',
  },
  de: {
    pitch:
      'Meine Autoren sind gerade alle beschäftigt, deshalb kommt hier die einfache Fassung, ohne Show. Such dir einen kleinen Teil aus, gib ihm fünfzehn Minuten, und hör danach auf.',
    gift: [
      'Ein einfacher Anfang',
      'Der Teil, den ich heute mache: [ein kleiner Teil]\nFertig ist er, wenn: [woran ich es sehe]\n\n0 bis 2 Min.: bereitlegen, was ich brauche: [Dinge]\n2 bis 12 Min.: nur dieser Teil, sonst nichts\n12 bis 15 Min.: aufschreiben, wo ich aufgehört habe und was als Nächstes kommt: [nächster Schritt]\n\nWenn ich hänge, ist meine eine Frage: [Frage]\nWer das wissen könnte: [Name]',
    ],
    first: 'Schreib den kleinen Teil in höchstens fünf Wörtern auf.',
  },
  it: {
    pitch:
      'I miei autori sono tutti occupati, quindi ecco la versione semplice, senza spettacolo. Scegli una piccola parte, dalle quindici minuti e fermati quando sono finiti.',
    gift: [
      'Un inizio semplice',
      "La parte che faccio oggi: [una piccola parte]\nÈ finita quando: [come si riconosce]\n\nDa 0 a 2 min: prendo quello che mi serve: [cose]\nDa 2 a 12 min: solo quella parte, nient'altro\nDa 12 a 15 min: scrivo dove mi sono fermato e cosa viene dopo: [prossimo passo]\n\nSe mi blocco, la domanda è una sola: [domanda]\nChi potrebbe saperlo: [nome]",
    ],
    first: 'Scrivi quella piccola parte in cinque parole o meno.',
  },
  nl: {
    pitch:
      'Mijn schrijvers zijn allemaal bezig, dus hier is de gewone versie, zonder show. Kies een klein stukje, geef het vijftien minuten, en stop als ze om zijn.',
    gift: [
      'Een gewoon begin',
      'Het stukje dat ik vandaag doe: [een klein stukje]\nHet is klaar als: [waaraan ik dat zie]\n\n0 tot 2 min: pakken wat ik nodig heb: [spullen]\n2 tot 12 min: alleen dat stukje, niets erbij\n12 tot 15 min: opschrijven waar ik gebleven ben en wat er daarna komt: [volgende stap]\n\nAls ik vastloop, is mijn ene vraag: [vraag]\nWie dat zou weten: [naam]',
    ],
    first: 'Schrijf dat kleine stukje op in vijf woorden of minder.',
  },
};
const busyShow = lang => ({
  ...dress({ id: 'busy', prop: 'box', minutes: 15, but: '', said: '', ...(BUSY[lang] || BUSY.en) }, 0, 'gentle'),
  lang: BUSY[lang] ? lang : 'en',
});
const plainShow = lang => ({ ...dress({ ...PLAIN, ...PLAIN_ABROAD[lang] }, 0, 'gentle'), lang: PLAIN_ABROAD[lang] ? lang : 'en' });
// One show each for the other languages she speaks, so an outage never answers Spanish in English.
const GRIEF = {
  id: 'grief',
  re: /funeral|eulogy|obituary|cremat|ashes|burial|grave|headstone|memorial|passed away|died|death|bereave|late (?:husband|wife|mum|mom|mother|dad|father|partner|brother|sister|son|daughter)/i,
  prop: 'letter',
  minutes: 9,
  pitch: "I'm sorry. This is a lot to carry, and none of it has to be done alone. Here are the few things that matter first, in order.",
  but: '',
  said: '',
  gift: [
    'The first few things, in order',
    '1. Ask one person to help with calls: [name].\n2. Ring a funeral director. You can say: "Hello, my [who they were to you] has died, and I don\'t know what happens next. Could you talk me through it?"\n3. Before you agree to anything, ask: "Could you send me the full cost in writing?"\n4. Write down anything they told you they wanted: [a song, a place, a reading].\n5. Everything else can wait for tomorrow.\n\nTo tell people:\n"I\'m writing with sad news. [Name] died on [day]. We\'ll share the arrangements when we have them. There\'s no need to reply."',
  ],
  first: 'Send one message to one person you trust: "Could you help me with some calls today?"',
};
const TONGUES = {
  es: {
    id: 'es',
    prop: 'box',
    minutes: 15,
    retail: 'pensamientos a las dos de la mañana',
    pitch:
      'Lleva tanto tiempo en tu lista que ya conoce a las demás tareas por su nombre. Esta noche no la terminas: te llevas solo los primeros quince minutos, que son los únicos que duelen.',
    but: 'ya te lo he dividido en trozos pequeños, así que empiezas por el segundo paso.',
    said: 'Tardé menos en hacerlo que en pensar en ello.',
    gift: [
      'Los primeros quince minutos',
      'Terminado significa, en una frase: [terminado significa...]\nLo primero que hacen mis manos: [abrir / buscar / escribir / coger]\nLo que necesito a mi lado: [cosas]\nQuién puede resolver mi única duda: [nombre]\n\nPlan:\n0 a 2 min: reunir las cosas\n2 a 12 min: hacer solo la primera parte\n12 a 15 min: apuntar dónde lo dejo: [siguiente paso]',
    ],
    first: 'Di en voz alta cuál es el primer movimiento, y hazlo.',
  },
  fr: {
    id: 'fr',
    prop: 'box',
    minutes: 15,
    retail: 'des pensées à deux heures du matin',
    pitch:
      "C'est sur ta liste depuis si longtemps que les autres tâches lui souhaitent son anniversaire. Ce soir, tu ne finis rien : tu prends seulement les quinze premières minutes, les seules qui piquent.",
    but: "je l'ai déjà découpé en petits morceaux, donc tu commences à la deuxième étape.",
    said: "J'ai mis moins de temps à le faire qu'à y penser.",
    gift: [
      'Les quinze premières minutes',
      "Fini veut dire, en une phrase : [fini veut dire...]\nLe tout premier geste de mes mains : [ouvrir / chercher / écrire / prendre]\nCe qu'il me faut à côté de moi : [choses]\nQui peut répondre à ma seule question : [nom]\n\nPlan :\n0 à 2 min : rassembler les choses\n2 à 12 min : faire seulement le premier morceau\n12 à 15 min : noter où je me suis arrêté : [prochaine étape]",
    ],
    first: 'Dis à voix haute quel est le premier geste, puis fais-le.',
  },
  de: {
    id: 'de',
    prop: 'box',
    minutes: 15,
    retail: 'Gedanken um zwei Uhr nachts',
    pitch:
      'Es steht schon so lange auf deiner Liste, dass es die anderen Aufgaben beim Vornamen kennt. Heute Abend wird nichts fertig: Du nimmst nur die ersten fünfzehn Minuten, und nur die tun weh.',
    but: 'ich habe es schon in kleine Stücke zerlegt, du fängst also bei Schritt zwei an.',
    said: 'Es hat kürzer gedauert als das Nachdenken darüber.',
    gift: [
      'Die ersten fünfzehn Minuten',
      'Fertig heißt, in einem Satz: [fertig heißt ...]\nDas Erste, was meine Hände tun: [öffnen / suchen / schreiben / nehmen]\nWas ich neben mir brauche: [Dinge]\nWer meine eine Frage beantworten kann: [Name]\n\nPlan:\n0 bis 2 Min: alles zusammensuchen\n2 bis 12 Min: nur das erste Stück machen\n12 bis 15 Min: aufschreiben, wo ich aufgehört habe: [nächster Schritt]',
    ],
    first: 'Sag laut, was die erste Bewegung ist, und dann mach sie.',
  },
  it: {
    id: 'it',
    prop: 'box',
    minutes: 15,
    retail: 'pensieri alle due di notte',
    pitch:
      'È sulla tua lista da così tanto che ormai saluta le altre faccende per nome. Stasera non finisci niente: ti porti a casa solo i primi quindici minuti, gli unici che fanno male.',
    but: "l'ho già diviso in pezzi piccoli, quindi cominci dal secondo passo.",
    said: 'Ci ho messo meno a farlo che a pensarci.',
    gift: [
      'I primi quindici minuti',
      'Finito vuol dire, in una frase: [finito vuol dire...]\nLa prima cosa che fanno le mie mani: [aprire / cercare / scrivere / prendere]\nCosa mi serve accanto: [cose]\nChi può rispondere alla mia unica domanda: [nome]\n\nPiano:\n0-2 min: raccogliere le cose\n2-12 min: fare solo il primo pezzo\n12-15 min: scrivere dove mi sono fermato: [prossimo passo]',
    ],
    first: 'Di ad alta voce qual è il primo gesto, poi fallo.',
  },
  nl: {
    id: 'nl',
    prop: 'box',
    minutes: 15,
    retail: 'gedachten om twee uur ’s nachts',
    pitch:
      'Het staat al zo lang op je lijst dat het de andere klusjes bij naam kent. Vanavond hoeft er niets af: je neemt alleen de eerste vijftien minuten mee, en dat zijn de enige die pijn doen.',
    but: 'ik heb het al in kleine stukjes verdeeld, dus je begint bij stap twee.',
    said: 'Het duurde korter dan het erover nadenken.',
    gift: [
      'De eerste vijftien minuten',
      'Klaar betekent, in één zin: [klaar betekent ...]\nHet eerste wat mijn handen doen: [openen / zoeken / schrijven / pakken]\nWat ik naast me nodig heb: [spullen]\nWie mijn ene vraag kan beantwoorden: [naam]\n\nPlan:\n0 tot 2 min: spullen verzamelen\n2 tot 12 min: alleen het eerste stukje doen\n12 tot 15 min: opschrijven waar ik gebleven ben: [volgende stap]',
    ],
    first: 'Zeg hardop wat de eerste beweging is, en doe die dan.',
  },
};
const HINTS = {
  es: /(^|\s)(el|los|las|mi|mis|una?|al|del|para|con|llamar|hacer|limpiar|comprar|pagar|escribir|ordenar|arreglar|pedir|estudiar|que|mí|decir\w*|responder|enviar|mandar|cancelar|renovar|está|funciona|casero|cita|por)(\s|$)/gi,
  fr: /(^|\s)(le|les|la|mon|ma|mes|du|des|une?|au|aux|pour|chez|laver|faire|appeler|ranger|payer|écrire|réparer|prendre|répondre)(\s|$)/gi,
  de: /(^|\s)(der|die|das|den|dem|ein|eine|einen|mein|meine|meinen|meiner|zum|zur|und|für|anrufen|machen|putzen|aufräumen|bezahlen|schreiben|reparieren|kaufen)(\s|$)/gi,
  it: /(^|\s)(il|lo|gli|la|mio|mia|miei|di|del|della|una?|per|chiamare|fare|pulire|pagare|scrivere|sistemare|prenotare|lavare|rispondere)(\s|$)/gi,
  nl: /(^|\s)(het|een|de|mijn|van|voor|naar|bellen|maken|schoonmaken|opruimen|betalen|schrijven|kopen|afwassen|belastingaangifte|doen)(\s|$)/gi,
};
// Only used when no AI is there to tell: two clear hints, and more than any other language has.
export function tongue(task) {
  const t = ` ${String(task)
      .toLowerCase()
      .replace(/[^\p{L}\s]/gu, ' ')
      .replace(/\s+/g, '  ')} `,
    score = Object.entries(HINTS)
      .map(([l, r]) => [l, (t.match(r) || []).length])
      .sort((a, b) => b[1] - a[1]);
  return score[0][1] >= 2 && score[0][1] > score[1][1] ? score[0][0] : 'en';
}

const AGAIN = [
  "You've seen it before, and it's back at the same honest price. ",
  'It came back from the returns desk without a scratch on it. ',
  'Yes, this again. It has been very patient. ',
];
// The message on the shelf says what it is about, when the viewer said so.
const about = task => {
  const t = /\b(?:about|regarding)\s+(.{3,80})$/i.exec(task)?.[1].replace(/[.!?]+$/, '');
  return t && !/\b(?:his|her|their|him|them)\b/i.test(t) ? t : '';
};
function dress(r, skips, mode, task = '') {
  const topic = r.id === 'message' && about(task),
    body = topic
      ? r.gift[1].replace(
          /\[The one thing you need to say, in one sentence\.\]/,
          () => `I'm writing about ${topic}. [What you need, in one sentence.]`,
        )
      : r.gift[1];
  const pitch = mode === 'show' && skips > 0 && !TONGUES[r.id] ? AGAIN[(skips - 1) % AGAIN.length] + r.pitch : r.pitch;
  return {
    mode,
    reel: r.id,
    lang: TONGUES[r.id] ? r.id : 'en',
    prop: r.prop,
    minutes: r.minutes,
    retail: r.retail || '',
    pitch,
    but: r.but,
    said: r.said,
    gift: { title: r.gift[0], body },
    first: r.first,
  };
}
export function houseShow(task, { skips = 0, mode = 'show', lang = 'en', plain = false, busy = false } = {}) {
  if (busy) return busyShow(lang);
  if (plain) return plainShow(lang);
  return dress(
    mode === 'gentle' ? (GRIEF.re.test(task) ? GRIEF : GENTLE) : TONGUES[lang] || R.find(x => x.re.test(task)) || GENERIC,
    skips,
    mode,
    task,
  );
}
// Every show the reel can play, so each line can be recorded in advance and none is missed.
export const everyShow = () => [
  ...[...R, GENERIC].flatMap(r => [undefined, ...AGAIN].map((_, skips) => dress(r, skips, 'show'))),
  ...Object.values(TONGUES).map(r => dress(r, 0, 'show')),
  dress(GENTLE, 0, 'gentle'),
  dress(GRIEF, 0, 'gentle'),
  ...['en', ...Object.keys(PLAIN_ABROAD)].flatMap(l => [plainShow(l), busyShow(l)]),
];

export function houseHaggle(round, before, mode, first) {
  if (mode === 'gentle') return { line: LINES.kind[0], first: first || 'Nothing today. That counts.' };
  const step = first || 'Stand up. That one is free.';
  if (before === 1 || round > LINES.haggle.length) return { line: LINES.final[(round - 1) % LINES.final.length], first: step };
  return { line: LINES.haggle[round - 1], first: step };
}
export const PROPS = [
  'box',
  'phone',
  'letter',
  'form',
  'laptop',
  'sponge',
  'wrench',
  'shoe',
  'book',
  'pillow',
  'card',
  'plant',
  'suitcase',
  'gift',
];
