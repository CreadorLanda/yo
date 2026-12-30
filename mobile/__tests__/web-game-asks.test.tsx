import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import type { WebGame } from '../data/web-games/model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as { __DEV__?: boolean }).__DEV__ = false;
let whom: { visible: boolean; onClose: () => void; onPick: (who: string) => void };
const looked: unknown[] = [];
const entered: unknown[] = [];
mock.module('@react-navigation/native', () => ({ useIsFocused: () => true }));
mock.module('react-native', () => ({ useWindowDimensions: () => ({ fontScale: 1 }), Platform: { OS: 'android' }, AppState: { addEventListener: () => ({ remove() {} }) } }));
mock.module('expo-keep-awake', () => ({ activateKeepAwakeAsync: async () => {}, deactivateKeepAwake: async () => {} }));
mock.module('expo-haptics', () => ({ ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
mock.module('../components/play/consent', () => ({ useStrangerRules: () => ({ guard: async (f: () => unknown) => f(), sheet: null }) }));
mock.module('../components/web-games/table-sheets', () => ({ TableInvite: () => null, TablePeople: () => null, WithWhom: (p: typeof whom) => ((whom = p), null) }));
mock.module('../data/api/client', () => ({ ApiError: class extends Error {}, getBaseUrl: () => '' }));
mock.module('../data/api/play', () => ({ inviteToTable: async () => {}, getWebTableCard() {}, meetAtWebGame() {}, openWebTable() {}, findWebMatch: async (...of: unknown[]) => (looked.push(of), { table_id: 'mesa' }) }));
mock.module('../data/auth-store', () => ({ useCurrentUser: () => ({ id: 'me' }), getCurrentUser: () => ({ id: 'me' }) }));
mock.module('../data/character/store', () => ({ onMyLook: () => () => {}, myLook: () => undefined }));
mock.module('../data/group-store', () => ({ rivalsOfChat: () => [] }));
mock.module('../data/play-chat', () => ({ useChatWebTables: () => null }));
mock.module('../data/play-media', () => ({ joinMedia() {}, leaveMedia() {}, setTableMic() {}, silenceTable() {}, usePlayMedia: () => ({ faces: {} }) }));
mock.module('../data/play-people', () => ({ whoIs: () => ({}) }));
mock.module('../data/play-store', () => ({ dismissPlayNotice() {}, usePlay: () => ({}) }));
mock.module('../data/toast-store', () => ({ showToast() {} }));
const none = { table: null, ended: null, look: { stage: 'over', here: new Set() } };
mock.module('../data/web-games/at-table', () => ({ enterWebTable: async (id: string) => (entered.push(id), 'in'), getWebTableState: () => (entered.length ? { ...none, table: { id: 'mesa', web: { id: 'ao.mau.jogo' } } } : none), leaveWebTable() {}, startWebTable() {}, useAtWebTable: () => none, gameInRoom: () => ({ sleep() {}, join() {}, part() {}, gone() {}, do() {}, remind() {} }) }));
mock.module('../data/web-games/table-game', () => ({ buildToOpen: () => undefined, gameOfTable: async () => null, isOfTable: () => true }));
mock.module('../data/web-games/boards', () => ({ readScores() {}, submitScore() {} }));
mock.module('../data/web-games/shown', () => ({ lookTo: () => '', whoPlays() {} }));
mock.module('../data/web-games/store', () => ({ openBox: () => ({ all: () => ({}), put() {}, save() {}, push() {}, pull: async () => {} }) }));
mock.module('../data/creations/installed', () => ({ onInstalled: () => () => {} }));
mock.module('../data/creations/grants', () => ({ ask: async () => true, may: () => 'yes', setGrant() {}, shownTo: () => ({ name: '' }) }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => false }));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: { primary: '#000' }, isDark: false }) }));
mock.module('../i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
mock.module('../data/web-games/model', () => ({ packPlay: () => null }));
const { useStageTable } = await import('../components/web-games/use-table');
const { useGameLine } = await import('../components/web-games/use-game-line');
const game = { id: 'ao.mau.jogo', name: 'Mau', asks: ['rooms'], seats: 2, boards: [], page: 'p', url: 'u' } as unknown as WebGame;
let line: ReturnType<typeof useGameLine>;
function Stage() {
  const side = useStageTable({ game, onVersion() {} });
  line = useGameLine({ game, insets: [0, 0, 0, 0], stopped: false, canSend: false, others: side.others, onExit() {}, renew: async () => {} });
  return <>{side.sheets}</>;
}
const wait = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

test('a game that takes no for no answer does not bring the sheet back at once', async () => {
  await act(async () => void create(<Stage />));
  let n = 0;
  const answers: unknown[] = [];
  line.frame.current = { say: (m: object) => 'id' in m && answers.push((m as { value?: unknown }).value) } as never;
  const ask = (what: string) => act(async () => line.said(JSON.stringify({ type: 'ask', id: ++n, what })));
  await ask('join');
  expect(whom.visible).toBe(true);
  await act(async () => whom.onClose());
  // The way out is under the sheet: for a while it stays free, whatever the game asks for.
  for (let i = 0; i < 6; i++) {
    await ask(i % 2 ? 'join' : 'invite');
    expect(whom.visible).toBe(false);
    await wait(200);
  }
  await wait(500);
  await ask('join');
  expect(whom.visible).toBe(true);
  await act(async () => whom.onClose());
  await wait(1700);
  await ask('join');
  expect(whom.visible).toBe(false);
  expect(answers).toEqual(Array(9).fill(false));
}, 10_000);

test('with anyone, it goes to the table that the server found', async () => {
  await act(async () => void create(<Stage />));
  const answers: unknown[] = [];
  line.frame.current = { say: (m: object) => 'id' in m && answers.push((m as { value?: unknown }).value) } as never;
  await act(async () => line.said(JSON.stringify({ type: 'ask', id: 1, what: 'join' })));
  await act(async () => whom.onPick('anyone'));
  await wait(20);
  expect(looked).toEqual([['ao.mau.jogo', undefined]]);
  expect(entered).toEqual(['mesa']);
  expect(answers).toEqual([true]);
  expect(whom.visible).toBe(false);
});
