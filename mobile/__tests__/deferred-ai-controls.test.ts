import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const readMobileSource = (path: string) =>
  readFileSync(join(import.meta.dir, '..', path), 'utf8');

test('deferred assistant controls are not available in chats or theme creation', () => {
  const chat = readMobileSource('app/chat/[id].tsx');
  const themeCreator = readMobileSource('app/themes/create.tsx');
  const themeStore = readMobileSource('data/theme-store.ts');

  expect(chat).not.toContain('dandara');
  expect(chat).not.toContain('isAIChat');
  expect(chat).not.toContain('ai_suggestions');
  expect(themeCreator).not.toContain('tab_ai');
  expect(themeCreator).not.toContain('aiPrompt');
  expect(themeCreator).not.toContain('generateThemeFromAiPrompt');
  expect(themeStore).not.toContain('generateThemeFromAiPrompt');
});
