// Which figures may be stated as fact. A figure is money, a date or some other number, and only its own kind can confirm it:
// the 15 in "15 January" says nothing about "£15". Two readings of a paper are compared this way, and so is the letter she writes.

const MONTHS = [
  'Jan(?:uary|uar)?|enero|janvier|gennaio|januari',
  'Feb(?:ruary|ruar)?|febrero|février|febbraio|februari',
  'Mar(?:ch)?|März|marzo|mars|maart',
  'Apr(?:il)?|abril|avril|aprile|april',
  'May|Mai|mayo|mai|maggio|mei',
  'June?|Juni|junio|juin|giugno|juni',
  'July?|Juli|julio|juillet|luglio|juli',
  'Aug(?:ust)?|agosto|août|augustus',
  'Sept?(?:ember)?|septiembre|septembre|settembre|september',
  'Oct(?:ober)?|Oktober|octubre|octobre|ottobre|oktober',
  'Nov(?:ember)?|noviembre|novembre|november',
  'Dec(?:ember)?|Dezember|diciembre|décembre|dicembre|december',
].map(names => `${names}|${names.toUpperCase()}`); // small letters only where the language has them: "2 may be fine" is no date
const MONTH = `(?:${MONTHS.join('|')})`,
  EACH_MONTH = MONTHS.map(names => new RegExp(`^(?:${names})$`, 'u')),
  monthOf = name => EACH_MONTH.findIndex(m => m.test(name)) + 1;

const SIGN = '(?:[£$€₦¥₹]|\\b(?:USD|EUR|GBP|NGN|CHF|CAD|AUD|NZD|SEK|NOK|DKK|PLN|CZK|INR|JPY|ZAR|BRL|MXN)\\b)',
  SUM = '(?:\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?![.,]?\\d)',
  SPACED_SUM = '\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?:[.,]\\d{2})?(?=\\s?€)'; // 1 250,00 €
/** Every figure in a text, read from left to right, as the kind of thing it is. */
const FIGURE = new RegExp(
  [
    `(?<![\\d.,])(?<day>\\d{1,2})(?:st|nd|rd|th|\\.|er)?\\s+(?:of |de )?(?<month>${MONTH})\\b(?:\\.?,?\\s+(?:de )?(?<year>\\d{4})\\b)?`,
    `\\b(?<month2>${MONTH})\\.?\\s+(?<day2>\\d{1,2})(?:st|nd|rd|th)?\\b(?!:)(?:,?\\s+(?<year2>\\d{4})\\b)?`,
    '(?<![\\d./-])(?<numeric>\\d{1,4}(?<gap>[/.-])\\d{1,2}\\k<gap>\\d{2,4})(?![\\d/-])',
    `${SIGN}\\s*(?<sum>${SUM})`,
    `(?<![\\d.,])(?<sum2>${SPACED_SUM}|${SUM})\\s?(?:${SIGN}|(?:euros?|pounds?|dollars?)\\b)`,
    '(?:\\b[A-Z]{1,4}[-/]?)?(?<other>\\d+(?:[.,:/-]\\d+)*)',
  ].join('|'),
  'gu',
);
/** The text without what only one reader saw, such as "84.20(?)". */
const settled = text => String(text).replace(/(?<!\S)(\S+?)\s?\(\?\)/g, (all, word) => (/\d/.test(word) ? ' ' : all));

/** 1,250.00 and 1.250 and 1 250,0 are all the same amount. */
const amount = n => {
  const [, whole, part = ''] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(n);
  return `${Number(whole.replace(/\D/g, ''))}.${part.padEnd(2, '0')}`;
};
const digits = n => n.replace(/\D/g, ''),
  plain = n => (/\D/.test(n) ? digits(n) : n.replace(/^0+(?=\d)/, '')); // 08 is 8, but the zeros in 00-88134 are part of its name
const isDecimal = n => /^\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?$|^\d+[.,]\d{1,2}$/.test(n);
/** 08:45 and 8.45 are the same time. A time, or the times in 14:33-15:30, count as a whole: "00:45" is not half right. */
const TIME = /^(?:[01]?\d|2[0-3])[.:][0-5]\d$/,
  clock = n => n.replace('.', ':').replace(/^0(?=\d:)/, '');
/** 09/01/2027 is the ninth of January to some and the first of September to others, so it can confirm either. */
function daysIn(numeric) {
  const [a, b, c] = numeric.split(/\D/),
    real = ({ day, month }) => day > 0 && day < 32 && month > 0 && month < 13;
  if (a.length === 4) return [{ day: +c, month: +b, year: +a }].filter(real);
  if (a.length === 3 || c.length === 3) return [];
  const year = c.length === 4 ? +c : 2000 + +c;
  return [
    { day: +a, month: +b, year },
    { day: +b, month: +a, year },
  ].filter(real);
}
function read({ day, month, year, month2, day2, year2, numeric, sum, sum2, other }) {
  if (month || month2) return { days: [{ day: +(day || day2), month: monthOf(month || month2), year: +(year || year2) || 0 }] };
  if (numeric) {
    const days = daysIn(numeric);
    return days.length ? { days } : { other: numeric };
  }
  return sum || sum2 ? { sum: sum || sum2 } : { other };
}
const figuresIn = text => [...text.matchAll(FIGURE)].map(m => ({ text: m[0], at: m.index, ...read(m.groups) }));

