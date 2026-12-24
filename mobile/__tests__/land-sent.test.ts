import { expect, test } from 'bun:test';

import { landSent, rowKey } from '../data/land-sent';

type M = { id: string; rowId?: string; text?: string; status?: string };
const list: M[] = [{ id: '7', text: 'antes' }, { id: 'tmp_1', text: 'boas', status: 'sending' }];

test('a mensagem confirmada fica na linha que já estava no ecrã', () => {
  const next = landSent(list, 'tmp_1', { id: '8', text: 'boas', status: 'sent' });
  expect(next.map(rowKey)).toEqual(['7', 'tmp_1']);
  expect(next[1]).toEqual({ id: '8', rowId: 'tmp_1', text: 'boas', status: 'sent' });
  expect(next[0]).toBe(list[0]); // as outras não são tocadas
});

test('se o aviso em tempo real chegou primeiro, sobra uma só, na mesma linha', () => {
  const echoed = [...list, { id: '8', text: 'boas', status: 'delivered' }];
  const next = landSent(echoed, 'tmp_1', { id: '8', text: 'boas', status: 'sent' });
  expect(next.map((m) => m.id)).toEqual(['7', '8']);
  expect(next.map(rowKey)).toEqual(['7', 'tmp_1']);
  expect(next[1].status).toBe('delivered'); // o que chegou depois manda
});

test('apagada entretanto, não volta', () => {
  expect(landSent([list[0]], 'tmp_1', { id: '8' })).toEqual([list[0]]);
});

test('nunca há duas linhas com a mesma chave', () => {
  const twice = landSent(landSent(list, 'tmp_1', { id: '8' }), 'tmp_1', { id: '8' });
  expect(new Set(twice.map(rowKey)).size).toBe(twice.length);
});

test('a conversa conhece as linhas por esta chave, também quando o aviso chega antes da resposta', async () => {
  const chat = await Bun.file(`${import.meta.dir}/../app/chat/[id].tsx`).text();
  expect(chat).toContain('keyExtractor={rowKey}');
  expect(chat).toContain('rowId: rowKey(prev[i])');
});
