import { describe, expect, test } from 'bun:test';
import { createHash } from 'node:crypto';

import { decodeTextBody, encodeTextBody, textOfBody } from '../data/link-preview';
import { modCommands, modValues, writtenCommand } from '../data/mods/commands';
import type { Offering } from '../data/mods/crew';
import { NO_OFFERS, Refused } from '../data/mods/host';
import { chatIn, messageIn, newKey, personIn } from '../data/mods/ids';
import { readModRef } from '../data/mods/message';
import { allowedUrl, askNet, type Get } from '../data/mods/net';
import { pictureSize } from '../data/mods/picture-size';

const REF = { id: 'ao.neto.dado', v: '1.2.0', n: 'Dado', t: 'dado', d: { n: 5 }, k: 'abcdefgh' };

describe('what a message says of its mod', () => {
  test('goes beside the words, and an app without mods reads the words', () => {
    const body = encodeTextBody('Saiu 5', null, null, undefined, undefined, undefined, REF);
    expect(decodeTextBody(body)).toEqual({ text: 'Saiu 5', mod: REF });
    expect(textOfBody(body)).toBe('Saiu 5');
    // With no type they are only words, and it is still said where they came from.
    expect(decodeTextBody(encodeTextBody('Olá', null, null, undefined, undefined, undefined, { id: REF.id, v: '1.0.0', n: 'Dado' }))).toEqual({ text: 'Olá', mod: { id: REF.id, v: '1.0.0', n: 'Dado' } });
  });

  test('is read as the word of somebody else', () => {
    for (const bad of [null, 'x', [], {}, { ...REF, id: 'x' }, { ...REF, id: '../x.y' }, { ...REF, v: '1' }, { ...REF, n: '' }, { ...REF, n: 5 }, { ...REF, t: 'A B' }, { ...REF, t: 5 }, { ...REF, k: '' }, { ...REF, k: 'x'.repeat(30) }, { ...REF, d: 'x'.repeat(17_000) }])
      expect(readModRef(bad)).toBeNull();
    // A name that turns around what comes after it, or has another line in it.
    expect(readModRef({ ...REF, n: 'Zwo\u202E\nOficial' })?.n).toBe('Zwo Oficial');
    expect(readModRef({ ...REF, n: 'x'.repeat(200) })?.n).toHaveLength(40);
    expect(readModRef({ ...REF, more: 1 })).toEqual(REF);
  });
});

describe('who is who', () => {
  test('the same person is somebody else in the next mod, and nothing leads back', () => {
    const [a, b] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
    expect(personIn('ao.x.um', a)).toBe(personIn('ao.x.um', a));
    expect(new Set([personIn('ao.x.um', a), personIn('ao.x.um', b), personIn('ao.x.dois', a), chatIn('ao.x.um', a), messageIn('ao.x.um', a, b)]).size).toBe(5);
    for (const id of [personIn('ao.x.um', a), chatIn('ao.x.um', a)]) expect(id).toMatch(/^[A-Z2-7]{20}$/);
    // As the contract has it (docs/tech/creators.md, 5.3), so that a game and a mod of the same creator could meet.
    expect(personIn('ao.yara.dots', 'u1')).toBe(createHash('sha256').update('zwo.player\nao.yara.dots\nu1').digest().reduce((bits, b) => bits + b.toString(2).padStart(8, '0'), '').slice(0, 100).replace(/.{5}/g, (x) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[parseInt(x, 2)]));
  });
  test('a new name is another each time', () => {
    const names = new Set(Array.from({ length: 200 }, () => newKey((b) => crypto.getRandomValues(b))));
    expect(names.size).toBe(200);
    for (const n of names) expect(readModRef({ ...REF, k: n })?.k).toBe(n);
  });
});

