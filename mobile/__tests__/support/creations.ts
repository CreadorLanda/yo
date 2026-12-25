import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import nacl from 'tweetnacl';

import type { Sealed } from '../../data/creations/model';
import { keyName, treeHash } from '../../data/creations/seal';

/** The server's end of the seals, for the tests: it signs whatever it is given, true or not. */
export const signer = (seed = 1) => nacl.sign.keyPair.fromSeed(new Uint8Array(32).fill(seed));
export const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
export const hashOf = (text: string) => bytesToHex(sha256(utf8ToBytes(text)));

export function sign(purpose: string, text: string, by = signer()): { text: string; signature: string; key: string } {
  return { text, signature: base64(nacl.sign.detached(utf8ToBytes(`${purpose}\n${text}`), by.secretKey)), key: keyName(by.publicKey) };
}

type Files = Record<string, string>;
export const filesOf = (files: Files) => Object.fromEntries(Object.entries(files).map(([path, text]) => [path, [hashOf(text), utf8ToBytes(text).length]]));

/** The body of a true seal for these files, to be bent out of shape by a test. */
export function sealBody(files: Files, more: Record<string, unknown> = {}): Record<string, unknown> {
  const list = filesOf(files);
  const entries = Object.entries(list).map(([path, [hash, size]]) => [path, { hash: hash as string, size: size as number }] as const);
  return {
    format: 'zwo.seal', version: 1, id: 'ao.exemplo.corrida', kind: 'game', release: '1.2.0', build: '0b1f2c3d-0000-4000-8000-000000000001',
    channel: 'public', creator: 'exemplo', hash: treeHash(entries), size: entries.reduce((n, [, f]) => n + f.size, 0),
    permissions: ['rooms'], network: [], age_rating: '9+', files: list, sealed_at: '2026-12-25T20:00:00Z', expires_at: null, ...more,
  };
}

export function seal(body: Record<string, unknown> | string, by = signer(), purpose = 'zwo.seal.v1'): Sealed {
  const { text, signature, key } = sign(purpose, typeof body === 'string' ? body : JSON.stringify(body), by);
  return { seal: text, signature, key };
}
