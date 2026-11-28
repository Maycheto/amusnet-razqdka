// Чашата кафе (раздели 5.1 и 5.2, R7). Пасивна: пада по глобалното t,
// защото е физика и не се замразява заедно с бабата (раздел 4.4).
import { GEO, GRANNY, P1 as P1_CFG } from '../config';
import { dist, toScreen, type RoadPoint } from '../geometry';
import type { EntityView } from '../types';
import type { Entity, SimContext } from './entity';
import type { P1 } from './p1';
import { Puddle } from './puddle';

const EPS = 1e-9;
const W: RoadPoint = { s: GEO.W_S, q: GEO.LSW };

// Момчето още е stub (be/07), затова onCoffee е по избор.
interface Boy extends Entity {
  readonly position: RoadPoint;
  onCoffee?(): void;
}

export class Cup implements Entity {
  readonly id = 'cup' as const;

  private landed = false;
  // R7: кафето е паднало върху Човек 1 (★ прическа).
  hitP1 = false;

  constructor(private readonly dropT: number) {}

  update(ctx: SimContext): void {
    if (this.landed || ctx.t < this.dropT + GRANNY.CUP_FALL - EPS) return;
    this.landed = true;

    // R7: проверките са по ред. Замразеният p1 също е засегнат (R1: физически удар).
    const p1 = ctx.get<P1>('p1');
    const boy = ctx.get<Boy>('boy');
    if (p1 && dist(p1.position, W) <= GRANNY.HIT_R + EPS) {
      this.hitP1 = true;
      ctx.emit('COFFEE_ON_P1', this.id);
      p1.interrupt('shake', P1_CFG.SHAKE);
    } else if (boy && dist(boy.position, W) <= GRANNY.HIT_R + EPS) {
      ctx.emit('COFFEE_ON_BOY', this.id);
      boy.onCoffee?.();
    } else {
      ctx.emit('PUDDLE', this.id);
      ctx.spawn(new Puddle(ctx.t));
    }
  }

  // Позицията е точката на приземяване W. Видима е само докато пада.
  view(): EntityView {
    const { x, y } = toScreen(W);
    return { id: this.id, x, y, anim: 'fall', dir: 'dl', visible: !this.landed, frozen: false };
  }
}
