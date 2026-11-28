import { describe, expect, it } from 'vitest';
import { CAR, DT, GEO } from './config';
import { toRoad } from './geometry';
import { Sim, simulate } from './sim';
import type { EventType, Hold, SimEvent } from './types';

function has(events: SimEvent[], type: EventType): boolean {
  return events.some((e) => e.type === type);
}

const CAR_IDS = ['D0', 'D1', 'D2', 'D3', 'D4', 'U1'];
const SIGN: Record<string, 1 | -1> = { D0: 1, D1: 1, D2: 1, D3: 1, D4: 1, U1: -1 };
const LANE_Q: Record<'D' | 'U', readonly number[]> = { D: GEO.LANE_D, U: GEO.LANE_U };

// Пуска Sim кадър по кадър с едно задържане (като runSim) и връща най-малкото
// разстояние от предницата на кола до кучето, докато кучето е в нейната лента.
function minCarToDog(hold: Hold | null): number {
  const sim = new Sim();
  const TPS = Math.round(1 / DT);
  const begin = hold ? Math.round(hold.start * TPS) : -1;
  const end = hold ? Math.round((hold.start + hold.dur) * TPS) : -1;
  let min = Infinity;
  for (let tick = 0; tick < 1800; tick++) {
    if (hold && tick === end) sim.endHold(hold.id);
    if (hold && tick === begin) sim.beginHold(hold.id);
    sim.step();
    const ents = sim.state().entities;
    const dogView = ents.find((e) => e.id === 'dog')!;
    if (!dogView.visible) continue;
    const dog = toRoad(dogView);
    for (const id of CAR_IDS) {
      const lane = SIGN[id] === 1 ? 'D' : 'U';
      const [q0, q1] = LANE_Q[lane];
      if (dog.q < q0 || dog.q > q1) continue;
      const front = toRoad(ents.find((e) => e.id === id)!).s;
      const ahead = (dog.s - front) * SIGN[id]; // > 0: кучето е пред колата
      const rearAhead = ahead + CAR.LEN; // > 0: кучето е пред задницата
      // Кучето е до тялото на колата или пред нея: брои се разстоянието от предницата.
      if (rearAhead > 0) min = Math.min(min, ahead);
    }
  }
  return min;
}

const crashCases: Hold[] = [
  ...[0.0, 10.0, 17.0, 19.4].map((start): Hold => ({ id: 'dog', start, dur: 2 })),
  ...[18.9, 19.2, 19.4].map((start): Hold => ({ id: 'dog', start, dur: 3 })),
];

// Раздел 7.1, ★2 (верига 3): кучето тича по-късно, вече при зелено → D3 аварийно → D4 се блъска.
describe('★2 през кучето (раздел 7.1)', () => {
  it.each(crashCases)('куче $dur сек. от $start → CRASH', (hold) => {
    expect(has(simulate([hold]), 'CRASH')).toBe(true);
  });
});

// Раздел 7.2: без звезда, но със следа.
describe('куче без CRASH (раздел 7.2)', () => {
  it('нормално пускане → няма CRASH', () => {
    expect(has(simulate([]), 'CRASH')).toBe(false);
  });

  it('куче 1 сек. от 10 → CAR_HONKS, няма CRASH', () => {
    const events = simulate([{ id: 'dog', start: 10, dur: 1 }]);
    expect(has(events, 'CAR_HONKS')).toBe(true);
    expect(has(events, 'CRASH')).toBe(false);
  });

  it('куче 3 сек. от 10 → DOG_WAITS_BARKS, няма CRASH', () => {
    const events = simulate([{ id: 'dog', start: 10, dur: 3 }]);
    expect(has(events, 'DOG_WAITS_BARKS')).toBe(true);
    expect(has(events, 'CRASH')).toBe(false);
  });
});

// Раздел 4.7: кучето никога не е ударено.
describe('кучето никога не е ударено', () => {
  const all: (Hold | null)[] = [
    null,
    ...crashCases,
    { id: 'dog', start: 10, dur: 1 },
    { id: 'dog', start: 10, dur: 3 },
  ];
  it.each(all.map((h) => [h ? `куче ${h.dur} сек. от ${h.start}` : 'нормално', h] as const))('%s', (_, hold) => {
    expect(minCarToDog(hold)).toBeGreaterThanOrEqual(0);
  });
});
