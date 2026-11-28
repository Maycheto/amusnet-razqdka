// Ред на рисуване (depth) върху фона. Без Phaser, за да върви тестът.
import type { EntityId } from '../sim/types';
import type { Point } from './bgTransform';

// По-голям y на фона = по-отпред. За превозните средства y е центърът им, така че в опашка
// в лента D (карат към долу вдясно) задната кола винаги е зад предната.
export function entityDepth(id: EntityId, placed: Point): number {
  if (id === 'cup') return 10000; // чашата е над всичко, докато пада
  if (id === 'granny') return 350; // в прозореца
  if (id === 'puddle') return placed.y - 10; // под героите, които стъпват в нея
  return placed.y;
}
