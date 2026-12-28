// Gets what the viewer holds up ready to be read. Pictures are made smaller here, in the browser, which also drops where and when they were taken.
import { withoutPlace } from './heic.js';
const PIXELS = 3_000_000, // plenty to read a page by, and about 500 KB
  LONGEST = 5000,
  THUMB = 460,
  MOST = 4_400_000; // the smallest limit of the places she runs on
const TEXT = /\.(?:txt|log|eml|md|csv|json)$/i;
const say = text => new Error(text);

const viaImage = file =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onerror = reject;
    r.onload = () => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = r.result;
    };
    r.readAsDataURL(file);
  });
const decode = file => createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => viaImage(file));
function draw(image, scale) {
  const c = document.createElement('canvas'),
    w = image.width || image.naturalWidth,
    h = image.height || image.naturalHeight;
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; // a see-through screenshot would turn black
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(image, 0, 0, c.width, c.height);
  return c;
}

const SHUT = "That picture won't open. Try a screenshot of it.";
/** A phone photo as it is, without the time and place. If those can't be found and taken out, it isn't sent. */
async function undrawn(file) {
  try {
    return { body: new Blob([withoutPlace(new Uint8Array(await file.arrayBuffer()))]), type: 'image/heic', picture: null };
  } catch {
    throw say(SHUT);
  }
}

/**
 * @param {Blob} file
 * @returns {Promise<{ body: Blob, type: string, picture: { src: string, w: number, h: number } | null }>}
 */
export async function develop(file) {
  const name = file.name || '',
    type = (file.type || '').toLowerCase();
  if (!file.size) throw say('That file is empty.');
  if (type.startsWith('text/') || TEXT.test(name))
    return {
      body: new Blob([(await file.slice(0, 40_000).text()).slice(0, 12_000)], { type: 'text/plain' }),
      type: 'text/plain',
      picture: null,
    };
  if (type === 'application/pdf' || /\.pdf$/i.test(name)) {
    if (file.size > MOST) throw say('That PDF is too big for her. Take a photo of the page that matters.');
    return { body: file, type: 'application/pdf', picture: null };
  }
  const phonePhoto = /hei[cf]$/.test(type) || /\.hei[cf]$/i.test(name);
  if (!type.startsWith('image/') && !phonePhoto) throw say('She can read photos, screenshots, PDFs and plain text.');
  let image;
  try {
    image = await decode(file);
  } catch {
    if (phonePhoto && file.size <= MOST) return undrawn(file); // this browser can't open it, but she can
    throw say(SHUT);
  }
  const w = image.width,
    h = image.height,
    big = draw(image, Math.min(1, Math.sqrt(PIXELS / (w * h)), LONGEST / Math.max(w, h))),
    small = draw(image, Math.min(1, THUMB / Math.max(w, h)));
  const body = await new Promise(r => big.toBlob(r, 'image/jpeg', 0.85));
  if (!body) throw say(SHUT);
  return { body, type: 'image/jpeg', picture: { src: small.toDataURL('image/jpeg', 0.8), w: small.width, h: small.height } };
}
