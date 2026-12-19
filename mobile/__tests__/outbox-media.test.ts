import { expect, test } from 'bun:test';

import { bodyCaption, parsePayload, type MediaJob } from '@/data/outbox-media';

const job: MediaJob = { kind: 'image', uri: 'file:///x.jpg', mimeType: 'image/jpeg', caption: 'olá' };

test('um envio de texto antigo continua a ler-se', () => {
  expect(parsePayload('{"text":"oi"}')).toEqual({ text: 'oi', job: undefined });
});

test('o trabalho de media sobrevive ao ser guardado e lido', () => {
  const uploaded = { id: 'm1', url: '/api/media/m1/file', sizeBytes: 9, key: { key: 'k', nonce: 'n' } };
  const back = parsePayload(JSON.stringify({ text: 'olá', job: { ...job, uploaded } }));
  expect(back.job?.uploaded).toEqual(uploaded);
  expect(back.job?.kind).toBe('image');
});

test('uma linha estragada não rebenta a fila', () => {
  expect(parsePayload('{oops')).toEqual({ text: '' });
  expect(parsePayload(null)).toEqual({ text: '' });
});

test('o documento leva o nome, as fotos a legenda', () => {
  expect(bodyCaption(job)).toBe('olá');
  expect(bodyCaption({ ...job, kind: 'document', name: 'a.pdf', caption: '' })).toBe('a.pdf');
});
