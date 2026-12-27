import nacl from 'tweetnacl';

import { withAccountPin } from '@/data/account-pin-gate';
import { ApiError } from '@/data/api/client';
import {
  deleteKeyBackup,
  keyBackupStatus,
  putKeyBackupBlob,
  setupKeyBackup,
  unlockKeyBackup,
  type KeyBackupStatus,
} from '@/data/api/key-backup';
import { getCurrentUser } from '@/data/auth-store';
import { loadCachedChats } from '@/data/db/chats';
import { deleteSecret, getSecret, setSecret } from '@/data/db/secrets';
// The barrel: it installs the random source tweetnacl needs.
import { ensureKeysPublished } from '@/data/crypto';
import { loadDeviceKeys as loadMaterial, replaceDeviceKeys } from '@/data/crypto/device-keys';
import { b64urlToBytes, bytesToB64url } from '@/data/crypto/encoding';
import { exportGroupKeys, importGroupKeys } from '@/data/crypto/group-session';
import {
  DEFAULT_KDF,
  mergeDeviceMaterial,
  openBackup,
  sealBackup,
  sealingKey,
  stretchPin,
  type BackupPayload,
} from '@/data/crypto/key-backup';
import { exportSessions, importSession } from '@/data/crypto/session';
import { addImportKeys, loadImportKeys } from '@/data/import-keys';

/**
 * A copy of this account's end-to-end keys, sealed with the PIN, so a new
 * phone can open old messages. The cryptography is in data/crypto/key-backup.
 *
 * Once set up, this phone keeps the sealing key (not the PIN) and refreshes
 * the copy now and then, so it includes chats started since.
 */

type Local = { sealKey: string; writeToken: string; uploadedAt?: string };

function localKey() {
  return `e2ee.key_backup.v1.${getCurrentUser()?.id ?? 'anon'}`;
}

async function loadLocal(): Promise<Local | null> {
  try {
    const raw = await getSecret(localKey());
    return raw ? (JSON.parse(raw) as Local) : null;
  } catch {
    return null;
  }
}

/** Whether this phone keeps the account's backup up to date. */
export async function backupOnThisPhone(): Promise<boolean> {
  return !!(await loadLocal());
}

export async function backupStatus(): Promise<KeyBackupStatus> {
  return keyBackupStatus();
}

async function collect(writeToken: string): Promise<BackupPayload> {
  const device = await loadMaterial();
  if (!device) throw new Error('local_keys_missing');
  // Sessions made before the index existed are found through the chat list.
  const peers: string[] = [];
  try {
    const cached = await loadCachedChats();
    for (const c of [...cached.active, ...cached.archived]) {
      if (c.peer_user_id) peers.push(c.peer_user_id);
    }
  } catch {
    /* the index alone */
  }
  return {
    v: 1,
    createdAt: new Date().toISOString(),
    writeToken,
    device,
    sessions: await exportSessions(peers),
    groupKeys: await exportGroupKeys(),
    importKeys: await loadImportKeys(),
  };
}

/** Seal what this phone has now and store it. */
export async function uploadBackup(): Promise<void> {
  const local = await loadLocal();
  if (!local) return;
  const payload = await collect(local.writeToken);
  const sealed = sealBackup(payload, b64urlToBytes(local.sealKey));
  await putKeyBackupBlob({ write_token: local.writeToken, blob: bytesToB64url(sealed) });
  await setSecret(localKey(), JSON.stringify({ ...local, uploadedAt: new Date().toISOString() }));
}

/**
 * Make (or replace) the backup under a new PIN. Replacing one asks for the
 * account PIN; false when the person gave up there and nothing was changed.
 */
export async function setUpBackup(pin: string): Promise<boolean> {
  // Make sure there is something to back up before asking the server.
  await ensureKeysPublished();
  const salt = nacl.randomBytes(16);
  const writeToken = nacl.randomBytes(32);
  const { authKey, pinKey } = await stretchPin(pin, salt, DEFAULT_KDF);
  const request = {
    salt: bytesToB64url(salt),
    kdf: DEFAULT_KDF,
    auth_key: bytesToB64url(authKey),
    write_token: bytesToB64url(writeToken),
  };
  const res = await withAccountPin((accountPin) => setupKeyBackup(request, accountPin));
  if (!res) return false;
  const key = sealingKey(pinKey, b64urlToBytes(res.value.server_key));
  await setSecret(
    localKey(),
    JSON.stringify({ sealKey: bytesToB64url(key), writeToken: bytesToB64url(writeToken) } satisfies Local),
  );
  await uploadBackup();
  return true;
}

