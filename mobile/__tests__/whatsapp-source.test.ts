import { expect, test } from 'bun:test';
import { strToU8, zipSync } from 'fflate';

import { guessKind, guessMe, matchMembers, sameName } from '@/data/whatsapp/guess';
import { holdsChat, NotAnExport, readSource } from '@/data/whatsapp/source';
import { bytesOf } from '@/data/whatsapp/zip';

const given = (name: string, bytes: Uint8Array) => ({ name, bytes: bytesOf(bytes) });
const chat = strToU8('\ufeff12/01/24, 21:45 - Ana: Olá');

test('o zip do iPhone traz a conversa, o nome e os ficheiros', () => {
  const zip = zipSync({ '_chat.txt': chat, '00000001-PHOTO-2024-01-12.jpg': new Uint8Array([1, 2, 3]) });
  const s = readSource([given('WhatsApp Chat - Ana Bela.zip', zip)]);
  expect(s.text.startsWith('12/01/24')).toBe(true);
  expect(s.title).toBe('Ana Bela');
  expect([...s.files.keys()]).toEqual(['00000001-PHOTO-2024-01-12.jpg']);
  expect(s.files.get('00000001-PHOTO-2024-01-12.jpg')!.read()).toEqual(new Uint8Array([1, 2, 3]));
});

test('o Android pode entregar o texto e as fotografias cada um por si', () => {
  const s = readSource([given('IMG-1.jpg', new Uint8Array([9])), given('Conversa do WhatsApp com Rui.txt', chat)]);
  expect(s.title).toBe('Rui');
  expect(s.files.get('IMG-1.jpg')!.read()).toEqual(new Uint8Array([9]));
});

test('um pacote de figurinhas não é uma conversa, nem um ficheiro qualquer', () => {
  const pack = zipSync({ 'title.txt': strToU8('Gatos'), 'author.txt': strToU8('Eu'), '1.webp': new Uint8Array([1]) });
  expect(holdsChat(bytesOf(pack))).toBe(false);
  expect(holdsChat(bytesOf(zipSync({ '_chat.txt': chat })))).toBe(true);
  expect(holdsChat(bytesOf(new Uint8Array([1, 2, 3])))).toBe(false);
  expect(() => readSource([given('gatos.zip', pack)])).toThrow(NotAnExport);
  expect(() => readSource([given('foto.jpg', new Uint8Array([1]))])).toThrow(NotAnExport);
});

test('quem importa é quem não dá o nome ao ficheiro', () => {
  expect(guessKind(['Eu', 'Ana'], 'Ana')).toBe('direct');
  expect(guessKind(['Eu', 'Ana'], 'Turma')).toBe('group');
  expect(guessKind(['Eu', 'Ana', 'Rui'], 'Ana')).toBe('group');
  expect(guessMe(['Ana', 'Outro Nome'], 'Ana', 'direct', 'Landa')).toBe(1);
  expect(guessMe(['Ana', 'Rui', 'Landá'], 'Turma', 'group', 'landa')).toBe(2);
  expect(guessMe(['Ana', 'Rui'], 'Turma', 'group', 'Landa')).toBeNull();
});

test('um nome que dois membros têm não é associado a nenhum', () => {
  expect(sameName('~ José  Silva', 'jose silva')).toBe(true);
  expect(sameName('', '')).toBe(false);
  const members = [{ id: '1', name: 'Ana' }, { id: '2', name: 'Rui' }, { id: '3', name: 'rui' }];
  expect(matchMembers(['Ana', 'Rui', 'Ana'], members, 2)).toEqual({ 0: '1' });
});
