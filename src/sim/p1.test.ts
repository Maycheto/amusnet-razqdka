import { describe, expect, it } from 'vitest';
import { runSim, Sim } from './sim';

function p1View(sim: Sim) {
  return sim.state().entities.find((e) => e.id === 'p1')!;
}

// Първото t, в което anim на p1 става anim.
function firstAnimAt(anim: string): number {
  const sim = new Sim();
  for (let i = 0; i < 1800; i++) {
    sim.step();
    if (p1View(sim).anim === anim) return sim.state().t;
  }
  throw new Error(`p1 никога не стига ${anim}`);
}

describe('Човек 1', () => {
  it('до lt 2.0 anim е sit', () => {
    const sim = new Sim();
    while (sim.state().t < 2.0) {
      expect(p1View(sim).anim).toBe('sit');
      sim.step();
    }
  });

  it('става на 2.0 и тръгва на 2.5', () => {
    expect(firstAnimAt('stand')).toBeCloseTo(2.0, 1);
    expect(firstAnimAt('walk')).toBeCloseTo(2.5, 1);
  });

  it('P1_UNDER_WINDOW около t 7.8, само веднъж', () => {
    const events = runSim([]).events.filter((e) => e.type === 'P1_UNDER_WINDOW');
    expect(events).toHaveLength(1);
    expect(Math.abs(events[0].t - 7.8)).toBeLessThanOrEqual(0.05);
  });

  it('стига CW_L около t 9.7 и чака светофара', () => {
    expect(Math.abs(firstAnimAt('wait') - 9.7)).toBeLessThanOrEqual(0.05);
  });

  it('замразен 3 сек. преди зоната → P1_UNDER_WINDOW 3 сек. по-късно', () => {
    const t0 = runSim([]).events.find((e) => e.type === 'P1_UNDER_WINDOW')!.t;
    const t1 = runSim([{ id: 'p1', start: 7, dur: 3 }]).events.find((e) => e.type === 'P1_UNDER_WINDOW')!.t;
    expect(t1 - t0).toBeCloseTo(3, 9);
  });
});
