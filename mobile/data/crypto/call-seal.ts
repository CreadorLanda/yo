import nacl from 'tweetnacl';

import './prng';

import { getGroup } from '@/data/api/groups';

import { bytesToB64url } from './encoding';
import { decryptFromPeer, encryptForPeerOrFail, isEnvelope } from './session';

/** What a call with several people begins under, and only this phone has. */
export const keyOfNobody = (): string => bytesToB64url(nacl.randomBytes(32));

/** How the key of a call with several people goes from one to another: as a message between the two. */
export function callSeals(chatId: string) {
  let names: Promise<Map<string, string>> | null = null;
  const nameOf = async (who: string): Promise<string | undefined> => {
    names ??= getGroup(chatId).then(
      (g) => new Map((g.members ?? []).flatMap((m) => (m.username ? [[m.user_id, m.username] as const] : []))),
      () => new Map<string, string>(),
    );
    const name = (await names).get(who);
    // They came into the group after, or it could not be read. It is looked for again the next time.
    if (!name) names = null;
    return name;
  };
  return {
    sealTo: async (who: string, text: string) => encryptForPeerOrFail(who, text, { peerUsername: await nameOf(who) }),
    openFrom: async (who: string, box: string) => {
      // A key that nobody sealed is from nobody.
      if (!isEnvelope(box)) throw new Error('not_sealed');
      return (await decryptFromPeer(who, box)) ?? '';
    },
  };
}
