import { expect, test } from 'bun:test';

import { canEditGroupInfo, canEditGroupRules } from '@/data/group-policy';

test('o nome, a foto e a descrição são dos admins até serem abertos', () => {
  expect(canEditGroupInfo('admin', undefined)).toBe(true);
  expect(canEditGroupInfo('admin', 'admin')).toBe(true);
  expect(canEditGroupInfo('moderator', 'admin')).toBe(false);
  expect(canEditGroupInfo('member', 'admin')).toBe(false);
});

test('aberto aos membros, todos podem; aberto aos moderadores, só eles e os admins', () => {
  expect(canEditGroupInfo('member', 'member')).toBe(true);
  expect(canEditGroupInfo('moderator', 'moderator')).toBe(true);
  expect(canEditGroupInfo('member', 'moderator')).toBe(false);
});

test('quem não está no grupo não edita nada', () => {
  expect(canEditGroupInfo(undefined, 'member')).toBe(false);
  expect(canEditGroupRules(undefined)).toBe(false);
});

test('o histórico e as permissões são sempre dos admins', () => {
  expect(canEditGroupRules('admin')).toBe(true);
  expect(canEditGroupRules('moderator')).toBe(false);
  expect(canEditGroupRules('member')).toBe(false);
});
