import { expect, test } from 'bun:test';

import { closeBadgeSheet, getBadgeSheet, openBadgeSheet } from '@/data/badge-sheet-store';
import { badgeArticleUrl } from '@/data/verification';

test('the badge sheet opens with the kind and name, and closes', () => {
  expect(getBadgeSheet()).toBeNull();
  openBadgeSheet('brand', 'Unitel');
  expect(getBadgeSheet()).toEqual({ kind: 'brand', name: 'Unitel' });
  openBadgeSheet('official');
  expect(getBadgeSheet()).toEqual({ kind: 'official' });
  closeBadgeSheet();
  expect(getBadgeSheet()).toBeNull();
});

test('the article is in the reader language, Portuguese otherwise', () => {
  expect(badgeArticleUrl('pt')).toContain('/pt/artigos/');
  expect(badgeArticleUrl('pt-AO')).toContain('/pt/artigos/');
  // English articles live at the site root (/articles/...), not under /en/.
  expect(badgeArticleUrl('en-US')).toBe('https://www.zwosocial.com/articles/verified/');
  expect(badgeArticleUrl('fr')).toContain('/pt/artigos/');
  expect(badgeArticleUrl('en').startsWith('https://www.zwosocial.com/')).toBe(true);
});
