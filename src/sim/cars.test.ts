import { describe, expect, it } from 'vitest';
import { CAR, DT, GEO } from './config';
import { toRoad } from './geometry';
import { runSim, Sim } from './sim';
import { Cars } from './entities/cars';
import { crosswalkBlocked } from './entities/p1';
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


// Тестов helper: Cars с изкуствен SimContext, само с подадените коли.
// obstacle(cars) казва къде е пречката в този тик (или null).
type TestObstacle = { lane: 'D' | 'U'; s: number } | null;

function runCars(ids: string[], obstacle: TestObstacle | ((cars: Cars) => TestObstacle), tEnd: number, onTick?: (cars: Cars) => void) {
  const cars = new Cars();
  cars.list.splice(0, cars.list.length, ...cars.list.filter((c) => ids.includes(c.id)));
  const at = typeof obstacle === 'function' ? obstacle : () => obstacle;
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
    obstaclesInLane: (lane) => {
      const o = at(cars);
      return o && o.lane === lane ? [{ id: 'dog', s: o.s }] : [];
    },
  };
  for (; tick * DT < tEnd; tick++) {
    cars.update(ctx);
    onTick?.(cars);
  }
  return { cars, events };
}

describe('пречка в лентата (R10, изкуствен сценарий)', () => {
  // be/06, CAR.REACT: от SEE колата само бибитка и спира да ускорява, а спира чак от REACT = 24 px.
  // При 160 px/s за 18 px (24 − 6) трябват ≥ 711 px/s² > DEC, затова спирането е аварийно.
  // Това е механизмът, по който замразеното куче води до CRASH (★2, раздел 7.1).
  it('неподвижна пречка на s 665 в D → D3 бибитка, спира аварийно 6–12 px преди нея и не я докосва', () => {
    let minGap = Infinity;
    const { cars, events } = runCars(['D3'], { lane: 'D', s: 665 }, 25, (c) => {
      minGap = Math.min(minGap, 665 - c.get('D3')!.front);
    });
    const d3 = cars.get('D3')!;
    expect(events.filter((e) => e.type === 'CAR_HONKS' && e.id === 'D3')).toHaveLength(1);
    expect(events.some((e) => e.type === 'EMERGENCY_BRAKE' && e.id === 'D3')).toBe(true);
    expect(d3.v).toBe(0);
    expect(665 - d3.front).toBeGreaterThanOrEqual(6 - 1e-6);
    expect(665 - d3.front).toBeLessThanOrEqual(12);
    expect(minGap).toBeGreaterThan(0);
  });

  it('D3 и D4: никоя не минава пречката, D4 спира FOLLOW_GAP зад D3', () => {
    const { cars } = runCars(['D3', 'D4'], { lane: 'D', s: 665 }, 25);
    const d3 = cars.get('D3')!;
    const d4 = cars.get('D4')!;
    expect(d3.front).toBeLessThan(665);
    expect(d3.front - CAR.LEN - d4.front).toBeGreaterThanOrEqual(CAR.FOLLOW_GAP - 1e-6);
  });

  it('пречката се появява на 20 px пред D3 → EMERGENCY_BRAKE и пак не я удря', () => {
    let obstacleS: number | null = null;
    const appear = (cars: Cars): TestObstacle => {
      if (obstacleS === null && cars.get('D3')!.front > 400) obstacleS = cars.get('D3')!.front + 20;
      return obstacleS === null ? null : { lane: 'D', s: obstacleS };
    };
    const { cars, events } = runCars(['D3'], appear, 25, (c) => {
      if (obstacleS !== null) expect(c.get('D3')!.front).toBeLessThanOrEqual(obstacleS);
    });
    expect(events.filter((e) => e.type === 'EMERGENCY_BRAKE' && e.id === 'D3')).toHaveLength(1);
    expect(cars.get('D3')!.v).toBe(0);
  });
});

describe('нормално пускане без EMERGENCY_BRAKE и CAR_HONKS', () => {
  it('няма', () => {
    const events = runSim([]).events;
    expect(events.some((e) => e.type === 'EMERGENCY_BRAKE')).toBe(false);
    expect(events.some((e) => e.type === 'CAR_HONKS')).toBe(false);
  });
});

