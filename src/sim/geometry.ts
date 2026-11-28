// Чисти функции за координатите и пътищата (спецификация, раздел 3).
import type { Dir } from './types';

// Точка в координатите на пътя (раздел 3.1).
export interface RoadPoint {
  s: number;
  q: number;
}

// Точка на екрана, в px (раздел 3.1).
export interface ScreenPoint {
  x: number;
  y: number;
}

// Път като масив от точки [s, q], например P1.PATH1 в config.ts.
export type Path = readonly (readonly [number, number])[];

// Позиция по пътя: точката, индексът на отсечката и дали пътят е изминат.
export interface PathPos extends RoadPoint {
  seg: number;
  done: boolean;
}

// Раздел 3.1: x = (s + q) / √2, y = (s − q) / √2.
export function toScreen({ s, q }: RoadPoint): ScreenPoint {
  return { x: (s + q) / Math.SQRT2, y: (s - q) / Math.SQRT2 };
}

// Обратното на toScreen: s = (x + y) / √2, q = (x − y) / √2.
export function toRoad({ x, y }: ScreenPoint): RoadPoint {
  return { s: (x + y) / Math.SQRT2, q: (x - y) / Math.SQRT2 };
}

export function dist(a: RoadPoint, b: RoadPoint): number {
  return Math.hypot(b.s - a.s, b.q - a.q);
}

function at(path: Path, i: number): RoadPoint {
  return { s: path[i][0], q: path[i][1] };
}

export function pathLength(path: Path): number {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += dist(at(path, i - 1), at(path, i));
  return len;
}

// Позицията на разстояние d от началото на пътя. При d < 0 е първата точка.
export function pointAt(path: Path, d: number): PathPos {
  if (path.length === 0) throw new Error('pointAt: празен път');
  let left = Math.max(0, d);
  for (let i = 1; i < path.length; i++) {
    const a = at(path, i - 1);
    const b = at(path, i);
    const len = dist(a, b);
    if (left < len) {
      const k = left / len;
      return { s: a.s + (b.s - a.s) * k, q: a.q + (b.q - a.q) * k, seg: i - 1, done: false };
    }
    left -= len;
  }
  return { ...at(path, path.length - 1), seg: Math.max(0, path.length - 2), done: true };
}

// Посоката на екрана при движение от from към to. При dx = 0 или dy = 0
// се брои за надясно / надолу.
export function dirFromMove(from: RoadPoint, to: RoadPoint): Dir {
  const a = toScreen(from);
  const b = toScreen(to);
  const v = b.y - a.y < 0 ? 'u' : 'd';
  const h = b.x - a.x < 0 ? 'l' : 'r';
  return `${v}${h}`;
}
