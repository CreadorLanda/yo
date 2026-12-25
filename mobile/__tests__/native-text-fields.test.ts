import { expect, test } from 'bun:test';

/**
 * Text fields keep the platform's own behaviour (#543).
 *
 * On iOS the chat composer had lost its edit menu (paste, spelling
 * replacements) to `contextMenuHidden`, and its long-press (cursor loupe,
 * selection) to a wrapping Pressable that opened the formatting menu. The
 * story text sat under a gesture whose long-press pan took the same hold.
 */

test('the chat composer keeps the native edit menu and long-press', async () => {
  const src = await Bun.file('app/chat/[id].tsx').text();
  expect(src).not.toContain('contextMenuHidden');
  expect(src).not.toContain('openFormattingMenu');
  // Formatting is offered from a bar while text is selected.
  expect(src).toContain('hasComposerSelection');
  expect(src).toMatch(/FORMAT_ACTIONS\.map/);
});

test('story text and sticker fields stand their gestures down while typed in', async () => {
  const src = await Bun.file('components/camera/story-composer.tsx').text();
  // The words are written in a field with no gesture around it, and moved as
  // plain text: a field takes the drag for itself on Android.
  const [placed, editor] = (await Bun.file('components/camera/story-words.tsx').text()).split('export function WordsEditor');
  expect(editor).toContain('<TextInput');
  expect(editor).not.toContain('GestureDetector');
  expect(placed).toContain('<GestureDetector');
  expect(placed).not.toContain('<TextInput');
  expect(src).toContain('canWrite && !writing && (');
  expect(src).toContain('drag.enabled(!fieldEditing)');
  // Every sticker field reports its focus to the sticker it sits in.
  // (poll question, question, @mention, poll option).
  expect(src.match(/<StickerTextInput\b/g)?.length).toBe(4);
});
