import { describe, expect, it } from 'vitest';
import { BUS, CAR, CARS, DT } from '../sim/config';
import { Sim } from '../sim/sim';
import type { EntityView } from '../sim/types';
import { LANE_DEG, PX_PER_S, placeOnBg, simToBg, vehicleCenter } from './bgTransform';
import { VEHICLE_SCALE } from './render';
import { vehicleAngle, vehicleSpriteScale, vehicleVisibleLen } from './vehicles';

const TPS = Math.round(1 / DT);
const MIN_GAP = 15;

function car(id: 'D1' | 'U1' | 'bus', s: number, q: number): EntityView {
  return { id, x: (s + q) / Math.SQRT2, y: (s - q) / Math.SQRT2, anim: 'drive', dir: id === 'D1' ? 'dr' : 'ul', visible: true, frozen: false };
}

describe('превозни средства', () => {
  it('видимата дължина по лентата е VEHICLE_SCALE × LEN за всички', () => {
    expect(vehicleVisibleLen('D1') / (CAR.LEN * PX_PER_S)).toBeCloseTo(VEHICLE_SCALE, 9);
    expect(vehicleVisibleLen('U1') / (CAR.LEN * PX_PER_S)).toBeCloseTo(VEHICLE_SCALE, 9);
    expect(vehicleVisibleLen('bus') / (BUS.LEN * PX_PER_S)).toBeCloseTo(VEHICLE_SCALE, 9);
    expect(vehicleSpriteScale('D1')).toBeLessThan(1);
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
    const at = (s: number, q: number) => simToBg((s + q) / Math.SQRT2, (s - q) / Math.SQRT2);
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

  it('ъгъл по спрайт: колите ~12°, автобусът ~19° (колелата успоредни на десния бордюр, 42.2°)', () => {
    expect(vehicleAngle('D1')).toBeCloseTo(LANE_DEG - 36, 9);
    expect(vehicleAngle('U1')).toBeCloseTo(vehicleAngle('D1'), 9);
    // Колелата на автобуса в спрайта са под 23.2°.
    expect(23.2 + vehicleAngle('bus')).toBeCloseTo(42.2, 0);
  });
});
