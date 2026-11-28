// Калибриране на рендера към нарисувания фон bg.png (1280x720). Симулацията не се пипа.
// Без Phaser, за да върви тестът в node.
import bgAnchors from '../../public/assets/bg-anchors.json';
import anchors from '../../public/assets/anchors.json';
import { BUS, CAR, GRANNY } from '../sim/config';
import type { EntityView, SimState } from '../sim/types';

export interface Point {
  x: number;
  y: number;
}

// Афинна трансформация от екранна точка на симулацията (раздел 3.1) към точка върху bg.png:
//   x' = a·x + b·y + c,   y' = d·x + e·y + f.
// Сметната с най-малки квадрати от 8 двойки опорни точки (BG_FIT_IDS):
// (x, y) от public/assets/anchors.json → (x, y) от public/assets/bg-anchors.json.
// Най-голямата грешка е 6.3 px (CW_R). bgTransform.test.ts ги преизчислява.
export const BG_AFFINE = {
  a: 1.173446, b: -0.336126, c: 88.226373,
  d: 0.044185, e: 0.886351, f: -4.373726,
} as const;

export const BG_FIT_IDS = ['CW_L', 'CW_R', 'P2_START', 'P2_TOP', 'DOG_START', 'LIGHT', 'STOP', 'BUS_DOCK'] as const;

export function simToBg(x: number, y: number): Point {
  const { a, b, c, d, e, f } = BG_AFFINE;
  return { x: a * x + b * y + c, y: d * x + e * y + f };
}

// Посоката на лентите след трансформацията, в градуси (y надолу, по часовника).
// В симулацията оста s е (1, 1) на екрана, т.е. 45°. Тук е ~48°.
export const LANE_DEG = (Math.atan2(BG_AFFINE.d + BG_AFFINE.e, BG_AFFINE.a + BG_AFFINE.b) * 180) / Math.PI;

// Колко px на фона е една единица s (по лентата).
export const PX_PER_S = Math.hypot(BG_AFFINE.a + BG_AFFINE.b, BG_AFFINE.d + BG_AFFINE.e) / Math.SQRT2;

// Превозните средства: view.x, view.y е предницата. В лента D карат към +s, в U (U1 и автобусът) към −s.
const VEHICLE_DIR: Partial<Record<EntityView['id'], 1 | -1>> = {
  D0: 1, D1: 1, D2: 1, D3: 1, D4: 1, U1: -1, bus: -1,
};

// Средата между предницата и задницата (предница минус LEN по посоката на лентата), в sim координати.
export function vehicleCenter(view: EntityView): Point | null {
  const dir = VEHICLE_DIR[view.id];
  if (!dir) return null;
  const half = (view.id === 'bus' ? BUS.LEN : CAR.LEN) / 2;
  // Назад по s с half: (x, y) се местят с half/√2 по двете оси (раздел 3.1).
  const d = (dir * half) / Math.SQRT2;
  return { x: view.x - d, y: view.y - d };
}

// Елементи, които се рисуват спрямо фона, а не там, където ги слага симулацията.
// Само за рендера: хитбоксът и кръгът за задържане са там, където е спрайтът.

export interface PlaceCtx {
  cupDropT?: number; // t на CUP_DROP в текущото пускане
  p1PassedJ: boolean; // p1 е минал J в текущото пускане
}

export interface Placed extends Point {
  angle?: number;
}

// Точна екранна точка на симулацията от (s, q) в anchors.json (раздел 3.1).
// x и y там са закръглени, а p1 трябва да е точно върху отсечката BENCH→J.
function simPoint(id: 'BENCH' | 'J' | 'W'): Point {
  const { s, q } = anchors[id];
  return { x: (s + q) / Math.SQRT2, y: (s - q) / Math.SQRT2 };
}

const BENCH = simPoint('BENCH');
const J = simPoint('J');
export const W_BG = simToBg(simPoint('W').x, simPoint('W').y);
const J_BG = simToBg(J.x, J.y);
// Колко px над правата прозорец → W се издига чашата в началото на полета.
const CUP_ARC_RISE = 20;
// Чашата тръгва от ръцете на бабата: толкова px над GRANNY_WINDOW (там са краката ѝ).
export const CUP_HANDS_DY = 20;
export const CUP_START: Point = { x: bgAnchors.GRANNY_WINDOW.x, y: bgAnchors.GRANNY_WINDOW.y - CUP_HANDS_DY };

function lerp(a: Point, b: Point, k: number): Point {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

// Прогрес на p1 по отсечката BENCH→J в sim координати (0..1).
// p1 върви по 1 px на тик и не попада точно на J. След J проекцията пак е под 1,
// затова слизането от отсечката (след J) също се брои за 1.
export function p1BenchProgress(view: Point): number {
  const b = BENCH;
  const dx = J.x - b.x;
  const dy = J.y - b.y;
  const k = clamp01(((view.x - b.x) * dx + (view.y - b.y) * dy) / (dx * dx + dy * dy));
  const off = Math.hypot(view.x - (b.x + dx * k), view.y - (b.y + dy * k));
  return off > 1e-6 ? 1 : k;
}

// Парабола от ръцете на бабата до W: x линейно, y като хвърлено тяло,
// което първо се издига с CUP_ARC_RISE px и после пада в W.
function cupArc(k: number): Point {
  const from = CUP_START;
  const drop = W_BG.y - from.y;
  const c = drop + 2 * CUP_ARC_RISE + 2 * Math.sqrt(CUP_ARC_RISE * (drop + CUP_ARC_RISE));
  return { x: from.x + (W_BG.x - from.x) * k, y: from.y + (drop - c) * k + c * k * k };
}

export function placeOnBg(view: EntityView, state: SimState, ctx: PlaceCtx): Placed {
  const center = vehicleCenter(view);
  if (center) return simToBg(center.x, center.y);
  switch (view.id) {
    case 'granny': {
      const { x, y } = bgAnchors.GRANNY_WINDOW;
      return { x, y };
    }
    case 'cup': {
      // Видима е само докато пада.
      const k = ctx.cupDropT === undefined ? 0 : clamp01((state.t - ctx.cupDropT) / GRANNY.CUP_FALL);
      return cupArc(k);
    }
    case 'p1':
      if (!ctx.p1PassedJ) return lerp(bgAnchors.BENCH, J_BG, p1BenchProgress(view));
      break;
  }
  return { ...simToBg(view.x, view.y), angle: view.angle };
}
