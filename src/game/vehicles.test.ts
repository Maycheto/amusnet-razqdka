import { describe, expect, it } from 'vitest';
import { BUS, CAR, CARS, DT } from '../sim/config';
import { Sim } from '../sim/sim';
import type { EntityView } from '../sim/types';
import { laneDegAt, PX_PER_S, placeOnBg, roadQ, roadToBg, vehicleCenter } from './bgTransform';
import { VEHICLE_SCALE } from './render';
import { vehicleAngle, vehicleSpriteScale, vehicleVisibleLen } from './vehicles';

const TPS = Math.round(1 / DT);
const MIN_GAP = 3;

function car(id: 'D1' | 'U1' | 'bus', s: number, q: number): EntityView {
  return { id, x: (s + q) / Math.SQRT2, y: (s - q) / Math.SQRT2, anim: 'drive', dir: id === 'D1' ? 'dr' : 'ul', visible: true, frozen: false };
}

describe('превозни средства', () => {
  it('видимата дължина по лентата е VEHICLE_SCALE × LEN за всички', () => {
    expect(vehicleVisibleLen('D1') / (CAR.LEN * PX_PER_S)).toBeCloseTo(VEHICLE_SCALE, 9);
    expect(vehicleVisibleLen('U1') / (CAR.LEN * PX_PER_S)).toBeCloseTo(VEHICLE_SCALE, 9);
    expect(vehicleVisibleLen('bus') / (BUS.LEN * PX_PER_S)).toBeCloseTo(VEHICLE_SCALE, 9);
    // Колежката беше нагласила 1.8 на ръка (~2.75 × CAR.LEN).
    expect(vehicleSpriteScale('D1')).toBeLessThan(1.8);
  });

  it(`D1 и D2 (раздел 5.1, на 120 единици) имат празнина поне ${MIN_GAP} px (от константите)`, () => {
    const d1 = CARS.find((c) => c.id === 'D1')!;
    const d2 = CARS.find((c) => c.id === 'D2')!;
    expect(d1.t).toBe(d2.t);
    const gap = (d1.s - d2.s) * PX_PER_S - vehicleVisibleLen('D1');
    expect(gap).toBeGreaterThanOrEqual(MIN_GAP);
  });

  it(`D1 и D2 при влизане в кадър (9–11 сек.) имат празнина поне ${MIN_GAP} px`, () => {
    const sim = new Sim();
    let checked = 0;
    for (let tick = 0; tick <= 11 * TPS; tick++) {
      if (tick > 0) sim.step();
      if (tick < 9 * TPS) continue;
      const state = sim.state();
      const [a, b] = (['D1', 'D2'] as const).map((id) => state.entities.find((e) => e.id === id)!);
      if (!a.visible || !b.visible) continue;
      const pa = placeOnBg(a, state, { p1PassedJ: false });
      const pb = placeOnBg(b, state, { p1PassedJ: false });
      expect(Math.hypot(pa.x - pb.x, pa.y - pb.y) - vehicleVisibleLen('D1')).toBeGreaterThanOrEqual(MIN_GAP);
      checked++;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('рисува се центърът: предница минус LEN/2 по посоката на лентата', () => {
    // През перспективната корекция (roadQ), както всичко на пътя.
    const at = (s: number, q: number) => roadToBg(s, roadQ(s, q));
    expect(vehicleCenter(car('D1', 700, 185))).not.toBeNull();
    const state = new Sim().state();
    const ctx = { p1PassedJ: false };
    for (const [view, center] of [
      [car('D1', 700, 185), at(700 - CAR.LEN / 2, 185)],
      [car('U1', 700, 295), at(700 + CAR.LEN / 2, 295)],
      [car('bus', 470, 295), at(470 + BUS.LEN / 2, 295)],
    ] as const) {
      const p = placeOnBg(view, state, ctx);
      expect(p.x).toBeCloseTo(center.x, 6);
      expect(p.y).toBeCloseTo(center.y, 6);
    }
  });

  // Колите изглеждат както преди перспективата: завъртане ~12° (тогава 48.0° − 36°).
  it.each([0, 200, 440, 480, 535, 600, 665, 750, 880, 1000, 1300])('ъгъл по лентата при s = %i: колите на 12° ± 2.5°', (s) => {
    expect(Math.abs(vehicleAngle(car('D1', s + CAR.LEN / 2, 185)) - 12)).toBeLessThanOrEqual(2);
    expect(Math.abs(vehicleAngle(car('U1', s - CAR.LEN / 2, 295)) - 12)).toBeLessThanOrEqual(2.5);
  });

  it('ъгълът е производната на поставянето от задницата до предницата', () => {
    const v = car('D1', 700, 185);
    const c = vehicleCenter(v)!;
    const rear = roadToBg(c.s - CAR.LEN / 2, roadQ(c.s - CAR.LEN / 2, c.q));
    const front = roadToBg(c.s + CAR.LEN / 2, roadQ(c.s + CAR.LEN / 2, c.q));
    const deg = (Math.atan2(front.y - rear.y, front.x - rear.x) * 180) / Math.PI;
    expect(vehicleAngle(v) + 36).toBeCloseTo(deg, 9);
    expect(laneDegAt(c.s, c.q, CAR.LEN / 2)).toBeCloseTo(deg, 9);
  });

  it('спрелият автобус: линията на колелата (23.2° в спрайта) е успоредна на десния бордюр (~42.2° на фона)', () => {
    const bus = car('bus', 470, 295); // предницата на BUS_DOCK
    const c = vehicleCenter(bus)!;
    const wheels = 23.2 + vehicleAngle(bus);
    expect(wheels).toBeCloseTo(laneDegAt(c.s, 365, BUS.LEN / 2), 9);
    expect(Math.abs(wheels - 42.2)).toBeLessThan(1);
  });
});
