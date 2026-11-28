// Истинската симулация (раздели 2.3, 5.3, 8.2). Засега без задържане и без логика на обектите.
import { CARS, DT, T_END } from './config';
import type { Entity, SimContext } from './entities/entity';
import { createStubs } from './entities/stubs';
import type { ActiveId, EntityId, EventType, SimApi, SimEvent, SimState } from './types';

// Раздел 5.3: редът на обновяване в един тик.
// ВНИМАНИЕ: смяната на реда променя резултатите (с по 1 кадър), а оттам и звездите.
// 'bus' обновява и светофара. 'cars' са всички коли по реда в CARS. 'meet' е проверката за среща.
export const UPDATE_ORDER = [
  'tree', 'granny', 'cup', 'p1', 'boy', 'ball', 'bus', 'dog', 'p2', 'cars', 'meet',
] as const;

const ACTIVE_IDS: readonly ActiveId[] = ['p1', 'tree', 'granny', 'bus', 'p2', 'dog'];

// Времето се пази в цели тикове. t = tick * DT, никога t += DT,
// защото натрупаната грешка чупи сравнения като t >= 6.4.
const TICKS_END = Math.round(T_END / DT);

export class Sim implements SimApi {
  private tick = 0;
  private light: 'green' | 'red' = 'green';
  private readonly entities = new Map<EntityId, Entity>();
  // Локалното време на активните елементи, също в цели тикове.
  private readonly ltTicks: Record<ActiveId, number> = {
    p1: 0, tree: 0, granny: 0, bus: 0, p2: 0, dog: 0,
  };
  private events: SimEvent[] = [];

  private readonly ctx: SimContext;

  constructor() {
    for (const e of createStubs()) this.entities.set(e.id, e);

    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const sim = this;
    this.ctx = {
      get t() { return sim.t; },
      get tick() { return sim.tick; },
      get light() { return sim.light; },
      lt: (id) => (isActive(id) ? this.ltTicks[id] * DT : this.t),
      isFrozen: () => false,
      emit: (type, id) => this.emit(type, id),
      get: <T extends Entity>(id: EntityId) => this.entities.get(id) as T | undefined,
    };
  }

  private get t(): number {
    return this.tick * DT;
  }

  step(): void {
    if (this.tick >= TICKS_END) return;

    for (const slot of UPDATE_ORDER) {
      if (slot === 'cars') {
        for (const c of CARS) this.entities.get(c.id)?.update(this.ctx);
      } else if (slot === 'meet') {
        // Проверката за среща (R12) идва по-късно.
      } else {
        this.entities.get(slot)?.update(this.ctx);
      }
    }

    this.tick++;
    for (const id of ACTIVE_IDS) {
      if (!this.ctx.isFrozen(id)) this.ltTicks[id]++;
    }
  }

  state(): SimState {
    return {
      t: this.t,
      light: this.light,
      entities: [...this.entities.values()].flatMap((e) => e.view()),
      holds: [],
      stars: { hair: false, crash: false, meet: false },
      canHold: false,
    };
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // Задържането идва в следващ бранч.
  beginHold(): boolean {
    return false;
  }

  endHold(): void {}

  private emit(type: EventType, id?: EntityId): void {
    this.events.push(id === undefined ? { t: this.t, type } : { t: this.t, type, id });
  }
}

function isActive(id: EntityId): id is ActiveId {
  return (ACTIVE_IDS as readonly EntityId[]).includes(id);
}
