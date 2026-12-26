import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import { makeGauge, type Gauge, type Turn } from '../data/lens/gauge';

/** The same lines are read by modules/zwo-lens/tests/core_test.cpp. */
test('gives way as the one of the phone does, line by line', () => {
  const lines = readFileSync('modules/zwo-lens/tests/gauge.txt', 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
  let gauge: Gauge = makeGauge(1);
  for (const line of lines) {
    const [first, second, says, scale] = line.split(' ');
    if (first === 'budget') gauge = makeGauge(Number(second));
    else if (first === 'again') gauge.again();
    else {
      let last: Turn = 'same';
      for (let i = 0; i < Number(first); i++) last = gauge.took(Number(second));
      expect(`${line}: ${last} ${gauge.scale()}`).toBe(`${line}: ${says} ${scale}`);
      if (says === 'off') expect(gauge.off()).toBe(true);
    }
  }
  expect(lines.length).toBeGreaterThan(15);
});
