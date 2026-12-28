// Where her lists and recordings are kept: the Sprite's disk, unless the machine she runs on brings a place of its own.
import * as disk from './disk.js';
let place = disk;
/** Said once, before anything is read. */
export const keepIn = elsewhere => {
  place = elsewhere;
};
export const has = name => place.has(name);
export const readBytes = name => place.readBytes(name);
export const writeBytes = (name, bytes, mode) => place.writeBytes(name, bytes, mode);
/** One file that several programs can read and change safely. */
export function shelf(file, empty, options) {
  let kept;
  const it = () => (kept ||= place.shelf(file, empty, options));
  return { read: () => it().read(), update: change => it().update(change) };
}
