import { expect, test } from 'bun:test';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { group } from '../testing/index';

/** A project on the disk, as a creator has one: what it may do is in its manifest. */
function project(source: string, permissions: string[]): string {
  const root = mkdtempSync(join(tmpdir(), 'zwo-mod-'));
  mkdirSync(join(root, 'public'));
  writeFileSync(join(root, 'public/zwo-mod.json'), JSON.stringify({ name: 'Try', permissions }));
  writeFileSync(join(root, 'main.js'), source);
  return join(root, 'main.js');
}

const INVITES = `
  import { chat, messages } from '@zwosocial/mod/chat';
  import { effects } from '@zwosocial/mod/ui';
  const coming = chat.shared('coming', { start: {}, do: { say(s, by, id) { s[id] = [...(s[id] ?? []), by.id]; } } });
  messages.defineType('invite', {
    render: ({ id }) => String((coming.use()[id] ?? []).length),
    onReceive: ({ id, mine }) => { if (!mine) effects.confetti(); console.log(id, mine); },
  });
  chat.commands.register('invite', () => chat.send({ type: 'invite' }));
  chat.commands.register('go', ({ text }) => coming.say(text));
`;

test('a message is the same one on every phone, and arrives once at each', async () => {
  const { phones: [yara, kiala], settle } = await group(project(INVITES, ['message.send', 'chat.effects']), ['Yara', 'Kiala']);
  yara.command('invite');
  yara.command('invite');
  await settle();
  const ids = (logs: readonly string[]) => logs.map((l) => l.split(' ')[1]);
  expect(yara.logs).toEqual(['log: message-1 true', 'log: message-2 true']);
  expect(ids(kiala.logs)).toEqual(ids(yara.logs));
  expect(yara.did).toEqual([]);
  // One effect for two messages would be fewer than what is allowed: both are there.
  expect(kiala.did).toEqual([{ what: 'effect', name: 'confetti' }, { what: 'effect', name: 'confetti' }]);
  await settle();
  expect(kiala.logs).toHaveLength(2);
});

test('nothing is shared without the permission to send, and the console says why, once', async () => {
  const { phones: [yara, kiala], settle } = await group(project(INVITES, []), ['Yara', 'Kiala']);
  yara.command('go', 'x');
  yara.command('go', 'x');
  await settle();
  expect(yara.logs).toEqual(['warn: Nothing is shared: "message.send" is not in the permissions of zwo-mod.json.']);
  expect(kiala.logs).toEqual([]);
});
