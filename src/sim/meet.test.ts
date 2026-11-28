import { describe, expect, it } from 'vitest';
import { runSim, Sim, simulate } from './sim';
import type { EventType, Hold } from './types';

function has(holds: Hold[], type: EventType): boolean {
  return simulate(holds).some((e) => e.type === type);
}

// Първото t, в което anim на p2 става anim.
function p2AnimAt(anim: string): number {
  const sim = new Sim();
  for (let i = 0; i < 1800; i++) {
    sim.step();
    if (sim.state().entities.find((e) => e.id === 'p2')!.anim === anim) return sim.state().t;
  }
  throw new Error(`p2 никога не стига ${anim}`);
}

describe('Човек 2 (без задържания)', () => {
  it('стига P2_TOP около 8.8', () => {
    expect(Math.abs(p2AnimAt('phone') - 8.8)).toBeLessThanOrEqual(0.05);
  });

  it('тръгва надолу на 19.5', () => {
    const sim = new Sim();
    while (sim.state().t < 19.5) sim.step();
    const before = sim.state().entities.find((e) => e.id === 'p2')!;
    expect(before.anim).toBe('phone');
    sim.step();
    sim.step();
    const after = sim.state().entities.find((e) => e.id === 'p2')!;
    expect(after.anim).toBe('walk');
    expect(after.dir).toBe('dr');
  });

  it('няма MEET', () => {
    expect(has([], 'MEET')).toBe(false);
  });
});

describe('среща (R12)', () => {
  it('автобус 2 сек. от 6 → MEET', () => {
    const { sim, events } = runSim([{ id: 'bus', start: 6, dur: 2 }]);
    expect(events.some((e) => e.type === 'MEET')).toBe(true);
    expect(sim.state().stars.meet).toBe(true);
  });

  it('p1 2 сек. от 12 → P1_MISSED_BUS и MEET', () => {
    const holds: Hold[] = [{ id: 'p1', start: 12, dur: 2 }];
    expect(has(holds, 'P1_MISSED_BUS')).toBe(true);
    expect(has(holds, 'MEET')).toBe(true);
  });

  it('автобус 1 сек. от 6 → НЯМА MEET ("за малко", 7.2)', () => {
    expect(has([{ id: 'bus', start: 6, dur: 1 }], 'MEET')).toBe(false);
  });

  it('p2 3 сек. от 5 → НЯМА MEET (нарочната фалшива следа, 7.2)', () => {
    expect(has([{ id: 'p2', start: 5, dur: 3 }], 'MEET')).toBe(false);
  });
});
