import { readFileSync } from 'node:fs';
import { accountOn, apiOf } from '../account.ts';
import { Api, failOf, Refused } from '../api.ts';
import { objectOf, readMine, type Mine } from '../creations.ts';
import { EXIT, Fail } from '../fail.ts';
import { jsonFail, openProject } from '../project.ts';
import { readJson } from '../json.ts';
import type { Run } from '../run.ts';

/** The server, as the account of this computer. */
export function connect({ flags, w }: Run): { api: Api; base: string } {
  const base = apiOf(flags.api, w);
  const account = accountOn(base);
  if (!account) throw new Fail('account', w.api.notIn, { next: 'zwo login', code: EXIT.account });
  return { base, api: new Api(base, account.token) };
}

/** Does something with the server, and turns a no of its own into words. */
export async function speaking<T>({ w }: Run, base: string, f: () => Promise<T>): Promise<T> {
  try {
    return await f();
  } catch (e) {
    throw failOf(e, base, w);
  }
}

/** Which creation a command is about: the one that was named, or the one of this folder. */
export function creationOf({ cwd, w }: Run, named: unknown): string {
  if (typeof named === 'string' && named) return named;
  let id: unknown;
  try {
    const { manifest } = openProject(undefined, cwd, w);
    const got = readJson(readFileSync(manifest, 'utf8'));
    if ('error' in got) throw jsonFail(manifest, got.error, w);
    id = objectOf(got.value).id;
  } catch (e) {
    if (e instanceof Fail && e.id === 'project.none') throw new Fail('which', w.after.which, { why: w.after.whichWhy, code: EXIT.misuse });
    throw e;
  }
  if (typeof id !== 'string' || !id) throw new Fail('which', w.after.which, { why: w.after.whichWhy, code: EXIT.misuse });
  return id;
}

/** One creation with its versions, or null when the server never had it. */
export async function mineOf(api: Api, id: string): Promise<Mine | null> {
  try {
    return readMine(await api.get(`/creators/creations/${encodeURIComponent(id)}`));
  } catch (e) {
    if (e instanceof Refused && e.status === 404) return null;
    throw e;
  }
}
