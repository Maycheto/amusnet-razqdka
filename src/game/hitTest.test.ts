import { describe, expect, it } from 'vitest';
import { frameBounds, pickHit, type HitCandidate } from './hitTest';

// Strip 2 кадъра по 4x3: в кадър 0 пиксели (1,0) и (2,2), кадър 1 празен.
function strip(): Uint8ClampedArray {
  const w = 8;
  const data = new Uint8ClampedArray(w * 3 * 4);
  const set = (x: number, y: number) => (data[(y * w + x) * 4 + 3] = 255);
  set(1, 0);
  set(2, 2);
  return data;
}

describe('frameBounds', () => {
  it('правоъгълник на пикселите с alpha > 0 за всеки кадър', () => {
    expect(frameBounds(strip(), 8, 3, 4, 3)).toEqual([{ x: 1, y: 0, w: 2, h: 3 }, null]);
  });

  it('вторият кадър се чете от своето място в strip-а', () => {
    const data = strip();
    data[(1 * 8 + 6) * 4 + 3] = 1; // кадър 1, локално (2, 1)
    expect(frameBounds(data, 8, 3, 4, 3)[1]).toEqual({ x: 2, y: 1, w: 1, h: 1 });
  });
});

describe('pickHit', () => {
  const body = { x: 10, y: 20, w: 30, h: 40 };
  const cand = (id: string, local: { x: number; y: number }, extra: Partial<HitCandidate<string>> = {}): HitCandidate<string> => ({
    id, visible: true, depth: 0, local, bounds: body, pad: 6, ...extra,
  });

  it('точка в правоъгълника или в запаса → улучено; извън → null', () => {
    expect(pickHit([cand('a', { x: 25, y: 40 })])).toBe('a');
    expect(pickHit([cand('a', { x: 4, y: 20 })])).toBe('a'); // 6 px вляво от bounds
    expect(pickHit([cand('a', { x: 3, y: 20 })])).toBeNull();
    expect(pickHit([cand('a', { x: 25, y: 66 })])).toBe('a'); // долу: 20 + 40 + 6
    expect(pickHit([cand('a', { x: 25, y: 67 })])).toBeNull();
  });

  it('при няколко съвпадения печели най-големият depth', () => {
    const p = { x: 25, y: 40 };
    expect(pickHit([cand('back', p, { depth: 100 }), cand('front', p, { depth: 300 }), cand('mid', p, { depth: 200 })])).toBe('front');
  });

  it('невидим или без bounds не се брои', () => {
    const p = { x: 25, y: 40 };
    expect(pickHit([cand('hidden', p, { depth: 999, visible: false }), cand('shown', p, { depth: 1 })])).toBe('shown');
    expect(pickHit([cand('empty', p, { bounds: null })])).toBeNull();
  });
});
