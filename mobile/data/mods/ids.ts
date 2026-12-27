import { sha256 } from '@noble/hashes/sha2';
import { utf8ToBytes } from '@noble/hashes/utils';

/**
 * Who somebody is for one creation: always the same there, another one in the next,
 * and nothing in it leads back to the account (docs/tech/creators.md, 5.3). An
 * account has 122 random bits, so nobody can try them all. Pure.
 */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function short(text: string): string {
  const bytes = sha256(utf8ToBytes(text));
  let out = '';
  let bits = 0;
  let held = 0;
  for (const b of bytes) {
    held = (held << 8) | b;
    bits += 8;
    while (bits >= 5 && out.length < 20) {
      out += LETTERS[(held >> (bits - 5)) & 31];
      bits -= 5;
    }
    held &= (1 << bits) - 1;
  }
  return out;
}

const known = new Map<string, string>();
function once(kind: 'player' | 'look' | 'chat' | 'message', creation: string, id: string): string {
  const key = `zwo.${kind}\n${creation}\n${id}`;
  let it = known.get(key);
  if (!it) {
    if (known.size > 5000) known.clear();
    known.set(key, (it = short(key)));
  }
  return it;
}
export const personIn = (creation: string, userId: string): string => once('player', creation, userId);
/** What the character of somebody comes out of in one game alone. The game knows the id above and cannot come to this one, so it cannot tell that it is not theirs. */
export const guiseIn = (creation: string, userId: string): string => once('look', creation, userId);
/** A mod keeps things by chat, and learns nothing of the chat from this. */
export const chatIn = (creation: string, chatId: string): string => once('chat', creation, chatId);
/** One that somebody picked. Everybody's phone gives the same one the same name. */
export const messageIn = (creation: string, chatId: string, messageId: string): string => once('message', creation, `${chatId} ${messageId}`);

/** A new name for something that is about to be made: 16 letters that nobody else will come to. */
export function newKey(random: (bytes: Uint8Array) => Uint8Array): string {
  return [...random(new Uint8Array(16))].map((b) => LETTERS[b & 31].toLowerCase()).join('');
}
