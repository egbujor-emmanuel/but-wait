// Everything Justine says out loud, and in which voice. Pure text rules, used by the server and by the page itself.
const HOST = {
  en: 'aura-2-thalia-en',
  es: 'aura-2-celeste-es',
  fr: 'aura-2-agathe-fr',
  de: 'aura-2-viktoria-de',
  it: 'aura-2-livia-it',
  nl: 'aura-2-rhea-nl',
};
const CALLER = {
  en: 'aura-2-orion-en',
  es: 'aura-2-aquila-es',
  fr: 'aura-2-hector-fr',
  de: 'aura-2-julius-de',
  it: 'aura-2-dionisio-it',
  nl: 'aura-2-lars-nl',
};
// The caller is you, from next Thursday. A language without a voice simply plays with the words on screen.
export const voiceFor = (part, lang = 'en') => (part === 'said' ? CALLER : HOST)[lang || 'en'] || null;

export const LINES = {
  hello: ["Good evening! I sell one thing on this channel, and it's the thing you've been putting off."],
  dare: ['A friend sent you this one. Press the big red button when you feel brave.'],
  paid: ['Payment received in full! Enjoy it. Now, what else have you been hiding from me?'],
  refund: ['No refunds on minutes already spent. They looked good on you.'],
  private: ["This is your private channel. Tell me something you've really been putting off, and I'll work on it tonight."],
  listed: ["It's on the list. I'll have a show ready by morning, or press the night shift button and I'll start now."],
  ready: ['I worked last night. Your show is ready.'],
  look: ['Hold it up to the light for me.'],
  // Short, and true of any task: they play before anyone knows what the viewer typed.
  hold: ['Hold the line, caller.', "Don't touch that dial.", 'Somebody get the good pedestal.'],
  sold: ['Sold! To the person who has been avoiding it.'],
  later: ["Not tonight? That's fine. I'll be here tomorrow. I'm always here."],
  haggle: [
    "You drive a hard bargain. I'll cut the price right down, and I'm not even angry.",
    'My manager is going to hear about this. I am my manager. She says fine.',
    "That's my final offer. Three tiny payments, and I'll throw in the pedestal.",
  ],
  left: ["I've got it. Go and do something nice. It'll be ready when you come back."],
  final: [
    "Darling, it's already almost free. Any lower and I'd be paying you.",
    "I can't go lower. But I'll throw in the box it came in, and it's a lovely box.",
  ],
  kind: ["Then it can wait. Look after yourself first. I'll keep it safe back here."],
};

// The fixed half of every show, in each language she has a voice for.
const min = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// "a flinch" is paid, "avoiding that corner" is paid by doing it
const DOING = /^\w+ing (?:the|an?|that|this|these|those|it|them|your|at|about|around|past|over|for|to|with|every|what|why|how)\b/i;
const SCRIPT = {
  en: {
    price: (r, n) =>
      `You could keep paying ${DOING.test(r) ? 'by ' : ''}${r}. Or tonight, take it home for three easy payments of ${min(n, 'minute', 'minutes')}.`,
    wait: "But wait, there's more!",
    first: 'Your first step:',
    wrote: t => `I've already written it for you: ${t}.`,
  },
  es: {
    price: (r, n) =>
      `Puedes seguir pagando ${r}. O esta noche te lo llevas a casa en tres cómodos pagos de ${min(n, 'minuto', 'minutos')}.`,
    wait: '¡Pero espera, que hay más!',
    first: 'Tu primer paso:',
    wrote: t => `Ya te lo he escrito: ${t}.`,
  },
  fr: {
    price: (r, n) =>
      `Tu peux continuer à payer ${r}. Ou ce soir, tu repars avec, en trois petits paiements de ${min(n, 'minute', 'minutes')}.`,
    wait: "Mais attends, ce n'est pas tout !",
    first: 'Ton premier pas :',
    wrote: t => `Je l'ai déjà écrit pour toi : ${t}.`,
  },
  de: {
    price: (r, n) =>
      `Du kannst weiter bezahlen: ${r}. Oder du nimmst es heute Abend mit, für drei bequeme Raten zu je ${min(n, 'Minute', 'Minuten')}.`,
    wait: 'Aber warte, da ist noch mehr!',
    first: 'Dein erster Schritt:',
    wrote: t => `Ich habe es schon für dich geschrieben: ${t}.`,
  },
  it: {
    price: (r, n) =>
      `Puoi continuare a pagare ${r}. Oppure stasera te lo porti a casa in tre comode rate da ${min(n, 'minuto', 'minuti')}.`,
    wait: 'Ma aspetta, non è finita!',
    first: 'Il tuo primo passo:',
    wrote: t => `L'ho già scritto per te: ${t}.`,
  },
  nl: {
    price: (r, n) =>
      `Je kunt blijven betalen met ${r}. Of je neemt het vanavond mee naar huis, in drie makkelijke termijnen van ${min(n, 'minuut', 'minuten')}.`,
    wait: 'Maar wacht, er is meer!',
    first: 'Je eerste stap:',
    wrote: t => `Ik heb het al voor je geschreven: ${t}.`,
  },
};
const OTHER = { price: (r, n) => `${r}: 3 × ${n} min.`, wait: '', first: '', wrote: t => t }; // no English glued onto a language she can't speak
export const script = lang => SCRIPT[lang || 'en'] || OTHER;
const cap = s => s.charAt(0).toUpperCase() + s.slice(1),
  end = s => s.replace(/[.!。]+$/, '');

export function parts(show) {
  if (show.mode === 'gentle') return { pitch: show.pitch, first: show.first };
  if (show.mode !== 'show') return {};
  const s = script(show.lang);
  return {
    pitch: show.pitch,
    price: s.price(end(show.retail), show.payments.minutes),
    said: show.said,
    gift: `${s.wait} ${cap(show.but)}`.trim(),
    first: `${s.first} ${show.first}`.trim(),
  };
}
// The house reel's lines are recorded once and shipped with the page, named by a fingerprint of voice and words.
export async function recording(text, voice) {
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(voice + '\n' + text));
  return (
    [...new Uint8Array(sum)]
      .slice(0, 16)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('') + '.mp3'
  );
}
