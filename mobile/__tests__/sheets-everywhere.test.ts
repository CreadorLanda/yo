import { expect, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'path';

/** What a sheet needs around it to be pulled down with the finger, in every place that has one. */
const root = join(import.meta.dir, '..');
const files = [...new Glob('{app,components}/**/*.tsx').scanSync(root)].filter((f) => f !== 'components/ui/sheet.tsx');
const read = (f: string) => Bun.file(join(root, f)).text();
const all = await Promise.all(files.map(async (f) => ({ f, text: await read(f) })));
const sheets = all.filter(({ text }) => text.includes('<SheetModal'));
/** From where each sheet opens to where it closes. */
const bodies = (text: string) => [...text.matchAll(/\n( *)<SheetModal\b[\s\S]*?\n\1<\/SheetModal>/g)].map((m) => m[0]);

test('nothing comes up from the bottom the old way, with the shade riding on it', () => {
  const old = all.filter(({ text }) => /<Modal\b(?=[^>]*\btransparent\b)[^>]*animationType="slide"/.test(text)).map(({ f }) => f);
  // Whole screens drawn over the page, not sheets.
  expect(old).toEqual(['components/game/game-room.tsx']);
});

test('every sheet says how tall it is', () => {
  const mute = sheets.filter(({ text }) => !/<(SheetGlass|PanelGlass|SheetEdge)\b/.test(text)).map(({ f }) => f);
  expect(sheets.length).toBeGreaterThan(20);
  expect(mute).toEqual([]);
});

test('a list on a sheet tells it when it is at the top', () => {
  const deaf = sheets.flatMap(({ f, text }) => {
    const own = /import \{[^}]*\b(ScrollView|FlatList)\b[^}]*\} from 'react-native'/.test(text);
    return own && bodies(text).some((b) => /<(ScrollView|FlatList|SectionList)\b/.test(b)) ? [f] : [];
  });
  expect(deaf).toEqual([]);
});

test('the shade is the sheet’s, not each one’s', () => {
  const dark = sheets.flatMap(({ f, text }) =>
    bodies(text).flatMap((b) => {
      const name = /<(?:Pressable|View|KeyboardAvoidingView)[^>]*style=\{(?:\[?[^\]}]*)?styles\.(\w*(?:[sS]crim|[bB]ackdrop|[oO]verlay))/.exec(b)?.[1];
      const style = name && new RegExp(`\\n\\s+${name}: \\{[^}]*\\}`).exec(text)?.[0];
      const beside = name && new RegExp(`styles\\.${name}, \\{ backgroundColor`).test(b);
      return style?.includes('backgroundColor') || beside ? [f] : [];
    }),
  );
  expect(dark).toEqual([]);
});

test('no place draws every emoji there is at once', () => {
  const heavy = all.filter(({ text }) => /searchEmojiCatalogue\([^)]*\)\.map\(/.test(text)).map(({ f }) => f);
  expect(heavy).toEqual([]);
});

test('a sheet that is recording or saving is not pulled away from under it', () => {
  const sound = all.find(({ f }) => f === 'components/chat/sticker-sound-sheet.tsx')!.text;
  expect(/const busy = phase === 'recording' \|\| phase === 'saving';/.test(sound)).toBe(true);
  expect(/onRequestClose=\{busy \? stay : onClose\}/.test(sound)).toBe(true);
});

test('a command asked for again starts empty', () => {
  const command = all.find(({ f }) => f === 'components/bots/command-sheet.tsx')!.text;
  expect(/if \(asked !== was\) \{\s*setWas\(asked\);\s*if \(asked\) setValues\(\{\}\);/.test(command)).toBe(true);
});
