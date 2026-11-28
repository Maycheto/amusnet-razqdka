// Временни обекти, които стоят неподвижно на началната си точка.
// Ще ги заменяме един по един с истинските.
import { DOG, GEO, P1, P2, TREE } from '../config';
import { toScreen } from '../geometry';
import type { Dir, EntityId, EntityView } from '../types';
import type { Entity, SimContext } from './entity';

type Point = readonly [s: number, q: number];

// Раздел 3.3: BOY_START (175, 115); няма го в config.ts.
const BOY_START: Point = [175, GEO.LSW];
// Раздел 4.5: в t = 0 предницата на автобуса е при s = 2035 (извън екрана), лента U.
const BUS_START: Point = [2035, 295];

export class StubEntity implements Entity {
  private frozen = false;

  constructor(
    readonly id: EntityId,
    private readonly at: Point,
    private readonly anim: string,
    private readonly dir: Dir,
    private readonly visible = true,
  ) {}

  update(ctx: SimContext): void {
    this.frozen = ctx.isFrozen(this.id);
  }

  view(): EntityView {
    const { x, y } = toScreen({ s: this.at[0], q: this.at[1] });
    return { id: this.id, x, y, anim: this.anim, dir: this.dir, visible: this.visible, frozen: this.frozen };
  }
}

export function createStubs(): Entity[] {
  return [
    new StubEntity('tree', TREE.TRUNK[0], 'idle', 'dl'), // TREE_BASE
    new StubEntity('granny', [GEO.W_S, GEO.LSW], 'idle', 'dl'), // W
    new StubEntity('p1', P1.PATH1[0], 'sit', 'dl'), // BENCH
    new StubEntity('boy', BOY_START, 'walk', 'dr'),
    new StubEntity('bus', BUS_START, 'drive', 'ul', false),
    new StubEntity('dog', DOG.PATH[0], 'sit', 'dl'), // DOG_START
    new StubEntity('p2', [P2.START_S, P2.Q], 'walk', 'ul'), // P2_START
  ];
}
