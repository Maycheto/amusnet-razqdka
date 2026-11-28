// Дървото (спецификация, раздел 4.3). Чете само lt('tree').
// Пада върху тротоара, а върхът е на бордюра, затова не пречи на колите.
import { TREE } from '../config';
import { toScreen, type RoadPoint } from '../geometry';
import type { EntityView } from '../types';
import type { Entity, SimContext } from './entity';

export type TreeState = 'up' | 'falling' | 'down';

const ANIM: Record<TreeState, string> = { up: 'idle', falling: 'fall', down: 'down' };

const EPS = 1e-9;
const [BASE, TIP] = TREE.TRUNK;

export class Tree implements Entity {
  readonly id = 'tree' as const;

  private state: TreeState = 'up';
  private angle = 0;

  get current(): TreeState {
    return this.state;
  }

  get isDown(): boolean {
    return this.state === 'down';
  }

  // Разстояние в (s, q) от точката до ствола TREE_BASE → TREE_TIP (за R5).
  distToTrunk(p: RoadPoint): number {
    const ds = TIP[0] - BASE[0];
    const dq = TIP[1] - BASE[1];
    const k = Math.min(1, Math.max(0, ((p.s - BASE[0]) * ds + (p.q - BASE[1]) * dq) / (ds * ds + dq * dq)));
    return Math.hypot(p.s - (BASE[0] + k * ds), p.q - (BASE[1] + k * dq));
  }

  update(ctx: SimContext): void {
    // Ъгълът се смята от lt, така че при замразяване спира сам.
    if (ctx.isFrozen(this.id)) return;
    const lt = ctx.lt(this.id);

    if (this.state === 'up' && lt >= TREE.CRACK - EPS) {
      this.state = 'falling';
      ctx.emit('TREE_CRACK', this.id);
    }
    if (this.state === 'falling') {
      this.angle = Math.min(90, ((lt - TREE.CRACK) / TREE.FALL) * 90);
      if (lt >= TREE.CRACK + TREE.FALL - EPS) {
        this.state = 'down';
        this.angle = 90;
        ctx.emit('TREE_IMPACT', this.id);
      }
    }
  }

  view(): EntityView {
    const { x, y } = toScreen({ s: BASE[0], q: BASE[1] });
    return { id: this.id, x, y, anim: ANIM[this.state], dir: 'dr', visible: true, frozen: false, angle: this.angle };
  }
}
