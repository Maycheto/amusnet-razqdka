import { describe, expect, it } from 'vitest';
import { BUS, CARS, DT, LIGHT, P1, T_END } from './config';

// Хваща грешки при преписване на числата от спецификацията.
describe('config', () => {
  const car = (id: (typeof CARS)[number]['id']) => {
    const c = CARS.find((x) => x.id === id);
    if (!c) throw new Error(`Няма кола ${id}`);
    return c;
  };

  it('D2 и D4 са на 120 px зад D1 и D3', () => {
    expect(car('D2').s).toBe(car('D1').s - 120);
    expect(car('D4').s).toBe(car('D3').s - 120);
  });

  it('P1.PATH1 завършва там, откъдето започва P1.PATH2 (CW_L)', () => {
    expect(P1.PATH1[P1.PATH1.length - 1]).toEqual(P1.PATH2[0]);
  });

  it('нормалното червено започва на 12.5', () => {
    expect(LIGHT.RED_DELAY + BUS.CLEAR_T).toBe(12.5);
  });

  it('DT и T_END', () => {
    expect(DT).toBe(1 / 60);
    expect(T_END).toBe(30);
  });
});
