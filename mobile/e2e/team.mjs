/** Whoever is on the server and has no phone in this proof: a friend, and somebody of the team. */
import { execFileSync } from 'node:child_process';

export const sql = (words) => execFileSync('psql', [process.env.POSTGRES_URL, '-Atqc', words], { encoding: 'utf8' }).trim();

/** Somebody new, who speaks to the server with no app. */
export async function account(api, name, username) {
  let token;
  const call = async (method, where, body) => {
    const res = await fetch(api + where, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${where}: ${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };
  const phone = `+2449${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const { dev_code: code } = await call('POST', '/api/auth/start', { phone });
  const { tokens } = await call('POST', '/api/auth/verify', { phone, code, device: 'proof', platform: 'web' });
  token = tokens.access_token;
  await call('PATCH', '/api/users/me', { display_name: name, username });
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
