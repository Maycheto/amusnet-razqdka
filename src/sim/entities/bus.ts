// Автобусът (спецификация, раздел 4.5). Чете само lt('bus').
import { BUS, DT, GEO } from '../config';
import { toScreen } from '../geometry';
import type { EntityView } from '../types';
import type { Entity, SimContext } from './entity';
import type { P1 } from './p1';

export type BusState = 'drive' | 'docked' | 'leave';

// Раздел 4.5: в lt 0 предницата е при s = 2035.
const START_S = 2035;
// Раздел 3.2: центърът на лента U.
const Q = (GEO.LANE_U[0] + GEO.LANE_U[1]) / 2;
// Раздел 4.5: задницата минава s = 635 (CW_S − CW_HALF), горния край на пътеката.
const CLEAR_S = GEO.CW_S - GEO.CW_HALF;
// Долният ръб на екрана (y = 720) за лента U: s = 720·√2 + q ≈ 1313.
const OFFSCREEN_S = 720 * Math.SQRT2 + Q;

const EPS = 1e-9;

export class Bus implements Entity {
  readonly id = 'bus' as const;

  // t на BUS_CLEARED_CROSSWALK или null. Светофарът (R2) чете това.
  clearedAt: number | null = null;

  private state: BusState = 'drive';
  private front = START_S;
  private departLt = 0;
  // Скоростта в последния тик (0, ако е спрял или замразен). Колите в лента U я четат.
  private v = 0;

  get current(): BusState {
    return this.state;
  }

  // Предницата по s. Задницата е front + BUS.LEN, защото лента U върви към намаляващо s.
  get frontS(): number {
    return this.front;
  }

  get speed(): number {
    return this.v;
  }

  update(ctx: SimContext): void {
    // R1: замразеният автобус не мърда и не пуска събития.
    if (ctx.isFrozen(this.id)) {
      this.v = 0;
      return;
    }
    const lt = ctx.lt(this.id);
    const prevFront = this.front;

    switch (this.state) {
      case 'drive':
        this.front = Math.max(GEO.BUS_DOCK_FRONT, START_S - BUS.V * lt);
        if (this.clearedAt === null && this.front + BUS.LEN <= CLEAR_S + EPS) {
          this.clearedAt = ctx.t;
          ctx.emit('BUS_CLEARED_CROSSWALK', this.id);
        }
        if (this.front <= GEO.BUS_DOCK_FRONT + EPS) {
          this.state = 'docked';
          ctx.emit('BUS_DOCKED', this.id);
        }
        break;
      case 'docked': {
        // Ако Човек 1 се качва, автобусът го изчаква.
        const boarding = ctx.get<P1>('p1')?.current === 'boarding';
        if (lt >= BUS.DEPART_LT - EPS && !boarding) {
          this.state = 'leave';
          this.departLt = lt;
          ctx.emit('BUS_DEPARTS', this.id);
        }
        break;
      }
      case 'leave':
        this.front = GEO.BUS_DOCK_FRONT - BUS.V * (lt - this.departLt);
        break;
    }
    this.v = (prevFront - this.front) / DT;
  }

  view(): EntityView {
    const { x, y } = toScreen({ s: this.front, q: Q });
    // Невидим долу вдясно, преди да влезе, и горе вляво, след като задницата излезе.
    const visible = this.front < OFFSCREEN_S && this.front + BUS.LEN > Q;
    return {
      id: this.id, x, y,
      anim: this.state === 'docked' ? 'docked' : 'drive',
      dir: 'ul', visible, frozen: false,
    };
  }
}
