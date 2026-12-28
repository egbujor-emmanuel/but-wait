// On the Sprite, all outside calls go through the Sprites gateway, and this process never holds a key.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SYSTEM, SCHEMA, userPrompt, validate, HAGGLE_SYSTEM, HAGGLE_SCHEMA, hagglePrompt, readAnswer } from './show.js';
import { triage, ordinary, harmlessExcuse } from './safety.js';
import { JUDGE_SCHEMA, judging, verdict, heldTo } from './judge.js';
import { openBox } from './box.js';
import { READ, READ_SCHEMA, reading, agree } from './paper.js';
const run = promisify(execFile);
const TTL = 60_000;
const cache = new Map();

// Groq has no connector of its own, so it comes through Fly's Custom API connector.
const FIND = { groq: 'api.groq.com' };
const fits = (c, provider) =>
  FIND[provider] ? c?.provider === 'custom_api' && JSON.stringify(c).includes(FIND[provider]) : c?.provider === provider;
async function lookUp(provider) {
  let url = null;
  try {
    const { stdout } = await run('sprite-env', ['connectors', 'find', FIND[provider] || provider], { timeout: 8000 });
    const j = JSON.parse(stdout);
    if (j.match === 'connected' && fits(j.connector, provider)) url = j.connector.gateway_base_url;
  } catch {
    url = cache.get(provider)?.url ?? null;
  } // not on a Sprite, or the lookup is down: keep what we knew
  cache.set(provider, { url, at: Date.now() });
  return url;
}
let direct = null;
/** For a machine with no gateway. @param {(provider: string, path: string) => Promise<{url: string, headers: object}|null>} way */
export const goDirect = way => {
  direct = way;
};
const looking = new Map();
export async function gateway(provider) {
  if (process.env.BUTWAIT_OFF?.split(',').includes(provider)) return null; // used by the outage tests
  if (direct) return (await direct(provider, ''))?.url ?? null;
  const hit = cache.get(provider);
  if (hit && Date.now() - hit.at < TTL) return hit.url;
  if (!looking.has(provider))
    looking.set(
      provider,
      lookUp(provider).finally(() => looking.delete(provider)),
    );
  return hit ? hit.url : looking.get(provider); // a viewer never waits for a refresh
}
export const warmUp = () => Promise.all(['gemini', 'groq', 'deepgram', 'box'].map(gateway));

