// Калибриране на рендера към нарисувания фон bg.png (1280x720). Симулацията не се пипа.
// Без Phaser, за да върви тестът в node.
import bgAnchors from '../../public/assets/bg-anchors.json';
import anchors from '../../public/assets/anchors.json';
import { BUS, CAR, GEO, GRANNY } from '../sim/config';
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

// Колко px на фона е една единица s (по лентата).
export const PX_PER_S = Math.hypot(BG_AFFINE.a + BG_AFFINE.b, BG_AFFINE.d + BG_AFFINE.e) / Math.SQRT2;

// ---------------------------------------------------------------------------
// Перспектива. Фонът е нарисуван в перспектива: левият бордюр е ~48.5°, разделителната линия ~45°
// (с чупка от ~16 единици при пешеходната пътека), десният бордюр ~42–43°, а лентите след simToBg са
// под 48°. Затова q се коригира по таблица, измерена на bg.png по профил напречно на пътя при всяко s
// (q в координатите на симулацията):
//   C — нарисуваната разделителна линия. При 440 и 535 горната права, при 880 долната; при 665 е
//       пешеходната пътека без ивици, затова средата между двете прави.
//   R — вътрешният ръб на десния тротоар (черният контур на бордюра).
//   M — средата на десния тротоар (между R и външния му ръб).
// Левият бордюр съвпада с q = 115 по цялата дължина. Между редовете линейно по s, извън тях константа.
// ---------------------------------------------------------------------------
export const ROAD_TABLE = [
  { s: 440, C: 257.5, R: 363.9, M: 395.9 },
  { s: 535, C: 261.3, R: 371.7, M: 405.1 },
  { s: 665, C: 258.5, R: 381.6, M: 415.1 },
  { s: 880, C: 258.7, R: 394.8, M: 429.4 },
] as const;

const LEFT = GEO.LSW; // 115, левият бордюр
const AXIS = GEO.LANE_D[1]; // 240, оста на пътя
const RIGHT = GEO.RSW; // 365, десният бордюр
// Пешеходците отляво вървят по средата на нарисувания ляв тротоар (q ≈ 45…115).
const LEFT_WALK_DQ = 35;
// Плавен преход само на бордюрите: 115…150 отляво, 335…365 отдясно. По-тесен преход свива
// разстоянието от средата на тротоара до лентата ~3 пъти и кучето „подскача“ на бордюра.
const CURB_BLEND_L = 35;
const CURB_BLEND_R = 30;

