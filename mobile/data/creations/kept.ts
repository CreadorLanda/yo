import type { Kind } from '@/data/creations/model';
import type { Channel } from '@/data/creations/seal';

/**
 * What a creation keeps on the phone, whoever keeps it: the box of a game, the
 * storage of a mod. Each part of the app that keeps something says here how to
 * measure it, look into it and empty it, and "What I have", developer mode and
 * uninstalling need to know nothing more.
 */
export type Keeper = {
  /** In bytes. */
  size: (id: string) => Promise<number>;
  /** To be read by whoever made it. */
  all: (id: string) => Promise<Record<string, unknown>>;
  empty: (id: string) => Promise<void>;
  /** It was taken away, and is no longer among what is installed: what that version kept, and anything else of it. Without this, `empty` does. */
  drop?: (id: string, channel: Channel) => Promise<void>;
};

const keepers = new Map<Kind, Keeper>();

export function keepsFor(kind: Kind, keeper: Keeper): void {
  keepers.set(kind, keeper);
}

export const keptSize = async (kind: Kind, id: string): Promise<number> => (await keepers.get(kind)?.size(id).catch(() => 0)) ?? 0;
export const keptIn = async (kind: Kind, id: string): Promise<Record<string, unknown>> => (await keepers.get(kind)?.all(id).catch(() => ({}))) ?? {};
export const emptyKept = async (kind: Kind, id: string): Promise<void> => {
  await keepers.get(kind)?.empty(id);
};
export const dropKept = async (kind: Kind, id: string, channel: Channel = 'public'): Promise<void> => {
  const keeper = keepers.get(kind);
  await (keeper?.drop ? keeper.drop(id, channel) : keeper?.empty(id));
};
