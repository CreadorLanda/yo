/** Whoever is on the server and has no phone in this proof: a friend, and somebody of the team. */
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';

export const sql = (words) => execFileSync('psql', [process.env.POSTGRES_URL, '-Atqc', words], { encoding: 'utf8' }).trim();

const raw = (key) => key.export({ format: 'der', type: 'spki' }).subarray(-32);
const newKey = () => raw(generateKeyPairSync('x25519').publicKey).toString('base64url');
/** Who somebody is, and a key signed by them: a phone refuses to write to anybody whose key is not. */
export function signedKeys() {
  const who = generateKeyPairSync('ed25519');
  const key = raw(generateKeyPairSync('x25519').publicKey);
  return {
    identity_key: Buffer.concat([raw(generateKeyPairSync('x25519').publicKey), raw(who.publicKey)]).toString('base64url'),
    signed_pre_key: { key_id: 1, public_key: key.toString('base64url'), signature: sign(null, key, who.privateKey).toString('base64url') },
  };
}

/** Somebody new, who speaks to the server with no app. */
export async function account(api, name, username) {
  let token;
  let renew;
  const call = async (method, where, body, again = false) => {
    const res = await fetch(api + where, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    // A phone in the CI is slow, and a session is short: it is renewed as the app does.
    if (res.status === 401 && renew && !again) {
      const { tokens } = await call('POST', '/api/auth/refresh', { refresh_token: renew }, true);
      [token, renew] = [tokens.access_token, tokens.refresh_token];
      return call(method, where, body, true);
    }
    if (!res.ok) throw new Error(`${method} ${where}: ${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };
  const phone = `+2449${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const { dev_code: code } = await call('POST', '/api/auth/start', { phone });
  const { tokens } = await call('POST', '/api/auth/verify', { phone, code, device: 'proof', platform: 'web' });
  [token, renew] = [tokens.access_token, tokens.refresh_token];
  await call('PATCH', '/api/users/me', { display_name: name, username });
  // Without these nothing can be sealed for them, and whatever is said to them waits for ever.
  await call('PUT', '/api/users/me/keys', {
    ...signedKeys(),
    one_time_pre_keys: Array.from({ length: 20 }, (_, i) => ({ key_id: i + 1, public_key: newKey() })),
  });
  const got = await call('GET', '/api/users/me');
  return { name, id: (got.user ?? got).id, call };
}

/** Somebody who reviews what is sent. */
export async function reviewer(api) {
  const it = await account(api, 'Tina', `tina_${Date.now() % 1e6}`);
  sql(`update users set staff_role = 'owner' where id = '${it.id}'`);
  return {
    ...it,
    /** Says yes to everything that waits, and gives back what it was. */
    async approve() {
      const { items } = await it.call('GET', '/api/admin/creations/queue?state=review');
      for (const v of items) await it.call('POST', `/api/admin/creations/versions/${v.build}/decision`, { approve: true, reason: '' });
      return items.map((v) => `${v.name} ${v.release}`);
    },
    /** Turns one off, on every phone. */
    stop: (id, reason) => it.call('POST', `/api/admin/creations/${id}/off`, { reason }),
  };
}