function mix(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function roadAt(s: number): { C: number; R: number; M: number } {
  const t = ROAD_TABLE;
  if (s <= t[0].s) return t[0];
  for (let i = 1; i < t.length; i++) {
    if (s > t[i].s) continue;
    const k = (s - t[i - 1].s) / (t[i].s - t[i - 1].s);
    return { C: mix(t[i - 1].C, t[i].C, k), R: mix(t[i - 1].R, t[i].R, k), M: mix(t[i - 1].M, t[i].M, k) };
  }
  return t[t.length - 1];
}

// За всички елементи (и колите, и автобуса): частично линейна по q през (115 → 115), (240 → C(s)),
// (365 → R(s)); извън [115, 365] се отмества успоредно. Така лентите следват нарисуваните линии.
export function roadQ(s: number, q: number): number {
  const { C, R } = roadAt(s);
  if (q <= LEFT) return q;
  if (q <= AXIS) return mix(LEFT, C, (q - LEFT) / (AXIS - LEFT));
  if (q <= RIGHT) return mix(C, R, (q - AXIS) / (RIGHT - AXIS));
  return R + (q - RIGHT);
}

// Само за пешеходците (p1, p2, boy, dog, ball и локвата): на пътя е roadQ, за да са в същите ленти
// като колите; по левия тротоар q − 35, по десния средата му M(s); плавен преход само на бордюра.
export function walkQ(s: number, q: number): number {
  if (q <= LEFT) return q - LEFT_WALK_DQ;
  if (q < LEFT + CURB_BLEND_L) {
    return mix(LEFT - LEFT_WALK_DQ, roadQ(s, LEFT + CURB_BLEND_L), (q - LEFT) / CURB_BLEND_L);
  }
  if (q <= RIGHT - CURB_BLEND_R) return roadQ(s, q);
  if (q < RIGHT) return mix(roadQ(s, RIGHT - CURB_BLEND_R), roadAt(s).M, (q - (RIGHT - CURB_BLEND_R)) / CURB_BLEND_R);
  return roadAt(s).M;
}

export interface RoadPoint {
  s: number;
  q: number;
}

// Раздел 3.1: s = (x + y)/√2, q = (x − y)/√2 и обратно.
export function toRoad(p: Point): RoadPoint {
  return { s: (p.x + p.y) / Math.SQRT2, q: (p.x - p.y) / Math.SQRT2 };
}

export function roadToBg(s: number, q: number): Point {
  return simToBg((s + q) / Math.SQRT2, (s - q) / Math.SQRT2);
}

// Посоката на лентата (към +s) на фона в точката (s, q), в градуси: числена производна на поставянето,
// централна разлика със стъпка h. За превозно средство h = LEN/2 (от задницата до предницата), иначе
// при всеки ред на ROAD_TABLE ъгълът подскача с 2–3°.
export function laneDegAt(s: number, q: number, h = 1): number {
  const a = roadToBg(s - h, roadQ(s - h, q));
  const b = roadToBg(s + h, roadQ(s + h, q));
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

// Линия q = const на фона (за debug режима): през roadQ или, за пешеходци, през walkQ.
export function roadLine(q: number, walk: boolean, s0 = -200, s1 = 1600, step = 20): Point[] {
  const out: Point[] = [];
  for (let s = s0; s <= s1; s += step) out.push(roadToBg(s, walk ? walkQ(s, q) : roadQ(s, q)));
  return out;
}

// Превозните средства: view.x, view.y е предницата. В лента D карат към +s, в U (U1 и автобусът) към −s.
const VEHICLE_DIR: Partial<Record<EntityView['id'], 1 | -1>> = {
  D0: 1, D1: 1, D2: 1, D3: 1, D4: 1, U1: -1, bus: -1,
};

// Средата между предницата и задницата (предница минус LEN по посоката на лентата), в (s, q).
export function vehicleCenter(view: EntityView): RoadPoint | null {
  const dir = VEHICLE_DIR[view.id];
  if (!dir) return null;
  const { s, q } = toRoad(view);
  return { s: s - (dir * (view.id === 'bus' ? BUS.LEN : CAR.LEN)) / 2, q };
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

const WALKERS = new Set<EntityView['id']>(['p1', 'p2', 'boy', 'dog', 'ball', 'puddle']);

// Точна екранна точка на симулацията от (s, q) в anchors.json (раздел 3.1).
// x и y там са закръглени, а p1 трябва да е точно върху отсечката BENCH→J.
function simPoint(id: 'BENCH' | 'J'): Point {
  const { s, q } = anchors[id];
  return { x: (s + q) / Math.SQRT2, y: (s - q) / Math.SQRT2 };
}

const BENCH = simPoint('BENCH');
const J = simPoint('J');
// W (чашата и локвата) и J (краят на пътя от пейката) минават през walkQ като пешеходците.
export const W_BG = roadToBg(anchors.W.s, walkQ(anchors.W.s, anchors.W.q));
const J_BG = roadToBg(anchors.J.s, walkQ(anchors.J.s, anchors.J.q));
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
  if (center) return roadToBg(center.s, roadQ(center.s, center.q));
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
  const { s, q } = toRoad(view);
  const q2 = WALKERS.has(view.id) ? walkQ(s, q) : roadQ(s, q);
  return { ...roadToBg(s, q2), angle: view.angle };
}

// Блокът горе вляво на фона (1280x720): дясната стена е при x = 446, основата слиза наляво.
export const BUILDING_POLY: readonly Point[] = [
  { x: 0, y: 0 }, { x: 446, y: 0 }, { x: 446, y: 253 }, { x: 195, y: 288 }, { x: 0, y: 346 },
];

export function insidePolygon(p: Point, poly: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y)) inside = !inside;
  }
  return inside;
}

// Момчето тръгва горе вляво, където е нарисувана сградата. Той (и топката, ако е при него) не се
// вижда, докато точката на краката му (след placeOnBg) е вътре в блока.
export function hiddenBehindBuilding(id: EntityView['id'], placed: Point): boolean {
  return (id === 'boy' || id === 'ball') && insidePolygon(placed, BUILDING_POLY);
}
