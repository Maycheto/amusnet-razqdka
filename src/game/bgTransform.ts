// Калибриране на рендера към нарисувания фон bg.png (1280x720). Симулацията не се пипа.
// Без Phaser, за да върви тестът в node.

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
