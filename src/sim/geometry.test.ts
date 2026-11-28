import { describe, expect, it } from 'vitest';
import anchors from '../../public/assets/anchors.json';
import { P1 } from './config';
import { dirFromMove, dist, pathLength, pointAt, toRoad, toScreen } from './geometry';

const TOLERANCE = 1.5;

describe('toScreen / toRoad', () => {
  it.each(Object.entries(anchors))('toScreen(%s) съвпада с anchors.json', (_id, a) => {
    const p = toScreen(a);
    expect(Math.abs(p.x - a.x)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(p.y - a.y)).toBeLessThanOrEqual(TOLERANCE);
  });

  it.each(Object.entries(anchors))('toRoad(toScreen(%s)) връща точката', (_id, a) => {
    const p = toRoad(toScreen(a));
    expect(p.s).toBeCloseTo(a.s, 9);
    expect(p.q).toBeCloseTo(a.q, 9);
  });
});

describe('пътища', () => {
  it('pathLength(P1.PATH1) = BENCH→J + J→CW_L', () => {
    const { BENCH, J, CW_L } = anchors;
    expect(pathLength(P1.PATH1)).toBeCloseTo(dist(BENCH, J) + dist(J, CW_L), 9);
  });

  it('pointAt(path, 0) е първата точка', () => {
    expect(pointAt(P1.PATH1, 0)).toEqual({ s: 885, q: -45, seg: 0, done: false });
  });

  it('pointAt(path, огромно) е последната точка с done = true', () => {
    expect(pointAt(P1.PATH1, 1e9)).toEqual({ s: 665, q: 115, seg: 1, done: true });
  });
});

describe('dirFromMove', () => {
  it('движение надолу по пътя (+s) дава dr', () => {
    expect(dirFromMove({ s: 500, q: 200 }, { s: 600, q: 200 })).toBe('dr');
  });
});
