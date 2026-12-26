import { getBaseUrl } from '@/data/api/client';
import { getCreation } from '@/data/api/creations';
import type { WebOfTable } from '@/data/api/play';
import { haveCreation, sayCannot } from '@/data/creations/flow';
import { examine, versionOf } from '@/data/creations/install';
import { installed } from '@/data/creations/installed';
import { isHouse, readCreation } from '@/data/creations/model';
import { newlyAsked } from '@/data/creations/permissions';
import { acceptMore, lookForUpdate } from '@/data/creations/updates';
import { showToast } from '@/data/toast-store';
import { gameOf } from '@/data/web-games/creators';
import type { WebGame } from '@/data/web-games/model';
import { loadWebGames, webGame } from '@/data/web-games/store';
import { t } from '@/i18n';

/** The game of a table, if it is the very version that the table began with. */
export const isOfTable = (game: WebGame, { id, build }: Pick<WebOfTable, 'id' | 'build'>): boolean => {
  if (game.id !== id) return false;
  // Ours have it in their address. One of a creator is asked for by what is installed.
  return isHouse(id) ? game.url.includes(`/${build}/`) : installed(id)?.build === build && installed(id)?.url === game.url;
};

/**
 * The page that everybody at a table runs: the version it began with, whether this
 * phone has a newer one or an older one. Null when it cannot be opened here, and
 * then the person was told why.
 */
export async function gameOfTable({ id, build, name }: WebOfTable): Promise<WebGame | null> {
  if (isHouse(id)) {
    const here = () => {
      const g = webGame(id);
      return g && isOfTable(g, { id, build }) ? g : null;
    };
    if (!here()) await loadWebGames({ now: true });
    if (!here()) showToast(t('webgames.old_build'), 'error');
    return here();
  }
  const it = await haveCreation(id, name);
  if (!it) return null;
  if (it.build === build) return gameOf(it);
  const c = readCreation(await getCreation(id, build).catch(() => null), getBaseUrl());
  const seen = c && (await examine(c, [it.channel === 'dev' ? 'public' : it.channel]));
  if (!c || !seen?.ok) {
    sayCannot(it.name, seen && !seen.ok ? seen.why : 'away', seen && !seen.ok ? seen.reason : undefined);
    return null;
  }
  const version = versionOf(c, seen);
  const more = newlyAsked(it, version);
  if (more.permissions.length || more.hosts.length) {
    // It wants more than it was allowed. The person sees what is new before anything of it opens.
    await lookForUpdate(id);
    if (!(await acceptMore(id))) return null;
    const now = installed(id);
    return now?.build === build ? gameOf(now) : null;
  }
  const { closed: _closed, ...rest } = it;
  return gameOf({ ...rest, ...version });
}