// A refusal often says when to ask again. Before then, asking is a waste of the viewer's time.
export function comeBack(text, after = '', now = Date.now()) {
  if (/PerDay/.test(text)) return Infinity;
  const s = Number(/"retryDelay":\s*"([\d.]+)s"/.exec(text)?.[1] || after);
  return s > 0 ? now + s * 1000 : 0;
}
const rest = new Map(); // provider -> time until which we leave it alone after a refusal
const resting = p => (rest.get(p) || 0) > Date.now();
const ORDERED = new Set(['gemini', 'groq']);
async function call(provider, path, init, ms, key = provider) {
  // key: what to leave alone after a refusal (Google counts each model separately)
  if (!ORDERED.has(provider) && resting(key)) throw new Error(`${key} is resting`); // writers are put in order by ask() instead
  const base = await gateway(provider);
  if (!base) throw Object.assign(new Error(`${provider} not connected`), { until: Infinity });
  let r;
  try {
    const { url, headers } = direct ? await direct(provider, path) : { url: base.replace(/\/$/, '') + path, headers: {} };
    r = await fetch(url, { ...init, headers: { ...init.headers, ...headers }, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    rest.set(key, Date.now() + 20_000);
    throw e;
  } // slow or unreachable: the next viewers should not wait for it too
  if (!r.ok) {
    const until = r.status === 429 ? comeBack(await r.text().catch(() => ''), r.headers.get('retry-after')) : 0;
    if (until) {
      rest.set(key, Math.min(until, Date.now() + 1_800_000)); // ask the others first, and look again in half an hour at the latest
      throw Object.assign(new Error(until === Infinity ? `${key} has done its share for today` : `${key} wants a minute`), { until });
    }
    if ([401, 402, 403, 429, 503].includes(r.status)) rest.set(key, Date.now() + ([429, 503].includes(r.status) ? 20_000 : 300_000));
    throw Object.assign(new Error(`${key} answered ${r.status}`), { status: r.status });
  }
  return r;
}
const json = { 'content-type': 'application/json' };

// Each model has its own free allowance, so more models means fewer nights without a writer. The quick ones are asked first while
// somebody is watching. At night nobody is waiting, so the bigger ones write, and they are given time to think.
export const MODELS = (process.env.GEMINI_MODELS || 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3-flash-preview').split(',');
const NIGHT_MODELS = (
  process.env.GEMINI_NIGHT_MODELS || 'gemini-3.6-flash,gemini-3.5-flash,gemini-3-flash-preview,gemini-3.5-flash-lite,gemini-3.1-flash-lite'
).split(',');
const thinking = (model, level) => (/lite/.test(model) ? {} : { thinkingConfig: { thinkingLevel: level } });
const REFUSED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII']);
async function gemini(
  model,
  system,
  prompt,
  schema,
  ms,
  think = 'minimal',
  { file, temperature = 1, tokens = think === 'minimal' ? 1400 : 5000 } = {},
) {
  const r = await call(
    'gemini',
    `/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: json,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [...(file ? [{ inlineData: file }] : []), { text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: tokens,
          ...thinking(model, think),
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
        },
      }),
    },
    ms,
    model,
  );
  const j = await r.json(),
    c = j.candidates?.[0];
  // Google refuses to answer some messages. That is not an outage: treat it as someone who may need help, never as a cue for a joke.
  if (file && c?.finishReason === 'SPII') return '{"mode":"show","readable":false}'; // somebody's passport is not a cry for help
  if (j.promptFeedback?.blockReason || REFUSED.has(c?.finishReason)) return '{"mode":"stop_self"}';
  return (
    c?.content?.parts
      ?.filter(p => !p.thought)
      .map(p => p.text || '')
      .join('') || ''
  );
}

// Groq runs open models from other makers, each with its own free allowance: a second company to ask when Google is busy or used up.
export const GROQ_MODELS = (process.env.GROQ_MODELS || 'openai/gpt-oss-120b,openai/gpt-oss-20b').split(',');
const CAREFUL = 'qwen/qwen3.8-27b'; // the one that can look at a picture, and the one that notices when a line is not a chore. It never writes
const SEES = new Set(['image/jpeg', 'image/png', 'image/webp']),
  MOST_SEEN = 3_000_000; // bytes
/** The same shape, in the form strict mode asks for. */
export const strict = s => ({
  ...s,
  ...(s.properties
    ? { properties: Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, strict(v)])), additionalProperties: false }
    : {}),
  ...(s.items ? { items: strict(s.items) } : {}),
});
async function groq(model, system, prompt, schema, ms, { file, temperature = 1, tokens = 1800 } = {}) {
  const exact = model.startsWith('openai/'), // these can be held to a shape; the others are shown it
    said = file
      ? [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${file.mimeType};base64,${file.data}` } },
        ]
      : prompt;
  const r = await call(
    'groq',
    '/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: json,
      body: JSON.stringify({
        model,
        temperature,
        max_completion_tokens: tokens,
        reasoning_effort: exact ? 'low' : 'none',
        response_format: exact
          ? { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: strict(schema) } }
          : { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: exact ? system : `${system}\nReturn one JSON object that fits this schema: ${JSON.stringify(schema)}`,
          },
          { role: 'user', content: said },
        ],
      }),
    },
    ms,
    model,
  );
  return (await r.json()).choices?.[0]?.message?.content || '';
}
const RESERVES = GROQ_MODELS.map(m => [m, (system, prompt, schema, ms) => groq(m, system, prompt, schema, ms)]);
const WRITERS = MODELS.map(m => [m, (...a) => gemini(m, ...a)]);
const NIGHT_WRITERS = NIGHT_MODELS.map(m => [m, (...a) => gemini(m, ...a, 'low')]);
const QUICK = 2;
/** Who is asked, and in what order. The quick ones come round again at the end: a refusal or a stall is often over in a second or two. */
export const withReserves = (writers, weigh) => [
  ...inOrder([...writers, ...(weigh ? RESERVES.map(([by, fn]) => [by, heldTo(weigh, fn)]) : RESERVES)]),
  ...writers.slice(0, QUICK),
];
// One verdict for each task, however many writers ask for it. A line made only of ordinary chore words doesn't need one.
function weighing(task, { excuse = '', paper = '' } = {}) {
  let said;
  const judge = async () => {
    if (ordinary(task) && !paper && (!excuse || harmlessExcuse(excuse))) return 'show';
    return verdict(await groq(CAREFUL, ...judging(task, { excuse, paper }), JUDGE_SCHEMA, 5000, { temperature: 0, tokens: 400 }));
  };
  return () =>
    (said ||= judge().catch(e => {
      said = null;
      throw e;
    }));
}
const HEAD_START = 2300; // a slow writer gets company: the next one starts, and the first good answer wins

