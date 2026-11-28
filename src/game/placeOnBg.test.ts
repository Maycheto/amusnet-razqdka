import { describe, expect, it } from 'vitest';
import anchors from '../../public/assets/anchors.json';
import bgAnchors from '../../public/assets/bg-anchors.json';
import { GRANNY } from '../sim/config';
import { Sim } from '../sim/sim';
import type { EntityId, EntityView, Hold, SimState } from '../sim/types';
import { p1BenchProgress, placeOnBg, simToBg, W_BG, type PlaceCtx, type Point } from './bgTransform';

const TPS = 60;

function find(state: SimState, id: EntityId): EntityView | undefined {
  return state.entities.find((e) => e.id === id);
}

function view(state: SimState, id: EntityId): EntityView {
  return find(state, id)!;
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Пуска Sim тик по тик като сцената: пази t на CUP_DROP и латча p1PassedJ.
function* run(holds: Hold[] = []) {
  const sim = new Sim();
  const ctx: PlaceCtx = { p1PassedJ: false };
  for (let tick = 0; tick <= 30 * TPS; tick++) {
    for (const h of holds) {
      if (tick === Math.round(h.start * TPS)) sim.beginHold(h.id);
      if (tick === Math.round((h.start + h.dur) * TPS)) sim.endHold(h.id);
    }
    if (tick > 0) sim.step();
    const events = sim.drainEvents();
    const drop = events.find((e) => e.type === 'CUP_DROP');
    if (drop) ctx.cupDropT = drop.t;
    const state = sim.state();
    const p1 = view(state, 'p1');
    if (!ctx.p1PassedJ && p1BenchProgress(p1) >= 1) ctx.p1PassedJ = true;
    yield { tick, state, events, ctx };
  }
}

describe('placeOnBg', () => {
  it.each([[[]], [[{ id: 'granny', start: 8.3, dur: 1 }]]] as [Hold[]][])(
    'бабата е винаги на GRANNY_WINDOW (задържания: %j)',
    (holds) => {
      for (const { state, ctx } of run(holds)) {
        expect(placeOnBg(view(state, 'granny'), state, ctx)).toEqual({ x: bgAnchors.GRANNY_WINDOW.x, y: bgAnchors.GRANNY_WINDOW.y });
      }
    },
  );

  it('чашата е на прозореца при прогрес 0 и на simToBg(W) при 1, като първо се издига', () => {
    let checked = false;
    for (const { state, ctx } of run()) {
      const cup = find(state, 'cup');
      if (!cup?.visible || ctx.cupDropT === undefined) continue;
      const at = (t: number) => placeOnBg(cup, { ...state, t }, ctx);
      const start = at(ctx.cupDropT);
      expect(start.x).toBeCloseTo(bgAnchors.GRANNY_WINDOW.x, 6);
      expect(start.y).toBeCloseTo(bgAnchors.GRANNY_WINDOW.y, 6);
      const end = at(ctx.cupDropT + GRANNY.CUP_FALL);
      expect(end.x).toBeCloseTo(W_BG.x, 6);
      expect(end.y).toBeCloseTo(W_BG.y, 6);
      // W от anchors.json (закръглени x, y) е на под 1 px.
      expect(dist(end, simToBg(anchors.W.x, anchors.W.y))).toBeLessThan(1);
      expect(at(ctx.cupDropT + 0.1 * GRANNY.CUP_FALL).y).toBeLessThan(bgAnchors.GRANNY_WINDOW.y);
      checked = true;
      break;
    }
    expect(checked).toBe(true);
  });

  it('локвата е на simToBg(W)', () => {
    let checked = false;
    for (const { state, ctx } of run()) {
      const puddle = find(state, 'puddle');
      if (!puddle) continue;
      const p = placeOnBg(puddle, state, ctx);
      expect(p.x).toBeCloseTo(W_BG.x, 6);
      expect(p.y).toBeCloseTo(W_BG.y, 6);
      checked = true;
      break;
    }
    expect(checked).toBe(true);
  });

  it('p1 е на нарисуваната пейка на t = 0', () => {
    const state = new Sim().state();
    const p = placeOnBg(view(state, 'p1'), state, { p1PassedJ: false });
    expect(p.x).toBeCloseTo(bgAnchors.BENCH.x, 6);
    expect(p.y).toBeCloseTo(bgAnchors.BENCH.y, 6);
  });

  // p1 не попада точно на J (1 px на тик), затова латчът трябва да се хване и при прескачане.
  it('p1 минава J веднъж и не скача по фона', () => {
    let passedAt = -1;
    let prev: Point | null = null;
    let maxStep = 0;
    for (const { tick, state, ctx } of run()) {
      const p1 = view(state, 'p1');
      if (!p1.visible) break; // качил се е в автобуса
      if (ctx.p1PassedJ && passedAt < 0) passedAt = tick;
      const p = placeOnBg(p1, state, ctx);
      if (prev) maxStep = Math.max(maxStep, dist(prev, p));
      prev = p;
    }
    expect(passedAt).toBeGreaterThan(0);
    // По BENCH→J p1 върви ~2.3 px на тик по фона, защото нарисуваната пейка е по-далеч.
    expect(maxStep).toBeLessThan(3);
  });
});
