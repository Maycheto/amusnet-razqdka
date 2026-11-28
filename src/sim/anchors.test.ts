import { describe, expect, it } from 'vitest';
import anchors from '../../public/assets/anchors.json';

// Раздел 3.1: x = (s + q) / √2, y = (s − q) / √2.
// Хваща грешка в таблицата 3.3 или при преписването в anchors.json.
const TOLERANCE = 1.5;

describe('anchors.json', () => {
  it.each(Object.entries(anchors))('%s съвпада с (s, q) → (x, y)', (_id, a) => {
    const x = (a.s + a.q) / Math.SQRT2;
    const y = (a.s - a.q) / Math.SQRT2;
    expect(Math.abs(a.x - x)).toBeLessThanOrEqual(TOLERANCE);
    expect(Math.abs(a.y - y)).toBeLessThanOrEqual(TOLERANCE);
  });
});
