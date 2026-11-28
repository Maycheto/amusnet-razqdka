import { describe, expect, it } from 'vitest';
import { CAR, DT, GEO } from './config';
import { toRoad } from './geometry';
import { runSim, Sim } from './sim';
import { Cars } from './entities/cars';
import type { SimContext } from './entities/entity';
import type { EntityView, SimEvent } from './types';

const CAR_IDS = ['D0', 'D1', 'D2', 'D3', 'D4', 'U1'];
const LANE: Record<string, 'D' | 'U'> = { D0: 'D', D1: 'D', D2: 'D', D3: 'D', D4: 'D', U1: 'U' };

function carS(v: EntityView): number {
  return toRoad({ x: v.x, y: v.y }).s;
}

function carAt(id: string, t: number): number {
  const v = runSim([], t).sim.state().entities.find((e) => e.id === id)!;
  return carS(v);
}

// Всички кадри на нормалното пускане: t и s на предницата на всяка кола.
function frames(): { t: number; s: Record<string, number> }[] {
  const sim = new Sim();
  const out: { t: number; s: Record<string, number> }[] = [];
  for (let i = 0; i < 1800; i++) {
    sim.step();
    const st = sim.state();
    const s: Record<string, number> = {};
    for (const e of st.entities) if (CAR_IDS.includes(e.id)) s[e.id] = carS(e);
    out.push({ t: st.t, s });
  }
  return out;
}

describe('коли (раздел 5.1, R10, без задържания)', () => {
  const all = frames();

  it('state() съдържа D0–D4 и U1', () => {
    const ids = new Sim().state().entities.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(CAR_IDS));
  });

  it('D1 е на s 700 в t 11.375, а D3 на s 625 в t 20.88 (±2 px)', () => {
    expect(Math.abs(carAt('D1', 11.375) - 700)).toBeLessThanOrEqual(2);
    expect(Math.abs(carAt('D3', 20.88) - 625)).toBeLessThanOrEqual(2);
  });

  it('при червено (12.5–20.5) никоя кола в D не минава STOPLINE_D, ако не я е минала преди 12.5', () => {
    const before = all.find((f) => f.t >= 12.5 - 1e-9)!;
    const red = all.filter((f) => f.t >= 12.5 - 1e-9 && f.t <= 20.5 + 1e-9);
    for (const id of CAR_IDS.filter((c) => LANE[c] === 'D')) {
      if (before.s[id] > GEO.STOPLINE_D) continue;
      for (const f of red) expect(f.s[id], `${id} при t=${f.t}`).toBeLessThanOrEqual(GEO.STOPLINE_D + 1e-6);
    }
  });

  it('никоя кола не е под FOLLOW_GAP от колата пред нея в същата лента', () => {
    for (const f of all) {
      for (const a of CAR_IDS) {
        for (const b of CAR_IDS) {
          if (a === b || LANE[a] !== LANE[b]) continue;
          const sign = LANE[a] === 'D' ? 1 : -1;
          const ahead = (f.s[b] - f.s[a]) * sign; // b е пред a
          if (ahead <= 0) continue;
          expect(ahead - CAR.LEN, `${a} → ${b} при t=${f.t}`).toBeGreaterThanOrEqual(CAR.FOLLOW_GAP - 1e-6);
        }
      }
    }
  });

  it('свободна кола кара с CAR.V', () => {
    const d = carAt('D0', 5 + DT) - carAt('D0', 5);
    expect(d).toBeCloseTo(CAR.V * DT, 6);
  });

  // R2: автобус 2 сек. от 6 → червено 14.5–22.5, така че D3 и D4 стигат линията на червено.
  it('автобус 2 сек. от 6 → D3 спира на STOPLINE_D, D4 на FOLLOW_GAP зад нея', () => {
    const v = runSim([{ id: 'bus', start: 6, dur: 2 }], 22).sim.state().entities;
    const d3 = v.find((e) => e.id === 'D3')!;
    const d4 = v.find((e) => e.id === 'D4')!;
    expect(carS(d3)).toBeCloseTo(GEO.STOPLINE_D, 6);
    expect(carS(d4)).toBeCloseTo(GEO.STOPLINE_D - CAR.LEN - CAR.FOLLOW_GAP, 6);
    expect(d3.anim).toBe('brake');
    expect(d4.anim).toBe('brake');
  });
});


