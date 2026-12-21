import { expect, test } from 'bun:test';

test('the attachments menu holds photo, camera, document, location, sticker and poll (#277)', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  const block = src.slice(src.indexOf('const ATTACH_ITEMS'), src.indexOf('];', src.indexOf('const ATTACH_ITEMS')));
  const keys = [...block.matchAll(/key: '(\w+)'/g)].map((m) => m[1]);
  expect(keys).toEqual(['gallery', 'camera', 'document', 'location', 'make_sticker', 'poll']);
});

test('no AI or game entry is reachable from the attachments area', async () => {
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
  const src = await Bun.file('app/chat/[id].tsx').text();
  const style = src.slice(src.indexOf('attachItem: {'), src.indexOf('attachIcon: {'));
  expect(style).toContain("width: '33.333%'");
});

test('winks and the nudge have a tab in the sticker tray, and a group gets no nudge (#126)', async () => {
  const chat = await Bun.file('app/chat/[id].tsx').text();
  const tray = await Bun.file('components/chat/sticker-picker.tsx').text();
  expect(tray).toContain('<FunPanel');
  expect(chat).toContain("onWink={(wink) => void sendAttachment({ kind: 'wink', wink })}");
  expect(chat).toContain('onNudge={isGroup || isPending || apiChatInfo?.is_self ? undefined');
  // Not in the attachments sheet any more: the six tiles stay as they are.
  expect(chat).not.toContain('FUN_ITEMS');
});
