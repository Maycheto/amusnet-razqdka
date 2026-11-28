import { describe, expect, it } from 'vitest';
import bgAnchors from '../../public/assets/bg-anchors.json';
import anchors from '../../public/assets/anchors.json';
import { BG_AFFINE, BG_FIT_IDS, ROAD_TABLE, roadQ, roadToBg, simToBg, walkQ } from './bgTransform';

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
});

describe('перспектива (roadQ, walkQ)', () => {
  it.each(ROAD_TABLE)('s = $s: колите в лента D (q 185) и U (q 295) са между нарисуваните линии', ({ s, C, R }) => {
    const d = roadQ(s, 185);
    const u = roadQ(s, 295);
    expect(d).toBeGreaterThan(115);
    expect(d).toBeLessThan(C);
    expect(u).toBeGreaterThan(C);
    expect(u).toBeLessThan(R);
    // И върху фона: центърът на лентата D е между левия бордюр и оста по едно и също s.
    const [l, c, r] = [115, 240, 365].map((q) => roadToBg(s, roadQ(s, q)));
    const pd = roadToBg(s, d);
    const pu = roadToBg(s, u);
    expect(pd.x).toBeGreaterThan(l.x);
    expect(pd.x).toBeLessThan(c.x);
    expect(pu.x).toBeGreaterThan(c.x);
    expect(pu.x).toBeLessThan(r.x);
  });

  it('roadQ минава през (115 → 115), (240 → C), (365 → R) и отмества успоредно извън тях', () => {
    for (const { s, C, R } of ROAD_TABLE) {
      expect(roadQ(s, 115)).toBeCloseTo(115, 9);
      expect(roadQ(s, 240)).toBeCloseTo(C, 9);
      expect(roadQ(s, 365)).toBeCloseTo(R, 9);
      expect(roadQ(s, 60)).toBeCloseTo(60, 9);
      expect(roadQ(s, 400)).toBeCloseTo(R + 35, 9);
    }
    // Извън таблицата: константа.
    expect(roadQ(100, 240)).toBeCloseTo(ROAD_TABLE[0].C, 9);
    expect(roadQ(2000, 365)).toBeCloseTo(ROAD_TABLE[ROAD_TABLE.length - 1].R, 9);
  });

  it('walkQ: ляв тротоар q − 35, десен M(s), на пътя roadQ, без скок на бордюрите', () => {
    for (const { s, M } of ROAD_TABLE) {
      expect(walkQ(s, 115)).toBeCloseTo(80, 9);
      expect(walkQ(s, 60)).toBeCloseTo(25, 9);
      expect(walkQ(s, 372)).toBeCloseTo(M, 9);
      expect(walkQ(s, 200)).toBeCloseTo(roadQ(s, 200), 9);
      for (const q of [115, 150, 335, 365]) {
        expect(Math.abs(walkQ(s, q + 1e-6) - walkQ(s, q - 1e-6))).toBeLessThan(1e-3);
      }
    }
  });
});
