import { describe, expect, it } from 'vitest';
import anchors from '../../public/assets/anchors.json';
import bgAnchors from '../../public/assets/bg-anchors.json';
import { GRANNY } from '../sim/config';
import { Sim } from '../sim/sim';
import type { EntityId, EntityView, Hold, SimState } from '../sim/types';
import { CUP_START, placeOnBg, simToBg, W_BG, type Point } from './bgTransform';
import { KIND_META } from './render';
import { find, runLikeScene as run } from './testUtil';

function view(state: SimState, id: EntityId): EntityView {
  return find(state, id)!;
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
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

  it('бабата се побира в нарисувания отвор (x 228–295, y 88–158), долният ѝ край е на ръба', () => {
    expect(bgAnchors.GRANNY_WINDOW).toMatchObject({ x: 262, y: 158 });
    const h = KIND_META.granny.frameHeight * KIND_META.granny.scale;
    const w = KIND_META.granny.frameWidth * KIND_META.granny.scale;
    expect(h).toBeCloseTo(55, 0);
    expect(bgAnchors.GRANNY_WINDOW.y - h).toBeGreaterThanOrEqual(88);
    expect(bgAnchors.GRANNY_WINDOW.x - w / 2).toBeGreaterThanOrEqual(228);
    expect(bgAnchors.GRANNY_WINDOW.x + w / 2).toBeLessThanOrEqual(295);
  });

  it('чашата е в ръцете на бабата при прогрес 0 и на simToBg(W) при 1, като първо се издига', () => {
    let checked = false;
    for (const { state, ctx } of run()) {
      const cup = find(state, 'cup');
      if (!cup?.visible || ctx.cupDropT === undefined) continue;
      const at = (t: number) => placeOnBg(cup, { ...state, t }, ctx);
      const start = at(ctx.cupDropT);
      expect(start.x).toBeCloseTo(bgAnchors.GRANNY_WINDOW.x, 6);
      expect(start.y).toBeCloseTo(bgAnchors.GRANNY_WINDOW.y - 20, 6);
      expect(start).toEqual(CUP_START);
      const end = at(ctx.cupDropT + GRANNY.CUP_FALL);
      expect(end.x).toBeCloseTo(W_BG.x, 6);
      expect(end.y).toBeCloseTo(W_BG.y, 6);
      // W от anchors.json (закръглени x, y) е на под 1 px.
      expect(dist(end, simToBg(anchors.W.x, anchors.W.y))).toBeLessThan(1);
      expect(at(ctx.cupDropT + 0.1 * GRANNY.CUP_FALL).y).toBeLessThan(CUP_START.y);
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
