import { expect, test } from 'bun:test';

import type { MessageDTO } from '@/data/api/messages';
import { fetchWithGapFill } from '@/data/message-sync';

const dto = (id: number) => ({ id }) as MessageDTO;
const server = (n: number) => Array.from({ length: n }, (_, i) => dto(i + 1)); // ids 1..n

function fakes(total: number, pageSize: number) {
  const all = server(total);
  const calls: number[] = [];
  return {
    calls,
    deps: {
      newest: async () => all.slice(-pageSize).reverse(),
      after: async (id: number) => {
        calls.push(id);
        return all.filter((m) => m.id > id).slice(0, pageSize).reverse();
      },
    },
  };
}

test('sem buraco devolve só a página mais recente', async () => {
  const { deps, calls } = fakes(120, 50);
  const got = await fetchWithGapFill(deps, 100, 50); // page is 71..120, known 100
  expect(got.map((m) => m.id)).toEqual(Array.from({ length: 50 }, (_, i) => 120 - i));
  expect(calls).toEqual([]);
});

test('uma conversa nova (nada em cache) não anda para a frente', async () => {
  const { deps, calls } = fakes(300, 50);
  const got = await fetchWithGapFill(deps, 0, 50);
  expect(got).toHaveLength(50);
  expect(calls).toEqual([]);
});

test('preenche o buraco entre o cache e a página', async () => {
  const { deps, calls } = fakes(300, 50);
  const got = await fetchWithGapFill(deps, 100, 50); // page 251..300, known 100
  const ids = got.map((m) => m.id);
  expect(ids[0]).toBe(300);
  expect(ids[ids.length - 1]).toBe(101);
  expect(ids).toHaveLength(200);
  expect(new Set(ids).size).toBe(200);
  expect(calls).toEqual([100, 150, 200, 250]);
});

test('se o servidor falha a meio, fica com o que juntou', async () => {
  const { deps } = fakes(300, 50);
  let n = 0;
  const flaky = {
    newest: deps.newest,
    after: async (id: number) => {
      if (++n === 2) throw new Error('offline');
      return deps.after(id);
    },
  };
  const got = await fetchWithGapFill(flaky, 100, 50);
  const ids = got.map((m) => m.id);
  expect(ids[0]).toBe(300);
  expect(ids).toContain(150); // first forward page arrived
  expect(ids).not.toContain(200); // the second failed
});

test('para ao fim do limite de páginas', async () => {
  const { deps, calls } = fakes(5000, 50);
  await fetchWithGapFill(deps, 10, 50, 3);
  expect(calls).toHaveLength(3);
});
