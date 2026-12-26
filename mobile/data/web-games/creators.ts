import { allInstalled, installed, installedUnder, type Installed } from '@/data/creations/installed';
import { keepsFor } from '@/data/creations/kept';
import { manifestName, readManifest } from '@/data/creations/manifest';
import type { Item } from '@/data/creations/model';
import { onRunning, stopped } from '@/data/creations/running';
import { sealFiles } from '@/data/creations/seal';
import { threadOf } from '@/data/creations/thread';
import { seatsIn, type WebGame } from '@/data/web-games/model';
import { nameCreatorGames } from '@/data/web-games/names';
import { alsoPlay, boxText, dropBox, emptyBox } from '@/data/web-games/store';

/**
 * The games of creators that this person said yes to, as web games: in the same
 * list, on the same cards and on the same stage as ours. What opens is the
 * address that was sealed. Somebody who said no to the network gets the one of
 * the same files that has none.
 */

/** The page of a game with what was allowed. Null when it only has one that talks to the network, and that was refused. */
export function folderOf(it: Pick<Installed, 'url' | 'closed' | 'permissions' | 'grants'>): string | null {
  if (!it.permissions.includes('network') || it.grants.network?.yes) return it.url;
  return it.closed ?? null;
}

export function gameOf(it: Installed): WebGame | null {
  if (it.kind !== 'game') return null;
  const manifest = readManifest(it.manifest, { id: it.id, kind: 'game', release: it.release, files: sealFiles(it.sealed), permissions: it.permissions, network: it.network });
  const url = folderOf(it);
  if (!manifest?.game || !url) return null;
  return {
    id: it.id,
    release: it.release,
    name: it.name,
    about: it.about,
    url,
    page: url + manifest.game.entry,
    cover: manifest.game.cover ?? manifest.icon ?? manifestName('game'),
    line: manifest.game.line ?? threadOf(it.id),
    landscape: manifest.game.landscape,
    ageRating: `${it.age}+`,
    size: it.size,
    asks: manifest.permissions,
    seats: seatsIn(manifest.permissions, manifest.game.players),
    boards: manifest.game.boards,
    by: it.by.name,
    build: it.build,
    ...(it.channel === 'public' ? {} : { channel: it.channel }),
    ...(boxOf(it) === it.id ? {} : { keeps: boxOf(it) }),
  };
}

/** What it keeps while it is tried, or tested, is not mixed with what the person has in it: a test can break what it finds. */
const boxOf = (it: Pick<Installed, 'id' | 'channel' | 'over'>): string => (it.over || it.channel === 'dev' ? `dev.${it.id}` : it.channel === 'beta' ? `test.${it.id}` : it.id);
const boxNow = (id: string): string => boxOf(installed(id) ?? { id, channel: 'public' });

/** One that is not here yet, for its card in a chat: there is a picture and a name, and no page to open. */
export function pictureOf(item: Item): WebGame {
  const cover = item.cover ?? item.icon ?? '';
  const at = cover.lastIndexOf('/') + 1;
  return {
    id: item.id, release: item.release, name: item.name, about: item.about, url: cover.slice(0, at), page: '', cover: cover.slice(at),
    line: item.line ?? threadOf(item.id), landscape: false, ageRating: `${item.age}+`, size: item.size, asks: [], seats: 1, boards: [], by: item.by.name,
  };
}

let games: readonly WebGame[] = [];
const known = new Map<string, { of: Installed; game: WebGame | null }>();

/** The same list while nothing in it changed, since it is asked for each time anything is drawn. */
function read(): readonly WebGame[] {
  const next = allInstalled().flatMap((it) => {
    if (it.kind !== 'game' || stopped(it)) return [];
    const had = known.get(it.id);
    // Reading a manifest is not free.
    const game = had?.of === it ? had.game : gameOf(it);
    known.set(it.id, { of: it, game });
    return game ? [game] : [];
  });
  if (next.length !== games.length || next.some((g, i) => g !== games[i])) {
    games = next;
    nameCreatorGames(games);
  }
  return games;
}

/** From here on they are in the list of web games, and what each keeps is known to "What I have". */
export function playCreatorGames(): void {
  alsoPlay({ all: read, on: onRunning });
  keepsFor('game', {
    size: async (id) => (boxText(boxNow(id)) === '{}' ? 0 : boxText(boxNow(id)).length),
    all: async (id) => JSON.parse(boxText(boxNow(id))) as Record<string, unknown>,
    empty: (id) => emptyBox(boxNow(id)),
    // Of the one that is installed, whatever lies over it at that moment.
    drop: (id) => dropBox(boxOf(installedUnder(id) ?? { id, channel: 'public' })),
  });
}
