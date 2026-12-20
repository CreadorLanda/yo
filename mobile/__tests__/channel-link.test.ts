import { expect, test } from 'bun:test';

import { channelLinkAction } from '@/data/channel-link';

test('quem já segue ou gere o canal abre-o', () => {
  expect(channelLinkAction({ following: true, join_mode: 'invite' })).toBe('open');
  expect(channelLinkAction({ following: false, join_mode: 'open', role: 'owner' })).toBe('open');
});

test('um canal aberto oferece seguir', () => {
  expect(channelLinkAction({ following: false, join_mode: 'open', role: 'none' })).toBe('follow');
});

test('por aprovação ou por convite não oferece um botão que falharia', () => {
  expect(channelLinkAction({ following: false, join_mode: 'request' })).toBe('request');
  expect(channelLinkAction({ following: false, join_mode: 'invite' })).toBe('invite');
});
