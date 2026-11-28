import { describe, expect, it } from 'vitest';
import { BALL, CAR, DT, GEO } from './config';
import { Ball } from './entities/ball';
import { Cars } from './entities/cars';
import type { SimContext } from './entities/entity';
import type { SimEvent } from './types';

// Тестов helper: топка от (s, LSW) с изкуствен SimContext и една кола D1 с дадена предница.
function rollBall(s: number, carFront: number | null) {
  const cars = new Cars();
  cars.list.splice(0, cars.list.length, ...cars.list.filter((c) => c.id === 'D1'));
  if (carFront === null) cars.list.length = 0;
  else Object.assign(cars.list[0], { front: carFront, v: CAR.V });
  const events: SimEvent[] = [];
  let tick = 0;
  const ctx = {
    get t() { return tick * DT; },
    get tick() { return tick; },
    get: (id: string) => (id === 'cars' ? cars : undefined),
    emit: (type: SimEvent['type'], id?: SimEvent['id']) => events.push({ t: tick * DT, type, id }),
  } as unknown as SimContext;
  const ball = new Ball(s, GEO.LSW, 0);
  const obstacleQs: number[] = [];
  for (; tick < 300; tick++) {
    ball.update(ctx);
    const p = ball.obstaclePoint();
    if (p) obstacleQs.push(p.q);
  }
  return { ball, events, obstacleQs };
}

describe('топка (R9)', () => {
  it('влиза в лента D точно пред кола → BALL_BOUNCES_OFF и спира на бордюра', () => {
    // Тялото на D1 е 650–720, топката е на s 700.
    const { ball, events } = rollBall(700, 720);
    expect(events.filter((e) => e.type === 'BALL_BOUNCES_OFF')).toHaveLength(1);
    expect(ball.current).toBe('rest');
    expect(ball.position.q).toBe(GEO.LANE_D[0]);
    expect(ball.obstaclePoint()).toBeNull();
  });

  it('отскача само ако центърът е под тялото (front − LEN … front), без BALL.R', () => {
    const bounces = (s: number) => rollBall(s, 720).events.some((e) => e.type === 'BALL_BOUNCES_OFF');
    expect(bounces(720)).toBe(true);
    expect(bounces(720 - CAR.LEN)).toBe(true);
    expect(bounces(720 + 1)).toBe(false);
    expect(bounces(720 + BALL.R)).toBe(false);
    expect(bounces(720 - CAR.LEN - 1)).toBe(false);
  });

  it('без кола отпред → пречка по платното и спира на десния тротоар', () => {
    const { ball, events, obstacleQs } = rollBall(700, null);
    expect(events.some((e) => e.type === 'BALL_BOUNCES_OFF')).toBe(false);
    expect(ball.current).toBe('rest');
    expect(ball.position.q).toBe(GEO.RSW);
    expect(ball.obstaclePoint()).toBeNull();
    // Минава през двете ленти като пречка.
    expect(obstacleQs.some((q) => q >= GEO.LANE_D[0] && q <= GEO.LANE_D[1])).toBe(true);
    expect(obstacleQs.some((q) => q >= GEO.LANE_U[0] && q <= GEO.LANE_U[1])).toBe(true);
  });

  it('търкаля се по +q с BALL.V и ъгълът расте', () => {
    const cars = { list: [] };
    let tick = 0;
    const ctx = { get t() { return tick * DT; }, get: () => cars, emit: () => {} } as unknown as SimContext;
    const ball = new Ball(700, GEO.LSW, 0);
    for (tick = 0; tick <= 6; tick++) ball.update(ctx);
    expect(ball.position.q - GEO.LSW).toBeCloseTo(BALL.V * 6 * DT, 9);
    expect(ball.view().angle).toBeGreaterThan(0);
    expect(ball.view().anim).toBe('roll');
  });
});

describe('топка в Sim', () => {
  it('няма я в state(), докато момчето не я изпусне', async () => {
    const { Sim, runSim } = await import('./sim');
    expect(new Sim().state().entities.some((e) => e.id === 'ball')).toBe(false);
    expect(runSim([]).sim.state().entities.some((e) => e.id === 'ball')).toBe(false);
    const { sim, events } = runSim([{ id: 'p1', start: 3, dur: 1 }]);
    expect(events.filter((e) => e.type === 'BALL_ROLLS')).toHaveLength(1);
    expect(sim.state().entities.some((e) => e.id === 'ball')).toBe(true);
  });
});
