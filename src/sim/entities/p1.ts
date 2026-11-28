// Човек 1 (спецификация, раздел 4.2). Машина на състоянията, която чете само lt('p1').
import { CAR, GEO, GRANNY, P1 as CFG, TREE } from '../config';
import { dirFromMove, pointAt, toScreen, type Path, type RoadPoint } from '../geometry';
import type { Dir, EntityView } from '../types';
import type { Bus } from './bus';
import type { Cars } from './cars';
import type { Entity, SimContext } from './entity';
import type { Tree } from './tree';

// Състояния от таблицата в 4.2.
export type P1State =
  | 'sit' | 'stand' | 'walk' | 'wait_light' | 'boarding' | 'in_bus' | 'wait_stop'
  | InterruptState;

// Временни състояния, след които Човек 1 продължава оттам, където е бил.
export type InterruptState = 'startle' | 'dazed' | 'climb' | 'shake' | 'meet_talk';

// Име на анимацията от таблица 9.3.
const ANIM: Record<P1State, string> = {
  sit: 'sit', stand: 'stand', walk: 'walk', wait_light: 'wait',
  boarding: 'board', in_bus: 'board', wait_stop: 'sad',
  startle: 'startle', dazed: 'dazed', climb: 'climb', shake: 'shake', meet_talk: 'talk',
};

// lt е tick / 60 и разликите могат да излязат 0.49999999 вместо 0.5.
const EPS = 1e-9;

// R3: катастрофирала кола заема част от пешеходната пътека (s 651–679).
const CW_BLOCK: readonly [number, number] = [GEO.CW_S - 14, GEO.CW_S + 14];

export function crosswalkBlocked(ctx: SimContext): boolean {
  const cars = ctx.get<Cars>('cars');
  if (!cars) return false;
  return cars.list.some((c) => {
    if (c.state !== 'crashed') return false;
    // Тялото е от предницата назад по посоката на лентата.
    const rear = c.lane === 'D' ? c.front - CAR.LEN : c.front + CAR.LEN;
    return Math.max(c.front, rear) >= CW_BLOCK[0] && Math.min(c.front, rear) <= CW_BLOCK[1];
  });
}

export class P1 implements Entity {
  readonly id = 'p1' as const;

  private state: P1State = 'sit';
  // lt, в който е започнало текущото състояние.
  private stateStart = 0;
  private prevLt = 0;

  private path: Path = CFG.PATH1;
  private d = 0; // изминато разстояние по текущия път
  private pos: RoadPoint = { s: CFG.PATH1[0][0], q: CFG.PATH1[0][1] };
  private dir: Dir = 'dl';
  private underWindowFired = false;
  private blockedFired = false;
  private missedFired = false;

  // R5: дали вече е видял дървото паднало, дали го е ударило и дали го е прескочил.
  private treeSeenDown = false;
  private bonked = false;
  private climbed = false;

  // Прекъсване: до кой lt трае и в кое състояние се връща.
  private interruptUntil = 0;
  private resumeTo: P1State = 'walk';

  get current(): P1State {
    return this.state;
  }

  get position(): RoadPoint {
    return this.pos;
  }

  // R10: на Път 2 е кандидат за пречка. Дали е в лента по q, проверява Sim.
  obstaclePoint(): RoadPoint | null {
    return this.path === CFG.PATH2 && this.state !== 'in_bus' ? this.pos : null;
  }

  // R6: дали вече е пуснал P1_UNDER_WINDOW. Бабата чете това.
  get underWindow(): boolean {
    return this.underWindowFired;
  }

  // Временно минава в друго състояние за seconds сек. После се връща в
  // предишното (обикновено walk) от същото място по пътя.
  // Прилага се в началото на следващия update на p1, с неговото lt, така че
  // няма значение дали го вика обект преди или след p1 в UPDATE_ORDER.
  interrupt(state: InterruptState, seconds: number): void {
    this.pendingInterrupt = { state, seconds };
  }

  private pendingInterrupt: { state: InterruptState; seconds: number } | null = null;

