/**
 * Writes sdk/go/testdata/interop-v2.json: a person (TypeScript) seals a `v: 2`
 * direct message (#676) for the bot whose keys are in interop.json, and the
 * Go SDK must open it. Run when the direct construction changes:
 *   bun test/make-interop-v2-fixture.ts
 *
 * The bot's keys are read from interop.json rather than made here, so this
 * fixture holds only an envelope and no key material. Leave interop.json as
 * it is: its direct message is `v: 1` history the Go SDK must keep reading.
 */
import { readFileSync, writeFileSync } from 'node:fs';

import { E2EE, type KeyServer, type PreKeyBundle, type UploadKeysRequest } from '../src/crypto';
import { MemoryStore } from '../src/store';

const v1 = JSON.parse(readFileSync(new URL('../../go/testdata/interop.json', import.meta.url), 'utf8'));

const bundles = new Map<string, UploadKeysRequest>();
const server = (username: string): KeyServer => ({
  uploadKeys: async (b) => {
    bundles.set(username, b);
    return { one_time_remaining: b.one_time_pre_keys.length };
  },
  bundle: async (u): Promise<PreKeyBundle> => {
    const b = bundles.get(u)!;
    return { identity_key: b.identity_key, signed_pre_key: b.signed_pre_key, one_time_pre_key: b.one_time_pre_keys.shift() ?? null };
  },
  fetchSenderKeys: async () => ({ epoch: 1, keys: [] }),
  publishSenderKeys: async () => {},
});

const botStore = new MemoryStore();
await botStore.set('keys', v1.botKeys);
const bot = new E2EE(botStore, 'bot-id', server('helper_bot'));
const ana = new E2EE(new MemoryStore(), 'ana-id', server('ana'));
await bot.publishKeys();
await ana.publishKeys();

const direct = await ana.encrypt('bot-id', 'olá bot — /remind what:"água"', 'helper_bot');
writeFileSync(new URL('../../go/testdata/interop-v2.json', import.meta.url), JSON.stringify({ direct }, null, 2) + '\n');
console.log('wrote interop-v2.json');
