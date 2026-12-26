import { describe, expect, test } from 'bun:test';

import { allChecked, CHECKS, NOTHING_CHECKED, readQueue, readReports, readReview, waysOf } from '@/data/creations/review-model';

const API = 'https://zwo.example';
const id = 'ao.exemplo.corrida';
const hash = 'a'.repeat(64);
const creator = { id: '0b1f2c3d-aaaa-4bbb-8ccc-1234567890ab', handle: 'exemplo', name: 'Exemplo', strikes: 9, closed_at: null, creations: 4 };
const version = { build: '0b1f2c3d-aaaa-4bbb-8ccc-1234567890ff', creation: id, kind: 'game', channel: 'public', release: '1.2.0', state: 'review', created_at: '2026-12-25T20:00:00Z', size: 12, permissions: ['network', 'chat.read', 'storage'], network: ['api.exemplo.ao'], notes: 'Agora com chuva' };
const item = { id, kind: 'game', name: 'Corrida', about: { pt: 'a', en: 'a' }, age_rating: '9+', release: '1.2.0', creator: { handle: 'exemplo', name: 'Exemplo' } };
const seal = { format: 'zwo.seal', version: 1, id, kind: 'game', release: '1.2.0', build: version.build, channel: 'beta', creator: 'exemplo', hash, size: 12, permissions: ['network'], network: ['api.exemplo.ao'], age_rating: '9+', files: {} };
const sealed = { seal: JSON.stringify(seal), signature: `${'A'.repeat(86)}==`, key: 'abcdef01', url: `/g/${id}/${hash}-0123456789abcdef/` };

describe('what waits for the team', () => {
  test('says what it is, whose, and why somebody has to look', () => {
    const queue = readQueue({ items: [{ ...version, item, creator, first: false, why: 'more' }, { ...version, item, creator, why: 'a new word' }, { ...version, item }, null], total: 9, next: 'abc' }, API);
    expect(queue.items.map((w) => w.why)).toEqual(['more', 'first']);
    expect(queue.items[0]).toMatchObject({ id: version.build, version: { release: '1.2.0' }, by: { handle: 'exemplo', strikes: 3, closed: false } });
    expect([queue.total, queue.next]).toEqual([9, 'abc']);
    expect(readQueue([], API).items).toEqual([]);
  });
});

const it0 = (more: object) => readReview({ version, creator, ...more }, API)?.featured;
describe('one version', () => {
  const raw = {
    ...sealed, version, creator, manifest: { name: 'Corrida' }, findings: [], reports: 2, previous: { ...version, release: '1.1.0', state: 'public' },
    changes: { files: { added: ['js/chuva.js', '../fora.js', 7], changed: ['index.html'], removed: [] }, permissions: { added: ['network', 'chat.read'], removed: [] }, network: { added: ['api.exemplo.ao', 'não é um site'], removed: [] }, fields: [{ field: 'about.pt', before: 'a', after: 'Uma corrida' }, { before: 'x' }] },
  };

  test('comes with what changed, and nothing in it that this app does not know', () => {
    const it = readReview(raw, API)!;
    expect(it.item).toEqual({ id, kind: 'game', name: 'Corrida' });
    expect(it.previous?.release).toBe('1.1.0');
    expect(it.changes.files).toEqual({ added: ['js/chuva.js'], changed: ['index.html'], removed: [] });
    expect(it.changes.permissions.added).toEqual(['network']);
    expect(it.changes.hosts.added).toEqual(['api.exemplo.ao']);
    expect(it.changes.fields).toEqual([{ field: 'about.pt', before: 'a', after: 'Uma corrida' }]);
    expect(it.creation?.id).toBe(id);
  });

  test('is not run when its seal is of something else', () => {
    const other = (change: object) => readReview({ ...raw, seal: JSON.stringify({ ...seal, ...change }) }, API)?.creation;
    expect(other({ id: 'ao.exemplo.outra' })).toBeNull();
    expect(other({ kind: 'mod' })).toBeNull();
    expect(readReview({ ...raw, seal: '' }, API)?.creation).toBeNull();
    expect(readReview({ ...raw, version: null }, API)).toBeNull();
    expect([it0({ featured: true }), it0({}), it0({ featured: 'yes' })]).toEqual([true, false, false]);
  });

  test('has no name of its own while nobody wrote one', () => {
    expect(readReview({ ...raw, manifest: null, changes: null }, API)).toMatchObject({ item: { name: id }, changes: { fields: [], files: { added: [] } } });
  });

  test('is decided once, and a yes needs every answer', () => {
    expect(waysOf({ state: 'review' })).toEqual({ decides: true, out: false, off: false });
    expect(waysOf({ state: 'public' })).toEqual({ decides: false, out: true, off: false });
    expect(waysOf({ state: 'withdrawn' })).toEqual({ decides: false, out: false, off: false });
    const all = Object.fromEntries(CHECKS.map((c) => [c, true])) as typeof NOTHING_CHECKED;
    expect(allChecked(all)).toBe(true);
    for (const c of CHECKS) expect(allChecked({ ...all, [c]: false })).toBe(false);
  });
});

test('what people told of, and what was answered', () => {
  const told = { id: '0b1f2c3d-aaaa-4bbb-8ccc-1234567890aa', creation: id, kind: 'game', name: 'Corrida', build: version.build, release: '1.2.0', off: false, item, creator, others: 1, reporter: 'ana', reason: 'privacy', note: 'Pede demais', outcome: null, answer: '', created_at: '2026-12-25T20:00:00Z', closed_at: null };
  const { items } = readReports({ items: [told, { ...told, item: null, outcome: 'strike', answer: 'Lia o que não devia' }, { ...told, id: 'x' }], total: 2, next: null }, API);
  expect(items.length).toBe(2);
  expect(items[0]).toMatchObject({ from: 'ana', reason: 'privacy', note: 'Pede demais', others: 1 });
  expect('outcome' in items[0]).toBe(false);
  expect(readReports({ items: [{ ...told, item: null, creator: null, gone: true }] }, API).items[0]).toMatchObject({ gone: true, by: null });
  expect(items[0].gone).toBe(false);
  expect(items[1]).toMatchObject({ item: null, outcome: 'strike', answer: 'Lia o que não devia' });
});
