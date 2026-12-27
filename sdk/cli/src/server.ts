import { hostname } from 'node:os';
import { accountOn, keepAccount } from './account.ts';
import { Api, Refused, Unreached } from './api.ts';
import { objectOf, readMine, type Mine } from './creations.ts';

/** What the commands and the Studio both ask the server. */

export type Creator = { handle: string; name: string; strikes: number; team: boolean };
const creatorIn = (raw: unknown): Creator => {
  const c = objectOf(objectOf(raw).creator);
  // Something else answered in the place of the server.
  if (typeof c.handle !== 'string' || !c.handle) throw new Refused(502, '', {}, null);
  return { handle: c.handle, name: String(c.name ?? ''), strikes: Number(c.strikes) || 0, team: c.team === true };
};
/** Who this computer is signed in as, by the server and not by what is written here. */
export const whoIs = async (api: Api): Promise<Creator> => creatorIn(await api.get('/creators/computers/this'));

/** Whether the ids of the team are theirs to use. Asked only about one of those, and only of somebody who is signed in. */
export async function teamOn(base: string, id: unknown): Promise<boolean> {
  const account = typeof id === 'string' && id.startsWith('zwo.') ? accountOn(base) : null;
  if (!account || account.team) return !!account;
  const team = await whoIs(new Api(base, account.token)).then((who) => who.team, () => false);
  if (team && !process.env.ZWO_TOKEN) keepAccount(base, { ...account, team });
  return team;
}

export type LogIn = { code: string; link: string; seconds: number };
/**
 * Asks to be let in, and waits for the person to say yes on their phone. What is
 * shown is a code that is worth nothing to whoever sees it. The secret that gets
 * the token never leaves this computer.
 */
export async function logIn(base: string, name: string, { shown, signal }: { shown: (it: LogIn) => void; signal?: AbortSignal }): Promise<Creator> {
  const api = new Api(base, null);
  const asked = objectOf(await api.post('/creators/login', { name }, { tries: 2 }));
  const seconds = Number(asked.expires_in) || 600;
  const every = Math.min(30, Math.max(1, Number(asked.interval) || 2)) * 1000;
  const { code, link } = asked;
  if (typeof code !== 'string' || typeof link !== 'string' || !code || !link) throw new Refused(502, '', {}, null);
  shown({ code, link, seconds });
  for (const end = Date.now() + seconds * 1000; Date.now() < end && !signal?.aborted;) {
    await new Promise((r) => setTimeout(r, every));
    if (signal?.aborted) break;
    try {
      const { status, body } = await api.ask('POST', '/creators/login/poll', { body: { secret: asked.secret }, signal });
      if (status === 202) continue;
      const token = objectOf(body).token;
      if (typeof token !== 'string' || !token) throw new Refused(502, '', {}, null);
      const who = creatorIn(body);
      keepAccount(base, { token, handle: who.handle, name: who.name, team: who.team });
      return who;
    } catch (e) {
      // The network of somebody who goes for their phone may well blink.
      if (e instanceof Unreached || (e instanceof Refused && e.status === 429)) continue;
      throw e;
    }
  }
  throw new Refused(410, 'expired', {}, null);
}

export const computerName = (flag?: unknown): string =>
  typeof flag === 'string' && flag.trim() ? flag.trim() : hostname().replace(/\.(local|lan|home)$/i, '');

/** One creation with its versions, or null when the server never had it. */
export async function mineOf(api: Api, id: string): Promise<Mine | null> {
  try {
    return readMine(await api.get(`/creators/creations/${encodeURIComponent(id)}`));
  } catch (e) {
    if (e instanceof Refused && e.status === 404) return null;
    throw e;
  }
}
