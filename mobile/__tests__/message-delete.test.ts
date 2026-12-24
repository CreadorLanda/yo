import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import { putBack, withoutMessages } from '@/data/message-delete';

const thread = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((m) => m.id).join(' ');

describe('delete for me', () => {
  test('takes only those messages out', () => {
    expect(ids(withoutMessages(thread('1', '2', '3', '4'), ['2', '4']))).toBe('1 3');
  });

  test('leaves the list alone when none of them is in it, so nothing repaints', () => {
    const list = thread('1', '2');
    expect(withoutMessages(list, ['9'])).toBe(list);
  });

  test('puts them back in place when the server refuses, around what arrived since', () => {
    const before = thread('1', '2', '3', '4');
    const now = [...withoutMessages(before, ['1', '3', '4']), { id: '5' }];
    expect(ids(putBack(now, before, ['1', '3', '4']))).toBe('1 2 3 4 5');
  });

  test('does not put one back twice', () => {
    const before = thread('1', '2');
    expect(ids(putBack(before, before, ['1', '2']))).toBe('1 2');
  });
});

describe('the chat screen', () => {
  const screen = readFileSync('app/chat/[id].tsx', 'utf8');
  const confirm = screen.slice(screen.indexOf('const confirmDelete'), screen.indexOf('const pickDisappearing'));
  const forMe = confirm.slice(0, confirm.indexOf('// For everyone'));

  test('"for me" never calls the delete that reaches everyone', () => {
    expect(forMe).toContain('hideMessages(');
    expect(forMe).not.toContain('apiDeleteMessage(');
  });

  test('another of my devices hiding a message hides it here', () => {
    expect(screen).toContain("ev.type === 'message.hidden'");
  });
});