export type RestoreResult =
  | { kind: 'restored'; sessions: number; groups: number }
  | { kind: 'wrong'; attemptsLeft: number; lockedUntil?: string }
  | { kind: 'locked'; attemptsLeft: number; lockedUntil?: string }
  | { kind: 'wiped' }
  | { kind: 'none' }
  | { kind: 'unreadable' };

/** Try the PIN and, if it is right, bring the keys onto this phone. */
export async function restoreFromBackup(pin: string): Promise<RestoreResult> {
  const status = await keyBackupStatus();
  if (!status.exists || !status.has_blob || !status.salt || !status.kdf) return { kind: 'none' };
  if (status.locked_until) {
    return { kind: 'locked', attemptsLeft: status.attempts_left, lockedUntil: status.locked_until };
  }

  const { authKey, pinKey } = await stretchPin(pin, b64urlToBytes(status.salt), status.kdf);
  let res: { server_key: string; blob: string };
  try {
    res = await unlockKeyBackup(bytesToB64url(authKey));
  } catch (err) {
    if (err instanceof ApiError) {
      const attemptsLeft = Number(err.data?.attempts_left ?? 0);
      const lockedUntil = typeof err.data?.locked_until === 'string' ? err.data.locked_until : undefined;
      if (err.code === 'wrong_pin') return { kind: 'wrong', attemptsLeft, lockedUntil };
      if (err.code === 'locked') return { kind: 'locked', attemptsLeft, lockedUntil };
      if (err.code === 'backup_wiped') return { kind: 'wiped' };
      if (err.code === 'no_backup') return { kind: 'none' };
    }
    throw err;
  }

  const key = sealingKey(pinKey, b64urlToBytes(res.server_key));
  const payload = openBackup(b64urlToBytes(res.blob), key);
  if (!payload) return { kind: 'unreadable' };

  await replaceDeviceKeys(mergeDeviceMaterial(await loadMaterial(), payload.device));
  for (const s of payload.sessions) await importSession(s);
  const groups = await importGroupKeys(payload.groupKeys ?? {});
  await addImportKeys(payload.importKeys ?? {});

  // This phone now keeps the backup up to date, with both sets of keys in it.
  await setSecret(
    localKey(),
    JSON.stringify({ sealKey: bytesToB64url(key), writeToken: payload.writeToken } satisfies Local),
  );
  await uploadBackup().catch(() => {});
  return { kind: 'restored', sessions: payload.sessions.length, groups };
}

/**
 * Delete the backup on the server and stop updating it here. Asks for the
 * account PIN; false when the person gave up there and the backup stays.
 */
export async function turnOffBackup(): Promise<boolean> {
  if (!(await withAccountPin(deleteKeyBackup))) return false;
  await deleteSecret(localKey());
  return true;
}

const REFRESH_EVERY_MS = 12 * 60 * 60 * 1000;
let refreshing = false;

/**
 * Refresh the backup if it is stale. Cheap when it is not; called when the
 * app comes to the front. Failures wait for the next time.
 */
export async function refreshBackupIfDue(): Promise<void> {
  if (refreshing || !getCurrentUser()) return;
  refreshing = true;
  try {
    const local = await loadLocal();
    if (!local) return;
    if (local.uploadedAt && Date.now() - Date.parse(local.uploadedAt) < REFRESH_EVERY_MS) return;
    await uploadBackup();
  } catch (err) {
    // A backup replaced from another phone has another write token: this
    // phone's copy is no longer the one to update.
    if (err instanceof ApiError && (err.code === 'bad_token' || err.code === 'no_backup')) {
      await deleteSecret(localKey()).catch(() => {});
    }
  } finally {
    refreshing = false;
  }
}
