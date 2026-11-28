// Пълен sweep (раздел 7.3): всеки активен елемент × dur 1/2/3 × start 0.0–29.9 през 0.1.
// Snapshot-ът пази кои звезди дава всяка комбинация. Ако се промени, някое число е развалило пъзела.
// Бавен е, затова не е в `npm test`: пуска се с `npm run test:sweep` (виж README).
import { describe, expect, it } from 'vitest';
import { simulate } from './sim';
import { starsOf, summarize, SWEEP_DURS, SWEEP_IDS, SWEEP_STARTS, type SweepCell, type SweepRow } from './testUtil';

function sweepRow(id: SweepRow['id'], dur: SweepRow['dur']): SweepRow {
  const cells: SweepCell[] = SWEEP_STARTS.map((start) => {
    try {
      return starsOf(simulate([{ id, start, dur }]));
    } catch {
      return 'refused'; // beginHold отказан: елементът е невидим
    }
  });
  return summarize(id, dur, cells);
}

describe('sweep', () => {
  for (const id of SWEEP_IDS) {
    for (const dur of SWEEP_DURS) {
      it(`${id} ${dur} сек.`, () => {
        expect(sweepRow(id, dur)).toMatchSnapshot();
      });
    }
  }
});
