// Зона за кликване върху тялото на героя. Без Phaser, за да върви тестът.

// Правоъгълник в локални НЕмащабирани координати на кадъра (от горния ляв ъгъл).
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

// За всеки кадър на strip-а: правоъгълникът на пикселите с alpha > 0 (null за празен кадър).
// rgba е RGBA на цялото изображение (imgW x imgH), кадрите са подред отляво надясно, ред по ред.
export function frameBounds(rgba: ArrayLike<number>, imgW: number, imgH: number, frameW: number, frameH: number): (Rect | null)[] {
  const cols = Math.floor(imgW / frameW);
  const rows = Math.floor(imgH / frameH);
  const out: (Rect | null)[] = [];
  for (let f = 0; f < cols * rows; f++) {
    const fx = (f % cols) * frameW;
    const fy = Math.floor(f / cols) * frameH;
    let x0 = frameW;
    let y0 = frameH;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < frameH; y++) {
      for (let x = 0; x < frameW; x++) {
        if (rgba[((fy + y) * imgW + fx + x) * 4 + 3] === 0) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
    out.push(x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  return out;
}

export interface HitCandidate<T> {
  id: T;
  visible: boolean;
  depth: number;
  // Точката на мишката в локални координати на текущия кадър (след flip).
  local: { x: number; y: number };
  // Непрозрачната част на текущия кадър.
  bounds: Rect | null;
  // Запас около bounds в локални единици.
  pad: number;
}

// Видимият кандидат, чиито bounds (+ pad) съдържат точката. При няколко печели най-големият depth.
export function pickHit<T>(cands: readonly HitCandidate<T>[]): T | null {
  let best: HitCandidate<T> | null = null;
  for (const c of cands) {
    if (!c.visible || !c.bounds) continue;
    const { x, y, w, h } = c.bounds;
    const inside = c.local.x >= x - c.pad && c.local.x <= x + w + c.pad && c.local.y >= y - c.pad && c.local.y <= y + h + c.pad;
    if (inside && (!best || c.depth > best.depth)) best = c;
  }
  return best ? best.id : null;
}
