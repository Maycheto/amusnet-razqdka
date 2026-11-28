// Как изглежда елементът: прозрачност и оттенък. Без Phaser, за да върви тестът.
import type { EntityView } from '../sim/types';

export const TINT_FROZEN = 0x38bdf8;
export const TINT_HOVER = 0xfff08a;

export interface Look {
  alpha: number;
  tint: number | null; // null → без оттенък
}

// Героите никога не избледняват (и след задържането, когато canHold е false).
// Синьо само докато елементът е замразен, жълто при hover върху незамразен.
export function entityLook(view: Pick<EntityView, 'frozen'>, hovered: boolean): Look {
  if (view.frozen) return { alpha: 1, tint: TINT_FROZEN };
  return { alpha: 1, tint: hovered ? TINT_HOVER : null };
}
