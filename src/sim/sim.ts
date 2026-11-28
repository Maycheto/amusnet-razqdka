// Истинската симулация (раздели 2.2, 2.3, 5.3, 8.2). Засега без логика на обектите.
import { DT, GEO, MEET_R, P1 as P1_CFG, T_END } from './config';
import type { Entity, Lane, Obstacle, SimContext, SlotId } from './entities/entity';
import { Cars } from './entities/cars';
import { Bus } from './entities/bus';
import type { Cup } from './entities/cup';
import { Light } from './entities/light';
import { P1 } from './entities/p1';
import { P2 } from './entities/p2';
import { Tree } from './entities/tree';
import { Granny } from './entities/granny';
import { Dog } from './entities/dog';
import { Boy } from './entities/boy';
import type { ActiveId, EntityId, EntityView, EventType, Hold, SimApi, SimEvent, SimState } from './types';

// Раздел 5.3: редът на обновяване в един тик.
// ВНИМАНИЕ: смяната на реда променя резултатите (с по 1 кадър), а оттам и звездите.
// 'bus' обновява и светофара. 'cars' е един обект за всички коли. 'meet' е проверката за среща.
export const UPDATE_ORDER = [
  'tree', 'granny', 'cup', 'p1', 'boy', 'ball', 'bus', 'dog', 'p2', 'cars', 'meet',
] as const;

// Събитието, което дава всяка звезда (раздел 7).
const STAR_OF: Partial<Record<EventType, keyof SimState['stars']>> = {
  COFFEE_ON_P1: 'hair',
  CRASH: 'crash',
  MEET: 'meet',
};

const ACTIVE_IDS: readonly ActiveId[] = ['p1', 'tree', 'granny', 'bus', 'p2', 'dog'];

// Времето се пази в цели тикове, никога t += DT, защото натрупаната грешка
// чупи сравнения като t >= 6.4. t = tick * DT се смята като tick / TPS:
// същото е, но делението дава най-близкото число (384 / 60 === 6.4).
const TPS = Math.round(1 / DT);
const TICKS_END = Math.round(T_END * TPS);
const MAX_HOLD_TICKS = 3 * TPS;

export interface SimOptions {
  // false при първото пускане на играта (раздел 2.1).
  holdsEnabled?: boolean;
  // 1 в MVP, до 3 в бонуса (раздел 2.2).
  maxHolds?: number;
}

// Задържане в тикове. durTicks е undefined, докато бутонът е натиснат.
interface HoldTicks {
  id: ActiveId;
  startTick: number;
  durTicks?: number;
  ended: boolean;
}

export class Sim implements SimApi {
  private tick = 0;
  private readonly lightEntity = new Light();
  private readonly entities = new Map<SlotId, Entity>();
  // Локалното време на активните елементи (раздел 2.2), също в цели тикове.
  private readonly ltTick: Record<ActiveId, number> = {
    p1: 0, tree: 0, granny: 0, bus: 0, p2: 0, dog: 0,
  };
  private readonly holds: HoldTicks[] = [];
  private met = false;
  private readonly starGiven = new Set<keyof SimState['stars']>();
  private events: SimEvent[] = [];

  private readonly holdsEnabled: boolean;
  private readonly maxHolds: number;
  private readonly ctx: SimContext;

  constructor({ holdsEnabled = true, maxHolds = 1 }: SimOptions = {}) {
    this.holdsEnabled = holdsEnabled;
    this.maxHolds = maxHolds;
    for (const e of [new Tree(), new Granny(), new P1(), new Bus(), this.lightEntity, new Dog(), new P2(), new Cars(), new Boy()]) {
      this.entities.set(e.id, e);
    }

    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const sim = this;
    this.ctx = {
      get t() { return sim.t; },
      get tick() { return sim.tick; },
      get light() { return sim.lightEntity.color; },
      lt: (id) => this.lt(id),
      isFrozen: (id) => this.isFrozen(id),
      emit: (type, id) => this.emit(type, id),
      get: <T extends Entity>(id: SlotId) => this.entities.get(id) as T | undefined,
      spawn: (e) => { this.entities.set(e.id, e); },
      obstaclesInLane: (lane) => this.obstaclesInLane(lane),
    };
  }

