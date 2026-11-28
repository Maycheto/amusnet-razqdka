import { describe, expect, it } from 'vitest';
import { GEO } from './config';
import { toRoad } from './geometry';
import { Sim, simulate } from './sim';

// Кога кучето е на платното (q в лентите), от кадрите на нормалното пускане.
function onRoadTimes(): number[] {
  const sim = new Sim();
  const out: number[] = [];
  for (let i = 0; i < 1800; i++) {
    sim.step();
    const st = sim.state();
    const v = st.entities.find((e) => e.id === 'dog')!;
    const { q } = toRoad(v);
    if (v.visible && q >= GEO.LANE_D[0] && q <= GEO.LANE_U[1]) out.push(st.t);
  }
  return out;
}

describe('куче (раздел 4.7, без задържания)', () => {
  const events = simulate([]);

  it('DOG_RUNS на 18.0, веднъж', () => {
    expect(events.filter((e) => e.type === 'DOG_RUNS').map((e) => e.t)).toEqual([18]);
  });

  it('на пътя приблизително 18.2–19.6', () => {
    const ts = onRoadTimes();
    expect(ts.length).toBeGreaterThan(0);
    expect(Math.abs(ts[0] - 18.2)).toBeLessThanOrEqual(0.15);
    expect(Math.abs(ts[ts.length - 1] - 19.6)).toBeLessThanOrEqual(0.15);
  });

  it('няма CRASH, DOG_WAITS_BARKS и CAR_HONKS', () => {
    for (const type of ['CRASH', 'DOG_WAITS_BARKS', 'CAR_HONKS'] as const) {
      expect(events.some((e) => e.type === type)).toBe(false);
    }
  });

  it('в края влиза в парка и е невидимо', () => {
    const sim = new Sim();
    for (let i = 0; i < 1800; i++) sim.step();
    expect(sim.state().entities.find((e) => e.id === 'dog')!.visible).toBe(false);
  });
});
