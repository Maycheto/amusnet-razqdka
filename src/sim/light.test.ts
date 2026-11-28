import { describe, expect, it } from 'vitest';
import { simulate } from './sim';
import type { EventType, Hold, SimEvent } from './types';

function times(events: SimEvent[], type: EventType): number[] {
  return events.filter((e) => e.type === type).map((e) => e.t);
}

function near(actual: number[], expected: number): void {
  expect(actual).toHaveLength(1);
  expect(Math.abs(actual[0] - expected)).toBeLessThanOrEqual(0.05);
}

describe('светофар и R3/R4 (без задържания)', () => {
  const events = simulate([]);

  it('LIGHT_RED на 12.5 и LIGHT_GREEN на 20.5', () => {
    near(times(events, 'LIGHT_RED'), 12.5);
    near(times(events, 'LIGHT_GREEN'), 20.5);
  });

  it('P1_BOARDED между 18.8 и 19.4, без P1_MISSED_BUS', () => {
    const boarded = times(events, 'P1_BOARDED');
    expect(boarded).toHaveLength(1);
    expect(boarded[0]).toBeGreaterThanOrEqual(18.8);
    expect(boarded[0]).toBeLessThanOrEqual(19.4);
    expect(times(events, 'P1_MISSED_BUS')).toEqual([]);
  });

  it('P1 качва се преди автобусът да тръгне', () => {
    expect(times(events, 'P1_BOARDED')[0]).toBeLessThan(times(events, 'BUS_DEPARTS')[0]);
  });
});

describe('светофар при задържан автобус', () => {
  it('автобус 2 сек. от 6.0 → червено 14.5–22.5', () => {
    const hold: Hold = { id: 'bus', start: 6, dur: 2 };
    const events = simulate([hold]);
    near(times(events, 'LIGHT_RED'), 14.5);
    near(times(events, 'LIGHT_GREEN'), 22.5);
  });
});
