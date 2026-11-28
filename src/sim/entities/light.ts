// Светофарът (правило R2 в 5.2). Обновява се в слота на автобуса, веднага след него.
// Чете глобалното t, не lt: светофарът не може да се задържа.
import { LIGHT } from '../config';
import { toScreen } from '../geometry';
import type { EntityView } from '../types';
import type { Bus } from './bus';
import type { Entity, SimContext } from './entity';

// Раздел 3.3: LIGHT (715, 390).
const POS = { s: 715, q: 390 };

const EPS = 1e-9;

export class Light implements Entity {
  readonly id = 'light' as const;

  // Светофарът за колите. Пешеходците имат обратното.
  color: 'green' | 'red' = 'green';

  update(ctx: SimContext): void {
    const clearedAt = ctx.get<Bus>('bus')?.clearedAt ?? null;
    let next: 'green' | 'red' = 'green';
    if (clearedAt !== null) {
      // R2: червено от clearedAt + RED_DELAY за RED_DUR сек.
      const redStart = clearedAt + LIGHT.RED_DELAY;
      const redEnd = redStart + LIGHT.RED_DUR;
      if (ctx.t >= redStart - EPS && ctx.t < redEnd - EPS) next = 'red';
    }
    if (next !== this.color) {
      this.color = next;
      ctx.emit(next === 'red' ? 'LIGHT_RED' : 'LIGHT_GREEN', this.id);
    }
  }

  view(): EntityView {
    const { x, y } = toScreen(POS);
    return { id: this.id, x, y, anim: this.color, dir: 'dl', visible: true, frozen: false };
  }
}