export function race(writers, { check = () => {}, headStart = HEAD_START } = {}) {
  return new Promise((resolve, reject) => {
    let next = 0,
      open = 0,
      timer,
      over = false,
      soft = false,
      until = Infinity; // the earliest moment any of them is worth asking again
    const failed = [];
    const start = () => {
      clearTimeout(timer);
      if (over) return; // somebody has answered, so nobody else is asked
      if (next >= writers.length) {
        if (!open) reject(Object.assign(new Error(failed.join('; ') || 'no writer connected'), { soft, until }));
        return;
      }
      const [by, fn] = writers[next++];
      open++;
      timer = setTimeout(start, headStart);
      Promise.resolve()
        .then(fn)
        .then(raw => {
          if (!raw) throw new Error(`${by} said nothing`);
          check(raw);
          over = true;
          clearTimeout(timer);
          resolve({ raw, by });
        })
        .catch(e => {
          failed.push(`${by}: ${e.message}`);
          soft ||= Boolean(e.soft);
          until = Math.min(until, e.until || 0);
          open--;
          start();
        });
    };
    start();
  });
}
// A writer that just refused or stalled goes to the back of the queue. It is still asked if the others fail, because a prewritten show is the last resort.
const inOrder = all => [...all.filter(([by]) => !resting(by)), ...all.filter(([by]) => resting(by))];
const wait = ms => new Promise(r => setTimeout(r, ms));
// "Busy" usually lasts a second or two. So a round of refusals is not the end: everyone is asked again for as long as the budget lasts.
// Writers who are done for the day, or want longer than the viewer has, are not waited for.
export async function persist(go, { budget, pause = 1000 }) {
  const end = Date.now() + budget;
  for (;;) {
    try {
      return await go(end - Date.now());
    } catch (e) {
      const again = Math.max(Date.now() + pause, e.until || 0);
      if (e.soft || again + 2500 > end) throw e;
      await wait(again - Date.now());
    }
  }
}
export const ask = (system, prompt, schema, { ms = 6000, budget = 11_000, check, weigh } = {}) =>
  persist(
    left =>
      race(
        withReserves(WRITERS, weigh).map(([by, fn]) => [by, () => fn(system, prompt, schema, Math.min(ms, left))]),
        { check },
      ),
    { budget },
  );
export const askAtNight = (system, prompt, schema, { check, weigh } = {}) =>
  persist(
    () =>
      race(
        withReserves(NIGHT_WRITERS, weigh).map(([by, fn]) => [by, () => fn(system, prompt, schema, 40_000)]),
        { check, headStart: 15_000 },
      ),
    { budget: 80_000, pause: 10_000 },
  );

// If one writer finds a task tender and stumbles, the next one doesn't get to joke about it.
const careful = (task, paper) => {
  let soft = false;
  return raw => {
    try {
      const s = validate(raw, triage(task), task, paper);
      if (soft && s.mode === 'show') throw Object.assign(new Error('the writers disagree'), { soft });
    } catch (e) {
      soft ||= Boolean(e.soft);
      throw e;
    }
  };
};
export const writer = (task, skips, last, paper) =>
  ask(SYSTEM, userPrompt(task, skips, last, paper), SCHEMA, { check: careful(task, paper), weigh: weighing(task, { paper }) });
export const patientWriter = (task, skips, last, paper) =>
  ask(SYSTEM, userPrompt(task, skips, last, paper), SCHEMA, {
    check: careful(task, paper),
    weigh: weighing(task, { paper }),
    budget: 20_000,
  });
