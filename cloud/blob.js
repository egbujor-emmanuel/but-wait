// A place to keep her lists when there is no disk: private storage that refuses a change made to an old copy.
const FRESH = 5000, // how long a list may be read from memory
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
  const readBytes = async name => (await fetchFile(name, { useCache: false }))?.bytes ?? null;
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
