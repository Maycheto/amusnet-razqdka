import { describe, expect, it } from 'vitest';
import anchors from '../../public/assets/anchors.json';
import bgAnchors from '../../public/assets/bg-anchors.json';
import { GRANNY } from '../sim/config';
import { Sim } from '../sim/sim';
import type { EntityId, EntityView, Hold, SimState } from '../sim/types';
import { BUILDING_POLY, CUP_START, hiddenBehindBuilding, insidePolygon, placeOnBg, roadToBg, W_BG, walkQ, type Point } from './bgTransform';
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

  it('чашата е в ръцете на бабата при прогрес 0 и на W (през walkQ) при 1, като първо се издига', () => {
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
      // W е на левия тротоар като пешеходците: q − 35.
      expect(dist(end, roadToBg(anchors.W.s, anchors.W.q - 35))).toBeLessThan(1e-6);
      expect(W_BG).toEqual(roadToBg(anchors.W.s, walkQ(anchors.W.s, anchors.W.q)));
      expect(at(ctx.cupDropT + 0.1 * GRANNY.CUP_FALL).y).toBeLessThan(CUP_START.y);
      checked = true;
      break;
    }
    expect(checked).toBe(true);
  });

  it('локвата е на W (през walkQ, там където стъпват p1 и момчето)', () => {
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
  // Иначе след J p1 би се плъзгал обратно към пейката (без скок, затова отделен тест).
  it('p1 минава J веднъж (латчът се хваща)', () => {
    let passedAt = -1;
    for (const { tick, state, ctx } of run()) {
      if (!view(state, 'p1').visible) break; // качил се е в автобуса
      if (ctx.p1PassedJ && passedAt < 0) passedAt = tick;
    }
    expect(passedAt).toBeGreaterThan(0);
  });
});

// Пешеходците не се телепортират: между два тика преместването на екрана е най-много
// 2.5 × нормалната стъпка (медианата на ненулевите стъпки) + 1 px. Разтягането от перспективата е позволено.
describe('пешеходци без скокове по фона', () => {
  const WALKERS = ['p1', 'p2', 'boy', 'dog', 'ball'] as const;
  it.each<[string, Hold[]]>([
    ['нормално пускане', []],
    ['★3: автобус 2 сек. от 6.0 (docs/solutions.md)', [{ id: 'bus', start: 6, dur: 2 }]],
  ])('%s', (_, holds) => {
    const steps = new Map<string, { tick: number; d: number }[]>(WALKERS.map((id) => [id, []]));
    const prev = new Map<string, Point>();
    for (const { tick, state, ctx } of run(holds)) {
      for (const id of WALKERS) {
        const v = find(state, id);
        if (!v?.visible) {
          prev.delete(id);
          continue;
        }
        const p = placeOnBg(v, state, ctx);
        const last = prev.get(id);
        if (last) steps.get(id)!.push({ tick, d: dist(last, p) });
        prev.set(id, p);
      }
    }
    for (const id of WALKERS) {
      const moving = steps.get(id)!.map((s) => s.d).filter((d) => d > 1e-6).sort((a, b) => a - b);
      if (id !== 'ball') expect(moving.length).toBeGreaterThan(0);
      if (moving.length === 0) continue;
      const normal = moving[Math.floor(moving.length / 2)];
      const worst = steps.get(id)!.reduce((m, s) => (s.d > m.d ? s : m));
      expect(worst.d, `${id} на тик ${worst.tick}: ${worst.d.toFixed(2)} px, нормално ${normal.toFixed(2)}`).toBeLessThanOrEqual(2.5 * normal + 1);
    }
  });
});

describe('момчето зад блока', () => {
  // Първата секунда, в която момчето се вижда (при нормално пускане).
  function revealT(): { hiddenAt: number[]; reveal: number } {
    const hiddenAt: number[] = [];
    let reveal = -1;
    for (const { tick, state, ctx } of run()) {
      const boy = view(state, 'boy');
      const hidden = !boy.visible || hiddenBehindBuilding('boy', placeOnBg(boy, state, ctx));
      if (tick % 60 === 0 && hidden) hiddenAt.push(tick / 60);
      if (!hidden && reveal < 0) reveal = state.t;
    }
    return { hiddenAt, reveal };
  }

  it('невидимо на t = 1, 2, 3; видимо на t = 6; появява се между 4.5 и 6.0 сек.', () => {
    const { hiddenAt, reveal } = revealT();
    expect(hiddenAt).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(hiddenAt).not.toContain(6);
    expect(reveal).toBeGreaterThanOrEqual(4.5);
    expect(reveal).toBeLessThanOrEqual(6.0);
  });

  it('многоъгълникът: вътре в блока / на тротоара пред него', () => {
    expect(insidePolygon({ x: 200, y: 100 }, BUILDING_POLY)).toBe(true);
    expect(insidePolygon({ x: 450, y: 100 }, BUILDING_POLY)).toBe(false); // вдясно от стената
    expect(insidePolygon({ x: 100, y: 330 }, BUILDING_POLY)).toBe(false); // под основата
    expect(hiddenBehindBuilding('p1', { x: 200, y: 100 })).toBe(false); // само момчето и топката
  });
});
