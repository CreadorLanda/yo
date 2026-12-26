/**
 * The pair that signs creations in this proof, and nowhere else: made from words that
 * everybody can read, so the server of one job and the app of another have the same.
 * Written as lines of an environment file.
 */
import { Buffer } from 'node:buffer';
import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';

const seed = createHash('sha256').update('app-proof: not a secret, and trusted by no phone of anybody').digest();
const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]), format: 'der', type: 'pkcs8' });
const open = createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32);
console.log(`CREATIONS_SIGNING_KEY=${seed.toString('base64')}`);
console.log(`EXPO_PUBLIC_CREATION_KEYS=${open.toString('base64')}`);
