import { expect, test } from 'bun:test';

import { askState, buildAsk, parseAsk, pickLines, settle, type AskRecord } from '@/data/whatsapp/ask';
import type { ImportMeta, ImportRow } from '@/data/whatsapp/pack';

const row = (seq: number, sender: number, text: string, more: Partial<ImportRow> = {}): ImportRow => ({ seq, at: 1000 + seq, sender, kind: 'text', text, ...more });
const rows = [
  row(0, -1, 'As mensagens são encriptadas', { kind: 'system' }),
  ...Array.from({ length: 12 }, (_, i) => row(i + 1, i % 3, `frase ${i + 1}`)),
  row(13, 1, '', { kind: 'image', file: 'a.jpg' }),
  row(14, 1, '', { kind: 'deleted' }),
];

test('mostra as primeiras e as últimas frases, sem avisos, fotografias nem apagadas', () => {
  expect(pickLines(rows).map((r) => r.text)).toEqual(['frase 1', 'frase 2', 'frase 3', 'frase 8', 'frase 9', 'frase 10', 'frase 11', 'frase 12']);
  expect(pickLines(rows.slice(0, 5)).map((r) => r.text)).toEqual(['frase 1', 'frase 2', 'frase 3', 'frase 4']);
  // Só com ficheiros, são eles que se mostram.
  expect(pickLines([rows[0], rows[13]]).map((r) => r.kind)).toEqual(['image']);
});

test('os nomes que cada um deu no WhatsApp não seguem no pedido', () => {
  const people = [{ name: 'Eu', me: true }, { name: 'Aninha do trabalho ❤️' }, { name: 'Zé' }];
  const direct = buildAsk(rows, { kind: 'direct', title: 'Aninha do trabalho ❤️', people, files: 1 });
  expect(JSON.stringify(direct)).not.toContain('Aninha');
  expect(direct.lines.slice(0, 2).map((l) => l.from)).toEqual(['me', 'you']);
  expect(direct).toMatchObject({ group: false, count: 15, files: 1, first: 1000, last: 1014 });

  const group = buildAsk(rows, { kind: 'group', title: 'Turma', people: [people[0], { ...people[1], userId: 'u-ana' }, people[2]], files: 1 });
  expect(group.title).toBe('Turma');
  expect(group.lines.slice(0, 3).map((l) => l.from)).toEqual(['me', 'u-ana', null]);
  expect(JSON.stringify(group)).not.toMatch(/Aninha|Zé/);
});

test('uma frase longa é cortada sem partir um emoji', () => {
  const [line] = buildAsk([row(0, 0, '😀'.repeat(400))], { kind: 'direct', title: 'x', people: [{ name: 'Eu', me: true }], files: 0 }).lines;
  expect(Array.from(line.text)).toHaveLength(160);
  expect(line.text.endsWith('😀…')).toBe(true);
});

test('o pedido lê-se do outro lado tal como foi enviado', () => {
  const ask = buildAsk(rows, { kind: 'group', title: 'Turma', people: [{ name: 'Eu', me: true }, { name: 'A', userId: 'u1' }, { name: 'B' }], files: 2 });
  expect(parseAsk(JSON.stringify(ask))).toEqual(ask);
});

test('o que vem do outro telemóvel é visto com cuidado', () => {
  for (const bad of ['', 'olá', 'null', '[]', '{}', '{"kind":"poll"}', '{"kind":"import_request","count":-1,"first":1,"last":2,"lines":[]}', '{"kind":"import_request","count":1,"first":9e99,"last":2,"lines":[]}']) {
    expect(parseAsk(bad)).toBeNull();
  }
  const odd = parseAsk(
    JSON.stringify({ kind: 'import_request', count: 3, first: 1, last: 2, files: 'x', title: 5, lines: [null, { at: 'x', text: 'a' }, { at: 1, text: 4 }, { at: 1, text: 'fica', kind: 'novo', from: 7 }, ...Array(40).fill({ at: 2, text: 'm' })] }),
  );
  expect(odd).toMatchObject({ group: false, files: 0, count: 3 });
  expect(odd!.title).toBeUndefined();
  expect(odd!.lines).toHaveLength(12);
  expect(odd!.lines[0]).toEqual({ at: 1, from: null, kind: 'text', text: 'fica' });
});

const meta = (ask?: Partial<AskRecord>, chatId: string | null = null): ImportMeta => ({
  v: 1, source: 'whatsapp', kind: 'direct', title: 'Ana', chatId, people: [], count: 1, files: 0, first: 1, last: 1, importedAt: '',
  ...(ask ? { ask: { chatId: 'c1', messageId: 7, token: 't', answer: 'waiting', ...ask } } : {}),
});

test('um sim basta, e sem sim um não conta', () => {
  expect(askState(undefined)).toBe('waiting');
  expect(askState({ ours: 0, notOurs: 0 })).toBe('waiting');
  expect(askState({ ours: 0, notOurs: 2 })).toBe('no');
  expect(askState({ ours: 1, notOurs: 5 })).toBe('yes');
});

test('só entra na conversa com um sim, e sai dela quando a resposta muda', () => {
  const waiting = meta({});
  expect(settle(waiting, { ours: 0, not_ours: 0 })).toBe(waiting);
  const yes = settle(waiting, { ours: 1, not_ours: 0 });
  expect(yes).toMatchObject({ chatId: 'c1', ask: { answer: 'yes' } });
  expect(settle(yes, { ours: 1, not_ours: 1 })).toBe(yes);
  expect(settle(yes, { ours: 0, not_ours: 1 })).toMatchObject({ chatId: null, ask: { answer: 'no' } });
});

test('um pedido apagado deixa de contar, salvo se já houve um sim', () => {
  expect(settle(meta({}), undefined).ask).toBeUndefined();
  const yes = meta({ answer: 'yes' }, 'c1');
  expect(settle(yes, undefined)).toBe(yes);
  // Ainda por enviar, ou sem pedido nenhum: nada muda.
  const unsent = meta({ messageId: null });
  expect(settle(unsent, undefined)).toBe(unsent);
  const plain = meta(undefined, 'c9');
  expect(settle(plain, undefined)).toBe(plain);
});
