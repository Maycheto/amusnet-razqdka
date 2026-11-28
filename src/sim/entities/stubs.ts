// Временни обекти, които стоят неподвижно на началната си точка.
// Ще ги заменяме един по един с истинските.
import { DOG, GEO } from '../config';
import { toScreen, type RoadPoint } from '../geometry';
import type { Dir, EntityId, EntityView } from '../types';
import type { Entity } from './entity';

type Point = readonly [s: number, q: number];

// Раздел 3.3: BOY_START (175, 115); няма го в config.ts.
const BOY_START: Point = [175, GEO.LSW];

// frozen и holdProgress ги слага Sim централно, затова тук frozen винаги е false.
export class StubEntity implements Entity {
  constructor(
    readonly id: EntityId,
    private readonly at: Point,
    private readonly anim: string,
    private readonly dir: Dir,
    private readonly visible = true,
  ) {}

  update(): void {}

  get position(): RoadPoint {
    return { s: this.at[0], q: this.at[1] };
  }

  view(): EntityView {
    const { x, y } = toScreen({ s: this.at[0], q: this.at[1] });
    return { id: this.id, x, y, anim: this.anim, dir: this.dir, visible: this.visible, frozen: false };
  }
}

export function createStubs(): Entity[] {
  return [
    new StubEntity('boy', BOY_START, 'walk', 'dr'),
    new StubEntity('dog', DOG.PATH[0], 'sit', 'dl'), // DOG_START
  ];
}
