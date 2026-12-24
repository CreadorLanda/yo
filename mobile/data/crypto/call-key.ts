import { bootstrapAuth, getCurrentUser, storedSession } from '@/data/auth-store';
import { phoneIsLocked } from '@/data/phone-lock';

import { MAX_CALL_KEYS, savedCallKey, saveCallKeys } from './call-key-store';
import { b64urlToBytes, bytesToB64url } from './encoding';
import { deriveSharedSecret, loadSession } from './session';

/**
 * The key that encrypts a call's audio and video.
 *
 * LiveKit relays media it cannot read when the participants hold a shared
 * key it was never given. That key is derived here, on the devices, from the
 * pairwise session the chat already uses — so a call is protected by exactly
 * the same secret as the messages in it, and the SFU sits in the middle
 * forwarding noise.
 *
 * Derived rather than transmitted. Sending a call key over the signalling
 * channel would put it in reach of the server that signs the join tokens,
 * which is the one participant nobody agreed to include.
 */
export async function callKeyFor(chatId: string, peerUserId: string): Promise<string | null> {
  // Answered from the lock screen of an iPhone, or before the app is up: the
  // session cannot be read yet, so the key kept for this comes first.
  if (!getCurrentUser() || (await phoneIsLocked())) {
    const user = await storedSession();
    const kept = user ? await savedCallKey(user.id, chatId) : null;
    if (kept) return kept;
    // With no key the call must fail and not go on without one: the other side
    // encrypts, and this one would hear noise.
    if (await phoneIsLocked()) throw new Error('call_key_locked');
    // Session records are per account: without it, the read finds nothing.
    await bootstrapAuth();
  }
  return deriveCallKey(chatId, peerUserId);
}

async function deriveCallKey(chatId: string, peerUserId: string): Promise<string | null> {
  const session = await loadSession(peerUserId);
  if (!session) return null;

  // Bound to the room: two chats with the same peer must not share a call
  // key, and neither must two calls in the same chat reuse one after a
  // re-key of the underlying session.
  const secret = deriveSharedSecret(b64urlToBytes(session.rootKey), `call:${chatId}`);
  return bytesToB64url(secret);
}

/** What `keepCallKeys` needs to know of a chat. */
type DirectChat = { id: string; type: string; peer_user_id?: string | null };

/**
 * Keep the media keys of the most recent direct chats for a locked iPhone.
 * Called with the chat list, so a session made again since is kept up to date.
 * Best effort: a failure costs one call that cannot be answered while locked.
 */
export async function keepCallKeys(chats: DirectChat[]): Promise<void> {
  const user = getCurrentUser();
  if (!user || !isIOS()) return;
  try {
    const keys: { chatId: string; key: string }[] = [];
    for (const chat of chats) {
      if (keys.length === MAX_CALL_KEYS) break;
      if (chat.type === 'group' || !chat.peer_user_id) continue;
      const key = await deriveCallKey(chat.id, chat.peer_user_id);
      if (key) keys.push({ chatId: chat.id, key });
    }
    // Signed out, or another account, while the sessions were being read.
    if (getCurrentUser()?.id !== user.id) return;
    await saveCallKeys(user.id, keys);
  } catch (err) {
    console.warn('[call] keys not kept for a locked phone:', err);
  }
}

// Read lazily and guarded: the unit tests load this outside React Native.
function isIOS(): boolean {
  try {
    return (require('react-native') as typeof import('react-native')).Platform.OS === 'ios';
  } catch {
    return false;
  }
}

/** Present for the caller to show that the media really is protected. */
export function callKeyFingerprint(key: string): string {
  const b = b64urlToBytes(key);
  return Array.from(b.slice(0, 4))
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}