describe('the network of a mod', () => {
  const hosts = ['api.exemplo.ao'];
  test('is https, to the hosts of its manifest, and to no other way of writing them', () => {
    expect(allowedUrl('https://api.exemplo.ao/v1?x=1', hosts)?.href).toBe('https://api.exemplo.ao/v1?x=1');
    expect(allowedUrl('https://API.exemplo.ao/', hosts)).not.toBeNull();
    for (const bad of ['http://api.exemplo.ao/', 'https://api.exemplo.ao:8443/', 'https://api.exemplo.ao.evil.com/', 'https://evil.com/api.exemplo.ao', 'https://user:pass@api.exemplo.ao/', 'https://api.exemplo.ao@evil.com/', 'https://exemplo.ao/', 'https://127.0.0.1/', 'file:///etc/passwd', 'data:text/plain,x', 'javascript:1', '//api.exemplo.ao/', '', 'x'])
      expect(allowedUrl(bad, hosts)).toBeNull();
    expect(allowedUrl('https://api.exemplo.ao/', [])).toBeNull();
  });

  const answer = (text: string, more: Partial<{ url: string; status: number; headers: Record<string, string> }> = {}) =>
    (async () => {
      const it = new Response(text, { status: more.status ?? 200, headers: more.headers });
      return { url: more.url ?? 'https://api.exemplo.ao/', status: it.status, headers: it.headers, body: it.body, arrayBuffer: () => it.arrayBuffer() };
    }) as unknown as Get;

  test('takes nothing of the person with it, and brings nothing of theirs back', async () => {
    let went: RequestInit | undefined;
    const get = (async (_url: string, init: RequestInit) => {
      went = init;
      return { url: 'https://api.exemplo.ao/', status: 201, headers: new Headers({ 'Content-Type': 'application/json', 'Set-Cookie': 'a=1' }), body: null, arrayBuffer: async () => new TextEncoder().encode('{}').buffer };
    }) as unknown as Get;
    const got = await askNet({ url: 'https://api.exemplo.ao/', method: 'POST', headers: { Authorization: 'Bearer own', Cookie: 'x', 'User-Agent': 'x', Host: 'evil', 'X-Forwarded-For': '1' }, body: 'oi' }, hosts, get);
    expect(went).toMatchObject({ method: 'POST', body: 'oi', credentials: 'omit', redirect: 'error', headers: { Authorization: 'Bearer own' } });
    expect(Object.keys(went!.headers!)).toEqual(['Authorization']);
    expect(got).toEqual({ status: 201, headers: { 'content-type': 'application/json' }, text: '{}' });
  });

  test('has an end, and an answer from another place is not read', async () => {
    const ask = (get: Get) => askNet({ url: 'https://api.exemplo.ao/', method: 'GET', headers: {} }, hosts, get);
    const why = async (get: Get) => ask(get).then(() => 'fine', (e: Refused) => e.code);
    expect(await why(answer('x', { url: 'https://evil.com/' }))).toBe('offline');
    expect(await why(answer('x'.repeat((1 << 20) + 1)))).toBe('limit');
    expect(await why(answer('x', { headers: { 'content-length': String(1 << 21) } }))).toBe('limit');
    expect(await why((async () => { throw new TypeError('no network'); }) as unknown as Get)).toBe('offline');
    expect(await why(answer('fine'))).toBe('fine');
    // One that never ends is left as soon as it is too much, and not when it ends.
    let gave = 0;
    let left = false;
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => { gave += 65_536; c.enqueue(new Uint8Array(65_536)); }, cancel: () => { left = true; } });
    expect(await why((async () => ({ url: 'https://api.exemplo.ao/', status: 200, headers: new Headers(), body: endless })) as unknown as Get)).toBe('limit');
    expect(left).toBe(true);
    expect(gave).toBeLessThan(1.3 * 2 ** 20);
    await expect(askNet({ url: 'https://evil.com/', method: 'GET', headers: {} }, hosts, answer('x'))).rejects.toThrow('api.exemplo.ao');
  });
});

describe('commands', () => {
  const mods: Offering[] = [
    {
      id: 'ao.neto.dado', name: 'Dado', icon: 'file:///i.png',
      offers: {
        ...NO_OFFERS,
        commands: [
          {
            id: 'dado', about: { pt: 'Lança dados', en: 'Rolls dice' },
            options: [
              { name: 'lados', about: { pt: 'quantos', en: 'how many' }, type: 'number', required: true, options: [] },
              { name: 'quem', about: null, type: 'person', required: false, options: [] },
              { name: 'cor', about: null, type: 'choice', required: false, options: [{ value: 'r', label: { pt: 'Vermelho', en: 'Red' } }] },
            ],
          },
        ],
      },
    },
  ];
  const [command] = modCommands(mods, 'pt');
  test('are in the same list as the ones of the bots', () => {
    expect(command).toMatchObject({ name: 'dado', description_pt: 'Lança dados', description: 'Rolls dice', mod: 'ao.neto.dado', bot: { id: 'mod:ao.neto.dado', display_name: 'Dado' } });
    expect(command.options.map((o) => o.type)).toEqual(['number', 'user', 'choice']);
    expect(command.options[2].choices).toEqual([{ name: 'Vermelho', value: 'r' }]);
  });
  test('give the mod numbers, choices and people, and nothing that is not there', () => {
    const members = [{ id: 'u1', username: 'Kiala_9' }];
    expect(modValues(command, { lados: '6', quem: 'kiala_9', cor: 'r', other: 'x' }, members)).toEqual({ lados: 6, quem: { userId: 'u1' }, cor: 'r' });
    expect(modValues(command, { lados: 'seis', quem: 'ninguem' }, members)).toEqual({});
  });
  test('run when they are written whole, unless a bot has the same one', () => {
    const bot = { ...command, mod: undefined, bot: { id: 'b1', username: 'dado_bot', display_name: 'Dado' } };
    expect(writtenCommand('/dado 20', [command])).toMatchObject({ words: '20', values: {} });
    expect(writtenCommand('/dado lados:20 "com sorte"', [command])).toMatchObject({ words: 'lados:20 "com sorte"', values: { lados: '20' } });
    expect(writtenCommand('/dado 20', [command, bot])).toBeNull();
    for (const text of ['dado 20', '/outro', '/dado@dado_bot 20', '/', 'olá /dado']) expect(writtenCommand(text, [command])).toBeNull();
  });
});

test('how big a picture is, from its first bytes', () => {
  const bytes = (hex: string) => Uint8Array.from((hex + '00'.repeat(40)).match(/../g)!.map((x) => parseInt(x, 16)));
  expect(pictureSize(bytes('89504e470d0a1a0a0000000d49484452000002000000010008060000'))).toEqual([512, 256]);
  expect(pictureSize(bytes('47494638396110002000'))).toEqual([16, 32]);
  expect(pictureSize(bytes('524946460000000057454250565038580a00000000000000ff0100ff0000'))).toEqual([512, 256]);
  expect(pictureSize(bytes('ffd8ffe000104a46494600010100000100010000ffc0001108010002000301'))).toEqual([512, 256]);
  for (const bad of ['', 'ffd8', '89504e47', '3c737667', 'ffd8ffe00000']) expect(pictureSize(bytes(bad))).toBeNull();
  expect(pictureSize(new Uint8Array(3))).toBeNull();
});
