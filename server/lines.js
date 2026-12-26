// Everything Justine says out loud, and in which voice. Pure text rules, used by the server and by the page itself.
const HOST = { en: 'aura-2-thalia-en', es: 'aura-2-celeste-es', fr: 'aura-2-agathe-fr', de: 'aura-2-viktoria-de', it: 'aura-2-livia-it', nl: 'aura-2-rhea-nl' };
const CALLER = { en: 'aura-2-orion-en' };
// The caller is you, from next Thursday. A language without a voice simply plays with the words on screen.
export const voiceFor = (part, lang = 'en') => (part === 'said' ? CALLER : HOST)[lang] || null;

export const LINES = {
  hello: ["Good evening! I sell one thing on this channel, and it's the thing you've been putting off."],
  dare: ['A friend sent you this one. Press the big red button when you feel brave.'],
  paid: ['Payment received in full! Enjoy it. Now, what else have you been hiding from me?'],
  refund: ['No refunds on minutes already spent. They looked good on you.'],
  private: ["This is your private channel. Tell me something you've really been putting off, and I'll work on it tonight."],
  listed: ["It's on the list. I'll have a show ready by morning, or press the night shift button and I'll start now."],
  ready: ['I worked last night. Your show is ready.'],
  hold: ["Hold the line, caller. I'm fetching it from the back.", "Ooh, that's a good one. Don't touch that dial.", "Somebody get the good pedestal. We have a caller."],
  sold: ['Sold! To the person who has been avoiding it.'],
  later: ["Not tonight? That's fine. I know where you live. In a caring way."]
};
export function parts(show) {
  if (show.mode !== 'show') return show.mode === 'gentle' ? { pitch: show.pitch, first: show.first } : {};
  if (show.lang && show.lang !== 'en') return { pitch: show.pitch, gift: show.but, first: show.first };
  return { pitch: show.pitch, said: show.said,
    price: `You could keep paying ${show.retail}. Or tonight, take it home for ${show.payments.count} easy payments of ${show.payments.minutes} ${show.payments.minutes === 1 ? 'minute' : 'minutes'}.`,
    gift: `But wait, there's more! ${show.but.charAt(0).toUpperCase() + show.but.slice(1)}`, first: `Your first step: ${show.first}` };
}
// The house reel's lines are recorded once and shipped with the page, named by a fingerprint of voice and words.
export async function recording(text, voice) {
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(voice + '\n' + text));
  return [...new Uint8Array(sum)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('') + '.mp3';
}
