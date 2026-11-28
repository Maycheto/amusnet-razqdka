// Кучето (спецификация, раздел 4.7 и R9). Чете само lt('dog').
// Не следи светофара, не се подхлъзва на локвата и никога не е ударено:
// колите спират пред него (R10), а то не влиза в лента пред кола.
import { BUS, CAR, DOG, GEO } from '../config';
import { dirFromMove, dist, pointAt, toScreen, type RoadPoint } from '../geometry';
import type { Dir, EntityView } from '../types';
import type { Bus } from './bus';
import type { Cars, Lane } from './cars';
import type { Entity, SimContext } from './entity';

export type DogState = 'sit' | 'run' | 'wait_bark' | 'park';

const ANIM: Record<DogState, string> = { sit: 'sit', run: 'run', wait_bark: 'bark', park: 'run' };

const EPS = 1e-9;

// R9: кола, която ще стигне пешеходната пътека до толкова секунди, също е „точно пред него“.
const LOOKAHEAD = 0.3;
const CW: readonly [number, number] = [GEO.CW_S - GEO.CW_HALF, GEO.CW_S + GEO.CW_HALF];

// Пресичането е по втората отсечка (CW_R → CW_L, s = 665, q намалява).
// Кучето чака на 1 px преди ръба на лентата, за да не е пречка в нея, докато чака.
const [P0, P1] = [DOG.PATH[0], DOG.PATH[1]];
const SEG0 = dist({ s: P0[0], q: P0[1] }, { s: P1[0], q: P1[1] });
const dAtQ = (q: number) => SEG0 + (P1[1] - q);
const WAITS: readonly { lane: Lane; d: number }[] = [
  { lane: 'U', d: dAtQ(GEO.LANE_U[1] + 1) },
  { lane: 'D', d: dAtQ(GEO.LANE_D[1] + 1) },
];

export class Dog implements Entity {
  readonly id = 'dog' as const;

  private state: DogState = 'sit';
  private d = 0;
  private pos: RoadPoint = { s: P0[0], q: P0[1] };
  private dir: Dir = 'ul';
  private prevLt = 0;
  private waitingFor: Lane | null = null;

  get current(): DogState {
    return this.state;
  }

  get position(): RoadPoint {
    return this.pos;
  }

  // R10: пречка, докато е на платното (тича, лае или е замразено там). Лентата по q я определя Sim.
  obstaclePoint(): RoadPoint | null {
    const onRoad = this.pos.q >= GEO.LANE_D[0] && this.pos.q <= GEO.LANE_U[1];
    return this.state !== 'sit' && this.state !== 'park' && onRoad ? this.pos : null;
  }

  update(ctx: SimContext): void {
    if (ctx.isFrozen(this.id)) return;
    const lt = ctx.lt(this.id);
    const dt = lt - this.prevLt;
    this.prevLt = lt;

    switch (this.state) {
      case 'sit':
        if (lt >= DOG.RUN_LT - EPS) {
          this.state = 'run';
          ctx.emit('DOG_RUNS', this.id);
        }
        break;
      case 'wait_bark':
        if (!laneBusy(ctx, this.waitingFor!)) {
          this.waitingFor = null;
          this.state = 'run';
        }
        break;
      case 'run':
        this.run(ctx, dt);
        break;
      case 'park':
        break;
    }
  }

  view(): EntityView {
    const { x, y } = toScreen(this.pos);
    return {
      id: this.id, x, y, anim: ANIM[this.state], dir: this.dir,
      visible: this.state !== 'park', frozen: false,
    };
  }

  private run(ctx: SimContext, dt: number): void {
    let next = this.d + DOG.V * dt;
    // R9: точно преди да влезе в лента, ако кола е пред него → спира и лае.
    for (const w of WAITS) {
      if (this.d <= w.d + EPS && next > w.d + EPS && laneBusy(ctx, w.lane)) {
        next = w.d;
        this.state = 'wait_bark';
        this.waitingFor = w.lane;
        ctx.emit('DOG_WAITS_BARKS', this.id);
        break;
      }
    }
    this.d = next;
    const p = pointAt(DOG.PATH, this.d);
    const to = { s: p.s, q: p.q };
    if (to.s !== this.pos.s || to.q !== this.pos.q) this.dir = dirFromMove(this.pos, to);
    this.pos = to;
    // В края влиза в парка и изчезва.
    if (p.done) this.state = 'park';
  }
}

// Тялото на кола (или на автобуса в лента U) е на пешеходната пътека или ще я стигне до LOOKAHEAD сек.
function laneBusy(ctx: SimContext, lane: Lane): boolean {
  const sign = lane === 'D' ? 1 : -1;
  const bodies: { front: number; len: number; v: number }[] = [];
  for (const c of ctx.get<Cars>('cars')?.list ?? []) {
    if (c.lane === lane) bodies.push({ front: c.front, len: CAR.LEN, v: c.v });
  }
  const bus = ctx.get<Bus>('bus');
  if (lane === 'U' && bus) bodies.push({ front: bus.frontS, len: BUS.LEN, v: bus.speed });

  return bodies.some(({ front, len, v }) => {
    const rear = front - sign * len;
    if (Math.max(front, rear) >= CW[0] && Math.min(front, rear) <= CW[1]) return true;
    // Разстояние от предницата до близкия ръб на пътеката по посоката на лентата.
    const gap = sign === 1 ? CW[0] - front : front - CW[1];
    return gap > 0 && gap <= v * LOOKAHEAD + EPS;
  });
}
