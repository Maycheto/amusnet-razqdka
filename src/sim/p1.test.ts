import { describe, expect, it } from 'vitest';
import { runSim, Sim, simulate } from './sim';
import type { EventType, SimEvent } from './types';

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

  // Раздел 4.1: стряскането на 7.2 го забавя с 1 сек.
  it('P1_UNDER_WINDOW около t 8.8, само веднъж', () => {
    const events = runSim([]).events.filter((e) => e.type === 'P1_UNDER_WINDOW');
    expect(events).toHaveLength(1);
    expect(Math.abs(events[0].t - 8.8)).toBeLessThanOrEqual(0.05);
  });

  it('стига CW_L около t 10.7 и чака светофара', () => {
    expect(Math.abs(firstAnimAt('wait') - 10.7)).toBeLessThanOrEqual(0.05);
  });

  // На 7.5 вече се стряска, така че задържането само удължава startle.
  it('замразен 3 сек. преди зоната → P1_UNDER_WINDOW 3 сек. по-късно', () => {
    const t0 = runSim([]).events.find((e) => e.type === 'P1_UNDER_WINDOW')!.t;
    const t1 = runSim([{ id: 'p1', start: 7.5, dur: 3 }]).events.find((e) => e.type === 'P1_UNDER_WINDOW')!.t;
    expect(t1 - t0).toBeCloseTo(3, 9);
  });
});

describe('Човек 1 и дървото (R5)', () => {
  const count = (events: SimEvent[], type: EventType) => events.filter((e) => e.type === type).length;

  it('без задържания P1_STARTLE на 7.2, без удар и прескачане', () => {
    const events = simulate([]);
    expect(events.filter((e) => e.type === 'P1_STARTLE').map((e) => e.t)).toEqual([7.2]);
    expect(count(events, 'TREE_BONK_P1')).toBe(0);
    expect(count(events, 'P1_CLIMB_TRUNK')).toBe(0);
  });

  it('p1 2 сек. от 0 → TREE_BONK_P1, без стряскане и прескачане', () => {
    const events = simulate([{ id: 'p1', start: 0, dur: 2 }]);
    expect(count(events, 'TREE_BONK_P1')).toBe(1);
    expect(count(events, 'P1_STARTLE')).toBe(0);
    expect(count(events, 'P1_CLIMB_TRUNK')).toBe(0);
  });

  // Раздел 7.2: задържане 1 сек., започнато в 6.2–7.1, още трае на 7.2.
  it.each([6.5, 7.1])('p1 1 сек. от %s → не се стряска, нетно закъснение ~0', (start) => {
    const events = simulate([{ id: 'p1', start, dur: 1 }]);
    expect(count(events, 'P1_STARTLE')).toBe(0);
    const t = events.find((e) => e.type === 'P1_UNDER_WINDOW')!.t;
    expect(Math.abs(t - 8.8)).toBeLessThanOrEqual(0.05);
  });
});

describe('P1_MISSED_BUS (R4)', () => {
  const missed = (holds: Parameters<typeof simulate>[0]) =>
    simulate(holds).filter((e) => e.type === 'P1_MISSED_BUS').map((e) => e.t);

  it('нормално пускане → няма', () => {
    expect(missed([])).toEqual([]);
  });

  // Автобусът тръгва на 20.5, докато p1 още пресича; стига STOP по-късно.
  it('автобусът тръгва без p1 → веднъж, тик след BUS_DEPARTS, а не при стигане на STOP', () => {
    const events = simulate([{ id: 'p1', start: 12, dur: 3 }]);
    const t = events.filter((e) => e.type === 'P1_MISSED_BUS').map((e) => e.t);
    const departs = events.find((e) => e.type === 'BUS_DEPARTS')!.t;
    expect(t).toHaveLength(1);
    expect(t[0]).toBeCloseTo(departs + 1 / 60, 9);
  });

  it('срещата и p1 2 сек. от 12 → пак само веднъж', () => {
    expect(missed([{ id: 'p1', start: 12, dur: 2 }])).toHaveLength(1);
  });
});
