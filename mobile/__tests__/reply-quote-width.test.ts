import { expect, test } from 'bun:test';

/**
 * A quoted reply keeps its width (#499).
 *
 * The quoted snippet was laid out with `flex: 1`. On native Yoga a zero flex
 * basis makes the text measure at width 0 while the bubble is sizing itself,
 * so the quote reported its narrowest possible width — one or two characters
 * per line — and the bubble shrank to that. The reply text and its timestamp
 * then overflowed and were clipped at the bubble's edges. Web did not show it
 * because CSS flexbox still counts the content's max-content width when the
 * basis is 0, which is why only the app screenshot caught it.
 *
 * The quote must take its natural width and only shrink (and wrap) when the
 * bubble's max width is reached: `flexShrink`, never `flex: 1`.
 */

const QUOTE = 'components/chat/reply-quote.tsx';

async function quoteTextStyle() {
  const src = await Bun.file(QUOTE).text();
  const match = /^\s*replyQuoteText: \{(.*?)\},?$/m.exec(src);
  expect(match).not.toBeNull();
  return match![1];
}

test('the quoted snippet has an automatic flex basis', async () => {
  const style = await quoteTextStyle();

  expect(style).not.toMatch(/\bflex:\s*1\b/);
  expect(style).toContain('flexShrink: 1');
});

test('the quoted snippet still wraps instead of growing past the bubble', async () => {
  const src = await Bun.file(QUOTE).text();

  // Two lines, so a quote that does not fit on one is readable rather than cut.
  expect(src).toContain('styles.replyQuoteText');
  expect(src).toMatch(/styles\.replyQuoteText[\s\S]{0,400}?numberOfLines=\{2\}/);
});
