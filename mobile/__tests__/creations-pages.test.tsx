import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** What is on a page and in what order it is met, with the drawing taken out. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
type Kids = { children?: React.ReactNode };
type Any = Record<string, unknown> & Kids;
const say = (text: string) => React.createElement('Said', { text });

mock.module('react-native', () => ({
  Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios },
  View: 'View', StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  useWindowDimensions: () => ({ width: 360, height: 640, fontScale: 1 }),
}));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: () => null }));
mock.module('expo-haptics', () => ({ notificationAsync: async () => {}, NotificationFeedbackType: { Success: 1 } }));
mock.module('expo-router', () => ({ router: { push() {} } }));
mock.module('../i18n', () => ({ t: (k: string, v?: Record<string, unknown>) => (v?.year ? `${k} ${v.year}` : k), getLocale: () => 'pt' }));
mock.module('../components/ui/text', () => ({ Text: ({ children }: Kids) => say(String(children)), TextInput: (p: Any) => React.createElement('Input', p) }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}) }));
mock.module('../components/play/bits', () => ({
  TableButton: (p: Any) => React.createElement('Button', p),
  PlaySheet: ({ visible, foot, children }: Any & { foot: React.ReactNode }) => (visible ? <>{children}{foot}</> : null),
}));
let left = 0;
mock.module('../components/gallery/plain-screen', () => ({
  goBack: () => void left++,
  // What is pinned is there before anything of the page is read.
  PlainScreen: ({ foot, children }: Any & { foot?: React.ReactNode }) => <>{foot ? React.createElement('Pinned', null, foot) : null}{children}</>,
  AskedNote: ({ title, body, children }: Any) => <>{say(String(title))}{say(String(body))}{children}</>,
}));
mock.module('../components/gallery/thread-note', () => ({ ThreadNote: ({ title, body, children }: Any) => <>{say(String(title))}{say(String(body))}{children}</> }));
mock.module('../components/gallery/scene', () => ({ Scene: () => null }));
mock.module('../components/gallery/list-row', () => ({ Card: ({ children }: Kids) => children, ListRow: (p: Any) => React.createElement('Button', { label: p.title, onPress: p.onPress }) }));
mock.module('../components/gallery/main-button', () => ({ MainButton: () => null }));
mock.module('../components/creations/stop-note', () => ({ StopNote: () => null }));
mock.module('../components/creations/test-mark', () => ({ TestMark: () => null }));
mock.module('../components/testing/held-out', () => ({ HeldOut: () => null }));
mock.module('../components/testing/sees-list', () => ({ SeesList: () => say('sees') }));
mock.module('../hooks/use-zoom-from', () => ({ useSpot: () => null }));
mock.module('../data/creations/browse', () => ({ tileOf: () => '' }));
mock.module('../data/creations/installed', () => ({ useInstalled: () => undefined, installedUnder: () => undefined }));
let declared: unknown = null;
mock.module('../data/creations/age-store', () => ({ useDeclaredAge: () => declared }));
mock.module('../data/creations/asking', () => ({ askedAge: async () => null }));
mock.module('../data/dialog-store', () => ({ appAlert: (_t: string, _b: string, ways: { style?: string; onPress?: () => void }[]) => ways.find((w) => w.style === 'destructive')?.onPress?.() }));
mock.module('../data/toast-store', () => ({ showToast() {} }));
mock.module('../data/api/client', () => ({ ApiError: class extends Error {} }));
const done: string[] = [];
mock.module('../data/creations/testing', () => ({ joinTest: async () => void done.push('join'), leaveTest: async () => void done.push('leave'), outOfTest: async () => {} }));
type Asked = { value: unknown; state: string; why?: string };
let own: Asked;
const asks = (it: Asked) => ({ ...it, again: async () => {}, set() {} });
mock.module('../hooks/use-testing', () => ({ useTest: () => asks(own), useInvitation: () => asks({ value: null, state: 'loading' }) }));

