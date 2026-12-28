// A place to keep her lists when there is no disk: private storage that refuses a change made to an old copy.
const FRESH = 5000, // how long a list may be read from memory
  KNOWN = 60_000, // and a file, so nobody can use up the storage's free month by asking for the same one
  MOST_KNOWN = 60,
  TRIES = 25;
const wait = ms => new Promise(r => setTimeout(r, ms));
const strong = etag => etag?.replace(/^W\//, ''); // a file sent compressed has the same tag, marked as weak, and that one is never accepted back
const OLD = /precondition|already exists|etag/i; // somebody else wrote first

/** @param {{get: Function, put: Function, head: Function}} blob the storage's own three functions */
export function blobPlace({ get, put, head }) {
  const PRIVATE = { access: 'private' };
  async function fetchFile(name, options) {
    const r = await get(name, { ...PRIVATE, ...options });
    return r?.stream ? { bytes: Buffer.from(await new Response(r.stream).arrayBuffer()), etag: strong(r.blob.etag) } : null;
  }
  const known = new Map(); // name -> what is in it, or the asking for it
  const know = (name, bytes) => {
    known.delete(name);
    known.set(name, { bytes, at: Date.now() });
    if (known.size > MOST_KNOWN) known.delete(known.keys().next().value);
    return bytes;
  };
  const readBytes = name => {
    const k = known.get(name);
    if (k && Date.now() - k.at < KNOWN) return k.bytes;
    const asking = fetchFile(name, { useCache: false }).then(f => f?.bytes ?? null);
    asking.catch(() => known.delete(name));
    return know(name, asking);
  };
  const there = new Set(); // a recording never changes once it is made
  const has = async name => {
    if (there.has(name)) return true;
    const found = await head(name).then(
      () => true,
      e => (/requested blob does not exist/i.test(e.message) ? false : Promise.reject(e)),
    );
    if (found) there.add(name);
    return found;
  };
  const writeBytes = async (name, bytes) => {
    await put(name, bytes, { ...PRIVATE, allowOverwrite: true, addRandomSuffix: false });
    know(name, Promise.resolve(Buffer.from(bytes)));
    there.add(name);
  };
  function shelf(file, empty) {
    let seen = null,
      chain = Promise.resolve();
    const fresh = async () => {
      const f = await fetchFile(file, { useCache: false });
      seen = { value: f ? JSON.parse(f.bytes) : empty, etag: f?.etag, at: Date.now() };
      return seen;
    };
    const change = async fn => {
      for (let i = 0; ; i++) {
        const { value, etag } = await fresh(),
          next = fn(value),
          text = JSON.stringify(next);
        if (text === JSON.stringify(value)) return next;
        try {
          const done = await put(file, text, {
            ...PRIVATE,
            addRandomSuffix: false,
            contentType: 'application/json',
            ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
          });
          seen = { value: next, etag: done.etag, at: Date.now() };
          return next;
        } catch (e) {
          if (i >= TRIES || !OLD.test(`${e.name} ${e.message}`)) throw e;
          await wait(20 + Math.random() * 60 * (i + 1));
        }
      }
    };
    return {
      read: async () => (seen && Date.now() - seen.at < FRESH ? seen : await fresh()).value,
      update: fn => {
        const p = chain.then(() => change(fn));
        chain = p.catch(() => {});
        return p;
      },
    };
  }
  return { shelf, has, readBytes, writeBytes };
}
