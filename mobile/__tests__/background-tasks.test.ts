import { beforeEach, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import { declineFromNotification } from '../data/decline-from-notification';

/**
 * What happens when a push arrives with no screen open.
 *
 * The decline logic is exercised directly (it takes its dependencies as
 * arguments). That the tasks exist in the global scope of the bundle, and that
 * the native side starts the same task, is checked against the source: those
 * are wiring mistakes that only show up on a phone with the app closed.
 */

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), 'utf8');

const declined: string[] = [];
let signedIn = true;
let declineFails = false;
const deps = {
  signedIn: async () => signedIn,
  decline: async (chatId: string) => {
    if (declineFails) throw new Error('offline');
    declined.push(chatId);
  },
};

beforeEach(() => {
  declined.length = 0;
  signedIn = true;
  declineFails = false;
});

test('recusar pela notificacao avisa o servidor', async () => {
  await declineFromNotification('c1', deps);
  expect(declined).toEqual(['c1']);
});

test('sem sessao nao chama a API', async () => {
  signedIn = false;
  await declineFromNotification('c1', deps);
  expect(declined).toEqual([]);
});

test('sem rede nao rebenta a tarefa', async () => {
  declineFails = true;
  await expect(declineFromNotification('c1', deps)).resolves.toBeUndefined();
});

test('sem chat nao faz nada', async () => {
  await declineFromNotification(undefined, deps);
  expect(declined).toEqual([]);
});

test('as tarefas definem-se no ambito global do modulo, nao dentro de uma funcao', () => {
  const src = read('../data/background-tasks.ts');
  // Colado a margem esquerda: nenhum recuo, logo nenhuma funcao ou efeito a envolve.
  expect(src).toMatch(/^TaskManager\.defineTask\(MESSAGE_TASK/m);
  expect(src).toMatch(/^AppRegistry\.registerHeadlessTask\(DECLINE_CALL_TASK/m);
});

test('a entrada da app carrega as tarefas antes do router', () => {
  const entry = read('../index.js');
  const tasksAt = entry.indexOf("import './data/background-tasks'");
  const routerAt = entry.indexOf("import 'expo-router/entry'");
  expect(tasksAt).toBeGreaterThanOrEqual(0);
  expect(routerAt).toBeGreaterThan(tasksAt);
  expect(JSON.parse(read('../package.json')).main).toBe('index.js');
});

test('a tarefa de mensagens ja nao se define dentro de um efeito', () => {
  expect(read('../data/push.ts')).not.toContain('defineTask');
});

test('a tarefa de recusar tem o mesmo nome no JS e no servico nativo', () => {
  const js = read('../data/background-tasks.ts');
  const kotlin = read(
    '../modules/incoming-call/android/src/main/java/expo/modules/incomingcall/DeclineCallService.kt',
  );
  const name = /DECLINE_CALL_TASK = '([^']+)'/.exec(js)?.[1];
  expect(name).toBeTruthy();
  expect(kotlin).toContain(`"${name}"`);
});

test('o servidor e o servico nativo concordam no tipo de push e nos campos', () => {
  const kotlin = read(
    '../modules/incoming-call/android/src/main/java/expo/modules/incomingcall/CallMessagingService.kt',
  );
  const notifier = read(
    '../modules/incoming-call/android/src/main/java/expo/modules/incomingcall/IncomingCallNotifier.kt',
  );
  const goServer = read('../../server/internal/server/server.go');
  expect(kotlin).toContain('"call.incoming"');
  expect(goServer).toContain('"type":        "call.incoming"');
  for (const field of ['chat_id', 'caller_name', 'mode']) {
    expect(notifier).toContain(`"${field}"`);
    expect(goServer).toContain(`"${field}"`);
  }
});
