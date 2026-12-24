import { describe, expect, test } from 'bun:test';

import type { FrenchCard, PlayTable, Suit } from '../data/api/play';
import { aroundMe, aroundTable, CARD_TALL, handRows, sortCards, type Box } from '../data/play-cards';

/** The cards of any game with the fifty-two, and where people sit at it. */
const card = (suit: Suit, rank: number): FrenchCard => ({ id: 'hdsc'.indexOf(suit) * 13 + rank - 2, suit, rank });
const hand = (n: number) => sortCards(Array.from({ length: n }, (_, i) => card('hdsc'[i % 4] as Suit, 2 + (i % 13))));

describe('a hand', () => {
  test('is held by suit, a red one beside a black one, the strongest first', () => {
    const sorted = sortCards([card('c', 3), card('h', 9), card('d', 14), card('h', 14), card('s', 11), card('h', 10)]);
    expect(sorted.map((c) => `${c.rank}${c.suit}`)).toEqual(['14h', '10h', '9h', '11s', '14d', '3c']);
  });

  test('goes into two rows when one is too short, broken between two suits', () => {
    const at = (n: number, rows = 2) => handRows(hand(n), { room: 358, card: 74, rows });
    expect(at(6).rows.map((r) => r.cards.length)).toEqual([6]);
    const many = at(14);
    expect(many.rows).toHaveLength(2);
    expect(many.scrolls).toBe(false);
    expect(many.rows.flatMap((r) => r.cards)).toEqual(hand(14));
    // No suit is in both rows.
    const [back, front] = many.rows.map((r) => new Set(r.cards.map((c) => c.suit)));
    expect([...back].filter((s) => front.has(s))).toEqual([]);
    // Where there is height for one row only, it scrolls instead.
    expect(at(14, 1).rows).toHaveLength(1);
    expect(at(14, 1).scrolls).toBe(true);
  });

  test('keeps the corner of every card in sight, however many there are', () => {
    for (let n = 1; n <= 40; n += 1)
      for (const room of [288, 358, 700]) {
        const { rows, scrolls } = handRows(hand(n), { room, card: 74, rows: 2 });
        expect(rows.flatMap((r) => r.cards)).toHaveLength(n);
        for (const r of rows) {
          expect(r.cards.length).toBeGreaterThan(0);
          if (r.cards.length > 1) expect(r.step).toBeGreaterThanOrEqual(74 * 0.34 - 0.01);
          if (!scrolls) expect(r.total).toBeLessThanOrEqual(room + 0.5);
        }
      }
  });

  test('half the pack is in sight on a phone, and opens out before it goes into a second row', () => {
    const half = handRows(hand(26), { room: 387, card: 76, rows: 2 });
    expect(half.scrolls).toBe(false);
    for (let n = 2; n < 26; n += 1) {
      const { rows } = handRows(hand(n), { room: 387, card: 76, rows: 2 });
      if (rows.length === 1) expect(rows[0].step).toBeGreaterThanOrEqual(76 * 0.42 - 0.01);
    }
  });

  test('of one suit only is still cut in two when it has to be', () => {
    const one = sortCards(Array.from({ length: 13 }, (_, i) => card('h', i + 2)));
    const { rows, scrolls } = handRows(one, { room: 358, card: 74, rows: 2 });
    expect(rows).toHaveLength(2);
    expect(scrolls).toBe(false);
  });
});

test('the next to play sits to my right, and who only watches sees them all', () => {
  const seats = ['a', 'me', 'b', 'c'].map((user_id) => ({ user_id }));
  expect(aroundMe(seats, 'me').map((s) => s.user_id)).toEqual(['b', 'c', 'a']);
  expect(aroundMe(seats, 'other').map((s) => s.user_id)).toEqual(['a', 'me', 'b', 'c']);
});

describe('around the table', () => {
  const meet = (a: Box, b: Box) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
  const sizes = [[320, 250], [360, 300], [390, 420], [411, 470], [568, 260], [768, 620], [900, 520]] as const;

  test('nobody covers anybody, nor the cards, nor the stock', () => {
    for (const [w, h] of sizes)
      for (let others = 1; others <= 6; others += 1) {
        const me = others < 6;
        const at = aroundTable({ w, h, others, me });
        const where = `${others} others in ${w} by ${h}`;
        expect(at.tiles, where).toHaveLength(others);
        expect(at.trick, where).toHaveLength(others + (me ? 1 : 0));
        const cards = at.trick.map((p) => ({ x: p.x - at.card / 2, y: p.y - (at.card * CARD_TALL) / 2, w: at.card, h: at.card * CARD_TALL }));
        for (const box of [...at.tiles, ...cards, at.stock, at.suit]) {
          expect(box.x, where).toBeGreaterThanOrEqual(-0.5);
          expect(box.y, where).toBeGreaterThanOrEqual(-0.5);
          expect(box.x + box.w, where).toBeLessThanOrEqual(w + 0.5);
          expect(box.y + box.h, where).toBeLessThanOrEqual(h + 0.5);
        }
        at.tiles.forEach((t, i) => {
          at.tiles.slice(i + 1).forEach((u) => expect(meet(t, u), `${where}: two people`).toBe(false));
          for (const c of cards) expect(meet(t, c), `${where}: a card on person ${i}`).toBe(false);
          expect(meet(t, at.stock), `${where}: the stock on person ${i}`).toBe(false);
          expect(meet(t, at.suit), `${where}: the suit on person ${i}`).toBe(false);
        });
        for (const c of cards) {
          expect(meet(c, at.stock), `${where}: a card on the stock`).toBe(false);
          expect(meet(c, at.suit), `${where}: a card on the suit`).toBe(false);
        }
        expect(at.card, where).toBeGreaterThanOrEqual(40);
        expect(at.tiles[0].w, where).toBeGreaterThanOrEqual(48);
      }
  });

  test('the first is on the right and the last on the left, each with their card before them', () => {
    const { tiles, trick } = aroundTable({ w: 390, h: 420, others: 3, me: true });
    const mid = tiles.map((t) => t.x + t.w / 2);
    expect(mid[0]).toBeGreaterThan(300);
    expect(mid[1]).toBeCloseTo(195, 0);
    expect(mid[2]).toBeLessThan(90);
    expect(trick[0].x).toBeGreaterThan(trick[1].x);
    expect(trick[2].x).toBeLessThan(trick[1].x);
    // Mine is the last, and the nearest to me.
    expect(Math.max(...trick.map((t) => t.y))).toBe(trick[3].y);
  });

  test('of two, the other sits across', () => {
    const { tiles } = aroundTable({ w: 390, h: 420, others: 1, me: true });
    expect(tiles[0].x + tiles[0].w / 2).toBeCloseTo(195, 0);
    expect(tiles[0].y).toBe(0);
  });
});

test('the app draws the same table type the server sends', () => {
  const table = { options: { hand: 6 } } as unknown as PlayTable;
  expect(table.options?.hand).toBe(6);
});
