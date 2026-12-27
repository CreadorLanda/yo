import { describe, expect, test } from 'bun:test';
import { findTesters, readTesters } from '../../src/commands/testers.ts';

describe('who a tester is', () => {
  const all = readTesters({
    items: [
      { user_id: '0b9f1c52-1111-4e3a-9c1e-000000000001', username: 'yara', name: 'Yara', state: 'in' },
      { user_id: '7de2a0b4-2222-4e3a-9c1e-000000000002', name: 'João Domingos', state: 'in' },
      { user_id: '7de2a0b5-3333-4e3a-9c1e-000000000003', name: 'Yara', state: 'invited' },
      { user_id: 'c1c1c1c1-4444-4e3a-9c1e-000000000004', username: '', name: 'Yara' },
    ],
  });
  const found = (who: string) => findTesters(all, who).map((t) => t.userId.slice(-1));

  test('a username is one person, also when others show the same name', () => {
    expect(found('yara')).toEqual(['1']);
    expect(found(' @Yara ')).toEqual(['1']);
  });
  test('whoever has none is found by the name they show, or by their id and its beginning', () => {
    expect(found('joao domingos')).toEqual(['2']);
    expect(found('7DE2A0B5')).toEqual(['3']);
    expect(found('c1c1c1c1-4444-4e3a-9c1e-000000000004')).toEqual(['4']);
  });
  test('a name of several is all of them, and too little of an id is nobody', () => {
    expect(findTesters(all.slice(1), 'Yara')).toHaveLength(2);
    expect(found('7de2')).toEqual([]);
    expect(found('')).toEqual([]);
    expect(found('@')).toEqual([]);
  });
});
