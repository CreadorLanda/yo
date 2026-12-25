import { isPath, isRaw, readWords, type Raw, type Words } from '@/data/creations/model';
import { readHosts, readPermissions, type Permission } from '@/data/creations/permissions';
import type { Seal } from '@/data/creations/seal';
import { oneLine } from '@/data/plain-words';
import type { Line } from '@/data/web-games/model';

/**
 * The manifest of a package (docs/tech/creators.md, section 1), read from the
 * very file that the seal has the hash of. What the server says beside it is
 * only for showing before that. Pure.
 */
export type Board = { id: string; name: Words; ascending: boolean; unit: string; min: number; max: number };

export type GamePart = {
  entry: string;
  landscape: boolean;
  cover?: string;
  line?: Line;
  players: { min: number; max: number };
  engine: string;
  boards: Board[];
};

export type ModPart = {
  /** What runs. A theme and a filter have none. */
  script?: string;
  theme?: string;
  filter?: string;
  resources?: string;
  /** The modules it was made with, and the first number of the version of each. */
  modules: { name: string; major: number }[];
  /** The username of a bot of the same person. */
  bot?: string;
};

export type Manifest = {
  name: string;
  about: Words;
  permissions: Permission[];
  network: string[];
  icon?: string;
  /** The first app that knows what it asks for. */
  app?: string;
  game?: GamePart;
  mod?: ModPart;
};

export const manifestName = (kind: Seal['kind']): string => (kind === 'game' ? 'zwo-game.json' : 'zwo-mod.json');

const ENGINES = ['web', 'phaser', 'pixi', 'three', 'babylon', 'playcanvas', 'godot', 'unity'];
const SEATS_MOST = 8;
const BOARDS_MOST = 8;
const MODULES_MOST = 20;

const whole = (v: unknown, least: number, most: number, otherwise: number) => (typeof v === 'number' && Number.isInteger(v) && v >= least && v <= most ? v : otherwise);

export function readLine(raw: unknown): Line | undefined {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 64) return undefined;
  const line = raw.map((at) => (Array.isArray(at) && at.length === 2 && at.every((v) => typeof v === 'number' && Number.isFinite(v)) ? ([at[0], at[1]].map((v) => Math.min(1000, Math.max(0, Math.round(v)))) as [number, number]) : null));
  return line.every((at) => at !== null) ? line : undefined;
}

function readBoards(raw: unknown): Board[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, BOARDS_MOST).flatMap((b) => {
    const name = isRaw(b) ? readWords(b.name, 40) : null;
    if (!isRaw(b) || !name || typeof b.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(b.id)) return [];
    const [min, max] = [b.min, b.max].map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null));
    return [{ id: b.id, name, ascending: b.order === 'asc', unit: typeof b.unit === 'string' ? b.unit.slice(0, 12) : '', min: min ?? 0, max: max ?? Number.MAX_SAFE_INTEGER }];
  });
}

function readGame(m: Raw, inside: (v: unknown) => string | undefined): GamePart | null {
  const entry = inside(m.entry);
  if (!entry) return null;
  const players = isRaw(m.players) ? m.players : {};
  const max = whole(players.max, 1, SEATS_MOST, 1);
  // A pattern stands for many files, and none of them has that name.
  const cover = typeof m.cover === 'string' && isPath(m.cover.replace('{hue}', '0').replace('{scheme}', 'dark')) ? m.cover : undefined;
  const line = readLine(m.line);
  return {
    entry,
    landscape: m.orientation === 'landscape',
    ...(cover ? { cover } : {}),
    ...(line ? { line } : {}),
    players: { min: Math.min(max, whole(players.min, 1, SEATS_MOST, 1)), max },
    engine: ENGINES.includes(m.engine as string) ? (m.engine as string) : 'other',
    boards: readBoards(m.leaderboards),
  };
}

function readMod(m: Raw, kind: Seal['kind'], inside: (v: unknown) => string | undefined): ModPart | null {
  const script = isRaw(m.script) ? inside(m.script.entry) : undefined;
  const theme = inside(m.theme);
  const filter = inside(m.filter);
  // Each kind has one thing that makes it what it is, and nothing runs in the other two.
  if ({ mod: !script, theme: !theme || !!m.script, filter: !filter || !!m.script, game: true }[kind]) return null;
  const modules = Array.isArray(m.dependencies) ? m.dependencies.slice(0, MODULES_MOST) : [];
  const bot = typeof m.bot === 'string' && /^[A-Za-z0-9_]{3,32}$/.test(m.bot) ? m.bot : undefined;
  return {
    ...(kind === 'mod' ? { script } : kind === 'theme' ? { theme } : { filter }),
    ...(typeof m.resources === 'string' && isPath(m.resources.replace(/\/$/, '')) ? { resources: m.resources } : {}),
    modules: modules.flatMap((d) => {
      const major = isRaw(d) && typeof d.version === 'string' ? Number(/^(\d{1,4})\.\d+\.\d+$/.exec(d.version)?.[1] ?? NaN) : NaN;
      return isRaw(d) && typeof d.module === 'string' && d.module.length < 80 && Number.isFinite(major) ? [{ name: d.module, major }] : [];
    }),
    ...(bot ? { bot } : {}),
  };
}

/** What the package says of itself. Null when it is not the one of this seal, or says nothing that can be opened. */
export function readManifest(text: string, seal: Pick<Seal, 'id' | 'kind' | 'release' | 'files' | 'permissions' | 'network'>): Manifest | null {
  let m: unknown;
  try {
    m = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRaw(m) || m.id !== seal.id || m.release !== seal.release) return null;
  if (m.format !== (seal.kind === 'game' ? 'zwo.game' : 'zwo.mod') || m.version !== 1) return null;
  if (seal.kind !== 'game' && (m.kind ?? 'mod') !== seal.kind) return null;
  const inside = (v: unknown) => (typeof v === 'string' && seal.files.has(v) ? v : undefined);
  const part = seal.kind === 'game' ? { game: readGame(m, inside) } : { mod: readMod(m, seal.kind, inside) };
  if (part.game === null || part.mod === null) return null;
  const name = oneLine(m.name, 40);
  const about = readWords(m.about, 80);
  if (!name || !about) return null;
  const icon = inside(m.icon);
  return {
    name,
    about,
    // What may be asked is what was signed, whatever the file says of it.
    permissions: readPermissions(seal.permissions, seal.kind),
    network: readHosts(seal.network),
    ...(icon ? { icon } : {}),
    ...(typeof m.min_app_version === 'string' && /^\d+(\.\d+){0,2}$/.test(m.min_app_version) ? { app: m.min_app_version } : {}),
    ...(part as { game?: GamePart; mod?: ModPart }),
  };
}

/** Which of two versions is later: above 0 when `a` is. */
export function compareReleases(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** Whether this app has all that the package was made for. One that has less is to be updated first. */
export function fitsApp(m: Manifest, app: { version: string; modules: Readonly<Record<string, number>> }): boolean {
  if (m.app && compareReleases(m.app, app.version) > 0) return false;
  return (m.mod?.modules ?? []).every(({ name, major }) => Object.hasOwn(app.modules, name) && app.modules[name] === major);
}
