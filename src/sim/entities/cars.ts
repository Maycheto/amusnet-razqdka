// Колите D0–D4 и U1 (спецификация, раздели 3.2, 5.1 и R10). Пасивни: ползват глобалното t.
// Един обект за всички, защото колите се гледат една друга и обновяването им е по реда в CARS.
import { BUS, CAR, CARS, DT, GEO } from '../config';
import { toScreen } from '../geometry';
import type { EntityView } from '../types';
import type { Bus } from './bus';
import type { Entity, SimContext } from './entity';

export type Lane = 'D' | 'U';
export type CarState = 'drive' | 'brake' | 'crashed';
export type CarId = (typeof CARS)[number]['id'];

export interface Car {
  readonly id: CarId;
  readonly lane: Lane;
  front: number; // s на предницата
  v: number;
  state: CarState;
}

const EPS = 1e-9;

// Раздел 3.2: q е центърът на лентата.
const LANE_Q: Record<Lane, number> = {
  D: (GEO.LANE_D[0] + GEO.LANE_D[1]) / 2,
  U: (GEO.LANE_U[0] + GEO.LANE_U[1]) / 2,
};
// D върви към растящо s, U към намаляващо.
const SIGN: Record<Lane, 1 | -1> = { D: 1, U: -1 };
const STOPLINE: Record<Lane, number> = { D: GEO.STOPLINE_D, U: GEO.STOPLINE_U };

// Нещо отпред в лентата: s на задницата му и скоростта му.
interface Leader {
  rear: number;
  v: number;
}

export class Cars implements Entity {
  readonly id = 'cars' as const;

  // Раздел 5.1: front(0) = s − V·t за D и s + V·t за U.
  readonly list: Car[] = CARS.map((c) => ({
    id: c.id,
    lane: c.lane,
    front: c.s - SIGN[c.lane] * CAR.V * c.t,
    v: CAR.V,
    state: 'drive',
  }));

  get(id: CarId): Car | undefined {
    return this.list.find((c) => c.id === id);
  }

  // Всеки update придвижва колите от t до t + DT, така че след step() позицията им е за state().t.
  update(ctx: SimContext): void {
    for (const car of this.list) {
      if (car.state === 'crashed') continue;
      this.move(car, ctx);
    }
  }

  view(): EntityView[] {
    return this.list.map((c) => {
      const q = LANE_Q[c.lane];
      const { x, y } = toScreen({ s: c.front, q });
      return {
        id: c.id, x, y,
        anim: c.state,
        dir: c.lane === 'D' ? 'dr' : 'ul',
        visible: onScreen(c.front, c.front - SIGN[c.lane] * CAR.LEN, q),
        frozen: false,
      };
    });
  }

  private move(car: Car, ctx: SimContext): void {
    const sign = SIGN[car.lane];
    // Разстояние напред по посоката на лентата.
    const ahead = (s: number) => (s - car.front) * sign;

    let decel = 0;
    let limited = false; // има ограничение → не ускорява
    // Докъде може да стигне предницата в този тик и каква скорост има там.
    let maxAhead = Infinity;
    let vAtMax = 0;

    // Червено и до STOP_ZONE преди стоп линията → спира точно на линията.
    const toLine = ahead(STOPLINE[car.lane]);
    if (ctx.light === 'red' && toLine >= -EPS && toLine <= CAR.STOP_ZONE + EPS) {
      const need = needDecel(car.v, 0, toLine);
      limited = true;
      decel = Math.max(decel, Math.min(need, CAR.DEC));
      // TODO R10/R11: ако need > DEC и v > 60 → EMERGENCY_BRAKE. Дотогава не прескача линията само ако може да спре нормално.
      if (need <= CAR.DEC + EPS && toLine < maxAhead) [maxAhead, vAtMax] = [toLine, 0];
    }

    // Кола или автобус отпред → поне FOLLOW_GAP до задницата му.
    // Спира в последния момент с нужното забавяне; позицията се отрязва, за да не мине под FOLLOW_GAP.
    const lead = this.leader(car, ctx);
    if (lead) {
      const room = ahead(lead.rear) - CAR.FOLLOW_GAP;
      const stopDist = Math.max(0, car.v * car.v - lead.v * lead.v) / (2 * CAR.DEC);
      if (room <= stopDist + car.v * DT + EPS) {
        limited = true;
        if (car.v > lead.v) decel = Math.max(decel, Math.min(needDecel(car.v, lead.v, room), CAR.DEC));
      }
      if (Math.max(0, room) < maxAhead) [maxAhead, vAtMax] = [Math.max(0, room), lead.v];
    }

    car.v = limited ? Math.max(0, car.v - decel * DT) : Math.min(CAR.V, car.v + CAR.ACC * DT);
    let step = car.v * DT;
    if (step > maxAhead) {
      step = maxAhead;
      car.v = Math.min(car.v, vAtMax);
    }
    car.front += sign * step;
    // Спряла заради ограничение (на линията или зад друга) също е 'brake'.
    car.state = decel > 0 || (limited && car.v === 0) ? 'brake' : 'drive';
  }

  // Най-близкото превозно средство отпред в същата лента. Автобусът е в лента U.
  private leader(car: Car, ctx: SimContext): Leader | undefined {
    const sign = SIGN[car.lane];
    let best: Leader | undefined;
    const consider = (front: number, len: number, v: number) => {
      if ((front - car.front) * sign <= 0) return;
      const rear = front - sign * len;
      if (!best || (rear - best.rear) * sign < 0) best = { rear, v };
    };
    for (const other of this.list) {
      if (other !== car && other.lane === car.lane) consider(other.front, CAR.LEN, other.v);
    }
    if (car.lane === 'U') {
      const bus = ctx.get<Bus>('bus');
      if (bus) consider(bus.frontS, BUS.LEN, bus.speed);
    }
    return best;
  }
}

// R10: нужно забавяне = v² / (2·d), тук спрямо скоростта на това отпред.
function needDecel(v: number, vLead: number, d: number): number {
  const dv2 = v * v - vLead * vLead;
  if (dv2 <= 0) return 0;
  return d <= EPS ? Infinity : dv2 / (2 * d);
}

// Видима, ако някоя част от колата (от предницата до задницата) е в 1280×720.
function onScreen(front: number, rear: number, q: number): boolean {
  const a = toScreen({ s: front, q });
  const b = toScreen({ s: rear, q });
  return Math.max(a.x, b.x) >= 0 && Math.min(a.x, b.x) <= 1280 && Math.max(a.y, b.y) >= 0 && Math.min(a.y, b.y) <= 720;
}
