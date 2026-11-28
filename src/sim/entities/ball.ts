// Топката на момчето (спецификация, раздели 5.1 и 5.2, R9). Пасивна: ползва глобалното t.
// Търкаля се напречно на пътя (по +q) от мястото, където момчето я е изпуснало.
import { BALL, GEO } from '../config';
import { toScreen, type RoadPoint } from '../geometry';
import type { EntityView } from '../types';
import { carCovers } from './cars';
import type { Entity, SimContext } from './entity';

export type BallState = 'roll' | 'rest';

const EPS = 1e-9;
// Бордюрът откъм левия тротоар: тук топката влиза в лента D.
const CURB = GEO.LANE_D[0];

export class Ball implements Entity {
  readonly id = 'ball' as const;

  private state: BallState = 'roll';
  private q: number;
  private rolled = 0;
  private prevT: number;

  constructor(private readonly s: number, q: number, t: number) {
    this.q = q;
    this.prevT = t;
  }

  get current(): BallState {
    return this.state;
  }

  get position(): RoadPoint {
    return { s: this.s, q: this.q };
  }

  // R9: докато се търкаля по платното, е пречка. Лентата по q я определя Sim.
  obstaclePoint(): RoadPoint | null {
    return this.state === 'roll' ? this.position : null;
  }

  update(ctx: SimContext): void {
    const dt = ctx.t - this.prevT;
    this.prevT = ctx.t;
    if (this.state === 'rest') return;

    let next = this.q + BALL.V * dt;
    // R9: в момента на влизане в лента D кола е точно пред нея → отскача и спира на бордюра.
    // „Точно пред нея“ = центърът на топката е под тялото на колата (от front − LEN до front), без BALL.R.
    // Лента U не се проверява: топката вече е на платното и няма бордюр, на който да спре.
    if (this.q < CURB - EPS && next >= CURB - EPS && carCovers(ctx, 'D', this.s, 0)) {
      this.roll(CURB - this.q);
      this.q = CURB;
      this.state = 'rest';
      ctx.emit('BALL_BOUNCES_OFF', this.id);
      return;
    }
    // Иначе продължава до десния тротоар и спира там.
    if (next >= GEO.RSW - EPS) {
      next = GEO.RSW;
      this.state = 'rest';
    }
    this.roll(next - this.q);
    this.q = next;
  }

  view(): EntityView {
    const { x, y } = toScreen(this.position);
    return {
      id: this.id, x, y, anim: this.state, dir: 'ur', visible: true, frozen: false,
      angle: ((this.rolled / BALL.R) * (180 / Math.PI)) % 360,
    };
  }

  private roll(dq: number): void {
    this.rolled += dq;
  }
}
