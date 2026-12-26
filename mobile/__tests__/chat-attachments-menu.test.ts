import { expect, test } from 'bun:test';

test('the attachments menu holds photo, camera, document, location, sticker and poll (#277)', async () => {
  const src = await Bun.file('components/chat/attach-panel.tsx').text();
  const block = src.slice(src.indexOf('const ATTACH_ITEMS'), src.indexOf('];', src.indexOf('const ATTACH_ITEMS')));
  const keys = [...block.matchAll(/key: '(\w+)'/g)].map((m) => m[1]);
  expect(keys).toEqual(['gallery', 'camera', 'document', 'location', 'make_sticker', 'poll']);
});

test('no AI entry, and none of the old game sheet, is reachable from the attachments area', async () => {
  const chat = await Bun.file('app/chat/[id].tsx').text();
  const composer = await Bun.file('components/chat/attachment-composer.tsx').text();
  for (const src of [chat, composer]) {
    expect(src).not.toMatch(/dandara/i);
    expect(src).not.toContain("key: 'games'");
  }
  expect(composer).not.toContain('GamesSheet');
  expect(composer).not.toMatch(/Xadrez|Bowling|Puzzle/);
});

test('six tiles fill rows of three, so no row ends with an empty cell', async () => {
  const src = await Bun.file('components/chat/attach-panel.tsx').text();
  const style = src.slice(src.indexOf('tile: {'), src.indexOf('press: {'));
  expect(style).toContain("width: '33.333%'");
});

test('a group has a seventh, the event, and goes four to a row so the games stay in view (#336)', async () => {
  const src = await Bun.file('components/chat/attach-panel.tsx').text();
  expect(src).toContain("key: 'event'");
  expect(src).toContain('events ? [...ATTACH_ITEMS, EVENT_ITEM] : ATTACH_ITEMS');
  expect(src.slice(src.indexOf('tileOfFour: {'), src.indexOf('press: {'))).toContain("width: '25%'");
  expect(await Bun.file('app/chat/[id].tsx').text()).toContain("events={isGroup && isMessageTypeAllowed('event')}");
});

test('the table games sit under the tiles, only where a table can be opened', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  expect(await Bun.file('components/chat/attach-panel.tsx').text()).toContain('offered.map((game');
  // Never in notes to self, a blocked chat, or a group that refuses games.
  expect(src).toContain('onGame={door ? stableGameCard : undefined}');
  for (const asked of ['self: !!apiChatInfo?.is_self', 'bot: !!apiChatInfo?.peer_is_bot', 'canCall: canCallByPolicy', "isMessageTypeAllowed('game')"]) expect(src).toContain(asked);
  // An anonymous chat has no table: sitting at one would show who is who.
  expect(await Bun.file('app/anon/[id].tsx').text()).not.toContain('sendGameCard');
});

test('a sent game is a card that plays, and still a card for older versions', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  const send = src.slice(src.indexOf('const sendGameCard'), src.indexOf('const handleVote'));
  for (const field of ["kind: 'game'", 'game,', 'name:', 'tagline:', 'color:', 'icon:']) expect(send).toContain(field);
  const bubbles = await Bun.file('components/chat/attachment-bubbles.tsx').text();
  expect(bubbles.indexOf('readGameId(attachment.game)')).toBeLessThan(bubbles.indexOf('messages of the previous game'));
});

test('only the card of a table that is already open fails without a word; everything else says so', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  const send = src.slice(src.indexOf('const sendAttachment = async'), src.indexOf('const waitBeforeWink'));
  expect(send).toContain('markSendFailed(tempId, () => void send());');
  expect(send).toContain('if (!quiet) appAlert(');
  // A move in two truths and a lie has no bubble to try again from: the notice is all there is.
  const move = src.slice(src.indexOf('const sendGame = '), src.indexOf('const bridgeSend '));
  expect(move).toContain('sendAttachment({');
  expect(move).not.toContain('quiet');
  // Nor is whoever sends a game from the attachments at a table by then.
  expect(src).toContain('onGame={door ? stableGameCard : undefined}');
  expect(src.match(/quiet: true/g)).toHaveLength(1);
});

test('winks and the nudge have a tab in the sticker tray, and a group gets no nudge (#126)', async () => {
  const chat = await Bun.file('app/chat/[id].tsx').text();
  const tray = await Bun.file('components/chat/sticker-picker.tsx').text();
  expect(tray).toContain('<FunPanel');
  expect(chat).toContain('onWink={stableWink}');
  expect(chat).toContain("useStableCallback((wink: WinkId) => void sendAttachment({ kind: 'wink', wink }))");
  expect(chat).toContain('onNudge={isGroup || isPending || apiChatInfo?.is_self ? undefined');
  // Not among the attachments: the six tiles stay as they are.
  expect(chat).not.toContain('FUN_ITEMS');
});

test('"+" and the stickers open in the place of the keyboard, and the same button brings it back', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  // One panel or the other, never a window over the conversation.
  expect(src.match(/showAttach|showStickers|AttachSheet/)).toBeNull();
  expect(src).toContain('<KeyboardLift');
  expect(src.match(/onPress=\{\(\) => openPanel\('attach'\)\}/g)).toHaveLength(3);
  expect(src.match(/onPress=\{\(\) => openPanel\('tray'\)\}/g)).toHaveLength(1);
  // Nothing waits for a window to go any more.
  const pick = src.slice(src.indexOf('const handleAttachPick'), src.indexOf('const sendGameCard'));
  expect(pick).not.toContain('setTimeout');
  // Several stickers can be sent in a row.
  const sticker = src.slice(src.indexOf('const sendSticker'), src.indexOf('try {', src.indexOf('const sendSticker')));
  expect(sticker).not.toContain('dock.');
});

test('the way to the stickers stays while something is being written', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  const icons = src.indexOf('style={styles.composerIcons}');
  expect(src.slice(icons, src.indexOf('</Pop>', icons))).not.toContain('trayToggle');
  expect(src.slice(src.indexOf('</Pop>', icons), src.indexOf('<RecordingStrip'))).toContain('{canCompose && (dock.shown || !hasComposerSelection) ? trayToggle : null}');
});

test('a tap on any message puts the panel away: no view takes the touches of the list for it', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  expect(src).toContain('<AwayOnTap dock={dock} top={headerH} bottom={composerH} style={styles.thread}>');
  expect(src).not.toContain('onStartShouldSetResponder={() => dock.shown}');
});
