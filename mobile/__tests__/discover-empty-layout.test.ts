import { expect, test } from 'bun:test';

/**
 * Discover has to keep its horizontal margins when a filter matches nothing.
 *
 * This shipped (#474): the empty list swapped the whole contentContainerStyle
 * for one that only grew the list, so the title, search field and category
 * chips lost their `paddingHorizontal` and sat flush against the screen edges
 * the moment a category returned no channels. Nothing caught it because a
 * missing padding is neither a type error nor a crash — the screen still
 * renders, just wrong, and only after applying a filter that finds nothing.
 */

const SCREEN = 'app/(tabs)/explore.tsx';

test('the flat list keeps the padded container when the result is empty', async () => {
  const src = await Bun.file(SCREEN).text();

  // The empty state must add to the padded list style, never replace it.
  expect(src).not.toContain('channels.length === 0 ? styles.emptyList : styles.list');
  expect(src).toContain('contentContainerStyle={[styles.list, channels.length === 0 && styles.emptyList]}');
});

test('the horizontal padding lives on the list style both states share', async () => {
  const src = await Bun.file(SCREEN).text();
  const listStyle = /^\s*list: \{([^}]*)\}/m.exec(src)?.[1] ?? '';

  expect(listStyle).toContain('paddingHorizontal: Spacing.xl');
});
