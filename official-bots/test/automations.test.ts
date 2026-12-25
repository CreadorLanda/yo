import { afterEach, describe, expect, spyOn, test } from 'bun:test';

import { verifySignature, type Bot, type Reply } from '@zwosocial/bot';

import { automations, COMMANDS, MAX_HOOKS } from '../src/automations/bot';
import { incoming, PER_CHAT_PER_MINUTE } from '../src/automations/incoming';
import { Limiter } from '../src/automations/limit';
import { call, isPublicAddress, parseTarget } from '../src/automations/net';
import { Outgoing, RETRY_MS } from '../src/automations/outgoing';
import { avatarUri, MAX_AVATAR_BYTES, MAX_BODY, parseButtonId, toReply } from '../src/automations/payload';
import { AutomationsStore, MAX_PENDING_PER_HOOK } from '../src/automations/store';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
const from = { id: 'ab12', name: 'CI', avatar: null };
type Rich = Exclude<Reply, string>;

describe('where a webhook may point', () => {
  test('inward addresses are refused', () => {
    for (const a of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
      '::1', '::', 'fe80::1', 'fc00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'not-an-ip'])
      expect([a, isPublicAddress(a)]).toEqual([a, false]);
    for (const a of ['1.1.1.1', '172.32.0.1', '2606:4700:4700::1111']) expect([a, isPublicAddress(a)]).toEqual([a, true]);
  });

  test('only https to a public host, however the address is written', () => {
    for (const u of ['http://example.com', 'ftp://example.com', 'https://user:pw@example.com', 'https://example.com/#x', 'https://localhost/', 'https://a.localhost/',
      'https://127.1/', 'https://2130706433/', 'https://0x7f.0.0.1/', 'https://[::1]/', 'https://[::ffff:10.0.0.1]/', 'nonsense', '', `https://example.com/${'x'.repeat(2048)}`])
      expect([u, parseTarget(u)]).toEqual([u, null]);
    expect(parseTarget(' https://example.com/in?a=1 ')?.href).toBe('https://example.com/in?a=1');
  });

  test('a public name that resolves inward is refused, even when only one answer does', async () => {
    const go = (list: string[]) => call(new URL('https://example.com/'), { method: 'POST', body: '{}', resolver: async () => list });
    await expect(go(['127.0.0.1'])).rejects.toThrow('address_not_public');
    await expect(go(['1.1.1.1', '10.0.0.1'])).rejects.toThrow('address_not_public');
    await expect(go([])).rejects.toThrow('host_not_found');
  });

  test('redirects are not followed and large answers are cut', async () => {
    const hits: string[] = [];
    const server = Bun.serve({
      port: 0,
      fetch(r) {
        hits.push(new URL(r.url).pathname);
        return hits.length === 1 ? Response.redirect('/other') : new Response('x'.repeat(1000));
      },
    });
    try {
      const url = new URL(`http://127.0.0.1:${server.port}/a`);
      expect((await call(url, { method: 'POST', body: '{}', allowPrivate: true })).status).toBe(302);
      expect(hits).toEqual(['/a']);
      await expect(call(url, { method: 'GET', maxBytes: 100, allowPrivate: true })).rejects.toThrow('answer_too_large');
      expect((await call(url, { method: 'GET', maxBytes: 1000, allowPrivate: true })).body.length).toBe(1000);
    } finally {
      await server.stop(true);
    }
  });
});

describe('payload', () => {
  test('text keeps its words and names the webhook', () => {
    expect(toReply({ text: ' Build failed ' }, from)).toEqual({ text: 'Build failed', card: { title: 'CI', description: 'Webhook' } });
  });
  test('a card is signed in its footer and cannot sign itself', () => {
    const r = toReply({ card: { title: 'Deploy', color: 'success', fields: [{ name: 'env', value: 'prod', inline: true }] } }, { ...from, avatar: 'data:image/png;base64,AA==' }) as Rich;
    expect(r.text).toBe('CI');
    expect(r.card).toEqual({ title: 'Deploy', color: 'success', fields: [{ name: 'env', value: 'prod', inline: true }], footer: 'CI · webhook', thumbnail: 'data:image/png;base64,AA==' });
    expect(() => toReply({ card: { title: 'x', footer: 'ZwoSocial' } }, from)).toThrow('card.footer: unknown field');
  });
  test('buttons: links, and ids that lead back to their webhook', () => {
    const r = toReply({ text: 'x', buttons: [{ label: 'Open', url: 'https://ci.example/1' }, { label: 'Retry', id: 'retry', style: 'primary' }] }, from) as Rich;
    expect(r.components).toEqual([[
      { type: 'button', style: 'link', id: 'link:0', label: 'Open', url: 'https://ci.example/1' },
      { type: 'button', style: 'primary', id: 'wh:ab12:retry', label: 'Retry' },
    ]]);
    expect(parseButtonId('wh:ab12:retry')).toEqual({ hookId: 'ab12', id: 'retry' });
    expect(parseButtonId('do:delete:ab12')).toBeNull();
  });
  test('says what is wrong', () => {
    const bad: [unknown, string][] = [
      [[], 'body: must be'], [{}, 'needs text or card'], [{ text: 1 }, 'text: must be text'], [{ text: 'x'.repeat(4001) }, 'at most 4000'], [{ text: 'x', extra: 1 }, 'extra: unknown'],
      [{ card: {} }, 'card: needs'], [{ card: { title: 'x', color: 'pink' } }, 'card.color'], [{ card: { fields: [{ name: 'a' }] } }, 'card.fields[0]: needs'],
      [{ text: 'x', buttons: [{ label: 'a' }] }, 'either url or id'], [{ text: 'x', buttons: [{ label: 'a', url: 'javascript:alert(1)' }] }, 'https address'],
      [{ text: 'x', buttons: [{ label: 'a', id: 'a:b' }] }, 'buttons[0].id'], [{ text: 'x', buttons: [{ label: 'a', id: 'a' }, { label: 'b', id: 'a' }] }, 'used twice'],
    ];
    for (const [body, why] of bad) expect(() => toReply(body, from)).toThrow(why);
  });
  test('a picture is judged by its bytes and size', () => {
    expect(avatarUri(PNG)).toStartWith('data:image/png;base64,');
    expect(avatarUri(Buffer.from('<svg onload=alert(1)>'))).toBeNull();
    expect(avatarUri(Buffer.concat([PNG, Buffer.alloc(MAX_AVATAR_BYTES)]))).toBeNull();
    expect(avatarUri(Buffer.concat([PNG, Buffer.alloc(MAX_AVATAR_BYTES - PNG.length)]))!.length).toBeLessThanOrEqual(48 * 1024);
  });
});

test('the limiter opens again after its window', () => {
  const l = new Limiter(2, 1000);
  expect([l.take('a', 0), l.take('a', 500), l.take('a', 600), l.take('b', 600), l.take('a', 1000), l.take('a', 1001)]).toEqual([0, 0, 1, 0, 0, 1]);
});

describe('incoming', () => {
  function setup(send: (chatId: string, r: Reply) => Promise<{ id: number }> = async () => ({ id: 7 }), patienceMs?: number) {
    const store = new AutomationsStore(':memory:');
    const { hook, token } = store.addIncoming({ chatId: 'g', name: 'CI', avatar: null, by: 'boss', now: 0 });
    const sent: { chatId: string; reply: Reply }[] = [];
    let t = 1_000_000;
    const handle = incoming({ store, now: () => t, patienceMs, send: (chatId, reply) => (sent.push({ chatId, reply }), send(chatId, reply)) });
    const post = (body: BodyInit, path = `/hooks/${hook.id}/${token}`, init: RequestInit = {}) =>
      handle(new Request(`http://x${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, ...init }));
    return { store, hook, token, sent, post, handle, tick: (ms: number) => (t += ms) };
  }

  test('posts into its own group, and keeps nothing of what was said', async () => {
    const h = setup();
    const res = await h.post('{"text":"top secret words"}');
    expect([res.status, await res.json()]).toEqual([200, { ok: true, message_id: 7 }]);
    expect(h.sent[0].chatId).toBe('g');
    expect(h.store.logs(h.hook.id, 5)).toEqual([{ at: 1_000_000, status: 200, ok: true, note: '' }]);
    const dump = Buffer.from(h.store.db.serialize()).toString('latin1');
    expect(dump).not.toContain('top secret');
    expect(dump).not.toContain(h.token);
  });

  test('a wrong id, a wrong token and an old address all look the same', async () => {
    const h = setup();
    const fresh = h.store.regenerate(h.hook);
    for (const p of [`/hooks/${h.hook.id}/${h.token}`, `/hooks/0000000000000000/${fresh}`, `/hooks/${h.hook.id}/${'A'.repeat(43)}`, '/hooks', '/']) {
      const res = await h.post('{"text":"x"}', p);
      expect([p, res.status, await res.json()]).toEqual([p, 404, { error: 'not_found' }]);
    }
    expect(h.sent).toEqual([]);
    expect((await h.post('{"text":"x"}', `/hooks/${h.hook.id}/${fresh}`)).status).toBe(200);
  });

  test('refuses what it cannot use', async () => {
    const h = setup();
    const address = `/hooks/${h.hook.id}/${h.token}`;
    expect((await h.handle(new Request(`http://x${address}`))).status).toBe(405);
    expect((await h.post('text=x', address, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })).status).toBe(415);
    expect((await h.post('{')).status).toBe(400);
    expect((await h.post(new Uint8Array([0xff, 0xfe]))).status).toBe(400);
    const wrong = await h.post('{"text":1}');
    expect([wrong.status, await wrong.json()]).toEqual([422, { error: 'invalid_payload', detail: 'text: must be text' }]);
    expect((await h.post(JSON.stringify({ text: 'x'.repeat(MAX_BODY) }))).status).toBe(413);
    // No Content-Length to go by.
    let pulls = 0;
    const endless = new ReadableStream({ pull: (c) => (pulls++, c.enqueue(new Uint8Array(16 * 1024))) });
    expect((await h.post(endless)).status).toBe(413);
    expect(pulls).toBeLessThan(10);
    expect(h.sent).toEqual([]);
  });

  test('stays under what gets a bot suspended, across every webhook of a group', async () => {
    const h = setup();
    const other = h.store.addIncoming({ chatId: 'g', name: 'Other', avatar: null, by: 'boss', now: 0 });
    for (let i = 0; i < PER_CHAT_PER_MINUTE; i++) expect((await h.post('{"text":"x"}')).status).toBe(200);
    for (let i = 0; i < 5; i++) {
      const res = await h.post('{"text":"x"}', `/hooks/${other.hook.id}/${other.token}`);
      expect([res.status, res.headers.get('retry-after')]).toEqual([429, '60']);
    }
    expect(h.sent.length).toBe(PER_CHAT_PER_MINUTE);
    expect(h.store.logs(other.hook.id, 10).length).toBe(1);
    h.tick(60_000);
    expect((await h.post('{"text":"x"}')).status).toBe(200);
  });

  test('says when it could not post', async () => {
    const failing = (status?: number) => setup(async () => { throw Object.assign(new Error('no'), { status }); }).post('{"text":"x"}');
    expect((await failing(404)).status).toBe(410);
    expect((await failing(429)).status).toBe(503);
    expect((await failing()).status).toBe(502);
  });

  test('does not keep the caller waiting for ever', async () => {
    const res = await setup(() => new Promise(() => {}), 10).post('{"text":"x"}');
    expect([res.status, await res.json()]).toEqual([202, { ok: true, queued: true }]);
  });
});

describe('outgoing', () => {
  function setup(answer: () => number) {
    const store = new AutomationsStore(':memory:');
    const hook = store.addOutgoing({ chatId: 'g', name: 'n8n', url: 'https://n8n.example/in', events: ['mention'], by: 'boss', now: 0 });
    const calls: { url: URL; body: string; headers: Record<string, string> }[] = [];
    let t = 1_700_000_000_000;
    const out = new Outgoing({
      store, now: () => t,
      call: async (url, o) => (calls.push({ url, body: o.body!, headers: o.headers! }), { status: answer(), type: '', body: Buffer.alloc(0) }),
    });
    const waiting = () => store.db.query<{ n: number }, []>('SELECT count(*) AS n FROM queue').get()!.n;
    return { store, hook, out, calls, waiting, now: () => t, tick: (ms: number) => (t += ms) };
  }

  test('is signed the way the SDK checks', async () => {
    const h = setup(() => 204);
    expect(h.out.emit('g', 'mention', { text: 'olá' })).toBe(1);
    expect(h.out.emit('g', 'member.joined', {})).toBe(0);
    expect(h.out.emit('other', 'mention', {})).toBe(0);
    await h.out.pass();
    const [c] = h.calls;
    expect(verifySignature(h.hook.secret, c.headers['X-ZwoSocial-Timestamp'], c.body, c.headers['X-ZwoSocial-Signature'], h.now())).toBe(true);
    expect(verifySignature(h.hook.secret, c.headers['X-ZwoSocial-Timestamp'], `${c.body} `, c.headers['X-ZwoSocial-Signature'], h.now())).toBe(false);
    expect(JSON.parse(c.body)).toEqual({ id: 1, type: 'mention', chat_id: 'g', data: { text: 'olá' }, created_at: new Date(h.now()).toISOString() });
    expect(h.waiting()).toBe(0);
  });

  test('tries again with longer waits, then gives up and forgets', async () => {
    const h = setup(() => 500);
    h.out.emit('g', 'mention', { text: 'x' });
    for (const wait of RETRY_MS) {
      const before = h.calls.length;
      await h.out.pass();
      expect(h.calls.length).toBe(before + 1);
      h.tick(wait - 1);
      await h.out.pass();
      expect(h.calls.length).toBe(before + 1);
      h.tick(1);
    }
    await h.out.pass();
    expect(h.calls.length).toBe(6);
    expect(h.waiting()).toBe(0);
    expect(h.store.logs(h.hook.id, 1)[0].note).toBe('mention · given up');
  });

  test('a deleted webhook gets nothing more', async () => {
    const h = setup(() => 200);
    h.out.emit('g', 'mention', {});
    h.store.removeHook(h.hook.id);
    await h.out.pass();
    expect(h.calls).toEqual([]);
    expect(h.waiting()).toBe(0);
  });

  test('a crash in the middle loses nothing', async () => {
    const h = setup(() => 200);
    h.out.emit('g', 'mention', {});
    h.store.claim(h.now(), 10, 60_000); // taken, and the process died
    await h.out.pass();
    expect(h.calls.length).toBe(0);
    h.tick(60_000);
    await h.out.pass();
    expect(h.calls.length).toBe(1);
  });

  test('events are bounded, in time and in number', () => {
    const h = setup(() => 200);
    let taken = 0;
    for (let i = 0; i < 100; i++) taken += h.out.emit('g', 'mention', {});
    expect(taken).toBe(60);
    for (let m = 0; m < 10; m++) {
      h.tick(60_000);
      for (let i = 0; i < 60; i++) h.out.emit('g', 'mention', {});
    }
    expect(h.waiting()).toBe(MAX_PENDING_PER_HOOK);
  });
});

// ── The bot, against a fake SDK ──

function harness(fetchAvatar: () => Promise<string | null> = async () => null) {
  const commands = new Map<string, Function>();
  const events = new Map<string, Function>();
  let click!: Function;
  let message!: Function;
  const sent: { chatId: string; reply: Reply }[] = [];
  const privately: Reply[] = [];
  const member = (id: string, role = 'member', is_bot = false) => ({ user_id: id, username: id, display_name: id.toUpperCase(), is_bot, role });
  const state = { members: [member('boss', 'admin'), member('mod', 'moderator'), member('ana'), member('hooksbot', 'member', true)], privateFails: false };
  const fake = {
    me: { username: 'automationsbot' },
    command: (n: string, h: Function) => commands.set(n, h),
    onInteraction: (_: string, h: Function) => (click = h),
    onMessage: (h: Function) => (message = h),
    on: (t: string, h: Function) => events.set(t, h),
    send: async (chatId: string, reply: Reply) => (sent.push({ chatId, reply }), { id: sent.length }),
    api: { members: async () => state.members },
  } as unknown as Bot;
  const store = new AutomationsStore(':memory:');
  let t = 1_000_000;
  const out: { type: string; data: any }[] = [];
  const outgoing = new Outgoing({ store, now: () => t });
  const emitTo = outgoing.emitTo.bind(outgoing);
  outgoing.emitTo = (h, type, data, user) => (out.push({ type, data }), emitTo(h, type, data, user));
  automations(fake, { store, outgoing, publicUrl: 'https://hooks.test', defaultLang: 'en', now: () => t, fetchAvatar });
  const ctx = (senderId: string, extra: object = {}) => ({
    chatId: 'g', senderId, isGroup: true, text: '',
    reply: async (b: Reply) => (sent.push({ chatId: 'g', reply: b }), { id: 1 }),
    replyPrivately: async (b: Reply) => {
      if (state.privateFails) throw new Error('offline');
      privately.push(b);
    },
    ...extra,
  });
  return {
    store, sent, privately, out, state, member,
    run: (who: string, options: Record<string, string> = {}, extra: object = {}) => ((t += 60_000), commands.get('webhook')!(ctx(who, { command: { name: 'webhook', options }, ...extra }))),
    burst: (who: string) => commands.get('webhook')!(ctx(who, { command: { name: 'webhook', options: {} } })),
    click: (who: string, componentId: string, extra: object = {}) => ((t += 60_000), click(ctx(who, { componentId, messageId: 9, ...extra }))),
    say: (who: string, text: string, messageId: number, extra: object = {}) => message(ctx(who, { text, messageId, ...extra })),
    event: (type: string, data: object = {}, chat_id = 'g') => events.get(type)!({ id: 1, type, chat_id, data }),
    last: () => { const r = privately.at(-1)!; return typeof r === 'string' ? r : r.text!; },
  };
}

describe('commands', () => {
  const quiet = spyOn(console, 'error').mockImplementation(() => {});
  afterEach(() => void quiet.mockClear());

  test('the command is one the server accepts', () => {
    for (const c of COMMANDS) {
      expect(c.options!.length).toBeLessThanOrEqual(10);
      for (const d of [c, ...c.options!]) expect(Math.max(d.description.length, d.description_pt!.length)).toBeLessThanOrEqual(100);
    }
  });

  test('an admin gets the address in private; the group only learns that it exists', async () => {
    const h = harness();
    await h.run('boss', { action: 'create', name: 'CI' });
    const [, id, token] = /https:\/\/hooks\.test\/hooks\/([a-f0-9]{16})\/([\w-]{43})/.exec(h.last())!;
    expect(h.store.byToken(id, token)?.chatId).toBe('g');
    expect(h.sent.map((s) => s.reply)).toEqual(['🔗 @boss created the webhook “CI”. Another service can now post messages here.']);
  });

  test('nobody else can: members, moderators, or a direct chat', async () => {
    const h = harness();
    for (const who of ['ana', 'mod', 'stranger']) {
      await h.run(who, { action: 'create', name: 'CI' });
      expect(h.last()).toBe('Only group admins can manage webhooks.');
    }
    await h.run('boss', { action: 'create', name: 'CI' }, { isGroup: false });
    expect(h.store.hooks('g')).toEqual([]);
  });

  test('names are needed, unique whatever the case, and limited in number', async () => {
    const h = harness();
    await h.run('boss', { action: 'create' });
    expect(h.last()).toStartWith('Give the webhook a name');
    await h.run('boss', { action: 'create', name: 'CI' });
    await h.run('boss', { action: 'create', name: 'ci' });
    expect(h.last()).toContain('already');
    for (let i = 1; i < MAX_HOOKS; i++) await h.run('boss', { action: 'create', name: `n${i}` });
    await h.run('boss', { action: 'create', name: 'more' });
    expect(h.last()).toContain(String(MAX_HOOKS));
    expect(h.store.hooks('g').length).toBe(MAX_HOOKS);
  });

  test('an address nobody received is not left behind', async () => {
    const h = harness();
    h.state.privateFails = true;
    await h.run('boss', { action: 'create', name: 'CI' });
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/' });
    expect(h.store.hooks('g')).toEqual([]);
  });

  test('a picture that cannot be used stops the creation', async () => {
    const h = harness();
    await h.run('boss', { action: 'create', name: 'CI', avatar: 'https://example.com/a.svg' });
    await h.run('boss', { action: 'create', name: 'CI', avatar: 'http://169.254.169.254/' });
    expect(h.last()).toContain('picture');
    expect(h.store.hooks('g')).toEqual([]);
    const ok = harness(async () => 'data:image/png;base64,AA==');
    await ok.run('boss', { action: 'create', name: 'CI', avatar: 'https://example.com/a.png' });
    expect(ok.store.hooks('g')[0].avatar).toBe('data:image/png;base64,AA==');
  });

  test('sending events out is announced with the host, not the whole address', async () => {
    const h = harness();
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/in?key=hidden', events: 'members' });
    expect(h.last()).toContain('whsec_');
    expect(h.sent.at(-1)!.reply).toBe('📤 @boss is sending events of this group to n8n.example: members joining, members leaving.');
    await h.run('boss', { action: 'list' });
    expect(JSON.stringify(h.privately.at(-1))).not.toContain('hidden');
    await h.run('boss', { action: 'subscribe', name: 'bad', url: 'https://10.0.0.1/' });
    expect(h.last()).toContain('cannot be used');
  });

  test('deleting asks first, checks the person again, and stays within the group', async () => {
    const h = harness();
    await h.run('boss', { action: 'create', name: 'CI' });
    const id = h.store.hooks('g')[0].id;
    await h.run('boss', { action: 'delete', name: 'CI' });
    expect(h.store.get(id)).not.toBeNull();
    await h.click('ana', `do:delete:${id}`);
    await h.click('boss', `do:delete:${id}`, { chatId: 'another' });
    expect(h.store.get(id)).not.toBeNull();
    await h.click('boss', `do:delete:${id}`);
    expect(h.store.get(id)).toBeNull();
  });

  test('regenerating gives a new address', async () => {
    const h = harness();
    await h.run('boss', { action: 'create', name: 'CI' });
    const old = /hooks\/(\w+)\/([\w-]{43})/.exec(h.last())!;
    await h.click('boss', `do:regenerate:${old[1]}`);
    const fresh = /hooks\/(\w+)\/([\w-]{43})/.exec(h.last())!;
    expect(h.store.byToken(old[1], old[2])).toBeNull();
    expect(h.store.byToken(fresh[1], fresh[2])).not.toBeNull();
  });

  test('a flood of commands is met with silence, not with a suspended bot', async () => {
    const h = harness();
    for (let i = 0; i < 40; i++) await h.burst('ana');
    expect(h.privately.length).toBe(8);
  });

  test('speaks Portuguese when asked', async () => {
    const h = harness();
    await h.run('boss', { lang: 'pt' });
    await h.run('boss', { action: 'list' });
    expect(h.last()).toStartWith('Ainda não há webhooks.');
  });
});

describe('group events', () => {
  test('who joined and who left', async () => {
    const h = harness();
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/', events: 'members' });
    h.state.members = [...h.state.members.filter((m) => m.user_id !== 'ana'), h.member('rui'), h.member('otherbot', 'member', true)];
    await h.event('members.changed');
    await h.event('members.changed');
    expect(h.out).toEqual([
      { type: 'member.joined', data: { user: { id: 'rui', username: 'rui', name: 'RUI' } } },
      { type: 'member.left', data: { user: { id: 'ana', username: 'ana', name: 'ANA' } } },
    ]);
  });

  test('the member list is kept only while a webhook needs it', async () => {
    const h = harness();
    await h.event('members.changed');
    expect(h.store.members('g').size).toBe(0);
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/', events: 'members' });
    expect(h.store.members('g').size).toBe(3);
    await h.click('boss', `do:delete:${h.store.hooks('g')[0].id}`);
    expect(h.store.members('g').size).toBe(0);
  });

  test('only messages written to the bot go out, and once', async () => {
    const h = harness();
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/', events: 'mentions' });
    await h.say('ana', 'a private chat between us', 1);
    await h.say('ana', 'mail me at x@automationsbot or @automationsbotx', 2);
    await h.say('ana', 'hey @AutomationsBot, deploy', 3);
    await h.say('ana', 'hey @AutomationsBot, deploy', 3);
    expect(h.out).toEqual([{ type: 'mention', data: { message_id: 3, text: 'hey @AutomationsBot, deploy', from: { id: 'ana', username: 'ana', name: 'ANA' } } }]);
  });

  test('a button reports which webhook made it, and only in its own group', async () => {
    const h = harness();
    await h.run('boss', { action: 'create', name: 'CI' });
    const id = h.store.hooks('g')[0].id;
    await h.click('ana', `wh:${id}:retry`);
    expect(h.last()).toContain('Nothing is listening');
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/', events: 'buttons' });
    await h.click('ana', `wh:${id}:retry`, { chatId: 'another' });
    expect(h.out).toEqual([]);
    await h.click('ana', `wh:${id}:retry`);
    expect(h.out).toEqual([{ type: 'button.clicked', data: { button_id: 'retry', message_id: 9, webhook: { id, name: 'CI' }, from: { id: 'ana', username: 'ana', name: 'ANA' } } }]);
  });

  test('removing the bot, or asking to be forgotten, clears what it kept', async () => {
    const h = harness();
    await h.run('boss', { action: 'subscribe', name: 'n8n', url: 'https://n8n.example/' });
    await h.say('ana', '@automationsbot hi', 1);
    await h.event('user.data_deletion', { user_id: 'ana' });
    await h.event('user.data_deletion', { user_id: 'boss' });
    const count = (t: string) => h.store.db.query<{ n: number }, []>(`SELECT count(*) AS n FROM ${t}`).get()!.n;
    expect(count('queue')).toBe(0);
    expect(h.store.hooks('g')[0].createdBy).toBe('');
    expect(h.store.members('g').get('ana')?.name).toBe('');
    await h.event('bot.removed');
    for (const t of ['hooks', 'members', 'queue', 'log', 'chats']) expect([t, count(t)]).toEqual([t, 0]);
  });
});
