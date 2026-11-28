import { describe, expect, it } from 'vitest';
import { GEO } from './config';
import { toRoad } from './geometry';
import { Sim, simulate } from './sim';

describe('момче (раздел 5.1, R7, без задържания)', () => {
  const events = simulate([]);

  it('BOY_STEPS_AROUND около 11.3, веднъж', () => {
    const t = events.filter((e) => e.type === 'BOY_STEPS_AROUND').map((e) => e.t);
    expect(t).toHaveLength(1);
    expect(Math.abs(t[0] - 11.3)).toBeLessThanOrEqual(0.05);
  });

  it('при W около 11.6', () => {
    const sim = new Sim();
    let at = -1;
    for (let i = 0; i < 1800 && at < 0; i++) {
      sim.step();
      const v = sim.state().entities.find((e) => e.id === 'boy')!;
      if (toRoad(v).s >= GEO.W_S - 1e-6) at = sim.state().t;
    }
    expect(Math.abs(at - 11.6)).toBeLessThanOrEqual(0.05);
  });

  it('няма BOY_SLIPS и COFFEE_ON_BOY', () => {
    expect(events.some((e) => e.type === 'BOY_SLIPS')).toBe(false);
    expect(events.some((e) => e.type === 'COFFEE_ON_BOY')).toBe(false);
  });

  it('в края е влязло в парка (невидимо)', () => {
    const sim = new Sim();
    for (let i = 0; i < 1800; i++) sim.step();
    expect(sim.state().entities.find((e) => e.id === 'boy')!.visible).toBe(false);
  });
});
