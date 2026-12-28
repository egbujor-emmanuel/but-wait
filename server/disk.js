// The Sprite's own disk. The server and the night shift are two programs, so they take turns with a lock.
import { mkdir, readFile, writeFile, rename, copyFile, rmdir, stat, access } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
const dir = () => process.env.DATA_DIR || 'data';
const LOCK_STALE = 10_000,
  LOCK_PATIENCE = 15_000;
const load = async f => {
  try {
    return JSON.parse(await readFile(f, 'utf8'));
  } catch (e) {
    return e.code === 'ENOENT' ? null : Promise.reject(e);
  }
};

/** One file on the disk that two programs can read and change safely. */
export function shelf(file, empty, { backup = true } = {}) {
  const path = () => join(dir(), file);
  let chain = Promise.resolve();
  async function read() {
    // if the file is ever damaged, the last good copy takes over
    try {
      return (await load(path())) ?? empty;
    } catch (e) {
      const old = backup ? await load(path() + '.bak') : empty;
      if (old) {
        console.error(`${file} damaged, using the last good copy:`, e.message);
        return old;
      }
      throw e;
    }
  }
  async function write(state) {
    const part = `${path()}.${process.pid}-${randomUUID()}.part`;
    await writeFile(part, JSON.stringify(state, null, 1), { mode: 0o600 });
    if (backup && (await load(path()).catch(() => null))) await copyFile(path(), path() + '.bak');
    for (let i = 0; ; i++)
      try {
        await rename(part, path());
        return state;
      } catch (e) {
        if (i > 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
        await new Promise(r => setTimeout(r, 15));
      } // Windows says no while someone is reading
  }
  async function locked(fn) {
    // a folder can only be made once, which makes it a lock both programs respect
    await mkdir(dir(), { recursive: true });
    const lock = path() + '.lock',
      give = Date.now() + LOCK_PATIENCE;
    for (;;) {
      try {
        await mkdir(lock);
        break;
      } catch (e) {
        if (!['EEXIST', 'EPERM', 'EACCES'].includes(e.code)) throw e;
        const age = await stat(lock).then(
          s => Date.now() - s.mtimeMs,
          () => 0,
        );
        if (age > LOCK_STALE) await rmdir(lock).catch(() => {}); // its owner stopped half way
        if (Date.now() > give) throw new Error('the list is busy');
        await new Promise(r => setTimeout(r, 8 + Math.random() * 20));
      }
    }
    try {
      return await fn();
    } finally {
      await rmdir(lock).catch(() => {});
    }
  }
  const update = fn => {
    const p = chain.then(() => locked(async () => write(fn(await read()))));
    chain = p.catch(() => {});
    return p;
  };
  return { read, update };
}

export const has = name =>
  access(join(dir(), name)).then(
    () => true,
    () => false,
  );
/** @param {string} name @returns {Promise<Buffer|null>} */
export const readBytes = name => readFile(join(dir(), name)).catch(e => (e.code === 'ENOENT' ? null : Promise.reject(e)));
/** Written beside its place and then moved there, so nobody ever reads half a file. */
export async function writeBytes(name, bytes, mode) {
  const file = join(dir(), name),
    part = `${file}.${randomUUID()}.part`;
  await mkdir(dirname(file), { recursive: true });
  await writeFile(part, bytes, { mode });
  await rename(part, file);
}
