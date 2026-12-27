import { beforeEach, expect, mock, test } from 'bun:test';

/** Do ecrã para a caixa de saída de cada conversa, por ordem, e o que é dito quando uma recusa. */
type Row = { id: string; chatId: string; senderId: string; job?: { uri: string; caption: string; shared?: string }; text?: string };
let rows: Row[] = [];
const on = new Map<string, (e: { messageId: string; outcome: string }) => void>();
let me: { id: string } | null = { id: 'eu' };
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => me }));
mock.module('@/data/chat-store', () => ({
  getCachedChat: (id: string) => (id === 'novo' ? undefined : { privacy: { links_require_confirmation: id === 'reservada' } }),
}));
mock.module('@/data/outbox', () => ({
  queueMediaMessage: async (row: Row) => void rows.push(row),
  queueTextMessage: async (row: Row) => void rows.push(row),
  subscribeOutbox: (chatId: string, fn: never) => (on.set(chatId, fn), () => void on.delete(chatId)),
}));
mock.module('@/data/share-prepare', () => ({
  prepareForChat: async (file: { name: string }, shared: string) => {
    if (file.name === 'grande.pdf') return 'too_big';
    if (file.name === 'estragada.jpg') throw new Error('x');
    return { kind: file.name.endsWith('.pdf') ? 'document' : 'image', uri: file.name, mimeType: 'x/y', caption: '', shared };
  },
}));

const { prepareShared, queueShared } = await import('@/data/share-send');
const { textOfBody, decodeTextBody } = await import('@/data/link-preview');
const none = { preview: null, loading: false };
const file = (name: string) => ({ uri: `file:///${name}`, name, mimeType: null, size: 1 });

beforeEach(() => {
  rows = [];
  on.clear();
  me = { id: 'eu' };
});

test('o que não pode seguir é dito, e o resto segue', async () => {
  const steps: number[] = [];
  const { jobs, notSent } = await prepareShared(['a.jpg', 'grande.pdf', 'estragada.jpg', 'b.pdf'].map(file), (n) => steps.push(n));
  expect(jobs.map((j) => j.uri)).toEqual(['a.jpg', 'b.pdf']);
  expect(notSent.map((n) => `${n.file.name}:${n.why}`)).toEqual(['grande.pdf:too_big', 'estragada.jpg:unreadable']);
  expect(steps).toEqual([1, 2, 3, 4]);
});

test('cada conversa recebe tudo por ordem, com mensagens suas e um só envio por ficheiro', async () => {
  const { jobs } = await prepareShared([file('a.jpg'), file('b.jpg')]);
  await queueShared(['c1', 'c2'], jobs, 'olá', none, () => {});
  expect(rows.map((r) => `${r.chatId}:${r.job?.uri}:${r.job?.caption}`)).toEqual([
    'c1:a.jpg:olá',
    'c1:b.jpg:',
    'c2:a.jpg:olá',
    'c2:b.jpg:',
  ]);
  expect(new Set(rows.map((r) => r.id)).size).toBe(4);
  expect(rows.every((r) => r.senderId === 'eu')).toBe(true);
  // O mesmo ficheiro sobe uma vez para as duas; ficheiros diferentes não se misturam.
  expect(rows[0].job?.shared).toBe(rows[2].job?.shared!);
  expect(rows[0].job?.shared).not.toBe(rows[1].job?.shared);
});

test('um link leva o seu cartão, e um cartão de outro link fica de fora', async () => {
  const preview = { preview: { url: 'https://exemplo.com/a', title: 'Exemplo', site: 'exemplo.com' }, loading: false };
  await queueShared(['c1'], [], 'Veja https://exemplo.com/a', preview, () => {});
  await queueShared(['c1'], [], 'Veja https://outro.com', preview, () => {});
  expect(rows.map((r) => textOfBody(r.text!))).toEqual(['Veja https://exemplo.com/a', 'Veja https://outro.com']);
  expect(rows.map((r) => decodeTextBody(r.text!).preview?.title)).toEqual(['Exemplo', undefined]);
});

test('um cartão que ainda se está a fazer vai depois da mensagem, menos para quem confirma antes de abrir links', async () => {
  await queueShared(['c1', 'reservada', 'novo'], [], 'Veja https://exemplo.com/a', { preview: null, loading: true }, () => {});
  expect(rows.map((r) => decodeTextBody(r.text!).waits)).toEqual([true, undefined, undefined]);
});

test('uma recusa é dita uma vez, e uma nova tentativa não é recusa', async () => {
  const refused: string[] = [];
  const { jobs } = await prepareShared([file('a.jpg'), file('b.jpg')]);
  await queueShared(['c1', 'c2'], jobs, '', none, (id) => refused.push(id));
  const [a, b] = rows;
  on.get('c1')!({ messageId: a.id, outcome: 'retry' });
  on.get('c1')!({ messageId: 'de-outra', outcome: 'gave_up' });
  expect(refused).toEqual([]);
  on.get('c1')!({ messageId: a.id, outcome: 'gave_up' });
  on.get('c1')?.({ messageId: b.id, outcome: 'gave_up' });
  expect(refused).toEqual(['c1']);
  // Tudo entregue: deixa de ouvir.
  for (const r of rows.filter((x) => x.chatId === 'c2')) on.get('c2')!({ messageId: r.id, outcome: 'sent' });
  expect(on.has('c2')).toBe(false);
});

test('sem sessão não fica nada na caixa de saída', async () => {
  me = null;
  await expect(queueShared(['c1'], [], 'olá', none, () => {})).rejects.toThrow('no_session');
  expect(rows).toEqual([]);
});
