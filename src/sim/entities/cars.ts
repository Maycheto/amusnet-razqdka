// Колите D0–D4 и U1 (спецификация, раздели 3.2, 5.1 и R10). Пасивни: ползват глобалното t.
// Един обект за всички, защото колите се гледат една друга и обновяването им е по реда в CARS.
import { BUS, CAR, CARS, DT, GEO } from '../config';
import { toScreen } from '../geometry';
import type { EntityView } from '../types';
import type { Bus } from './bus';
import type { Entity, Lane, SimContext } from './entity';

export type { Lane };

export type CarState = 'drive' | 'brake' | 'crashed';
export type CarId = (typeof CARS)[number]['id'];

export interface Car {
  readonly id: CarId;
  readonly lane: Lane;
  front: number; // s на предницата
  v: number;
  state: CarState;
  emergency: boolean; // аварийно спира в момента (EMERGENCY_BRAKE се пуска при влизане)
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

// R10: колата спира на 6 px преди пречката.
const OBSTACLE_GAP = 6;

// Ограничение отпред: d е разстоянието за предницата, v скоростта там.
// active → не ускорява и забавя с нужното; hard → никога не минава d.
interface Limit {
  d: number;
  v: number;
  active: boolean;
  hard: boolean;
}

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
    emergency: false,
  }));

  // R11: имало ли е катастрофа (★ crash).
  crashed = false;

  // R10: CAR_HONKS веднъж за всяка двойка кола и пречка.
  private readonly honked = new Set<string>();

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
    const limits: Limit[] = [];

    // Червено и до STOP_ZONE преди стоп линията → спира точно на линията.
    const toLine = ahead(STOPLINE[car.lane]);
    if (ctx.light === 'red' && toLine >= -EPS && toLine <= CAR.STOP_ZONE + EPS) {
      limits.push({ d: toLine, v: 0, active: true, hard: false });
    }

    // Кола или автобус отпред → поне FOLLOW_GAP до задницата му.
    // Спира в последния момент; позицията винаги се отрязва, за да не мине под FOLLOW_GAP.
    const lead = this.leader(car, ctx);
    if (lead) {
      const room = ahead(lead.rear) - CAR.FOLLOW_GAP;
      const stopDist = Math.max(0, car.v * car.v - lead.v * lead.v) / (2 * CAR.DEC);
      limits.push({ d: room, v: lead.v, active: room <= stopDist + car.v * DT + EPS, hard: true });
    }

    // Пречка (човек, куче, топка) до SEE напред → CAR_HONKS и колата спира да ускорява.
    // Спира OBSTACLE_GAP преди нея чак когато е до REACT напред (по-късна реакция, виж config.ts).
    // Раздел 4.7: колите никога не удрят човек или куче, затова позицията винаги се отрязва.
    let coast = false;
    for (const o of ctx.obstaclesInLane(car.lane)) {
      const a = ahead(o.s);
      if (a < -EPS || a > CAR.SEE + EPS) continue;
      const key = `${car.id}:${o.id}`;
      if (!this.honked.has(key)) {
        this.honked.add(key);
        ctx.emit('CAR_HONKS', car.id);
      }
      const react = a <= CAR.REACT + EPS;
      if (!react) coast = true;
      limits.push({ d: a - OBSTACLE_GAP, v: 0, active: react, hard: true });
    }

    // R10: нужно забавяне = v² / (2·d). Над DEC и над CRASH_V → аварийно до EDEC.
    const active = limits.filter((l) => l.active);
    const need = Math.max(0, ...active.map((l) => needDecel(car.v, l.v, l.d)));
    const emergency = need > CAR.DEC + EPS && car.v > CAR.CRASH_V;
    if (emergency && !car.emergency) {
      ctx.emit('EMERGENCY_BRAKE', car.id);
      if (this.checkCrash(car, ctx)) return;
    }
    car.emergency = emergency;
    const decel = Math.min(need, emergency ? CAR.EDEC : CAR.DEC);

    if (active.length > 0) car.v = Math.max(0, car.v - decel * DT);
    else if (!coast) car.v = Math.min(CAR.V, car.v + CAR.ACC * DT);

    // Докъде може да стигне предницата в този тик. Стоп линията се спазва само ако колата може да спре.
    let step = car.v * DT;
    for (const l of limits) {
      const ok = l.hard || needDecel(car.v, 0, l.d) <= (emergency ? CAR.EDEC : CAR.DEC) + EPS;
      const room = Math.max(0, l.d);
      if (ok && step > room) {
        step = room;
        car.v = Math.min(car.v, l.v);
      }
    }
    car.front += sign * step;
    // Спряла заради ограничение (на линията, зад друга, пред пречка) също е 'brake'.
    car.state = decel > 0 || (active.length > 0 && car.v === 0) ? 'brake' : 'drive';
  }

  // R11: в тика, в който car започва аварийно спиране, колата зад нея е по-близо от
  // CRASH_GAP (предница → задница) и кара над CRASH_V → CRASH. Двете спират завинаги.
  private checkCrash(car: Car, ctx: SimContext): boolean {
    const sign = SIGN[car.lane];
    const rear = car.front - sign * CAR.LEN;
    let back: Car | undefined;
    for (const o of this.list) {
      if (o === car || o.lane !== car.lane || o.state === 'crashed') continue;
      if ((car.front - o.front) * sign <= 0) continue; // не е зад нея
      if (!back || (o.front - back.front) * sign > 0) back = o;
    }
    if (!back || (rear - back.front) * sign >= CAR.CRASH_GAP || back.v <= CAR.CRASH_V) return false;
    for (const c of [car, back]) {
      c.state = 'crashed';
      c.v = 0;
      c.emergency = false;
    }
    this.crashed = true;
    ctx.emit('CRASH', car.id);
    return true;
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

// R9: тялото на кола в лентата (от предницата LEN назад) в момента покрива s ± r.
// Ползват го кучето и топката, преди да влязат в лента.
export function carCovers(ctx: SimContext, lane: Lane, s: number, r: number): boolean {
  const sign = SIGN[lane];
  return (ctx.get<Cars>('cars')?.list ?? []).some((c) => {
    if (c.lane !== lane) return false;
    const rear = c.front - sign * CAR.LEN;
    return Math.max(c.front, rear) >= s - r && Math.min(c.front, rear) <= s + r;
  });
}

// Видима, ако някоя част от колата (от предницата до задницата) е в 1280×720.
function onScreen(front: number, rear: number, q: number): boolean {
  const a = toScreen({ s: front, q });
  const b = toScreen({ s: rear, q });
  return Math.max(a.x, b.x) >= 0 && Math.min(a.x, b.x) <= 1280 && Math.max(a.y, b.y) >= 0 && Math.min(a.y, b.y) <= 720;
}
