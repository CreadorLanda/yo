import { describe, expect, test } from 'bun:test';

import { memberActions } from '@/data/member-actions';
import { routeToBots } from '@/data/bot-routing';
import { activeMention, everyoneSuggestion, insertMention, matchMentionables, mentionNotice, mentionsEveryone, mentionsMe, splitMentions, type Mentionable } from '@/data/mentions';

const people: Mentionable[] = [
  { id: '1', name: 'Ana Sousa', username: 'ana' },
  { id: '2', name: 'João Pedro', username: 'jp' },
  { id: '3', name: 'Anabela', username: 'bela' },
  { id: '4', name: 'Lembretes', username: 'lembretes_bot', isBot: true },
];

describe('activeMention', () => {
  test('at the start, after a space, with a partial name', () => {
    expect(activeMention('@an')).toEqual({ start: 0, query: 'an' });
    expect(activeMention('olá @jo')).toEqual({ start: 4, query: 'jo' });
    expect(activeMention('olá @')).toEqual({ start: 4, query: '' });
  });
  test('not inside a word or an email, and not once a space follows', () => {
    expect(activeMention('ana@mail')).toBeNull();
    expect(activeMention('@ana ')).toBeNull();
  });
  test('uses the cursor, not the end of the text', () => {
    expect(activeMention('@an e depois', 3)).toEqual({ start: 0, query: 'an' });
  });
});

describe('matchMentionables', () => {
  test('username first, then name, accents ignored, bots last', () => {
    expect(matchMentionables(people, 'an').map((p) => p.username)).toEqual(['ana', 'bela']);
    expect(matchMentionables(people, 'joao').map((p) => p.username)).toEqual(['jp']);
    expect(matchMentionables(people, 'pedro').map((p) => p.username)).toEqual(['jp']);
    expect(matchMentionables(people, '').map((p) => p.username).at(-1)).toBe('lembretes_bot');
  });
});

test('insertMention replaces what was typed and adds one space', () => {
  expect(insertMention('olá @an', { start: 4, query: 'an' }, 'ana')).toBe('olá @ana ');
  expect(insertMention('@an tudo bem?', { start: 0, query: 'an' }, 'ana')).toBe('@ana tudo bem?');
});

describe('splitMentions', () => {
  test('only known usernames, any case, trailing punctuation kept out', () => {
    expect(splitMentions('Olá @Ana e @ninguem, vê ana@mail.com @jp.', ['ana', 'jp'])).toEqual([
      { text: 'Olá ' },
      { text: '@Ana', username: 'ana' },
      { text: ' e @ninguem, vê ana@mail.com ' },
      { text: '@jp', username: 'jp' },
      { text: '.' },
    ]);
  });
  test('no mentions, one part', () => {
    expect(splitMentions('sem nada', ['ana'])).toEqual([{ text: 'sem nada' }]);
  });
});

describe('memberActions', () => {
  test('nothing on yourself, nothing unless you are an admin', () => {
    expect(memberActions({ myRole: 'admin', myId: 'a', target: { id: 'a', role: 'admin' } })).toEqual([]);
    expect(memberActions({ myRole: 'member', myId: 'a', target: { id: 'b', role: 'member' } })).toEqual([]);
    expect(memberActions({ myRole: 'moderator', myId: 'a', target: { id: 'b', role: 'member' } })).toEqual([]);
  });
  test('an admin manages a member, a moderator and another admin', () => {
    expect(memberActions({ myRole: 'admin', myId: 'a', target: { id: 'b', role: 'member' } })).toEqual(['make_admin', 'make_moderator', 'remove']);
    expect(memberActions({ myRole: 'admin', myId: 'a', target: { id: 'b', role: 'moderator' } })).toEqual(['make_admin', 'demote', 'remove']);
    expect(memberActions({ myRole: 'admin', myId: 'a', target: { id: 'b', role: 'admin' } })).toEqual(['make_moderator', 'demote', 'remove']);
  });
  test('in a channel the middle role is publisher', () => {
    expect(memberActions({ kind: 'channel', myRole: 'owner', myId: 'a', target: { id: 'b', role: 'publisher' } })).toEqual(['make_admin', 'demote', 'remove']);
    expect(memberActions({ kind: 'channel', myRole: 'admin', myId: 'a', target: { id: 'b', role: 'member' } })).toEqual(['make_admin', 'make_publisher', 'remove']);
  });
  test('a channel owner cannot be managed', () => {
    expect(memberActions({ myRole: 'owner', myId: 'a', target: { id: 'b', role: 'owner' } })).toEqual([]);
  });
});

