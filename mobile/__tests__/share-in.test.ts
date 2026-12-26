import { expect, test } from 'bun:test';

import type { MediaJob } from '@/data/outbox-media';
import {
  CHAT_FILE_MAX_BYTES,
  chatRefuses,
  documentName,
  kindOf,
  partsOf,
  storyFiles,
  storyOffer,
  tooBig,
  wireTypes,
} from '@/data/share-in';

/** O que outra app partilha: o que é cada ficheiro, o que cabe num estado e o que recebe cada conversa. */
const file = (name: string, mimeType: string | null = null, size = 1000) => ({ uri: `file:///s/${name}`, name, mimeType, size });
const job = (kind: MediaJob['kind'], uri: string): MediaJob => ({ kind, uri, mimeType: 'x/y', caption: '', name: uri });

test('o tipo diz o que o ficheiro é, e o nome só quando o tipo não diz nada', () => {
  expect(kindOf(file('a.bin', 'image/jpeg'))).toBe('image');
  expect(kindOf(file('a.bin', 'image/heic'))).toBe('image');
  expect(kindOf(file('a', 'video/quicktime'))).toBe('video');
  expect(kindOf(file('a.pdf', 'application/pdf'))).toBe('document');
  expect(kindOf(file('musica.mp3', 'audio/mpeg'))).toBe('document');
  expect(kindOf(file('foto.HEIC'))).toBe('image');
  expect(kindOf(file('filme.mov', 'application/octet-stream'))).toBe('video');
  expect(kindOf(file('sem-nada'))).toBe('document');
  // Um desenho não é uma fotografia que a app saiba mostrar.
  expect(kindOf(file('logo.svg', 'image/svg+xml'))).toBe('document');
  // Um PDF com nome de fotografia continua a ser um PDF.
  expect(kindOf(file('conta.jpg', 'application/pdf'))).toBe('document');
});

test('um documento chega sempre com uma extensão, que o servidor exige', () => {
  expect(documentName(file('conta.pdf', 'application/pdf'))).toBe('conta.pdf');
  expect(documentName(file('conta', 'application/pdf'))).toBe('conta.pdf');
  expect(documentName(file('dados', 'application/x-outra'))).toBe('dados.bin');
  expect(documentName(file('  ', 'text/plain'))).toBe('file.txt');
  expect(documentName(file('.gitignore', null))).toBe('.gitignore.bin');
});

test('só um documento é grande demais à partida: um vídeo ainda pode ficar mais pequeno', () => {
  expect(tooBig(file('a.pdf', 'application/pdf', CHAT_FILE_MAX_BYTES))).toBe(false);
  expect(tooBig(file('a.pdf', 'application/pdf', CHAT_FILE_MAX_BYTES + 1))).toBe(true);
  expect(tooBig(file('a.mp4', 'video/mp4', CHAT_FILE_MAX_BYTES * 4))).toBe(false);
});

test('um estado leva até 6 fotografias e vídeos, com 3 vídeos no máximo', () => {
  const photo = (i: number) => file(`p${i}.jpg`, 'image/jpeg');
  const video = (i: number) => file(`v${i}.mp4`, 'video/mp4');
  expect(storyFiles([1, 2, 3, 4, 5, 6, 7].map(photo)).map((f) => f.name)).toEqual(['p1.jpg', 'p2.jpg', 'p3.jpg', 'p4.jpg', 'p5.jpg', 'p6.jpg']);
  expect(storyFiles([video(1), video(2), video(3), video(4), photo(1)]).map((f) => f.name)).toEqual(['v1.mp4', 'v2.mp4', 'v3.mp4', 'p1.jpg']);
  expect(storyFiles([file('a.pdf', 'application/pdf'), photo(1)]).map((f) => f.name)).toEqual(['p1.jpg']);
});

test('o estado aparece na lista quando há o que mostrar nele', () => {
  expect(storyOffer([file('p.jpg', 'image/jpeg')], '')).toBe('all');
  expect(storyOffer([file('p.jpg', 'image/jpeg'), file('a.pdf', 'application/pdf')], '')).toBe('some');
  expect(storyOffer([file('a.pdf', 'application/pdf')], 'veja isto')).toBe('none');
  expect(storyOffer([], 'https://exemplo.com')).toBe('all');
  expect(storyOffer([], '  ')).toBe('none');
});

test('um grupo que não aceita um dos tipos fica de fora', () => {
  const photo = file('p.jpg', 'image/jpeg');
  const pdf = file('a.pdf', 'application/pdf');
  expect(wireTypes([photo], 'uma legenda')).toEqual(['image']);
  expect(wireTypes([pdf], 'veja')).toEqual(['document', 'text']);
  expect(wireTypes([], 'olá')).toEqual(['text']);
  // O que não vai seguir não conta.
  expect(wireTypes([photo, file('g.pdf', 'application/pdf', CHAT_FILE_MAX_BYTES + 1)], '')).toEqual(['image']);
  expect(chatRefuses({ allowed_message_types: ['text'] }, ['image'])).toBe(true);
  expect(chatRefuses({ allowed_message_types: ['text', 'image'] }, ['image'])).toBe(false);
  expect(chatRefuses({ allowed_message_types: [] }, ['image'])).toBe(false);
  expect(chatRefuses(undefined, ['image'])).toBe(false);
});

test('as palavras vão na primeira fotografia; num documento não cabem e seguem depois', () => {
  const parts = partsOf([job('document', 'a.pdf'), job('image', 'b.jpg'), job('image', 'c.jpg')], '  olá  ');
  expect(parts.map((p) => ('job' in p ? `${p.job.uri}:${p.job.caption}` : p.text))).toEqual(['a.pdf:', 'b.jpg:olá', 'c.jpg:']);
  expect(partsOf([job('document', 'a.pdf')], 'olá').map((p) => ('job' in p ? p.job.uri : p.text))).toEqual(['a.pdf', 'olá']);
  expect(partsOf([], 'https://exemplo.com')).toEqual([{ text: 'https://exemplo.com' }]);
  expect(partsOf([job('image', 'b.jpg')], ' ').length).toBe(1);
});
