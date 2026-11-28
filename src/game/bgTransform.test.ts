import { describe, expect, it } from 'vitest';
import bgAnchors from '../../public/assets/bg-anchors.json';
import anchors from '../../public/assets/anchors.json';
import { BG_AFFINE, BG_FIT_IDS, LANE_DEG, simToBg } from './bgTransform';

const MAX_ERR = 45;

// Най-малки квадрати за v ≈ k0·x + k1·y + k2 през нормалните уравнения (AᵀA)k = Aᵀv.
function fit(pts: { x: number; y: number; v: number }[]): [number, number, number] {
  const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const r = [0, 0, 0];
  for (const { x, y, v } of pts) {
    const row = [x, y, 1];
    for (let i = 0; i < 3; i++) {
      r[i] += row[i] * v;
      for (let j = 0; j < 3; j++) m[i][j] += row[i] * row[j];
    }
  }
  // Гаус с избор на водещ елемент.
  for (let col = 0; col < 3; col++) {
    let p = col;
    for (let i = col + 1; i < 3; i++) if (Math.abs(m[i][col]) > Math.abs(m[p][col])) p = i;
    [m[col], m[p]] = [m[p], m[col]];
    [r[col], r[p]] = [r[p], r[col]];
    for (let i = col + 1; i < 3; i++) {
      const k = m[i][col] / m[col][col];
      for (let j = col; j < 3; j++) m[i][j] -= k * m[col][j];
      r[i] -= k * r[col];
    }
  }
  const out = [0, 0, 0];
  for (let i = 2; i >= 0; i--) {
    let s = r[i];
    for (let j = i + 1; j < 3; j++) s -= m[i][j] * out[j];
    out[i] = s / m[i][i];
  }
  return [out[0], out[1], out[2]];
}

const pairs = BG_FIT_IDS.map((id) => ({ id, sim: anchors[id], bg: bgAnchors[id] }));

describe('simToBg', () => {
  it('константите съвпадат с най-малките квадрати по 8-те точки', () => {
    const [a, b, c] = fit(pairs.map((p) => ({ x: p.sim.x, y: p.sim.y, v: p.bg.x })));
    const [d, e, f] = fit(pairs.map((p) => ({ x: p.sim.x, y: p.sim.y, v: p.bg.y })));
    const got = { a, b, c, d, e, f };
    for (const k of Object.keys(BG_AFFINE) as (keyof typeof BG_AFFINE)[]) {
      expect(BG_AFFINE[k]).toBeCloseTo(got[k], 5);
    }
  });

  it.each(pairs)(`$id е на под ${MAX_ERR} px от нарисуваната точка`, ({ sim, bg }) => {
    const p = simToBg(sim.x, sim.y);
    expect(Math.hypot(p.x - bg.x, p.y - bg.y)).toBeLessThan(MAX_ERR);
  });

  it('лентите след трансформацията са успоредни на нарисуваните (до 1°)', () => {
    const { LANE_D_START: s, LANE_D_END: e } = bgAnchors;
    const painted = (Math.atan2(e.y - s.y, e.x - s.x) * 180) / Math.PI;
    expect(Math.abs(LANE_DEG - painted)).toBeLessThan(1);
  });
});
