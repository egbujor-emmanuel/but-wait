// The owner's permission for their Box. It lasts an hour and is renewed with a key that works once, so each new one is kept at once.
import { randomBytes } from 'node:crypto';
import { seal, unseal } from '../server/seal.js';
const TOKENS = 'https://api.box.com/oauth2/token',
  ASK = 'https://account.box.com/api/oauth2/authorize',
  EARLY = 120_000,
  REMEMBERED = 600_000,
  A_DAY = 86_400_000;

/** @param {object} o `shelf`: where the permission is kept. `door`: the address Box sends its answer to, when it can't be this copy's own */
export function boxLogin({ shelf, secret, id, password, door, go = fetch, now = Date.now }) {
  const kept = shelf('box-login.json', {});
  let last = { at: 0, linked: false };
  async function exchange(fields) {
    const r = await go(TOKENS, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...fields, client_id: id, client_secret: password }).toString(),
      signal: AbortSignal.timeout(12_000),
    });
    if (!r.ok) throw Object.assign(new Error(`Box answered ${r.status} to the renewal`), { status: r.status });
    const t = await r.json(),
      fresh = { access: t.access_token, renew: t.refresh_token, until: now() + t.expires_in * 1000 };
    await kept.update(() => fresh);
    last = { at: now(), linked: true };
    return fresh.access;
  }
  let renewing = null;
  async function token() {
    const t = await kept.read();
    if (!t.renew) return null;
    if (t.until - EARLY > now()) return t.access;
    renewing ||= exchange({ grant_type: 'refresh_token', refresh_token: t.renew }).finally(() => {
      renewing = null;
    });
    return renewing;
  }
  async function linked() {
    if (!id || !password) return false;
    if (!last.at || now() - last.at > REMEMBERED) last = { at: now(), linked: Boolean((await kept.read()).renew) };
    return last.linked;
  }
  const back = host => door || `https://${host}/api/box/back`;
  /** Where the owner says yes. Only an owner who is signed in is sent there, and the answer has to carry the same seal. */
  const ask = host =>
    `${ASK}?${new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: back(host), state: seal({ at: now(), n: randomBytes(9).toString('base64url') }, secret) })}`;
  async function answered(host, code, state) {
    const said = unseal(state, secret);
    if (!said || now() - said.at > A_DAY || !code) throw new Error('that answer did not come from here');
    await exchange({ grant_type: 'authorization_code', code, redirect_uri: back(host) });
  }
  return { token, linked, ask, answered, ready: Boolean(id && password) };
}
