import { describe, expect, it } from 'vitest';
import { simulate } from './sim';
import type { EventType, Hold, SimEvent } from './types';

function has(events: SimEvent[], type: EventType): boolean {
  return events.some((e) => e.type === type);
}

// Раздел 6, верига 2 и раздел 7.1, ★2: кафето пада пред момчето → подхлъзване →
// топката пред D1 → D1 аварийно → D2 се блъска → пътеката е блокирана → Човек 1 изпуска автобуса.
describe('★2 през локвата и топката: Човек 1 1 сек. (раздел 7.1)', () => {
  // Спецификацията (7.1) дава 7.2–8.8. При нас 8.8 е точно тикът на P1_UNDER_WINDOW и дава ★1 (COFFEE_ON_P1). Разлика от 1 тик, приета (be/07).
  it.each([0.0, 3.0, 6.1, 7.2, 8.7])('p1 1 сек. от %s → CRASH, P1_BLOCKED_BY_CAR, P1_MISSED_BUS', (start) => {
    const events = simulate([{ id: 'p1', start, dur: 1 }]);
    expect(has(events, 'CRASH')).toBe(true);
    expect(has(events, 'P1_BLOCKED_BY_CAR')).toBe(true);
    expect(has(events, 'P1_MISSED_BUS')).toBe(true);
  });
});

// Документира граничния тик: задържане от 8.8 идва след тригера на бабата (решение C).
describe('граничен тик 8.8 (be/07)', () => {
  it('p1 1 сек. от 8.8 → COFFEE_ON_P1, без CRASH', () => {
    const events = simulate([{ id: 'p1', start: 8.8, dur: 1 }]);
    expect(has(events, 'COFFEE_ON_P1')).toBe(true);
    expect(has(events, 'CRASH')).toBe(false);
  });
});

describe('★2 през локвата и топката: баба (раздел 7.1)', () => {
  const cases: Hold[] = [
    ...[8.3, 8.8, 9.4].map((start): Hold => ({ id: 'granny', start, dur: 1 })),
    ...[7.3, 8.0].map((start): Hold => ({ id: 'granny', start, dur: 2 })),
    ...[6.3, 7.0].map((start): Hold => ({ id: 'granny', start, dur: 3 })),
  ];
  it.each(cases)('баба $dur сек. от $start → CRASH', (hold) => {
    expect(has(simulate([hold]), 'CRASH')).toBe(true);
  });
});

// Раздел 7.2: кафето пада върху момчето, но топката отскача от кола.
describe('без звезда: COFFEE_ON_BOY и BALL_BOUNCES_OFF (раздел 7.2)', () => {
  it.each([
    { id: 'p1' as const, start: 7.5, dur: 2 as const },
    { id: 'p1' as const, start: 6.5, dur: 3 as const },
  ])('p1 $dur сек. от $start → няма CRASH', (hold) => {
    const events = simulate([hold]);
    expect(has(events, 'COFFEE_ON_BOY')).toBe(true);
    expect(has(events, 'BALL_BOUNCES_OFF')).toBe(true);
    expect(has(events, 'CRASH')).toBe(false);
  });
});

describe('нормално пускане', () => {
  it('BOY_STEPS_AROUND, без BOY_SLIPS и CRASH', () => {
    const events = simulate([]);
    expect(has(events, 'BOY_STEPS_AROUND')).toBe(true);
    expect(has(events, 'BOY_SLIPS')).toBe(false);
    expect(has(events, 'CRASH')).toBe(false);
  });
});