const { TestPage } = await import('../components/testing/test-page');
const { AgeNote } = await import('../components/gallery/age-note');
const { WordsSheet } = await import('../components/review/words-sheet');
const { useSheetFor } = await import('../hooks/use-sheet-for');

const item = { id: 'ao.exemplo.corrida', kind: 'game', name: 'Corrida', about: { pt: 'Corre' }, age: 4, release: '1.0.0', by: { handle: 'exemplo', name: 'Exemplo' } };
let made: ReturnType<typeof create> | null = null;
const show = (page: React.ReactElement) => act(() => void (made = create(page)));
afterEach(() => { act(() => made?.unmount()); made = null; });
const all = (type: string): ReactTestInstance[] => made!.root.findAll((n) => n.type === (type as never));
/** Everything that is read or touched, from the top down. */
const met = () => made!.root.findAll((n) => n.type === ('Said' as never) || n.type === ('Button' as never)).map((n) => (n.props.text ?? n.props.label) as string);
const touch = (label: string) => act(async () => void (await all('Button').find((b) => b.props.label === label)!.props.onPress()));

beforeEach(() => { left = 0; done.length = 0; declared = null; });

describe('an invitation to test', () => {
  test('says what its creator will know, and that nobody looked at it, before the way to say yes', () => {
    own = { value: { item, release: '1.0.0', build: 'b', ends: 0, notes: 'Muitas palavras', state: 'invited' }, state: 'ready' };
    show(<TestPage id={item.id} />);
    const words = met();
    const [sees, unseen, asksFor, join] = ['sees', 'testing.unseen', 'Muitas palavras', 'testing.join'].map((w) => words.indexOf(w));
    expect(Math.min(sees, unseen, asksFor, join)).toBeGreaterThan(-1);
    expect(join).toBeGreaterThan(Math.max(sees, unseen));
    // However much its creator wrote, it does not push down what there is to know.
    expect(asksFor).toBeGreaterThan(Math.max(sees, unseen));
  });
});

describe('a test with nothing in it', () => {
  test('can be left: the next version would be theirs without asking', async () => {
    own = { value: null, state: 'missing', why: 'not_found' };
    show(<TestPage id={item.id} />);
    expect(met()[0]).toBe('testing.over_title');
    await touch('testing.leave');
    expect([done, left]).toEqual([['leave'], 1]);
  });
  test('where there are no tests at all, there is nothing to leave', () => {
    own = { value: null, state: 'missing', why: 'testing_off' };
    show(<TestPage id={item.id} />);
    expect(met()).not.toContain('testing.leave');
  });
});

test('an age that was changed and has begun to hold is the one that is said', () => {
  declared = { year: 2016, at: 0, next: { year: 1998, from: Date.now() - 1000 } };
  show(<AgeNote item={item as never} />);
  expect(met()).toContain('gallery.held_body 1998');
});

test('what was written about one thing is not there for the next one', () => {
  const sent: string[] = [];
  let sheet!: ReturnType<typeof useSheetFor<string>>;
  function Page() {
    sheet = useSheetFor<string>();
    return sheet.it ? <WordsSheet key={sheet.key} visible={sheet.visible} title={sheet.it} hint="" action="ok" onClose={sheet.close} onDone={async (w) => (sent.push(`${sheet.it}: ${w}`), true)} /> : null;
  }
  show(<Page />);
  act(() => sheet.open('A'));
  act(() => all('Input')[0].props.onChangeText('Copia outro'));
  expect(all('Input')[0].props.value).toBe('Copia outro');
  act(() => sheet.close());
  // It goes on knowing what it was about while it leaves.
  expect([sheet.it, sheet.visible]).toEqual(['A', false]);
  act(() => sheet.open('B'));
  expect(all('Input')[0].props.value).toBe('');
  expect(all('Button').find((b) => b.props.label === 'ok')!.props.disabled).toBe(true);
  act(() => sheet.close());
  act(() => sheet.open('A'));
  expect(all('Input')[0].props.value).toBe('');
  expect(sent).toEqual([]);
});
