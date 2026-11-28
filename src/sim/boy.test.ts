import { describe, expect, it } from 'vitest';
import { BOY, GEO } from './config';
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

describe('подхлъзване (R8)', () => {
  // Човек 1 закъснява 1 сек. → кафето пада 1 сек. по-късно, точно пред момчето (раздел 6, верига 2).
  it('p1 1 сек. от 3 → BOY_SLIPS, без BOY_STEPS_AROUND', () => {
    const events = simulate([{ id: 'p1', start: 3, dur: 1 }]);
    expect(events.filter((e) => e.type === 'BOY_SLIPS')).toHaveLength(1);
    expect(events.some((e) => e.type === 'BOY_STEPS_AROUND')).toBe(false);
  });

  it('пада за BOY.SLIP сек.: slip, после getup, после walk', () => {
    const sim = new Sim();
    let slipT = -1;
    const anims: string[] = [];
    for (let tick = 0; tick < 1800; tick++) {
      if (tick === 180) sim.beginHold('p1');
      if (tick === 240) sim.endHold('p1');
      sim.step();
      if (slipT < 0 && sim.drainEvents().some((e) => e.type === 'BOY_SLIPS')) slipT = sim.state().t;
      if (slipT >= 0 && sim.state().t <= slipT + BOY.SLIP + 0.1) {
        const a = sim.state().entities.find((e) => e.id === 'boy')!.anim;
        if (anims[anims.length - 1] !== a) anims.push(a);
      }
    }
    expect(anims).toEqual(['slip', 'getup', 'walk']);
  });
});
