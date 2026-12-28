// What she will say, sealed into the id of the show. For machines that share no memory: whichever one is asked for the voice can open it,
// and nobody can use her voice for words she never wrote.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
const MOST = 20_000;
const mark = (body, secret) => createHmac('sha256', secret).update(body).digest().subarray(0, 18);

/** @param {object} said @param {string} secret @returns {string} */
export function seal(said, secret) {
  const body = deflateRawSync(JSON.stringify(said)).toString('base64url');
  return `${body}.${mark(body, secret).toString('base64url')}`;
}
/** What was sealed, or null. @param {string|null} id @param {string} secret */
export function unseal(id, secret) {
  const [body, sign] = String(id || '').split('.'),
    given = Buffer.from(sign || '', 'base64url');
  if (given.length !== 18 || !timingSafeEqual(given, mark(body, secret))) return null;
  return JSON.parse(inflateRawSync(Buffer.from(body, 'base64url'), { maxOutputLength: MOST }));
}