const LONG = 8; // digits: an account or a phone number, however it is spaced
/** What a text can confirm. */
function witness(text) {
  const all = figuresIn(text),
    sums = new Set(),
    days = [],
    others = new Set(),
    clocks = new Set();
  const undated = all.filter(f => f.days).reduceRight((t, f) => `${t.slice(0, f.at)} ; ${t.slice(f.at + f.text.length)}`, text),
    long = undated.replace(/(\d)[\s.,/()-]{1,3}(?=\d)/g, '$1').match(new RegExp(`\\d{${LONG},}`, 'g')) || [];
  const inLong = n => n.length > 2 && long.some(l => l.includes(n));
  for (const f of all) {
    if (f.days) {
      days.push(...f.days);
      f.days.forEach(d => others.add(String(d.year)));
    } else if (f.sum) sums.add(amount(f.sum));
    else if (isDecimal(f.other)) {
      sums.add(amount(f.other));
      if (TIME.test(f.other)) clocks.add(clock(f.other));
    } else {
      [f.other, ...f.other.split(/\D/)].forEach(n => others.add(plain(n)));
      f.other.split('-').forEach(n => clocks.add(clock(n)));
      // A bare number may be an amount that lost its sign. A short one could be anything, so it confirms no price.
      if (/^\d{3,}$/.test(f.other) && !inLong(f.other)) sums.add(amount(f.other));
    }
  }
  return { sums, days, others, clocks, inLong };
}
const sameDay = (a, b) => a.day === b.day && a.month === b.month,
  sameYear = (a, b) => !a.year || !b.year || a.year === b.year;
function knowsNumber(w, n) {
  if (n.includes(':')) return n.split('-').every(t => w.clocks.has(clock(t)));
  if (isDecimal(n)) return w.sums.has(amount(n)) || (TIME.test(n) && w.clocks.has(clock(n)));
  return w.others.has(plain(n)) || w.inLong(digits(n)) || w.sums.has(amount(n));
}

/** Marks each figure in one reading that the other reading does not confirm. */
export function compare(mine, other) {
  const w = witness(settled(other));
  return mine.replace(FIGURE, (text, ...rest) => {
    const f = read(rest.at(-1)),
      doubt = (which = /\d[\d.,]*(?=\D*$)/) => text.replace(which, n => `${n}(?)`);
    if (f.sum) return w.sums.has(amount(f.sum)) ? text : doubt();
    if (f.other) return knowsNumber(w, f.other) ? text : `${text}(?)`;
    const same = f.days.flatMap(d => w.days.filter(o => sameDay(o, d)).map(o => !d.year || o.year === d.year));
    if (same.includes(true)) return text;
    return same.length || rest.at(-1).numeric ? doubt(/\d+$/) : doubt(/\d+/); // the year, or the day
  });
}

const IN_BRACKETS = /(\[[^\[\]\n]*\])/;
/** A date that came without a year may be given one: the coming such day, or one from the last three months. */
const nearby = ({ day, month, year }, now) => {
  const days = (new Date(year, month - 1, day) - now) / 86_400_000;
  return days > -92 && days < 273;
};
function unconfirmed(text, source, now) {
  const known = settled(source),
    w = witness(known),
    today = { day: now.getDate(), month: now.getMonth() + 1, year: now.getFullYear() },
    aboutMoney = new RegExp(SIGN, 'u').test(known);
  const dated = d =>
    (sameDay(d, today) && sameYear(d, today)) ||
    w.days.some(k => sameDay(k, d) && (k.year || !d.year ? sameYear(k, d) : nearby(d, now)));
  const fine = f => {
    if (f.days) return f.days.some(dated);
    if (f.sum) return w.sums.has(amount(f.sum));
    if (isDecimal(f.other)) return !aboutMoney || !/[.,]\d\d$/.test(f.other) || w.sums.has(amount(f.other));
    const long = f.other.split(/\D/).filter(n => n.length > 3);
    return long.every(n => +n === today.year || w.others.has(plain(n)) || w.inLong(n));
  };
  return figuresIn(text).filter(f => !fine(f));
}
/** Money, dates and long numbers in a text that nobody can vouch for: not on the paper, not in the task, not today's date. */
export const strays = (text, source, now = new Date()) =>
  text
    .split(IN_BRACKETS)
    .filter((_, i) => i % 2 === 0)
    .flatMap(t => unconfirmed(t, source, now).map(f => f.text));
/** The same text with each of those turned into a box for the viewer to check. */
export const vouch = (text, source, now = new Date()) =>
  text
    .split(IN_BRACKETS)
    .map((t, i) =>
      i % 2
        ? t
        : unconfirmed(t, source, now).reduceRight(
            (out, f) => `${out.slice(0, f.at)}[check this: ${f.text}]${out.slice(f.at + f.text.length)}`,
            t,
          ),
    )
    .join('');