export const nightWriter = (task, skips, last, paper) =>
  askAtNight(SYSTEM, userPrompt(task, skips, last, paper), SCHEMA, { check: careful(task, paper), weigh: weighing(task, { paper }) });
export const answer = (task, excuse, each, held, first) =>
  ask(HAGGLE_SYSTEM, hagglePrompt(task, excuse, each, held, first), HAGGLE_SCHEMA, {
    ms: 5000,
    budget: 8000,
    check: raw => readAnswer(raw, task, excuse),
    weigh: weighing(task, { excuse }),
  });

/* ---- reading what a viewer holds up: two models look at it separately ---- */
const SECOND_LOOK = 7000; // how long the first reader waits for the second
export function lookTwice(readers, { patience = SECOND_LOOK } = {}) {
  return new Promise((resolve, reject) => {
    const queue = [...readers],
      good = [],
      failed = [];
    let open = 0,
      timer,
      over = false,
      until = Infinity;
    const done = () => {
      over = true;
      clearTimeout(timer);
      good.length ? resolve(good) : reject(Object.assign(new Error(failed.join('; ') || 'nobody could read it'), { until }));
    };
    const start = () => {
      if (over) return;
      const next = queue.shift();
      if (!next) return void (open || done());
      const [by, fn] = next;
      open++;
      Promise.resolve()
        .then(fn)
        .then(raw => {
          good.push(reading(raw));
          open--;
          if (good.length === 2 || !open) return done();
          timer = setTimeout(done, patience);
        })
        .catch(e => {
          failed.push(`${by}: ${e.message}`);
          until = Math.min(until, e.until || 0);
          open--;
          start();
        });
    };
    start();
    start();
  });
}
/** @param {Buffer} bytes @param {string} type a picture, a PDF or plain text. Nothing is kept here. */
export async function readPaper(bytes, type, { budget = 20_000 } = {}) {
  const text = type === 'text/plain',
    file = text ? undefined : { mimeType: type, data: bytes.toString('base64') },
    prompt = text ? `This is what they held up:\n"""${bytes.toString('utf8').slice(0, 12_000)}"""` : 'This is what they held up.',
    readers = left =>
      inOrder(
        MODELS.map(m => [
          m,
          () => gemini(m, READ, prompt, READ_SCHEMA, Math.min(12_000, left), 'minimal', { file, temperature: 0, tokens: 2600 }),
        ]).concat(
          text || (SEES.has(type) && bytes.length <= MOST_SEEN)
            ? [[CAREFUL, () => groq(CAREFUL, READ, prompt, READ_SCHEMA, Math.min(12_000, left), { file, temperature: 0, tokens: 1400 })]]
            : [],
        ),
      );
  return agree(await persist(left => lookTwice(readers(left)), { budget }));
}

// What the caller said, as words. The sound itself is passed on and dropped: nothing is kept here.
export async function hear(sound, type) {
  const r = await call(
    'deepgram',
    '/v1/listen?model=nova-3&smart_format=true&language=multi&mip_opt_out=true',
    { method: 'POST', headers: { 'content-type': type }, body: sound },
    9000,
    'deepgram-ears',
  );
  return (await r.json()).results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
}

export async function speak(text, voice) {
  const r = await call(
    'deepgram',
    `/v1/speak?model=${voice}&encoding=mp3`,
    { method: 'POST', headers: json, body: JSON.stringify({ text }) },
    9000,
  );
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 500) throw new Error('empty audio');
  return buf;
}

/** The owner's Box, or null when none is connected. */
export const ownersBox = async () =>
  (await gateway('box')) ? openBox((path, init = {}, ms = 12_000, key = 'box') => call('box', path, init, ms, key)) : null;
export async function status() {
  const [g, q, d, b] = await Promise.all(['gemini', 'groq', 'deepgram', 'box'].map(async p => Boolean(await gateway(p)) && !resting(p)));
  return {
    writer: (g && MODELS.find(m => !resting(m))) || (q && GROQ_MODELS.find(m => !resting(m))) || 'house reel',
    voice: d ? 'deepgram' : 'words on screen',
    box: b,
  };
}