  update(ctx: SimContext): void {
    // Проверява се преди return-а за замразяване, иначе замразен p1 би видял
    // удара по-късно, когато го пуснат.
    const treeImpact = this.treeFellThisTick(ctx);

    // Автобусът е след p1 в UPDATE_ORDER, така че p1 вижда тръгването тик по-късно.
    // Пропуснатият автобус е факт, затова се отчита и ако p1 е замразен.
    const st = this.state;
    if (ctx.get<Bus>('bus')?.current === 'leave' && st !== 'in_bus' && st !== 'boarding') this.missBus(ctx);

    // R1: замразеният не мърда и не пуска събития. lt му също стои.
    if (ctx.isFrozen(this.id)) return;

    const lt = ctx.lt(this.id);
    const dt = lt - this.prevLt;
    this.prevLt = lt;

    // R5: замразен p1 не се стряска (раздел 7.2).
    if (treeImpact) {
      const tree = ctx.get<Tree>('tree')!;
      if (tree.distToTrunk(this.pos) <= TREE.BONK_R + EPS) {
        this.bonked = true;
        ctx.emit('TREE_BONK_P1', this.id);
        this.interrupt('dazed', CFG.DAZED);
      } else if (this.state === 'walk') {
        ctx.emit('P1_STARTLE', this.id);
        this.interrupt('startle', CFG.STARTLE);
      }
    }

    if (this.pendingInterrupt) {
      const { state, seconds } = this.pendingInterrupt;
      this.pendingInterrupt = null;
      if (!isInterrupt(this.state)) this.resumeTo = this.state;
      this.enter(state, lt);
      this.interruptUntil = lt + seconds;
      return;
    }

    switch (this.state) {
      case 'sit':
        if (lt >= CFG.SIT - EPS) this.enter('stand', lt);
        break;
      case 'stand':
        if (lt - this.stateStart >= CFG.STAND - EPS) this.enter('walk', lt);
        break;
      case 'walk':
        this.walk(ctx, dt, lt);
        break;
      case 'wait_light':
        // R3: тръгва само при червено за колите и празна пътека. Започнал ли е, довършва.
        // Катастрофата е завинаги, така че блокиран p1 чака до края.
        if (crosswalkBlocked(ctx)) {
          if (!this.blockedFired) {
            this.blockedFired = true;
            ctx.emit('P1_BLOCKED_BY_CAR', this.id);
          }
        } else if (ctx.light === 'red') {
          this.path = CFG.PATH2;
          this.d = 0;
          this.enter('walk', lt);
        }
        break;
      case 'boarding':
        // Ако срещата го е прекъснала и автобусът междувременно е тръгнал.
        if (ctx.get<Bus>('bus')?.current !== 'docked') {
          this.enter('wait_stop', lt);
          this.missBus(ctx);
        } else if (lt - this.stateStart >= CFG.BOARD - EPS) {
          this.enter('in_bus', lt);
          ctx.emit('P1_BOARDED', this.id);
        }
        break;
      case 'in_bus':
      case 'wait_stop':
        break;
      default:
        // Прекъсване: стои на място, докато изтече.
        if (lt >= this.interruptUntil - EPS) this.enter(this.resumeTo, lt);
    }
  }

  view(): EntityView {
    const { x, y } = toScreen(this.pos);
    const visible = this.state !== 'in_bus';
    return { id: this.id, x, y, anim: ANIM[this.state], dir: this.dir, visible, frozen: false };
  }

  private walk(ctx: SimContext, dt: number, lt: number): void {
    this.d += CFG.V * dt;
    const p = pointAt(this.path, this.d);
    const next = { s: p.s, q: p.q };
    if (next.s !== this.pos.s || next.q !== this.pos.q) this.dir = dirFromMove(this.pos, next);
    this.pos = next;

    // R6: първото влизане в зоната под прозореца на Път 1.
    if (this.path === CFG.PATH1 && !this.underWindowFired && Math.abs(p.s - GEO.W_S) <= GRANNY.ZONE) {
      this.underWindowFired = true;
      ctx.emit('P1_UNDER_WINDOW', this.id);
    }

    // R5: стига лежащото дърво → прескача го. Само веднъж и не след удар.
    if (this.path === CFG.PATH1 && !this.bonked && !this.climbed) {
      const tree = ctx.get<Tree>('tree');
      if (tree?.isDown && tree.distToTrunk(this.pos) <= TREE.BONK_R + EPS) {
        this.climbed = true;
        ctx.emit('P1_CLIMB_TRUNK', this.id);
        this.interrupt('climb', CFG.CLIMB);
      }
    }

    if (!p.done) return;
    if (this.path === CFG.PATH1) {
      this.enter('wait_light', lt);
    } else if (ctx.get<Bus>('bus')?.current === 'docked') {
      // R4: качва се само ако автобусът е docked, когато стигне STOP.
      this.enter('boarding', lt);
    } else {
      this.enter('wait_stop', lt);
      this.missBus(ctx);
    }
  }

  // R4: P1_MISSED_BUS най-много веднъж — при тръгване на автобуса без p1 или при стигане на STOP.
  private missBus(ctx: SimContext): void {
    if (this.missedFired) return;
    this.missedFired = true;
    ctx.emit('P1_MISSED_BUS', this.id);
  }

  // Дървото е преди p1 в UPDATE_ORDER, така че в тика на TREE_IMPACT вече е down.
  // Първият тик, в който p1 го вижда down, е тикът на удара.
  private treeFellThisTick(ctx: SimContext): boolean {
    if (this.treeSeenDown || !ctx.get<Tree>('tree')?.isDown) return false;
    this.treeSeenDown = true;
    return true;
  }

  private enter(state: P1State, lt: number): void {
    this.state = state;
    this.stateStart = lt;
  }
}

function isInterrupt(s: P1State): s is InterruptState {
  return s === 'startle' || s === 'dazed' || s === 'climb' || s === 'shake' || s === 'meet_talk';
}
