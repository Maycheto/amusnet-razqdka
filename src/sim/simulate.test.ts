import { describe, expect, it } from 'vitest';
import { runSim, simulate } from './sim';
import type { ActiveId, Hold } from './types';

const ACTIVE: ActiveId[] = ['p1', 'tree', 'granny', 'bus', 'p2', 'dog'];

describe('simulate', () => {
  it('simulate([]) два пъти дава едно и също (детерминизъм)', () => {
    expect(simulate([])).toEqual(simulate([]));
  });

  it('автобус от 6 за 2 сек. → HOLD_START на 6 и HOLD_END на 8', () => {
    const events = simulate([{ id: 'bus', start: 6, dur: 2 }]);
    expect(events).toContainEqual({ t: 6, type: 'HOLD_START', id: 'bus' });
    expect(events).toContainEqual({ t: 8, type: 'HOLD_END', id: 'bus' });
  });

  // На 6.0 всички активни са видими (автобусът се появява при ~5.2, а невидим не може да се задържи).
  it.each(ACTIVE.flatMap((id) => ([1, 2, 3] as const).map((dur) => ({ id, start: 6.0, dur }))))(
    'dur от входа съвпада със state().holds ($id, $dur сек.)',
    (hold: Hold) => {
      expect(runSim([hold]).sim.state().holds).toEqual([hold]);
    },
  );

  it('няколко последователни задържания запазват dur', () => {
    const holds: Hold[] = [
      { id: 'p1', start: 1, dur: 3 },
      { id: 'tree', start: 4, dur: 1 },
      { id: 'bus', start: 7.25, dur: 2 },
    ];
    expect(runSim(holds).sim.state().holds).toEqual(holds);
  });
});
