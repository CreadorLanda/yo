import { expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import nacl from 'tweetnacl';

import { DecryptError, E2EE, type KeyServer, type PreKeyBundle, type UploadKeysRequest } from '../src/crypto';
import { MemoryStore } from '../src/store';
import { MAX_WEBHOOK_BODY_BYTES, webhookHandler } from '../src/webhook';

class FakeServer {
  bundles = new Map<string, UploadKeysRequest>();
  senderKeys = new Map<string, { user_id: string; epoch: number; ciphertext: string; for: string }[]>();
  tamper: ((b: PreKeyBundle) => PreKeyBundle) | null = null;
  keyServer(username: string, userId: string): KeyServer {
    return {
      uploadKeys: async (b) => {
        this.bundles.set(username, b);
        return { one_time_remaining: b.one_time_pre_keys.length };
      },
      bundle: async (u): Promise<PreKeyBundle> => {
        const b = this.bundles.get(u);
        if (!b) throw new Error('404');
        const out: PreKeyBundle = {
          identity_key: b.identity_key,
          signed_pre_key: { ...b.signed_pre_key },
          one_time_pre_key: b.one_time_pre_keys[0] ?? null,
        };
        return this.tamper ? this.tamper(out) : out;
      },
      fetchSenderKeys: async (chatId) => ({
        epoch: 1,
        keys: (this.senderKeys.get(chatId) ?? []).filter((k) => k.for === userId),
      }),
      publishSenderKeys: async (chatId, epoch, entries) => {
        const list = this.senderKeys.get(chatId) ?? [];
        for (const e of entries) list.push({ user_id: userId, epoch, ciphertext: e.ciphertext, for: e.user_id });
        this.senderKeys.set(chatId, list);
      },
    };
  }
}

async function party(server: FakeServer, id: string, username: string) {
  const e = new E2EE(new MemoryStore(), id, server.keyServer(username, id));
  await e.publishKeys();
  return e;
}

test('MITM substitui o SPK e o handshake é recusado', async () => {
  const server = new FakeServer();
  const ana = await party(server, 'ana-id', 'ana');
  await party(server, 'bot-id', 'helper_bot');
  const attacker = nacl.box.keyPair();
  server.tamper = (b) => ({
    ...b,
    signed_pre_key: { ...b.signed_pre_key, public_key: Buffer.from(attacker.publicKey).toString('base64url') },
  });
  await expect(ana.encrypt('bot-id', 'oi', 'helper_bot')).rejects.toThrow('spk_signature_invalid');
});

test('signature vazia ou corrompida é recusada', async () => {
  const server = new FakeServer();
  const ana = await party(server, 'ana-id', 'ana');
  await party(server, 'bot-id', 'helper_bot');
  server.tamper = (b) => ({ ...b, signed_pre_key: { ...b.signed_pre_key, signature: '' } });
  await expect(ana.encrypt('bot-id', 'oi', 'helper_bot')).rejects.toThrow('spk_signature_invalid');
  server.tamper = (b) => ({ ...b, signed_pre_key: { ...b.signed_pre_key, signature: 'aaaa' } });
  await expect(ana.encrypt('bot-id', 'oi', 'helper_bot')).rejects.toThrow('spk_signature_invalid');
});

test('replay directo e de grupo são rejeitados; fora de ordem na janela abre', async () => {
  const server = new FakeServer();
  const ana = await party(server, 'ana-id', 'ana');
  const bot = await party(server, 'bot-id', 'helper_bot');
  const a = await ana.encrypt('bot-id', 'a', 'helper_bot');
  const b = await ana.encrypt('bot-id', 'b');
  const c = await ana.encrypt('bot-id', 'c');
  expect(await bot.decrypt('ana-id', c)).toBe('c');
  expect(await bot.decrypt('ana-id', a)).toBe('a');
  expect(await bot.decrypt('ana-id', b)).toBe('b');
  await expect(bot.decrypt('ana-id', b)).rejects.toBeInstanceOf(DecryptError);

  const members = [
    { user_id: 'ana-id', username: 'ana' },
    { user_id: 'bot-id', username: 'helper_bot' },
  ];
  const g = await ana.encryptForGroup('g1', 'grupo', 1, members);
  expect(await bot.decryptGroup('g1', g)).toBe('grupo');
  await expect(bot.decryptGroup('g1', g)).rejects.toBeInstanceOf(DecryptError);
});

test('ping-pong replay A→B→A→B no mesmo n é sempre rejeitado', async () => {
  const server = new FakeServer();
  const anaStore = new MemoryStore();
  const ana = new E2EE(anaStore, 'ana-id', server.keyServer('ana', 'ana-id'));
  await ana.publishKeys();
  const bot = await party(server, 'bot-id', 'helper_bot');

  const envelopeA = await ana.encrypt('bot-id', 'nota-a', 'helper_bot');
  const sess = await anaStore.get<{ sendN: number }>('session:bot-id');
  sess!.sendN = 0;
  await anaStore.set('session:bot-id', sess);
  const envelopeB = await ana.encrypt('bot-id', 'nota-b');
  expect(envelopeA).not.toBe(envelopeB);

  expect(await bot.decrypt('ana-id', envelopeA)).toBe('nota-a');
  expect(await bot.decrypt('ana-id', envelopeB)).toBe('nota-b');
  await expect(bot.decrypt('ana-id', envelopeA)).rejects.toBeInstanceOf(DecryptError);
  await expect(bot.decrypt('ana-id', envelopeB)).rejects.toBeInstanceOf(DecryptError);
  await expect(bot.decrypt('ana-id', envelopeA)).rejects.toBeInstanceOf(DecryptError);
});

test('a chave do grupo abre depois de muitas mensagens diretas da mesma pessoa', async () => {
  const server = new FakeServer();
  const ana = await party(server, 'ana-id', 'ana');
  const bot = await party(server, 'bot-id', 'helper_bot');
  const members = [
    { user_id: 'ana-id', username: 'ana' },
    { user_id: 'bot-id', username: 'helper_bot' },
  ];
  const g = await ana.encryptForGroup('g1', 'grupo', 1, members);
  for (let i = 0; i < 80; i += 1) {
    expect(await bot.decrypt('ana-id', await ana.encrypt('bot-id', `m${i}`, 'helper_bot'))).toBe(`m${i}`);
  }
  expect(await bot.decryptGroup('g1', g)).toBe('grupo');
});

test('quem recomeça a sessão é lido, por muito que se tenha falado antes', async () => {
  const server = new FakeServer();
  const store = new MemoryStore();
  const ana = new E2EE(store, 'ana-id', server.keyServer('ana', 'ana-id'));
  await ana.publishKeys();
  const bot = await party(server, 'bot-id', 'helper_bot');
  let late = '';
  for (let i = 0; i < 80; i += 1) {
    late = await ana.encrypt('bot-id', `m${i}`, 'helper_bot');
    if (i < 79) await bot.decrypt('ana-id', late);
  }
  // The same identity, with the session gone: counters start at zero again.
  await store.delete('session:bot-id');
  const again = await ana.encrypt('bot-id', 'de novo', 'helper_bot');
  expect(await bot.decrypt('ana-id', again)).toBe('de novo');
  expect(await bot.decrypt('ana-id', late)).toBe('m79');
  const next = await ana.encrypt('bot-id', 'e mais');
  expect(await bot.decrypt('ana-id', next)).toBe('e mais');
  await expect(bot.decrypt('ana-id', again)).rejects.toBeInstanceOf(DecryptError);
});

test('webhook com corpo acima de 1 MiB é rejeitado', async () => {
  const handler = webhookHandler('secret', async () => {});
  const huge = 'x'.repeat(MAX_WEBHOOK_BODY_BYTES + 8);
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = `sha256=${createHmac('sha256', 'secret').update(`${ts}.${huge}`).digest('hex')}`;
  const res = await handler(
    new Request('https://bot.example/hook', {
      method: 'POST',
      headers: {
        'content-length': String(Buffer.byteLength(huge)),
        'x-zwosocial-timestamp': ts,
        'x-zwosocial-signature': sig,
      },
      body: huge,
    }),
  );
  expect(res.status).toBe(413);
});
