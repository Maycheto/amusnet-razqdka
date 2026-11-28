import { describe, expect, it } from 'vitest';
import type { Hold } from '../sim/types';
import { placeOnBg } from './bgTransform';
import { entityDepth } from './depth';
import { find, runLikeScene } from './testUtil';
import { vehicleVisibleLen } from './vehicles';

const LANE_D = ['D0', 'D1', 'D2', 'D3', 'D4'] as const;

describe('depth', () => {
  // Опашката от прегледа: p1 1 сек. от 5 → D3 и D4 спират на червено около 21.2–21.5 сек.
  it('в опашка задната кола се рисува зад предната (по-голям y = отпред)', () => {
    const holds: Hold[] = [{ id: 'p1', start: 5, dur: 1 }];
    let overlapped = 0;
    for (const { state, ctx } of runLikeScene(holds)) {
      const cars = LANE_D.map((id) => find(state, id)!).filter((v) => v.visible);
      // Предната кола в лента D е с по-голямо s (карат към +s).
      const bySim = [...cars].sort((a, b) => a.x + a.y - (b.x + b.y));
      const depths = bySim.map((v) => entityDepth(v.id, placeOnBg(v, state, ctx)));
      for (let i = 1; i < depths.length; i++) expect(depths[i]).toBeGreaterThan(depths[i - 1]);
      for (let i = 1; i < bySim.length; i++) {
        const a = placeOnBg(bySim[i - 1], state, ctx);
        const b = placeOnBg(bySim[i], state, ctx);
        if (Math.hypot(a.x - b.x, a.y - b.y) < vehicleVisibleLen('D1')) overlapped++;
      }
    }
    // Застъпването на опашка е прието; тестът има смисъл само ако се случва.
    expect(overlapped).toBeGreaterThan(0);
  });

  it('чашата е над всичко, бабата в прозореца, локвата под героите', () => {
    expect(entityDepth('cup', { x: 0, y: 700 })).toBeGreaterThan(entityDepth('p1', { x: 0, y: 719 }));
    expect(entityDepth('granny', { x: 262, y: 158 })).toBe(350);
    expect(entityDepth('puddle', { x: 0, y: 400 })).toBeLessThan(entityDepth('p1', { x: 0, y: 400 }));
  });
});
