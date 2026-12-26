import { describe, expect, test } from 'bun:test';

import { foundByName, isPublicLink, needsWarning, readBotQuery, requestProblems } from '@/data/bot-directory';

const HOSTS = ['zwosocial.com'];

describe('choosing a bot', () => {
  test('a link finds any bot, a name only looks one up', () => {
    expect(readBotQuery('https://zwosocial.com/b/tasks_bot', HOSTS)).toEqual({ by: 'link', id: 'tasks_bot' });
    expect(readBotQuery(' @Tasks_Bot ', HOSTS)).toEqual({ by: 'name', id: 'tasks_bot' });
    expect(readBotQuery('  ', HOSTS)).toBeNull();
  });

  test('a link to something else is not a bot', () => {
    expect(readBotQuery('https://zwosocial.com/u/ana', HOSTS)).toBeNull();
  });

  test('an unverified bot needs its link and a warning, unless it is yours', () => {
    const bot = { verified: false, owner_id: 'ana' };
    expect(foundByName(bot, 'rui')).toBe(false);
    expect(needsWarning(bot, 'rui')).toBe(true);
    expect(needsWarning(bot, undefined)).toBe(true);
    expect(needsWarning(bot, 'ana')).toBe(false);
    expect(needsWarning({ ...bot, verified: true }, 'rui')).toBe(false);
  });
});

describe('asking for the badge', () => {
  const good = {
    category: 'fun' as const,
    developer_name: 'Kanda',
    contact_email: 'dev@kanda.ao',
    website: '',
    privacy_url: 'https://kanda.ao/privacy',
    requested_scopes: [],
    note: '',
  };

  test('a complete request has nothing wrong', () => {
    expect(requestProblems(good)).toEqual([]);
  });

  test('every field that is wrong is named', () => {
    expect(
      requestProblems({
        ...good,
        category: '',
        developer_name: ' x ',
        contact_email: 'kanda.ao',
        privacy_url: 'http://kanda.ao',
        website: 'kanda',
        note: 'a'.repeat(1001),
      }),
    ).toEqual(['category', 'developer_name', 'contact_email', 'privacy_url', 'website', 'note']);
  });

  test('only public https addresses', () => {
    for (const bad of ['http://kanda.ao', 'https://localhost', 'https://a@kanda.ao', 'javascript:alert(1)', '']) {
      expect(isPublicLink(bad)).toBe(false);
    }
    expect(isPublicLink(' https://www.kanda.ao/p ')).toBe(true);
  });
});
