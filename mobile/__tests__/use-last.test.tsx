import { expect, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { useLast } from '../hooks/use-last';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test('a sheet that is told to close still knows what it was about', () => {
  let seen: string | null = null;
  const Sheet = ({ about }: { about: string | null }) => { seen = useLast(about); return null; };
  let made!: ReturnType<typeof create>;
  const show = (about: string | null) => { act(() => { if (made) made.update(<Sheet about={about} />); else made = create(<Sheet about={about} />); }); return seen; };
  expect(show(null)).toBe(null);
  expect(show('a')).toBe('a');
  expect(show(null)).toBe('a');
  expect(show('b')).toBe('b');
  act(() => made.unmount());
});
