import type { Kind } from '@/data/creations/model';

/**
 * What a creation can be allowed (docs/tech/creators.md, section 2), and when
 * the person is asked. Whatever is not here a creation cannot have, however it
 * asks: `chat.read`, for one. Pure.
 */
export type Permission = keyof typeof PERMISSIONS;

/**
 * `told`: said, never asked. `first`: on installing, or on the first opening of
 * a game. `room`: when it first joins a room. `chat`: the first time in each
 * chat. `touch`: the person's own touch is the answer. `each`: every time.
 */
export type When = 'told' | 'first' | 'room' | 'chat' | 'touch' | 'each';

type About = {
  kinds: readonly Kind[];
  when: When;
  /** Set apart on the sheet, and off until the person turns it on. */
  risky?: true;
  icon: 'person-outline' | 'bookmark-outline' | 'paper-plane-outline' | 'people-outline' | 'trophy-outline' | 'globe-outline'
    | 'chatbubbles-outline' | 'send-outline' | 'hand-left-outline' | 'create-outline' | 'sparkles-outline' | 'albums-outline'
    | 'camera-outline' | 'mic-outline' | 'location-outline';
};

const about = <T extends Record<string, About>>(all: T): Record<keyof T, About> => all;

export const PERMISSIONS = about({
  'profile.basic': { kinds: ['game', 'mod'], when: 'first', icon: 'person-outline' },
  storage: { kinds: ['game'], when: 'told', icon: 'bookmark-outline' },
  'storage.local': { kinds: ['mod'], when: 'told', icon: 'bookmark-outline' },
  share: { kinds: ['game'], when: 'each', icon: 'paper-plane-outline' },
  rooms: { kinds: ['game'], when: 'room', icon: 'people-outline' },
  leaderboard: { kinds: ['game'], when: 'first', icon: 'trophy-outline' },
  network: { kinds: ['game', 'mod'], when: 'first', risky: true, icon: 'globe-outline' },
  'chat.context': { kinds: ['mod'], when: 'chat', icon: 'chatbubbles-outline' },
  'message.send': { kinds: ['mod'], when: 'chat', icon: 'send-outline' },
  'message.selected': { kinds: ['mod'], when: 'touch', icon: 'hand-left-outline' },
  'message.compose': { kinds: ['mod'], when: 'first', risky: true, icon: 'create-outline' },
  'chat.effects': { kinds: ['mod'], when: 'first', icon: 'sparkles-outline' },
  'app.screens': { kinds: ['mod'], when: 'first', icon: 'albums-outline' },
  'media.camera': { kinds: ['mod'], when: 'each', icon: 'camera-outline' },
  'media.mic': { kinds: ['mod'], when: 'each', icon: 'mic-outline' },
  location: { kinds: ['mod'], when: 'each', icon: 'location-outline' },
});

export const isPermission = (v: unknown): v is Permission => typeof v === 'string' && Object.hasOwn(PERMISSIONS, v);

/** The ones of a list that this app knows and that this kind may have, once each. */
export function readPermissions(raw: unknown, kind: Kind): Permission[] {
  if (!Array.isArray(raw)) return [];
  const known = new Set(raw.filter(isPermission).filter((p) => PERMISSIONS[p].kinds.includes(kind)));
  return (Object.keys(PERMISSIONS) as Permission[]).filter((p) => known.has(p));
}

/** A name with a dot in it, and never a bare number: that is a machine nobody can look up. */
const HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$/;
const HOSTS_MOST = 10;

/** The hosts that a creation says it talks to. */
export function readHosts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const hosts = raw.filter((h): h is string => typeof h === 'string').map((h) => h.toLowerCase());
  return [...new Set(hosts.filter((h) => HOST.test(h)))].slice(0, HOSTS_MOST);
}

/** What one version asks for and the other did not: permissions, and hosts by name. */
export function newlyAsked(
  was: { permissions: readonly string[]; network: readonly string[] },
  now: { permissions: readonly Permission[]; network: readonly string[] },
): { permissions: Permission[]; hosts: string[] } {
  return {
    permissions: now.permissions.filter((p) => !was.permissions.includes(p)),
    hosts: now.network.filter((h) => !was.network.includes(h)),
  };
}

/** How the sheet of the first time puts them: what it has, what is off until turned on, and what it will ask for later. */
export function sorted(permissions: readonly Permission[]): { has: Permission[]; risky: Permission[]; later: Permission[] } {
  const when = (p: Permission) => PERMISSIONS[p].when;
  return {
    has: permissions.filter((p) => !PERMISSIONS[p].risky && (when(p) === 'first' || when(p) === 'told')),
    risky: permissions.filter((p) => PERMISSIONS[p].risky),
    later: permissions.filter((p) => !PERMISSIONS[p].risky && ['room', 'chat', 'touch', 'each'].includes(when(p))),
  };
}
