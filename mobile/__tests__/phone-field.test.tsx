import { afterEach, expect, mock, test } from 'bun:test';
import { Glob } from 'bun';
import { join } from 'path';
import React from 'react';
import { act, create } from 'react-test-renderer';

import type { PhoneEntry } from '../data/phone-number';

/** The field of a phone number, as someone meets it: the country from a list, the number beside it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', KeyboardAvoidingView: 'View',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, hairlineWidth: 1 },
}));
mock.module('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/ui/keyboard-away', () => ({ DRAG_AWAY: 'none', closeKeyboard: () => {} }));
mock.module('../components/ui/open-keyboard', () => ({ openKeyboard: (field: () => { focus: () => void } | null) => field()?.focus() }));
mock.module('../components/ui/text', () => ({ Text: 'Text', TextInput: 'Input' }));
let focused = 0;
mock.module('../components/ui/text-field', () => ({
  TextField: ({ inputRef, ...rest }: { inputRef: React.Ref<{ focus: () => void }> }) => {
    React.useImperativeHandle(inputRef, () => ({ focus: () => { focused++; } }));
    return React.createElement('Field', rest);
  },
}));
mock.module('../components/ui/sheet-glass', () => ({ SheetGlass: 'Glass' }));
type Rows = { data: { key: string }[]; renderItem: (o: { item: unknown }) => React.ReactNode; ListEmptyComponent: React.ReactNode };
mock.module('../components/ui/sheet', () => ({
  SheetModal: ({ visible, onGone, children }: { visible: boolean; onGone: () => void; children: React.ReactNode }) => {
    const was = React.useRef(visible);
    React.useEffect(() => { if (was.current && !visible) onGone(); was.current = visible; });
    return visible ? children : null;
  },
  FlatList: ({ data, renderItem, ListEmptyComponent }: Rows) =>
    data.length ? data.map((item) => React.createElement(React.Fragment, { key: item.key }, renderItem({ item }))) : ListEmptyComponent,
}));
mock.module('../hooks/use-theme', () => ({ useTheme: () => ({ colors: {}, card: '' }) }));
mock.module('../i18n', () => ({ t: (k: string, o?: { country: string; code: string }) => (o ? `${o.country} +${o.code}` : k), getLocale: () => 'pt' }));
mock.module('../data/home-country', () => ({ homeCountry: () => 'AO' }));
const { PhoneField } = await import('../components/ui/phone-field');

let made: ReturnType<typeof create> | null = null;
let entry: PhoneEntry;
function Page() {
  const [value, setValue] = React.useState<PhoneEntry>({ country: 'AO', number: '' });
  entry = value;
  return <PhoneField value={value} onChange={setValue} />;
}
const open = async () => { await act(async () => { made = create(<Page />); }); };
const all = (type: string) => made!.root.findAll((n) => (n.type as unknown) === type);
const labels = () => all('Pressable').map((n) => String(n.props.accessibilityLabel));
const press = async (label: string) => { await act(async () => { all('Pressable').find((n) => n.props.accessibilityLabel === label)!.props.onPress(); }); };
const type = async (what: 'Field' | 'Input', text: string) => { await act(async () => { all(what)[0].props.onChangeText(text); }); };
afterEach(async () => { await act(async () => made?.unmount()); made = null; focused = 0; });

test('the list opens with every country, the most used first and the one in force marked', async () => {
  await open();
  expect(all('Input')).toEqual([]);
  await press('Angola +244');
  // The button, the way out, the eight most used, and all of them.
  expect(labels().length).toBe(2 + 8 + 245);
  expect(labels()[2]).toBe('Angola, +244');
  const marked = all('Pressable').filter((n) => n.props.accessibilityState?.selected);
  expect(marked.map((n) => n.props.accessibilityLabel)).toEqual(['Angola, +244', 'Angola, +244']);
});

test('a country found and chosen is the one of the number, which stays as it was', async () => {
  await open();
  await type('Field', '912 345 678');
  await press('Angola +244');
  await type('Input', 'portu');
  expect(labels().slice(2)).toEqual(['Portugal, +351']);
  await press('Portugal, +351');
  expect(entry).toEqual({ country: 'PT', number: '912 345 678' });
  // The list is gone, the example is a Portuguese number, and the number is next.
  expect(all('Input')).toEqual([]);
  expect(all('Field')[0].props.placeholder).toBe('912 345 678');
  expect(focused).toBe(1);
});

test('the search starts empty again, and closing without choosing changes nothing', async () => {
  await open();
  await press('Angola +244');
  await type('Input', 'nada disto');
  expect(all('Text').some((n) => n.props.children === 'countries.none')).toBe(true);
  await press('common.close');
  expect([entry.country, focused]).toEqual(['AO', 0]);
  await press('Angola +244');
  expect(all('Input')[0].props.value).toBe('');
});

test('a number pasted with its code moves the button too', async () => {
  await open();
  await type('Field', '+55 11 96123-4567');
  expect(entry).toEqual({ country: 'BR', number: '11 96123-4567' });
  expect(labels()[0]).toBe('Brasil +55');
});

test('no other place asks for a phone number, or its code, in a field of its own', async () => {
  const root = join(import.meta.dir, '..');
  const files = [...new Glob('{app,components}/**/*.tsx').scanSync(root)];
  const own: string[] = [];
  for (const f of files) if (!f.startsWith('components/mods/') && /phone-pad/.test(await Bun.file(join(root, f)).text())) own.push(f);
  // What a mod asks for is the mod's: it may be any number, and has no country of ours.
  expect(own).toEqual(['components/ui/phone-field.tsx']);
});
