// An iPhone photo is a HEIC file. A browser that can't open one can't redraw it either, so what the file says about when and where it was
// taken is blanked here, byte by byte, before it is sent. The file is a tree of boxes: iinf names the things in it, iloc says where each one lies.

const PICTURE = new Set(['hvc1', 'hev1', 'av01', 'avc1', 'jpeg', 'grid', 'iden', 'iovl', 'tmap']); // everything else in the file is about the picture
const KEPT = new Set(['ftyp', 'meta', 'mdat', 'free', 'skip']); // phones add boxes of their own at the end, such as a short film
const NOTHING = [0, 0, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0]; // a sound Exif record with not one thing in it
const LOST = 'not a phone photo she can follow';

/** The boxes between two places in the file. */
function boxes(view, from, to) {
  const found = [];
  for (let at = from; at + 8 <= to;) {
    const type = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + at + 4, 4));
    let size = view.getUint32(at),
      head = 8;
    if (size === 1) {
      size = Number(view.getBigUint64(at + 8));
      head = 16;
    } else if (size === 0) size = to - at; // this one runs to the end
    if (size < head || at + size > to) throw new Error(LOST);
    found.push({ type, start: at + head, end: at + size });
    at += size;
  }
  return found;
}
const only = (list, type) => {
  const b = list.find(x => x.type === type);
  if (!b) throw new Error(LOST);
  return b;
};
/** Reads numbers one after the other. */
function reader(view, at) {
  return size => {
    const n =
      size === 0
        ? 0
        : size === 1
          ? view.getUint8(at)
          : size === 2
            ? view.getUint16(at)
            : size === 4
              ? view.getUint32(at)
              : Number(view.getBigUint64(at));
    at += size;
    return n;
  };
}

/** The numbers of the things in the file that are not a picture. */
function notPictures(view, { start, end }) {
  const version = view.getUint8(start),
    list = boxes(view, start + 4 + (version ? 4 : 2), end).filter(b => b.type === 'infe');
  return new Set(
    list.flatMap(b => {
      const v = view.getUint8(b.start),
        wide = v === 3 ? 4 : 2;
      if (v < 2) throw new Error(LOST);
      const id = reader(view, b.start + 4)(wide),
        type = String.fromCharCode(...new Uint8Array(view.buffer, view.byteOffset + b.start + 4 + wide + 2, 4));
      return PICTURE.has(type) ? [] : [id];
    }),
  );
}
/** Where each of those lies, as pairs of start and length. */
function places(view, iloc, idat, wanted) {
  const version = view.getUint8(iloc.start),
    next = reader(view, iloc.start + 4),
    sizes = next(2),
    [offset, length, base] = [sizes >> 12, (sizes >> 8) & 15, (sizes >> 4) & 15],
    index = version ? sizes & 15 : 0,
    found = [];
  for (let n = next(version < 2 ? 2 : 4); n > 0; n--) {
    const id = next(version < 2 ? 2 : 4),
      method = version ? next(2) & 15 : 0,
      elsewhere = next(2),
      from = next(base);
    for (let e = next(2); e > 0; e--) {
      next(index);
      const at = from + next(offset),
        size = next(length);
      if (!wanted.has(id)) continue;
      if (elsewhere || method > 1 || !size) throw new Error(LOST);
      found.push([method === 1 ? only([idat].filter(Boolean), 'idat').start + at : at, size]);
    }
  }
  return found;
}

/**
 * A copy of the photo that no longer says when, where or with what it was taken. Throws if the file isn't one it can follow to the end.
 * @param {Uint8Array} file
 * @returns {Uint8Array}
 */
export function withoutPlace(file) {
  const out = file.slice(),
    view = new DataView(out.buffer),
    all = boxes(view, 0, out.length),
    meta = only(all, 'meta'),
    inside = boxes(view, meta.start + 4, meta.end),
    about = notPictures(view, only(inside, 'iinf'));
  for (const [at, size] of places(
    view,
    only(inside, 'iloc'),
    inside.find(b => b.type === 'idat'),
    about,
  )) {
    if (at < 0 || at + size > out.length) throw new Error(LOST);
    out.fill(0, at, at + size);
    if (size >= NOTHING.length) out.set(NOTHING, at);
  }
  for (const b of all) if (!KEPT.has(b.type)) out.fill(0, b.start, b.end);
  return out;
}
