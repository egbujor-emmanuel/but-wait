// The owner's in-tray. A letter photographed into the "But Wait" folder in Box is on her desk that night, and by morning the
// answer is in its "Finished" folder as a Word file. She opens that one folder and no other, and she never deletes or shares anything.
import { extname, basename } from 'node:path';
import { WORD } from './word.js';
export const FOLDER = 'But Wait',
  FINISHED = 'Finished';
const READS = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
};
const MOST = 6_000_000; // bytes, the same as for something held up to the camera
// Fly's connector keeps uploads apart from the rest of Box, under /upload.
const UPLOADS = ['/upload/files/content', '/upload/2.0/files/content', '/upload/api/2.0/files/content'];
const json = { 'content-type': 'application/json' };
const plain = s =>
  String(s)
    .replace(/[^\p{L}\p{N} .,'()&-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '')
    .slice(0, 90)
    .trim();
/** What to call a finished gift: after the paper it answers, if there was one. */
export const giftName = (title, from = '') => [plain(basename(from, extname(from))), plain(title) || 'Gift'].filter(Boolean).join(' - ');

/** @param {(path: string, init?: object, ms?: number, key?: string) => Promise<Response>} api Box, through the gateway */
export function openBox(api) {
  const list = async id =>
    (await (await api(`/2.0/folders/${id}/items?fields=type,id,name,size,sha1&sort=date&direction=DESC&limit=1000`)).json()).entries || [];
  async function folder(name, parent) {
    const found = (await list(parent)).find(e => e.type === 'folder' && e.name.toLowerCase() === name.toLowerCase());
    if (found) return found.id;
    const made = await api('/2.0/folders', { method: 'POST', headers: json, body: JSON.stringify({ name, parent: { id: parent } }) });
    return (await made.json()).id;
  }
  const places = new Map();
  const place = (name, parent) => {
    if (!places.has(name))
      places.set(
        name,
        Promise.resolve(parent).then(id => folder(name, id)),
      );
    return places.get(name).catch(e => {
      places.delete(name);
      throw e;
    });
  };
  const tray = () => place(FOLDER, '0'),
    shelf = async () => place(FINISHED, await tray());

  /** Papers she has not read yet, oldest first. `seen` is id -> sha1, so a corrected scan counts as new. */
  async function incoming(seen = {}) {
    return (await list(await tray()))
      .filter(e => e.type === 'file' && READS[extname(e.name).toLowerCase()] && e.size > 0 && e.size <= MOST && seen[e.id] !== e.sha1)
      .map(e => ({ id: e.id, name: e.name, sha1: e.sha1, type: READS[extname(e.name).toLowerCase()] }))
      .reverse();
  }
  const take = async file => Buffer.from(await (await api(`/2.0/files/${file.id}/content`, {}, 20_000)).arrayBuffer());

  let way = null; // the upload address that worked
  async function send(form, tries = way ? [way] : UPLOADS) {
    let missing;
    for (const path of tries)
      try {
        const r = await api(path, { method: 'POST', body: form() }, 20_000, `box ${path}`);
        way = path;
        return r;
      } catch (e) {
        if (![403, 404, 405].includes(e.status)) throw e;
        missing = e;
      }
    throw missing;
  }
  /** Puts a finished gift on the shelf. A name that is taken gets the time added: nothing is ever replaced. */
  async function ship(name, file, now = new Date()) {
    const parent = { id: await shelf() };
    const form = n => () => {
      const f = new FormData();
      f.set('attributes', JSON.stringify({ name: n, parent })); // Box wants this part first
      f.set('file', new Blob([file], { type: WORD }), n);
      return f;
    };
    try {
      await send(form(`${name}.docx`));
    } catch (e) {
      if (e.status !== 409) throw e;
      await send(form(`${name} ${now.toISOString().slice(0, 16).replace('T', ' ').replace(':', '.')}.docx`));
    }
  }
  return { incoming, take, ship };
}
