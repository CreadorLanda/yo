import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { EXIT, Fail } from './fail.ts';
import type { Words } from './lang.ts';
import { configFolder } from './places.ts';

/** Where creations are sent, unless ZWO_API or --api says another place. */
const HOME_API = 'https://api.zwosocial.com';

/** `team`: they are of the team of Zwo, whose ids nobody else may use. */
export type Account = { token: string; handle: string; name: string; team?: boolean };
type Kept = { servers?: Record<string, Account> };

const fileOf = () => path.join(configFolder(), 'account.json');

function read(): Kept {
  try {
    const kept = JSON.parse(readFileSync(fileOf(), 'utf8')) as unknown;
    return typeof kept === 'object' && kept !== null ? (kept as Kept) : {};
  } catch {
    return {};
  }
}
/** Only this person may read it: whoever has it can send things in their name. */
function write(kept: Kept): void {
  const file = fileOf();
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const next = `${file}.${process.pid}`;
  writeFileSync(next, `${JSON.stringify(kept, null, 2)}\n`, { mode: 0o600 });
  // One that was there before keeps the mode it had.
  chmodSync(next, 0o600);
  renameSync(next, file);
}

/** The server to speak to. */
export function apiOf(flag: unknown, w: Words, env: NodeJS.ProcessEnv = process.env): string {
  const said = typeof flag === 'string' ? flag : env.ZWO_API || HOME_API;
  const url = URL.canParse(said) ? new URL(said) : null;
  const near = url && /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost)$/.test(url.hostname);
  // A token that goes over an open line is a token that somebody else has.
  if (!url || !(url.protocol === 'https:' || (url.protocol === 'http:' && near)))
    throw new Fail('api', w.api.address(said), { why: w.api.addressWhy, code: EXIT.misuse });
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

/** The account that this computer has on a server. In CI it is told by ZWO_TOKEN, and nothing is written. */
export function accountOn(api: string, env: NodeJS.ProcessEnv = process.env): Account | null {
  if (env.ZWO_TOKEN) return { token: env.ZWO_TOKEN.trim(), handle: '', name: '' };
  const it = read().servers?.[api];
  return it && typeof it.token === 'string' ? it : null;
}
export function keepAccount(api: string, account: Account): void {
  write({ ...read(), servers: { ...read().servers, [api]: account } });
}
export function forgetAccount(api: string): void {
  const { [api]: _gone, ...servers } = read().servers ?? {};
  if (Object.keys(servers).length) write({ servers });
  else if (existsSync(fileOf())) rmSync(fileOf());
}
