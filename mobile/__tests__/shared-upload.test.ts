import { beforeEach, expect, test } from 'bun:test';

import { forgetSharedUploads, uploadOnce } from '@/data/shared-upload';

/** O mesmo ficheiro para várias conversas sobe uma vez. */
beforeEach(forgetSharedUploads);

test('quem chega a meio ou depois recebe o mesmo envio', async () => {
  let ups = 0;
  const up = async () => (await Bun.sleep(1), ++ups);
  expect(await Promise.all([uploadOnce('a', up), uploadOnce('a', up)])).toEqual([1, 1]);
  expect(await uploadOnce('a', up)).toBe(1);
  expect(await uploadOnce('b', up)).toBe(2);
});

test('sem chave, cada mensagem sobe o seu', async () => {
  let ups = 0;
  const up = async () => ++ups;
  await uploadOnce(undefined, up);
  await uploadOnce(undefined, up);
  expect(ups).toBe(2);
});

test('um envio que falhou falha para todos, e a tentativa seguinte começa de novo', async () => {
  let tries = 0;
  const up = async () => {
    if (++tries === 1) throw new Error('sem rede');
    return 'ok';
  };
  const both = await Promise.allSettled([uploadOnce('a', up), uploadOnce('a', up)]);
  expect(both.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  expect(await uploadOnce('a', up)).toBe('ok');
  expect(tries).toBe(2);
});
