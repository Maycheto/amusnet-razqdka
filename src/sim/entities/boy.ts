// Момчето с топката (спецификация, раздели 5.1 и 5.2, R7–R8). Пасивно: ползва глобалното t.
import { BOY, GEO, GRANNY } from '../config';
import { dirFromMove, pointAt, toScreen, type Path, type RoadPoint } from '../geometry';
import type { Dir, EntityView } from '../types';
import type { Entity, SimContext } from './entity';
import type { Puddle } from './puddle';

export type BoyState = 'walk' | 'flinch' | 'park';

// Раздел 3.3: BOY_START → J → PARK_ENTRY (няма ги в config.ts).
const PATH: Path = [[175, GEO.LSW], [930, GEO.LSW], [980, 40]];

// Ръбът на локвата откъм момчето.
const PUDDLE_EDGE = GEO.W_S - GRANNY.PUDDLE_R;

const EPS = 1e-9;

// Какво ще направи при локвата. Решава се веднъж, в тика, в който локвата се появи.
type PuddlePlan = 'around' | null;

export class Boy implements Entity {
  readonly id = 'boy' as const;

  private state: BoyState = 'walk';
  private d = 0;
  private pos: RoadPoint = { s: PATH[0][0], q: PATH[0][1] };
  private dir: Dir = 'dr';
  private prevT = 0;
  private until = 0;
  private plan: PuddlePlan = null;
  private planDecided = false;
  private aroundFired = false;
  private pendingCoffee = false;

  get current(): BoyState {
    return this.state;
  }

  get position(): RoadPoint {
    return this.pos;
  }

  // R7 точка 2: кафето пада върху него (вика го cup.ts). Прилага се в неговия update.
  onCoffee(): void {
    this.pendingCoffee = true;
  }

  update(ctx: SimContext): void {
    const t = ctx.t;
    const dt = t - this.prevT;
    this.prevT = t;

    this.decidePuddle(ctx);

    if (this.pendingCoffee) {
      this.pendingCoffee = false;
      this.state = 'flinch';
      this.until = t + BOY.FLINCH;
      this.dropBall(ctx);
      return;
    }

    switch (this.state) {
      case 'walk':
        this.walk(ctx, dt);
        break;
      case 'flinch':
        if (t >= this.until - EPS) this.state = 'walk';
        break;
      case 'park':
        break;
    }
  }

  view(): EntityView {
    const { x, y } = toScreen(this.pos);
    const anim = this.state === 'park' ? 'walk' : this.state;
    return { id: this.id, x, y, anim, dir: this.dir, visible: this.state !== 'park', frozen: false };
  }

  // R7 точка 3: в момента на PUDDLE. По-далеч от SLIP_FAR преди W → вижда я и я заобикаля.
  private decidePuddle(ctx: SimContext): void {
    if (this.planDecided || !ctx.get<Puddle>('puddle')) return;
    this.planDecided = true;
    const before = GEO.W_S - this.pos.s;
    if (before > GRANNY.SLIP_FAR + EPS) this.plan = 'around';
  }

  private walk(ctx: SimContext, dt: number): void {
    this.d += BOY.V * dt;
    const p = pointAt(PATH, this.d);
    const to = { s: p.s, q: p.q };
    if (to.s !== this.pos.s || to.q !== this.pos.q) this.dir = dirFromMove(this.pos, to);
    this.pos = to;

    // Заобикаля локвата без да спира: само събитие, пътят остава същият.
    if (this.plan === 'around' && !this.aroundFired && this.pos.s >= PUDDLE_EDGE - EPS) {
      this.aroundFired = true;
      ctx.emit('BOY_STEPS_AROUND', this.id);
    }
    if (p.done) this.state = 'park';
  }

  // TODO стъпка 3: топката (ball.ts).
  private dropBall(ctx: SimContext): void {
    void ctx;
  }
}