// Тестов helper: Cars с изкуствен SimContext, само с подадените коли и неподвижна пречка.
function runCars(ids: string[], obstacle: { lane: 'D' | 'U'; s: number }, tEnd: number) {
  const cars = new Cars();
  cars.list.splice(0, cars.list.length, ...cars.list.filter((c) => ids.includes(c.id)));
  const events: SimEvent[] = [];
  let tick = 0;
  const ctx: SimContext = {
    get t() { return tick * DT; },
    get tick() { return tick; },
    light: 'green',
    lt: () => tick * DT,
    isFrozen: () => false,
    emit: (type, id) => events.push({ t: tick * DT, type, id: id as SimEvent['id'] }),
    get: () => undefined,
    spawn: () => {},
    obstaclesInLane: (lane) => (lane === obstacle.lane ? [{ id: 'dog', s: obstacle.s }] : []),
  };
  for (; tick * DT < tEnd; tick++) cars.update(ctx);
  return { cars, events };
}

describe('пречка в лентата (R10, изкуствен сценарий)', () => {
  it('неподвижна пречка на s 665 в D → D3 спира 6–12 px преди нея и има CAR_HONKS', () => {
    const { cars, events } = runCars(['D3'], { lane: 'D', s: 665 }, 25);
    const d3 = cars.get('D3')!;
    expect(d3.v).toBe(0);
    expect(665 - d3.front).toBeGreaterThanOrEqual(6 - 1e-6);
    expect(665 - d3.front).toBeLessThanOrEqual(12);
    const honks = events.filter((e) => e.type === 'CAR_HONKS' && e.id === 'D3');
    expect(honks).toHaveLength(1);
    expect(events.some((e) => e.type === 'EMERGENCY_BRAKE')).toBe(false);
  });

  it('D3 и D4: никоя не минава пречката, D4 спира FOLLOW_GAP зад D3', () => {
    const { cars } = runCars(['D3', 'D4'], { lane: 'D', s: 665 }, 25);
    const d3 = cars.get('D3')!;
    const d4 = cars.get('D4')!;
    expect(d3.front).toBeLessThan(665);
    expect(d3.front - CAR.LEN - d4.front).toBeGreaterThanOrEqual(CAR.FOLLOW_GAP - 1e-6);
  });

  it('пречката се появява на 20 px пред D3 → EMERGENCY_BRAKE и пак не я удря', () => {
    const cars = new Cars();
    cars.list.splice(0, cars.list.length, ...cars.list.filter((c) => c.id === 'D3'));
    const d3 = cars.get('D3')!;
    const events: SimEvent[] = [];
    let obstacleS: number | null = null;
    const ctx = {
      t: 0, tick: 0, light: 'green' as const,
      lt: () => 0, isFrozen: () => false,
      emit: (type: SimEvent['type'], id?: SimEvent['id']) => events.push({ t: 0, type, id }),
      get: () => undefined, spawn: () => {},
      obstaclesInLane: (lane: 'D' | 'U') => (lane === 'D' && obstacleS !== null ? [{ id: 'p1' as const, s: obstacleS }] : []),
    } satisfies SimContext;
    for (let i = 0; i < 1500; i++) {
      if (obstacleS === null && d3.front > 400) obstacleS = d3.front + 20;
      cars.update(ctx);
      if (obstacleS !== null) expect(d3.front).toBeLessThanOrEqual(obstacleS);
    }
    expect(events.filter((e) => e.type === 'EMERGENCY_BRAKE' && e.id === 'D3')).toHaveLength(1);
    expect(d3.v).toBe(0);
  });
});

describe('нормално пускане без EMERGENCY_BRAKE и CAR_HONKS', () => {
  it('няма', () => {
    const events = runSim([]).events;
    expect(events.some((e) => e.type === 'EMERGENCY_BRAKE')).toBe(false);
    expect(events.some((e) => e.type === 'CAR_HONKS')).toBe(false);
  });
});
