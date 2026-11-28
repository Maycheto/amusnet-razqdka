// Временна симулация за фронтенда, докато истинската не е готова.
// Елементите се движат по прави линии между опорни точки. Правилата от
// раздел 5 НЕ се спазват. Фалшивите събития са на фиксирани времена.
import { BOY, BUS, CAR, CARS, DOG, DT, GEO, P1, P2, T_END, TREE } from './config';
import type {
  ActiveId,
  Dir,
  EntityView,
  EventType,
  Hold,
  SimApi,
  SimEvent,
  SimState,
} from './types';

type Point = readonly [s: number, q: number];

const ACTIVE_IDS: ActiveId[] = ['p1', 'tree', 'granny', 'bus', 'p2', 'dog'];

// Точки, които ги няма в config.ts (раздел 3.3).
const BOY_START: Point = [175, 115];
const W: Point = [GEO.W_S, 115];

// Центровете на лентите по q (раздел 3.2).
const LANE_Q = { D: 185, U: 295 } as const;

const FAKE_EVENTS: { t: number; type: EventType; id?: SimEvent['id'] }[] = [
  { t: 7.2, type: 'TREE_IMPACT', id: 'tree' },
  { t: 9.4, type: 'CUP_DROP', id: 'cup' },
  { t: 12.5, type: 'LIGHT_RED', id: 'light' },
  { t: 20.5, type: 'LIGHT_GREEN', id: 'light' },
  { t: 21.4, type: 'MEET' },
];

// Срещу грешки от плаващата запетая, например 60 * DT = 1.0000000000000002.
const EPS = 1e-9;
const TICKS_END = Math.round(T_END / DT);

// Раздел 3.1: (s, q) → екранни (x, y).
function toScreen([s, q]: Point): { x: number; y: number } {
  return { x: (s + q) / Math.SQRT2, y: (s - q) / Math.SQRT2 };
}

// Точка по правата от a до b; k е от 0 до 1.
function lerp(a: Point, b: Point, k: number): Point {
  const c = Math.min(1, Math.max(0, k));
  return [a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c];
}

