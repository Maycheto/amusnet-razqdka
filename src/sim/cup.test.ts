import { describe, expect, it } from 'vitest';
import { GRANNY } from './config';
import type { Puddle } from './entities/puddle';
import { runSim, Sim, simulate } from './sim';

describe('чаша и локва (R7)', () => {
  it('без задържания PUDDLE на 10.0 и няма COFFEE_ON_P1', () => {
    const events = simulate([]);
    const puddle = events.filter((e) => e.type === 'PUDDLE').map((e) => e.t);
    expect(puddle).toHaveLength(1);
    expect(Math.abs(puddle[0] - 10.0)).toBeLessThanOrEqual(0.05);
    expect(events.some((e) => e.type === 'COFFEE_ON_P1')).toBe(false);
    expect(events.some((e) => e.type === 'COFFEE_ON_BOY')).toBe(false);
  });

  it('cup и puddle ги няма в state(), докато не се създадат', () => {
    const ids = new Sim().state().entities.map((e) => e.id);
    expect(ids).not.toContain('cup');
    expect(ids).not.toContain('puddle');
  });

  it('чашата пада CUP_FALL сек., видима само докато пада; локвата остава до края', () => {
    const { sim, events } = runSim([]);
    const drop = events.find((e) => e.type === 'CUP_DROP')!.t;
    const land = events.find((e) => e.type === 'PUDDLE')!.t;
    expect(land - drop).toBeCloseTo(GRANNY.CUP_FALL, 9);

    const mid = runSim([], (drop + land) / 2).sim.state().entities.find((e) => e.id === 'cup')!;
    expect(mid.visible).toBe(true);
    expect(mid.anim).toBe('fall');

    const end = sim.state();
    expect(end.entities.find((e) => e.id === 'cup')!.visible).toBe(false);
    const p = end.entities.find((e) => e.id === 'puddle')!;
    expect(p.anim).toBe('fresh');
    expect(p.visible).toBe(true);
    expect(end.stars.hair).toBe(false);
  });

  it('локвата е в W с радиус PUDDLE_R и пази createdAt', () => {
    const { sim, events } = runSim([]);
    // Sim няма публичен get, затова четем Map-а директно.
    const puddle = (sim as unknown as { entities: Map<string, Puddle> }).entities.get('puddle')!;
    expect(puddle.r).toBe(GRANNY.PUDDLE_R);
    expect(puddle.createdAt).toBe(events.find((e) => e.type === 'PUDDLE')!.t);
  });

  // Бабата е замразена веднага след CUP_DROP (9.4167), а чашата продължава да пада.
  it('задържана баба: чашата пада по глобалното време', () => {
    const events = simulate([{ id: 'granny', start: 9.45, dur: 1 }]);
    const drop = events.find((e) => e.type === 'CUP_DROP')!.t;
    const land = events.find((e) => e.type === 'PUDDLE')!.t;
    expect(land - drop).toBeCloseTo(GRANNY.CUP_FALL, 9);
  });

  // Раздел 7.1, ★1: дърво 1 сек. (0.0–7.1) и Човек 1 1–3 сек. (8.9–9.5).
  it.each([
    { id: 'tree' as const, start: 5, dur: 1 as const },
    { id: 'p1' as const, start: 8.9, dur: 1 as const },
    { id: 'p1' as const, start: 9.5, dur: 3 as const },
  ])('$id $dur сек. от $start → COFFEE_ON_P1, stars.hair, shake', (hold) => {
    const { sim, events } = runSim([hold]);
    expect(events.filter((e) => e.type === 'COFFEE_ON_P1')).toHaveLength(1);
    expect(events.some((e) => e.type === 'PUDDLE')).toBe(false);
    expect(sim.state().stars.hair).toBe(true);

    // shake започва, когато p1 не е замразен.
    const t = events.find((e) => e.type === 'COFFEE_ON_P1')!.t;
    const after = Math.max(t, hold.id === 'p1' ? hold.start + hold.dur : 0) + 0.1;
    const p1 = runSim([hold], after).sim.state().entities.find((e) => e.id === 'p1')!;
    expect(p1.anim).toBe('shake');
  });
});
