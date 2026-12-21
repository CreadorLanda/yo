import { expect, test } from 'bun:test';
import nacl from 'tweetnacl';

import type { DeviceKeyMaterial } from '@/data/crypto/device-keys';
import {
  isValidPin,
  mergeDeviceMaterial,
  mergeSession,
  openBackup,
  parseKdf,
  sealBackup,
  sealingKey,
  stretchPin,
  type BackupPayload,
} from '@/data/crypto/key-backup';
import type { SessionRecord } from '@/data/crypto/session';

const FAST = 'scrypt:10:8:1';

function material(tag: string, otks: string[]): DeviceKeyMaterial {
  return {
    identityPublic: `ik-${tag}`,
    identitySecret: `iks-${tag}`,
    signedPreKeyId: 1,
    signedPreKeyPublic: `spk-${tag}`,
    signedPreKeySecret: `spks-${tag}`,
    signedPreKeySignature: `sig-${tag}`,
    oneTimeSecrets: Object.fromEntries(otks.map((id) => [id, `otk-${tag}-${id}`])),
    usedOtkSecrets: { [`u${tag}`]: `used-${tag}` },
    nextOtkId: 100,
    uploadedAt: '2026-12-01T00:00:00Z',
  };
}

test('a PIN is six digits', () => {
  expect(isValidPin('123456')).toBe(true);
  expect(isValidPin('12345')).toBe(false);
  expect(isValidPin('12345a')).toBe(false);
});

test('only bounded scrypt parameters are accepted', () => {
  expect(parseKdf('scrypt:14:8:1')).toEqual({ N: 16384, r: 8, p: 1 });
  expect(parseKdf('scrypt:30:8:1')).toBeNull();
  expect(parseKdf('argon2:1')).toBeNull();
});

test('the same PIN and salt stretch the same, a different PIN does not', async () => {
  const salt = new Uint8Array(16).fill(3);
  const a = await stretchPin('123456', salt, FAST);
  const b = await stretchPin('123456', salt, FAST);
  const c = await stretchPin('123457', salt, FAST);
  expect(a.authKey).toEqual(b.authKey);
  expect(a.pinKey).toEqual(b.pinKey);
  expect(a.authKey).not.toEqual(a.pinKey);
  expect(a.authKey).not.toEqual(c.authKey);
});

test('a backup opens only with the PIN half and the server share together', async () => {
  const { pinKey } = await stretchPin('123456', new Uint8Array(16), FAST);
  const share = nacl.randomBytes(32);
  const payload: BackupPayload = {
    v: 1,
    createdAt: '2026-12-21T00:00:00Z',
    writeToken: 'tok',
    device: material('a', ['1']),
    sessions: [],
    groupKeys: { 'c.s.1': '{}' },
  };
  const sealed = sealBackup(payload, sealingKey(pinKey, share));
  expect(openBackup(sealed, sealingKey(pinKey, share))).toEqual(payload);
  expect(openBackup(sealed, sealingKey(pinKey, nacl.randomBytes(32)))).toBeNull();
  const other = await stretchPin('654321', new Uint8Array(16), FAST);
  expect(openBackup(sealed, sealingKey(other.pinKey, share))).toBeNull();
});

test('a restored session joins the current one without replacing its root', () => {
  const current: SessionRecord = {
    peerUserId: 'p', peerIdentityPublic: 'x', rootKey: 'now', sendN: 3, recvN: 1,
    establishedAt: '', pastRoots: ['older'],
  };
  const restored: SessionRecord = {
    peerUserId: 'p', peerIdentityPublic: 'x', rootKey: 'then', sendN: 9, recvN: 4,
    establishedAt: '', pastRoots: ['before', 'now'],
  };
  const merged = mergeSession(current, restored);
  expect(merged.rootKey).toBe('now');
  expect(merged.pastRoots).toEqual(['older', 'then', 'before']);
  expect(merged.sendN).toBe(9);
  expect(mergeSession(null, restored)).toBe(restored);
});

test('the restored identity comes back and the fresh one is kept retired', () => {
  const fresh = material('fresh', ['f1', 'f2']);
  const old = material('old', ['o1']);
  const merged = mergeDeviceMaterial(fresh, old);
  expect(merged.identityPublic).toBe('ik-old');
  expect(merged.signedPreKeySecret).toBe('spks-old');
  // The fresh pool stays the one on offer.
  expect(Object.keys(merged.oneTimeSecrets)).toEqual(['f1', 'f2']);
  expect(merged.uploadedAt).toBeUndefined();
  const retired = merged.retired ?? [];
  expect(retired.map((r) => r.identityPublic)).toEqual(['ik-fresh', 'ik-old']);
  // The old one-time keys are kept for reading.
  expect(retired[1].otk.o1).toBe('otk-old-o1');
  expect(retired[1].otk.uold).toBe('used-old');
  // Restoring the same identity changes nothing but asks to publish again.
  expect(mergeDeviceMaterial(old, old).retired).toBeUndefined();
});
