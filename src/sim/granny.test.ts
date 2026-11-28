import { describe, expect, it } from 'vitest';
import { DT, GRANNY } from './config';
import { simulate } from './sim';
import type { Hold } from './types';

function cupDrop(holds: Hold[]): number[] {
  return simulate(holds).filter((e) => e.type === 'CUP_DROP').map((e) => e.t);
}

// R7: прозорецът, в който момчето се подхлъзва в локвата.
function expectLandsForBoy(drop: number): void {
  const land = drop + GRANNY.CUP_FALL;
  expect(land).toBeGreaterThanOrEqual(10.4);
  expect(land).toBeLessThanOrEqual(11.2);
}

describe('баба (раздел 4.4, R6)', () => {
  const [t0] = cupDrop([]);

  it('без задържания CUP_DROP на 9.4, само веднъж', () => {
    expect(cupDrop([])).toHaveLength(1);
    expect(Math.abs(t0 - 9.4)).toBeLessThanOrEqual(0.05);
  });

  // Замразена в момента на тригера (8.8) → lean започва след отзамразяване,
  // затова закъснението зависи от момента на натискане.
  it.each([
    { start: 8.3, delay: 0.5 },
    { start: 8.8, delay: 1.0 },
    { start: 9.0 },
    { start: 9.4 },
  ])('баба 1 сек. от $start → CUP_DROP по-късно, чашата пада пред момчето', ({ start, delay }) => {
    const t = cupDrop([{ id: 'granny', start, dur: 1 }]);
    expect(t).toHaveLength(1);
    const got = t[0] - t0;
    if (delay === undefined) expect(got).toBeGreaterThan(0);
    else expect(Math.abs(got - delay)).toBeLessThanOrEqual(DT + 1e-9);
    expectLandsForBoy(t[0]);
  });

  // Раздел 7.1: „С 2 сек.: 7.3–8.0. С 3 сек.: 6.3–7.0.“
  it.each([
    { start: 7.3, dur: 2 as const },
    { start: 6.3, dur: 3 as const },
  ])('баба $dur сек. от $start → чашата пада пред момчето', ({ start, dur }) => {
    const t = cupDrop([{ id: 'granny', start, dur }]);
    expect(t).toHaveLength(1);
    expectLandsForBoy(t[0]);
  });
});
