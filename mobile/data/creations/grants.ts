import { useSyncExternalStore } from 'react';

import { getCurrentUser } from '@/data/auth-store';
import { asked } from '@/data/creations/asking';
import { changeInstalled, chatGrants, installed, putChatGrant, type Shown } from '@/data/creations/installed';
import { isHouse } from '@/data/creations/model';
import { PERMISSIONS, type Permission } from '@/data/creations/permissions';
import { onRunning, stopOfId } from '@/data/creations/running';
import { firstName } from '@/data/play-model';

/**
 * The one place that says whether a creation may do something, here and now.
 * Games, mods and filters all ask here, each time, and nothing else keeps an
 * answer of its own.
 *
 *   may(id, permission, { chatId })          'yes', 'no' or 'ask', at once. Nobody is disturbed
 *   await ask(id, permission, { chatId })    true or false. The person is asked if they have to be
 *   shownTo(id)                              the name, and whether the picture and the character go with it
 *   onTakenBack(({ id, permission, chatId }) => …)
 *                                            something stopped being allowed: stop doing it. With no
 *                                            permission in it, the whole thing is to stop running
 *   useMay(id, permission, { chatId })       the same as `may`, for something on the screen
 *
 * `chatId` is needed for what is allowed chat by chat (`chat.context`,
 * `message.send`): without it the answer is no. A creation that is off, that
 * ended, or that is above the age of whoever holds the phone is told no to
 * everything. A no in a chat is kept, and only "What I have" takes it back, so
 * a mod cannot go on asking.
 */
export type Where = { chatId?: string; chatName?: string };
export type Answer = 'yes' | 'no' | 'ask';

export function may(id: string, permission: Permission, where: Where = {}): Answer {
  const about = PERMISSIONS[permission];
  if (!about) return 'no';
  // Ours are part of the app. What puts something in a chat or uses the camera is still the person's to do.
  if (isHouse(id)) return about.when === 'each' ? 'ask' : 'yes';
  const it = installed(id);
  if (!it || stopOfId(id) || !it.permissions.includes(permission)) return 'no';
  switch (about.when) {
    case 'told':
    case 'touch':
      return 'yes';
    case 'each':
      return resting(id, permission) ? 'no' : 'ask';
    case 'chat': {
      const answer = where.chatId ? chatGrants(id).find((g) => g.chatId === where.chatId && g.permission === permission) : undefined;
      return !where.chatId ? 'no' : answer ? yesOrNo(answer.yes) : 'ask';
    }
    default: {
      const answer = it.grants[permission];
      return answer ? yesOrNo(answer.yes) : 'ask';
    }
  }
}

const yesOrNo = (yes: boolean): Answer => (yes ? 'yes' : 'no');

/** After a no to something that is asked each time, it is not asked again for a while, twice as long each time. */
const refusals = new Map<string, { times: number; until: number }>();
const REST = { first: 3000, most: 10 * 60_000 };
/** Sign-out: what one said no to is asked of the next one. */
export const forgetRefusals = (): void => refusals.clear();

const resting = (id: string, permission: Permission) => Date.now() < (refusals.get(`${id} ${permission}`)?.until ?? 0);

function rest(id: string, permission: Permission, yes: boolean): void {
  const key = `${id} ${permission}`;
  if (yes) {
    refusals.delete(key);
    return;
  }
  const times = (refusals.get(key)?.times ?? 0) + 1;
  refusals.set(key, { times, until: Date.now() + Math.min(REST.most, REST.first * 2 ** (times - 1)) });
}

export async function ask(id: string, permission: Permission, where: Where = {}): Promise<boolean> {
  const now = may(id, permission, where);
  if (now !== 'ask') return now === 'yes';
  const yes = await asked({ what: 'permission', id, permission, ...where });
  // Closed without an answer: nothing was said, and the next time it is asked again.
  if (yes === null) {
    rest(id, permission, false);
    return false;
  }
  const { when } = PERMISSIONS[permission];
  if (when === 'each') rest(id, permission, yes);
  else if (when === 'chat') putChatGrant(id, where.chatId!, permission, yes);
  else setGrant(id, permission, yes);
  // It may have been switched off, or taken away, while the question was up.
  return yes && (when === 'each' ? !stopOfId(id) : may(id, permission, where) === 'yes');
}

type Taken = { id: string; permission?: Permission; chatId?: string };
const ears = new Set<(taken: Taken) => void>();

export const onTakenBack = (listener: (taken: Taken) => void): (() => void) => {
  ears.add(listener);
  return () => void ears.delete(listener);
};
const tell = (taken: Taken) => ears.forEach((hear) => hear(taken));

/** The switch of something that is asked once. Off, it stops at once. */
export function setGrant(id: string, permission: Permission, yes: boolean): void {
  const was = installed(id)?.grants[permission]?.yes;
  changeInstalled(id, (it) => ({ ...it, grants: { ...it.grants, [permission]: { yes, at: Date.now() } } }));
  if (was && !yes) tell({ id, permission });
}

/** The switch of one chat. Null: as if it had never been asked there. */
export function setChatGrant(id: string, chatId: string, permission: Permission, yes: boolean | null): void {
  const was = chatGrants(id).some((g) => g.chatId === chatId && g.permission === permission && g.yes);
  putChatGrant(id, chatId, permission, yes);
  if (was && !yes) tell({ id, permission, chatId });
}

/** The whole thing has to stop: it was removed, or a new version takes its place. */
export const tellStopped = (id: string): void => tell({ id });

/**
 * What a game or a mod is told of the person: the name they chose for it, or their first one, and whether it sees the
 * picture and the character. Under a name made up for one game the character is not theirs either: it is the same in every
 * game, and would lead from that name to the others.
 */
export function shownTo(id: string): { name: string; picture: boolean; look: boolean } {
  const me = getCurrentUser();
  const own = me ? firstName({ name: me.display_name ?? '', username: me.username }) : '';
  const shown = installed(id)?.shown;
  const picture = shown?.picture ?? true;
  return { name: shown?.name ?? own, picture, look: !shown?.name && (shown?.look ?? picture) };
}
/** It sees the character of somebody who said yes to it before anybody told them so. */
export const seesLookUntold = (id: string): boolean => !!installed(id) && installed(id)!.shown.look === undefined && shownTo(id).look;

export function setShown(id: string, shown: Shown): void {
  changeInstalled(id, (it) => ({ ...it, shown }));
}

export const useMay = (id: string, permission: Permission, where: Where = {}): Answer =>
  useSyncExternalStore(onRunning, () => may(id, permission, where), () => may(id, permission, where));