describe('mentionsMe', () => {
  test('a mention of me, in any case and with punctuation after it', () => {
    expect(mentionsMe('olá @Ana, tudo bem?', 'ana')).toBe(true);
    expect(mentionsMe('@ana.', '@ana')).toBe(true);
  });
  test('not someone else, not an email, not a longer handle', () => {
    expect(mentionsMe('olá @bela', 'ana')).toBe(false);
    expect(mentionsMe('escreve para ana@mail.com', 'ana')).toBe(false);
    expect(mentionsMe('olá @ananas', 'ana')).toBe(false);
  });
  test('nothing to match without a username or a text', () => {
    expect(mentionsMe('@ana', '')).toBe(false);
    expect(mentionsMe('@ana', undefined)).toBe(false);
    expect(mentionsMe('', 'ana')).toBe(false);
  });
});

describe('mentionNotice', () => {
  const base = { username: 'ana', muted: false };
  test('a message that does not mention you is plain, or hidden when the chat is muted', () => {
    expect(mentionNotice({ ...base, text: 'olá a todos' })).toBe('plain');
    expect(mentionNotice({ ...base, text: 'olá a todos', muted: true })).toBe('hide');
  });
  test('a mention always shows, muted or not, naming the group when there is one', () => {
    expect(mentionNotice({ ...base, text: '@ana vem cá', muted: true })).toBe('mention');
    expect(mentionNotice({ ...base, text: '@ana vem cá', groupTitle: 'Amigos' })).toBe('mention_in_group');
  });
  test('an undecryptable message in a muted chat stays quiet', () => {
    expect(mentionNotice({ ...base, text: 'New message', muted: true })).toBe('hide');
  });
});

// ── Mention everyone (#549) ─────────────────────────────────────────────────

test('@todos, @everyone and @all address the whole group', () => {
  expect(mentionsEveryone('bom dia @todos!')).toBe(true);
  expect(mentionsEveryone('@everyone look')).toBe(true);
  expect(mentionsEveryone('@all.')).toBe(true);
  expect(mentionsEveryone('mail me at x@todos.pt')).toBe(false);
  expect(mentionsEveryone('todos sem arroba')).toBe(false);
});

test('in a group, @todos mentions every member; in a direct chat it does not', () => {
  expect(mentionsMe('reunião às 5 @todos', 'ana', { group: true })).toBe(true);
  expect(mentionsMe('reunião às 5 @todos', 'ana')).toBe(false);
  expect(mentionsMe('olá @ana', 'ana')).toBe(true);
});

test('a muted group still announces @todos as a mention', () => {
  expect(mentionNotice({ text: '@todos votem', username: 'ana', muted: true, groupTitle: 'Turma' })).toBe('mention_in_group');
  expect(mentionNotice({ text: '@todos votem', username: 'ana', muted: true })).toBe('hide');
});

test('the everyone row is offered for what could be its start', () => {
  expect(everyoneSuggestion('', 'todos', 'Todos')?.username).toBe('todos');
  expect(everyoneSuggestion('to', 'todos', 'Todos')).not.toBeNull();
  expect(everyoneSuggestion('ev', 'todos', 'Todos')).not.toBeNull();
  expect(everyoneSuggestion('ana', 'todos', 'Todos')).toBeNull();
});

test('@todos is not addressed to bots', () => {
  const bot = { id: 'b1', username: 'lembretes_bot', scopes: ['messages.read.commands', 'messages.send'] };
  expect(routeToBots({ text: '@todos amanhã há teste', bots: [bot] as never })).toEqual([]);
  expect(routeToBots({ text: '@lembretes_bot amanhã', bots: [bot] as never }).length).toBe(1);
});
