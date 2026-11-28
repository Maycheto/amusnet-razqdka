// Локвата кафе в W (раздел 5.1). Остава до края.
import { GEO, GRANNY } from '../config';
import { toScreen } from '../geometry';
import type { EntityView } from '../types';
import type { Entity } from './entity';

export class Puddle implements Entity {
  readonly id = 'puddle' as const;
  readonly r = GRANNY.PUDDLE_R;

  // createdAt: t на създаване (за „прясна“ локва в R7/R8).
  constructor(readonly createdAt: number) {}

  update(): void {}

  view(): EntityView {
    const { x, y } = toScreen({ s: GEO.W_S, q: GEO.LSW });
    return { id: this.id, x, y, anim: 'fresh', dir: 'dl', visible: true, frozen: false };
  }
}
