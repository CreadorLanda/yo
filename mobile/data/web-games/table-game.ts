import { router } from 'expo-router';

import { getBaseUrl } from '@/data/api/client';
import { getCreation } from '@/data/api/creations';
import { getTesting } from '@/data/api/testing';
import type { WebOfTable } from '@/data/api/play';
import { allowTests, devMode } from '@/data/creations/dev-mode';
import { bringCreation, haveCreation, sayCannot } from '@/data/creations/flow';
import { examine, versionOf } from '@/data/creations/install';
import { installed } from '@/data/creations/installed';
import { isHouse, readCreation, type Creation } from '@/data/creations/model';
import { readTest } from '@/data/creations/testing-model';
import { holdAccount } from '@/data/creations/sitting';
import { acceptMore, lookForUpdate, waitsFor } from '@/data/creations/updates';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { gameOf } from '@/data/web-games/creators';
import type { WebGame } from '@/data/web-games/model';
import { loadWebGames, webGame } from '@/data/web-games/store';
import { t } from '@/i18n';

/** The game of a table, if it is the very version that the table began with. */
export const isOfTable = (game: WebGame, { id, build }: Pick<WebOfTable, 'id' | 'build'>): boolean =>
  // Ours have it in their address.
  game.id === id && (isHouse(id) ? game.url.includes(`/${build}/`) : game.build === build);

/** What a new table is to be of, when it is not of what is in the gallery. */
export const buildToOpen = (game: Pick<WebGame, 'channel' | 'build'>): string | undefined => (game.channel ? game.build : undefined);

/** A table is of a version under test, and this person is not in the test. They are told whom to ask, or that they were asked already. */
export async function sayTestOnly({ id, name, by = '', channel }: WebOfTable): Promise<void> {
  const trial = channel === 'beta' ? readTest(await getTesting(id).catch(() => null), getBaseUrl()) : null;
  const invited = trial?.state === 'invited';
  appAlert(
    t(channel === 'dev' ? 'webgames.dev_title' : 'webgames.test_title', { name }),
    t(channel === 'dev' ? 'webgames.dev_body' : invited ? 'webgames.test_invited' : 'webgames.test_body', { name, by: by || t('webgames.test_someone') }),
    invited
      ? [
          { text: t('webgames.not_now'), style: 'cancel' },
          { text: t('webgames.test_see'), onPress: () => router.push({ pathname: '/testing/[id]', params: { id } }) },
        ]
      : undefined,
  );
}

/** What is under test runs only where tests are on. Whoever turned them off, or makes the game and never tested one, is asked and not told that something is over. */
const testsOn = (): Promise<boolean> =>
  devMode().tests
    ? Promise.resolve(true)
    : new Promise((done) => {
        appAlert(t('creations.state_tests'), t('creations.stop_tests'), [
          { text: t('webgames.not_now'), style: 'cancel', onPress: () => done(false) },
          {
            text: t('creations.tests_on'),
            onPress: () => {
              allowTests(true);
              done(true);
            },
          },
        ]);
      });

const bring = async (c: Creation): Promise<WebGame | null> => {
  const it = await bringCreation(c, ['beta']);
  return it && gameOf(it);
};

/**
 * The page that everybody at a table runs: the version it began with, whether this
 * phone has a newer one or an older one. Null when it cannot be opened here, and
 * then the person was told why.
 */
export async function gameOfTable(web: WebOfTable): Promise<WebGame | null> {
  const { id, build, name, channel = 'public' } = web;
  if (isHouse(id)) {
    const here = () => {
      const g = webGame(id);
      return g && isOfTable(g, { id, build }) ? g : null;
    };
    if (!here()) await loadWebGames({ now: true });
    if (!here()) showToast(t('webgames.old_build'), 'error');
    return here();
  }
  const held = holdAccount();
  const it = installed(id) ?? (channel === 'public' ? await haveCreation(id, name) : null);
  if (it?.build === build) return it.channel !== 'beta' || (await testsOn()) ? gameOf(it) : null;
  if (!it && channel === 'public') return null;
  // From a computer there is only what is open on this very phone.
  const c = channel === 'dev' ? null : readCreation(await getCreation(id, build).catch(() => null), getBaseUrl());
  if (held.aborted) return null;
  if (!c && channel !== 'public') {
    await sayTestOnly(web);
    return null;
  }
  if (channel === 'beta' && !(await testsOn())) return null;
  if (c && !it) return bring(c);
  const seen = c && (await examine(c, [channel]));
  if (held.aborted) return null;
  if (!it || !c || !seen?.ok) {
    sayCannot(name, seen && !seen.ok ? seen.why : 'away', seen && !seen.ok ? seen.reason : undefined);
    return null;
  }
  const version = versionOf(c, seen);
  if (waitsFor(it, version)) {
    // It wants more than it was allowed, or is for older people. The person sees what is new before anything of it opens.
    if (channel === 'beta') return bring(c);
    await lookForUpdate(id);
    if (!(await acceptMore(id))) return null;
    const now = installed(id);
    return now?.build === build ? gameOf(now) : null;
  }
  // Only for this table: what is installed stays as it is.
  const { closed: _closed, ...rest } = it;
  return gameOf({ ...rest, ...version });
}
