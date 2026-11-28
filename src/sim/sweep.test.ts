// Пълен sweep (раздел 7.3): всеки активен елемент × dur 1/2/3 × start 0.0–29.9 през 0.1.
// Snapshot-ът пази кои звезди дава всяка комбинация. Ако се промени, някое число е развалило пъзела.
// Бавен е, затова не е в `npm test`: пуска се с `npm run test:sweep` (виж README).
import { describe, expect, it } from 'vitest';
import { summarize, sweepCells, SWEEP_DURS, SWEEP_IDS } from './testUtil';

describe('sweep', () => {
  for (const id of SWEEP_IDS) {
    for (const dur of SWEEP_DURS) {
      it(`${id} ${dur} сек.`, () => {
        expect(summarize(id, dur, sweepCells(id, dur))).toMatchSnapshot();
      });
    }
  }
});