  private get t(): number {
    return this.tick / TPS;
  }

  // Локалното време в секунди. За пасивните обекти е t. Публично за тестове.
  lt(id: EntityId): number {
    return isActive(id) ? this.ltTick[id] / TPS : this.t;
  }

  step(): void {
    if (this.tick >= TICKS_END) return;

    for (const slot of UPDATE_ORDER) {
      if (slot === 'meet') {
        this.checkMeet();
      } else if (slot === 'bus') {
        // "автобус (и светофар)": светофарът веднага след автобуса, за да види clearedAt в същия тик.
        this.entities.get('bus')?.update(this.ctx);
        this.lightEntity.update(this.ctx);
      } else {
        this.entities.get(slot)?.update(this.ctx);
      }
    }

    // R1: замразеният елемент не увеличава lt.
    for (const id of ACTIVE_IDS) {
      if (!this.isFrozen(id)) this.ltTick[id]++;
    }
    this.tick++;
    this.updateHold();
  }

  state(): SimState {
    return {
      t: this.t,
      light: this.lightEntity.color,
      entities: [...this.entities.values()].flatMap((e) => e.view()).map((v) => this.withHold(v)),
      holds: this.holds.map((h) => this.toHold(h)),
      stars: {
        hair: this.cup()?.hitP1 ?? false,
        crash: (this.entities.get('cars') as Cars | undefined)?.crashed ?? false,
        meet: this.met,
      },
      canHold: this.canHold(),
    };
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // Невидим елемент (автобусът преди ~5.2, p1 в автобуса, кучето в парка) не може да се задържи.
  beginHold(id: ActiveId): boolean {
    if (!this.canHold() || !this.isVisible(id)) return false;
    this.holds.push({ id, startTick: this.tick, ended: false });
    this.emit('HOLD_START', id);
    return true;
  }

  // Раздел 2.2: dur = min(3, ceil(натиснати секунди)), минимум 1.
  endHold(id: ActiveId): void {
    const h = this.current();
    if (!h || h.id !== id || h.durTicks !== undefined) return;
    const pressed = this.tick - h.startTick;
    h.durTicks = Math.min(3, Math.max(1, Math.ceil(pressed / TPS))) * TPS;
    this.updateHold();
  }

  // Задържане, започнато в тик S, не засяга update-а в S (S още се брои в lt).
  // Замразен е в тиковете S+1 … S+dur, т.е. същите dur тика, изместени с един.
  // Затова HOLD_END (в тик S+dur) идва преди последния замразен тик, а ново задържане
  // от същия тик замразява от S+dur+1 и двете не се застъпват.
  private isVisible(id: ActiveId): boolean {
    const v = this.entities.get(id)?.view();
    return [v ?? []].flat().some((e) => e.id === id && e.visible);
  }

  isFrozen(id: EntityId): boolean {
    return this.holds.some(
      (h) => h.id === id && this.tick > h.startTick && (h.durTicks === undefined || this.tick <= h.startTick + h.durTicks),
    );
  }

  // Текущото задържане: натиснато или пуснато, но още не изтекло.
  private current(): HoldTicks | undefined {
    const h = this.holds[this.holds.length - 1];
    return h && !h.ended ? h : undefined;
  }

  private canHold(): boolean {
    return this.holdsEnabled && this.holds.length < this.maxHolds && !this.current() && this.tick < TICKS_END;
  }

  // Пуска задържането на 3.0 сек. и отзамразява на start + dur.
  private updateHold(): void {
    const h = this.current();
    if (!h) return;
    if (h.durTicks === undefined && this.tick - h.startTick >= MAX_HOLD_TICKS) {
      h.durTicks = MAX_HOLD_TICKS;
    }
    if (h.durTicks !== undefined && this.tick >= h.startTick + h.durTicks) {
      h.ended = true;
      this.emit('HOLD_END', h.id);
    }
  }

  // Докато се задържа: frozen и holdProgress се слагат тук, не във всеки обект.
  private withHold(v: EntityView): EntityView {
    const h = this.current();
    const frozen = isActive(v.id) && this.isFrozen(v.id);
    if (!h || h.id !== v.id) return { ...v, frozen, holdProgress: undefined };
    return { ...v, frozen, holdProgress: Math.min(3, (this.tick - h.startTick) / TPS) };
  }

  // За текущото задържане без endHold dur е колкото би било, ако се пусне сега.
  private toHold(h: HoldTicks): Hold {
    const ticks = h.durTicks ?? Math.max(TPS, Math.ceil((this.tick - h.startTick) / TPS) * TPS);
    return { id: h.id, start: h.startTick / TPS, dur: Math.min(3, ticks / TPS) as Hold['dur'] };
  }

  // R12: p1 и p2 на по-малко от MEET_R по s и по q, p1 не е в автобуса → MEET (★).
  // И двамата спират за P1.TALK сек. и после продължават, откъдето са спрели.
  private checkMeet(): void {
    if (this.met) return;
    const p1 = this.entities.get('p1') as P1 | undefined;
    const p2 = this.entities.get('p2') as P2 | undefined;
    if (!p1 || !p2 || p1.current === 'in_bus') return;
    const a = p1.position;
    const b = p2.position;
    if (Math.abs(a.s - b.s) < MEET_R && Math.abs(a.q - b.q) < MEET_R) {
      this.met = true;
      this.emit('MEET');
      p1.interrupt('meet_talk', P1_CFG.TALK);
      p2.talk(P1_CFG.TALK);
    }
  }

  // R10: точките на пречките, чието q е в лентата (раздел 3.2). Всеки обект сам казва дали е пречка.
  private obstaclesInLane(lane: Lane): Obstacle[] {
    const [qMin, qMax] = lane === 'D' ? GEO.LANE_D : GEO.LANE_U;
    const out: Obstacle[] = [];
    for (const e of this.entities.values()) {
      const p = e.obstaclePoint?.();
      if (p && p.q >= qMin && p.q <= qMax) out.push({ id: e.id, s: p.s });
    }
    return out;
  }

  private cup(): Cup | undefined {
    return this.entities.get('cup') as Cup | undefined;
  }

  private emit(type: EventType, id?: EntityId): void {
    this.events.push(id === undefined ? { t: this.t, type } : { t: this.t, type, id });
    // STAR веднага след събитието, което дава звездата. Всяка най-много веднъж на пускане.
    const star = STAR_OF[type];
    if (star && !this.starGiven.has(star)) {
      this.starGiven.add(star);
      this.events.push({ t: this.t, type: 'STAR' });
    }
  }
}

// Пуска цялата симулация с даден списък задържания и връща Sim и всички събития.
// beginHold се вика в тика, в който t достига hold.start, а endHold точно
// hold.dur секунди по-късно, така че dur излиза същото.
export function runSim(holds: Hold[], tEnd = T_END): { sim: Sim; events: SimEvent[] } {
  const sim = new Sim({ maxHolds: holds.length || 1 });
  const plan = [...holds]
    .sort((a, b) => a.start - b.start)
    .map((h) => ({ id: h.id, begin: Math.round(h.start * TPS), end: Math.round((h.start + h.dur) * TPS) }));
  const endTick = Math.min(TICKS_END, Math.round(tEnd * TPS));
  const events: SimEvent[] = [];

  let next = 0;
  let pending: (typeof plan)[number] | undefined;
  for (let tick = 0; tick <= endTick; tick++) {
    // Първо пускаме, после натискаме: следващото задържане може да започне в тика, в който свършва предишното.
    if (pending && tick === pending.end) {
      sim.endHold(pending.id);
      pending = undefined;
    }
    if (next < plan.length && tick === plan[next].begin) {
      if (!sim.beginHold(plan[next].id)) {
        throw new Error(`simulate: beginHold('${plan[next].id}') на t=${tick / TPS} не е позволен`);
      }
      pending = plan[next++];
    }
    events.push(...sim.drainEvents());
    if (tick < endTick) sim.step();
  }
  return { sim, events };
}

// Раздел 9.1: за тестове и повторения (раздел 7.3).
export function simulate(holds: Hold[], tEnd = T_END): SimEvent[] {
  return runSim(holds, tEnd).events;
}

function isActive(id: EntityId): id is ActiveId {
  return (ACTIVE_IDS as readonly EntityId[]).includes(id);
}
