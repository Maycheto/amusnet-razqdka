// Бабата (спецификация, раздел 4.4). Чете само lt('granny').
import { GEO, GRANNY } from '../config';
import { toScreen } from '../geometry';
import type { EntityView } from '../types';
import { Cup } from './cup';
import type { Entity, SimContext } from './entity';
import type { P1 } from './p1';

export type GrannyState = 'idle' | 'lean' | 'dropped';

const ANIM: Record<GrannyState, string> = { idle: 'idle', lean: 'lean', dropped: 'shocked' };

const EPS = 1e-9;

export class Granny implements Entity {
  readonly id = 'granny' as const;

  private state: GrannyState = 'idle';
  private triggered = false;
  private leanStart = 0;

  get current(): GrannyState {
    return this.state;
  }

  update(ctx: SimContext): void {
    // R6: бабата е преди p1 в UPDATE_ORDER, затова вижда P1_UNDER_WINDOW тик по-късно.
    // Тригерът се помни и докато е замразена; lean започва след отзамразяване.
    if (!this.triggered && ctx.get<P1>('p1')?.underWindow) this.triggered = true;

    if (ctx.isFrozen(this.id)) return;
    const lt = ctx.lt(this.id);

    if (this.state === 'idle' && this.triggered) {
      this.state = 'lean';
      this.leanStart = lt;
    }
    // Задържане по време на lean спира lt и така отлага изпускането.
    if (this.state === 'lean' && lt - this.leanStart >= GRANNY.LEAN - EPS) {
      this.state = 'dropped';
      ctx.emit('CUP_DROP', this.id);
      ctx.spawn(new Cup(ctx.t));
    }
  }

  view(): EntityView {
    const { x, y } = toScreen({ s: GEO.W_S, q: GEO.LSW }); // W
    return { id: this.id, x, y, anim: ANIM[this.state], dir: 'dl', visible: true, frozen: false };
  }
}