describe('катастрофа (R11, изкуствен сценарий)', () => {
  // D4 е 120 px зад D3 (раздел 5.1): от предницата ѝ до задницата на D3 има 50 px < CRASH_GAP.
  it('пречка изскача пред D3 → EMERGENCY_BRAKE, D4 се блъсква → CRASH, двете с v 0 до края', () => {
    let obstacleS: number | null = null;
    let crashedAt: { d3: number; d4: number } | null = null;
    const appear = (cars: Cars): TestObstacle => {
      if (obstacleS === null && cars.get('D3')!.front > 400) obstacleS = cars.get('D3')!.front + 20;
      return obstacleS === null ? null : { lane: 'D', s: obstacleS };
    };
    const { cars, events } = runCars(['D3', 'D4'], appear, 30, (c) => {
      const d3 = c.get('D3')!;
      const d4 = c.get('D4')!;
      if (!crashedAt && d3.state === 'crashed') crashedAt = { d3: d3.front, d4: d4.front };
      if (crashedAt) {
        // Завинаги: на място и с v 0.
        expect([d3.state, d4.state]).toEqual(['crashed', 'crashed']);
        expect([d3.v, d4.v]).toEqual([0, 0]);
        expect([d3.front, d4.front]).toEqual([crashedAt.d3, crashedAt.d4]);
      }
    });
    const types = events.map((e) => e.type);
    expect(types.filter((t) => t === 'EMERGENCY_BRAKE')).toHaveLength(1);
    expect(types.filter((t) => t === 'CRASH')).toHaveLength(1);
    expect(types.indexOf('EMERGENCY_BRAKE')).toBeLessThan(types.indexOf('CRASH'));
    expect(cars.crashed).toBe(true);
    expect(crashedAt).not.toBeNull();
  });

  it('D4 далеч зад D3 → EMERGENCY_BRAKE без CRASH', () => {
    let obstacleS: number | null = null;
    const appear = (cars: Cars): TestObstacle => {
      if (obstacleS === null && cars.get('D3')!.front > 400) obstacleS = cars.get('D3')!.front + 20;
      return obstacleS === null ? null : { lane: 'D', s: obstacleS };
    };
    // Само D3 и U1 (друга лента): няма кой да я блъсне.
    const { cars, events } = runCars(['D3', 'U1'], appear, 30);
    expect(events.some((e) => e.type === 'EMERGENCY_BRAKE')).toBe(true);
    expect(events.some((e) => e.type === 'CRASH')).toBe(false);
    expect(cars.crashed).toBe(false);
  });

  it('колите зад катастрофата спират (лентата е блокирана)', () => {
    let obstacleS: number | null = null;
    const appear = (cars: Cars): TestObstacle => {
      if (obstacleS === null && cars.get('D1')!.front > 400) obstacleS = cars.get('D1')!.front + 20;
      return obstacleS === null ? null : { lane: 'D', s: obstacleS };
    };
    // D1 и D2 катастрофират, D3 и D4 идват по-късно и спират зад тях.
    const { cars } = runCars(['D1', 'D2', 'D3', 'D4'], appear, 30);
    const [d1, d2, d3, d4] = ['D1', 'D2', 'D3', 'D4'].map((id) => cars.get(id as never)!);
    expect([d1.state, d2.state]).toEqual(['crashed', 'crashed']);
    expect(d3.v).toBe(0);
    expect(d2.front - CAR.LEN - d3.front).toBeGreaterThanOrEqual(CAR.FOLLOW_GAP - 1e-6);
    expect(d3.front - CAR.LEN - d4.front).toBeGreaterThanOrEqual(CAR.FOLLOW_GAP - 1e-6);
  });
});

describe('crosswalkBlocked (R3)', () => {
  function blockedWith(front: number, state: 'crashed' | 'drive'): boolean {
    const cars = new Cars();
    const d1 = cars.get('D1')!;
    Object.assign(d1, { front, state, v: 0 });
    const ctx = { get: (id: string) => (id === 'cars' ? cars : undefined) } as unknown as SimContext;
    return crosswalkBlocked(ctx);
  }

  it('катастрофирала кола върху s 651–679 → блокирано', () => {
    expect(blockedWith(690, 'crashed')).toBe(true); // тяло 620–690
    expect(blockedWith(651, 'crashed')).toBe(true); // предницата точно на ръба
    expect(blockedWith(749, 'crashed')).toBe(true); // задницата на 679
  });

  it('извън пътеката или некатастрофирала → не е блокирано', () => {
    expect(blockedWith(640, 'crashed')).toBe(false);
    expect(blockedWith(760, 'crashed')).toBe(false);
    expect(blockedWith(690, 'drive')).toBe(false);
  });
});
