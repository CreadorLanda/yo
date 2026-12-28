// Must come first: tweetnacl needs a random source installed before any
// key generation runs. See ./prng.
import './prng';

export {
  clearDeviceKeys,
  ensureKeysPublished,
  getIdentityPublic,
  getPublishedIdentity,
  loadDeviceKeys,
  maybeRefillKeys,
  safetyNumber,
} from './device-keys';
export { verifySpkSignature } from './identity';
export { acceptLiveEnvelope, clearLiveEnvelopes } from './replay';
export {
  clearSession,
  clearSessionCache,
  decryptFromPeer,
  ensurePeerIdentityCurrent,
  // encryptForPeer is deliberately not exported. Its callers each wrapped it
  // in a try/catch that sent the plaintext instead, three times over. The
  // only encryption entry point outside this module is the one that refuses.
  encryptForPeerOrFail,
  deriveSharedSecret,
  E2EEUnavailable,
  establishSessionAsInitiator,
  forgetIdentityChecks,
  isEnvelope,
  loadSession,
} from './session';

export {
  answerKeyRequest,
  clearGroupKeyCache,
  decryptFromGroup,
  encryptForGroup,
  groupEpoch,
  invalidateGroupEpoch,
  isGroupEnvelope,
  offerOwnKey,
  onKeysChanged,
  requestMissingGroupKey,
  syncGroupKeys,
} from './group-session';

export { assertPRNG, installPRNG } from './prng';

import { clearCallKeys } from './call-key-store';
import { clearDeviceKeys } from './device-keys';
import { clearGroupKeyCache } from './group-session';
import { clearLiveEnvelopes } from './replay';
import { clearAllSessions, clearSessionCache } from './session';
import { clearPushKeys } from '@/data/push-keys';

/**
 * Drop every scrap of E2EE state belonging to the account signing out.
 *
 * Explicit logout and a different account signing in both land here (via
 * resetAllStores). Device keys, pairwise sessions and the in-memory caches
 * go. A session the *server* ended (`dropEndedSession`) does not call this:
 * the same person can come back and still open what is on the phone.
 *
 * The SQLCipher key and the secrets table are cleared by wipeLocalHistory,
 * which resetAllStores runs immediately after this.
 */
export async function clearE2EEState(): Promise<void> {
  clearSessionCache();
  clearGroupKeyCache();
  clearLiveEnvelopes();
  clearPushKeys();
  await clearCallKeys();
  await clearAllSessions().catch(() => {});
  await clearDeviceKeys().catch(() => {});
}
