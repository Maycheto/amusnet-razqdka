import { describe, expect, it } from 'vitest';
import { simulate } from './sim';
import type { EventType, Hold, SimEvent } from './types';

function times(events: SimEvent[], type: EventType): number[] {
  return events.filter((e) => e.type === type).map((e) => e.t);
}

function has(events: SimEvent[], type: EventType): boolean {
  return events.some((e) => e.type === type);
}

// Раздел 4.1: нормалното пускане.
describe('нормално пускане (раздел 4.1)', () => {
  const events = simulate([]);

  const timeline: [EventType, number][] = [
    ['TREE_CRACK', 6.4],
    ['TREE_IMPACT', 7.2],
    ['P1_STARTLE', 7.2],
    ['P1_UNDER_WINDOW', 8.8],
    ['CUP_DROP', 9.4],
    ['PUDDLE', 10.0],
    ['BUS_CLEARED_CROSSWALK', 11.0],
    ['LIGHT_RED', 12.5],
    ['LIGHT_GREEN', 20.5],
    ['BUS_DEPARTS', 20.5],
  ];

  it.each(timeline)('%s веднъж, на %s', (type, t) => {
    const got = times(events, type);
    expect(got).toHaveLength(1);
    expect(Math.abs(got[0] - t)).toBeLessThanOrEqual(0.05);
  });

  it('P1_BOARDED веднъж, между 18.8 и 19.4', () => {
    const got = times(events, 'P1_BOARDED');
    expect(got).toHaveLength(1);
    expect(got[0]).toBeGreaterThanOrEqual(18.8);
    expect(got[0]).toBeLessThanOrEqual(19.4);
  });

  // Събития в един и същ тик (LIGHT_GREEN и BUS_DEPARTS) може да са в различен ред,
  // затова се проверява, че времената не намаляват по реда от 4.1.
  it('събитията са по реда от 4.1', () => {
    const order: EventType[] = [...timeline.slice(0, 8).map(([e]) => e), 'P1_BOARDED', 'LIGHT_GREEN', 'BUS_DEPARTS'];
    const ts = order.map((type) => times(events, type)[0]);
    for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThanOrEqual(ts[i - 1]);
  });

  it('няма COFFEE_ON_P1, MEET и CRASH', () => {
    expect(has(events, 'COFFEE_ON_P1')).toBe(false);
    expect(has(events, 'MEET')).toBe(false);
    expect(has(events, 'CRASH')).toBe(false);
  });
});

// Раздел 7.1, ★1: кафе върху прическата.
describe('★1 COFFEE_ON_P1 (раздел 7.1)', () => {
  const cases: Hold[] = [
    ...[0.0, 3.0, 5.0, 7.1].map((start): Hold => ({ id: 'tree', start, dur: 1 })),
    ...([1, 2, 3] as const).flatMap((dur) => [8.9, 9.2, 9.5].map((start): Hold => ({ id: 'p1', start, dur }))),
  ];

  it.each(cases)('$id $dur сек. от $start → COFFEE_ON_P1', (hold) => {
    expect(has(simulate([hold]), 'COFFEE_ON_P1')).toBe(true);
  });
});

// Раздел 7.2: дървото пада, след като Човек 1 е минал под прозореца.
describe('без звезда (раздел 7.2)', () => {
  it.each([2, 3] as const)('дърво %s сек. от 3.0 → няма COFFEE_ON_P1', (dur) => {
    expect(has(simulate([{ id: 'tree', start: 3.0, dur }]), 'COFFEE_ON_P1')).toBe(false);
  });
});

// Раздел 7.1, ★3 през дървото: замаян 3 сек. → изпуска автобуса → среща.
describe('★3 през дървото (раздел 7.1)', () => {
  it.each([0.0, 5.1])('p1 2 сек. от %s → TREE_BONK_P1, P1_MISSED_BUS и MEET', (start) => {
    const events = simulate([{ id: 'p1', start, dur: 2 }]);
    expect(has(events, 'TREE_BONK_P1')).toBe(true);
    expect(has(events, 'P1_MISSED_BUS')).toBe(true);
    expect(has(events, 'MEET')).toBe(true);
  });
});
