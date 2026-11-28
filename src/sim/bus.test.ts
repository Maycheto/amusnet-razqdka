import { describe, expect, it } from 'vitest';
import { Sim, simulate } from './sim';
import type { EventType, Hold } from './types';

const BUS_EVENTS: EventType[] = ['BUS_CLEARED_CROSSWALK', 'BUS_DOCKED', 'BUS_DEPARTS'];

function busTimes(holds: Hold[]): Record<string, number> {
  const events = simulate(holds);
  const out: Record<string, number> = {};
  for (const type of BUS_EVENTS) {
    const found = events.filter((e) => e.type === type);
    expect(found, type).toHaveLength(1);
    out[type] = found[0].t;
  }
  return out;
}

describe('Автобус', () => {
  it('без задържания: 11.0, ~11.2, 20.5', () => {
    const t = busTimes([]);
    expect(Math.abs(t.BUS_CLEARED_CROSSWALK - 11.0)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(t.BUS_DOCKED - 11.2)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(t.BUS_DEPARTS - 20.5)).toBeLessThanOrEqual(0.05);
  });

  it('задържан на 6 за 2 сек. → всички три са 2 сек. по-късно', () => {
    const base = busTimes([]);
    const held = busTimes([{ id: 'bus', start: 6, dur: 2 }]);
    for (const type of BUS_EVENTS) expect(held[type] - base[type], type).toBeCloseTo(2, 9);
  });

  it('невидим първите ~5 сек., после се вижда', () => {
    const sim = new Sim();
    const bus = () => sim.state().entities.find((e) => e.id === 'bus')!;
    expect(bus().visible).toBe(false);
    while (sim.state().t < 6) sim.step();
    expect(bus().visible).toBe(true);
    expect(bus().anim).toBe('drive');
    while (sim.state().t < 15) sim.step();
    expect(bus().anim).toBe('docked');
  });
});