// Посока по движението: +s е надолу-вдясно, +q е нагоре-вдясно.
function dirOf(a: Point, b: Point): Dir {
  const ds = b[0] - a[0];
  const dq = b[1] - a[1];
  if (Math.abs(ds) >= Math.abs(dq)) return ds >= 0 ? 'dr' : 'ul';
  return dq >= 0 ? 'ur' : 'dl';
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export class MockSim implements SimApi {
  private tick = 0;
  private lt: Record<ActiveId, number> = {
    p1: 0, tree: 0, granny: 0, bus: 0, p2: 0, dog: 0,
  };
  private events: SimEvent[] = [];
  private nextFake = 0;
  private holds: Hold[] = [];
  private canHold = true;
  // Текущото задържане: кой, кога е започнало и (след endHold) колко трае.
  private active: { id: ActiveId; start: number; dur?: 1 | 2 | 3 } | null = null;

  private get t(): number {
    return this.tick * DT;
  }

  step(): void {
    if (this.tick >= TICKS_END) return;
    this.tick++;
    const t = this.t;

    for (const id of ACTIVE_IDS) {
      if (!this.isFrozen(id)) this.lt[id] += DT;
    }

    // На 3.0 сек. задържането се пуска само.
    if (this.active && this.active.dur === undefined && t - this.active.start >= 3 - EPS) {
      this.endHold(this.active.id);
    }
    // Замразяването свършва на start + dur.
    if (this.active?.dur !== undefined && t >= this.active.start + this.active.dur - EPS) {
      this.active = null;
    }

    while (this.nextFake < FAKE_EVENTS.length && FAKE_EVENTS[this.nextFake].t <= t + EPS) {
      this.events.push({ ...FAKE_EVENTS[this.nextFake] });
      this.nextFake++;
    }
  }

  state(): SimState {
    const t = this.t;
    return {
      t,
      light: t >= 12.5 - EPS && t < 20.5 - EPS ? 'red' : 'green',
      entities: [...ACTIVE_IDS.map((id) => this.activeView(id)), this.boyView(), ...this.carViews()],
      holds: this.holds.map((h) => ({ ...h })),
      stars: { hair: false, crash: false, meet: false },
      canHold: this.canHold,
    };
  }

  drainEvents(): SimEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  beginHold(id: ActiveId): boolean {
    if (!this.canHold || this.active) return false;
    this.canHold = false;
    this.active = { id, start: this.t };
    this.events.push({ t: this.t, type: 'HOLD_START', id });
    return true;
  }

  endHold(id: ActiveId): void {
    const a = this.active;
    if (!a || a.id !== id || a.dur !== undefined) return;
    const dur = Math.min(3, Math.max(1, Math.ceil(this.t - a.start - EPS))) as 1 | 2 | 3;
    a.dur = dur;
    this.holds.push({ id, start: a.start, dur });
    this.events.push({ t: this.t, type: 'HOLD_END', id });
  }

  private isFrozen(id: ActiveId): boolean {
    return this.active?.id === id;
  }

  private activeView(id: ActiveId): EntityView {
    const lt = this.lt[id];
    const frozen = this.isFrozen(id);
    const base = { id, visible: true, frozen, holdProgress: frozen ? this.t - this.active!.start : undefined };

    switch (id) {
      case 'p1': {
        const a = P1.PATH1[0]; // BENCH
        const b = P1.PATH2[2]; // STOP
        const k = lt / 20;
        return { ...base, ...toScreen(lerp(a, b, k)), anim: k < 1 ? 'walk' : 'stand', dir: dirOf(a, b) };
      }
      case 'tree': {
        const fallen = lt >= TREE.CRACK;
        const angle = Math.min(90, (Math.max(0, lt - TREE.CRACK) / TREE.FALL) * 90);
        const anim = !fallen ? 'idle' : angle < 90 ? 'fall' : 'down';
        return { ...base, ...toScreen(TREE.TRUNK[0]), anim, dir: 'dr', angle };
      }
      case 'granny':
        return { ...base, ...toScreen(W), anim: lt >= 8.8 && lt < 9.4 ? 'lean' : 'idle', dir: 'dl' };
      case 'bus': {
        const a: Point = [2035, LANE_Q.U];
        const dock: Point = [GEO.BUS_DOCK_FRONT, LANE_Q.U];
        const gone: Point = [-BUS.LEN, LANE_Q.U];
        const toDock = (a[0] - dock[0]) / BUS.V;
        let p: Point;
        let anim: string;
        if (lt < toDock) {
          p = lerp(a, dock, lt / toDock);
          anim = 'drive';
        } else if (lt < BUS.DEPART_LT) {
          p = dock;
          anim = 'docked';
        } else {
          p = lerp(dock, gone, (lt - BUS.DEPART_LT) / ((dock[0] - gone[0]) / BUS.V));
          anim = 'drive';
        }
        return { ...base, ...toScreen(p), anim, dir: 'ul' };
      }
      case 'p2': {
        const a: Point = [P2.START_S, P2.Q];
        const b: Point = [GEO.P2_TOP_S, P2.Q];
        const dur = dist(a, b) / P2.V;
        return { ...base, ...toScreen(lerp(a, b, lt / dur)), anim: lt < dur ? 'walk' : 'phone', dir: dirOf(a, b) };
      }
      case 'dog': {
        const a = DOG.PATH[0]; // DOG_START
        const b = DOG.PATH[DOG.PATH.length - 1]; // PARK_ENTRY
        const run = Math.max(0, lt - DOG.RUN_LT);
        const k = run / (dist(a, b) / DOG.V);
        return {
          ...base,
          ...toScreen(lerp(a, b, k)),
          anim: lt < DOG.RUN_LT ? 'sit' : 'run',
          dir: dirOf(a, b),
          visible: k < 1,
        };
      }
    }
  }

  private boyView(): EntityView {
    const b: Point = P1.PATH1[1]; // J
    const dur = dist(BOY_START, b) / BOY.V;
    const k = this.t / dur;
    return {
      id: 'boy',
      ...toScreen(lerp(BOY_START, b, k)),
      anim: 'walk',
      dir: dirOf(BOY_START, b),
      visible: k < 1,
      frozen: false,
    };
  }

  private carViews(): EntityView[] {
    const t = this.t;
    return CARS.map((c) => {
      const sign = c.lane === 'D' ? 1 : -1;
      const s = c.s + sign * CAR.V * (t - c.t);
      return {
        id: c.id,
        ...toScreen([s, LANE_Q[c.lane]]),
        anim: 'drive',
        dir: c.lane === 'D' ? 'dr' : 'ul',
        visible: s > -CAR.LEN && s < 1500,
        frozen: false,
      };
    });
  }
}
