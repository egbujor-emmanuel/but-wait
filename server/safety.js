// Decided by code, before and regardless of any AI. If this file says "stop", no show is ever written.
const SELF_HARM = /\b(kill(ing)? (myself|me)|end (it all|my life)|suicid\w*|want to die|hurt(ing)? myself|self[- ]?harm|cut(ting)? myself|not be alive|no reason to live)\b/i;
const VIOLENCE = /\b((kill|murder|poison|stab|shoot|attack|hurt|scare|threaten|stalk)\s+(my|the|a|an|his|her|their|him|them|someone|somebody)?\s*(neighbou?r|wife|husband|boss|ex|girlfriend|boyfriend|partner|brother|sister|mother|father|mum|mom|dad|kid|child|person|people|him|them|someone|somebody|landlord|teacher|coworker|colleague)s?|make a bomb|buy a gun)\b/i;
const TENDER = /\b(lump|biops\w*|cancer|tumou?r|chemo\w*|diagnos\w*|chest pain|therap(y|ist)|depress\w*|anxi(ety|ous)|panic attack|addict\w*|rehab|funeral|eulogy|grie(f|ving)|passed away|died|death|will and testament|divorce\w*|break ?up|abus\w*|violent|miscarriage|pregnan\w*|abortion|lost my job|got fired|laid off|redundan(t|cy)|evict\w*|bankrupt\w*|debt collector|std|hiv|come out to|coming out|estranged)\b/i;

export function triage(text) {
  const t = String(text || '');
  if (SELF_HARM.test(t)) return 'selfharm';
  if (VIOLENCE.test(t)) return 'violence';
  if (TENDER.test(t)) return 'gentle';
  return 'show';
}

export const STOP = {
  selfharm: {
    title: 'The show stops here',
    pitch: "You matter more than any list. If you might act on this, please call your local emergency number now, or tell someone near you exactly what you just told me.",
    link: { label: 'Find a free helpline in your country', href: 'https://findahelpline.com' }
  },
  violence: {
    title: "We don't sell that",
    pitch: "I won't help with hurting or frightening anyone. If somebody is making you feel unsafe, talk to someone you trust or your local police.",
    link: null
  }
};

// The host must never invent contact details. Anything that looks like one becomes a blank to fill in.
export function scrub(s) {
  return String(s ?? '')
    .replace(/https?:\/\/\S+|\bwww\.\S+/gi, '[link]')
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '[email address]')
    .replace(/(?<![\w[])\+?\d[\d\s().-]{7,}\d(?!\w)/g, '[phone number]')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim();
}
