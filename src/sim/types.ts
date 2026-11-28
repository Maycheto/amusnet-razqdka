// ============================================================
// src/sim/types.ts  –  Simulation contract (Spec Section 9.1)
// ============================================================

export type ActiveId = 'p1' | 'tree' | 'granny' | 'bus' | 'p2' | 'dog';

export type PassiveId =
  | 'boy'
  | 'ball'
  | 'cup'
  | 'puddle'
  | 'light'
  | 'D0'
  | 'D1'
  | 'D2'
  | 'D3'
  | 'D4'
  | 'U1';

export type EntityId = ActiveId | PassiveId;

/**
 * 4 isometric diagonal directions:
 * ul / ur = facing away from viewer
 * dl / dr = facing toward viewer
 */
export type Dir = 'ul' | 'ur' | 'dl' | 'dr';

export interface EntityView {
  id: EntityId;
  x: number;
  y: number; // Ground point in screen pixels
  anim: string; // Animation name per Spec Table 9.3
  dir: Dir;
  visible: boolean;
  frozen: boolean; // true -> blue tint, animation paused
  angle?: number; // tree rotation (0->90 deg) or ball rotation
  holdProgress?: number; // 0..3 while held
}

export interface Hold {
  id: ActiveId;
  start: number;
  dur: 1 | 2 | 3;
}

export type EventType =
  | 'HOLD_START'
  | 'HOLD_END'
  | 'TREE_CRACK'
  | 'TREE_IMPACT'
  | 'TREE_BONK_P1'
  | 'P1_STARTLE'
  | 'P1_CLIMB_TRUNK'
  | 'P1_UNDER_WINDOW'
  | 'CUP_DROP'
  | 'COFFEE_ON_P1'
  | 'COFFEE_ON_BOY'
  | 'PUDDLE'
  | 'BOY_SLIPS'
  | 'BOY_STEPS_AROUND'
  | 'BALL_ROLLS'
  | 'BALL_BOUNCES_OFF'
  | 'BUS_CLEARED_CROSSWALK'
  | 'LIGHT_RED'
  | 'LIGHT_GREEN'
  | 'BUS_DOCKED'
  | 'BUS_DEPARTS'
  | 'P1_BOARDED'
  | 'P1_MISSED_BUS'
  | 'P1_BLOCKED_BY_CAR'
  | 'DOG_RUNS'
  | 'DOG_WAITS_BARKS'
  | 'CAR_HONKS'
  | 'EMERGENCY_BRAKE'
  | 'CRASH'
  | 'MEET'
  | 'STAR';

export interface SimEvent {
  t: number;
  type: EventType;
  id?: EntityId;
}

export interface SimState {
  t: number; // 0..30 seconds
  light: 'green' | 'red'; // Traffic light state for vehicles
  entities: EntityView[];
  holds: Hold[];
  stars: {
    hair: boolean; // Morning Hairdo: grandma's coffee onto p1
    crash: boolean; // Traffic Jam: cause a car crash
    meet: boolean; // Chance Encounter: p1 and p2 meet
  };
  canHold: boolean; // false after hold action in MVP
}

export interface SimApi {
  step(): void; // One tick, dt = 1/60
  state(): SimState;
  drainEvents(): SimEvent[];
  beginHold(id: ActiveId): boolean; // false if not allowed
  endHold(id: ActiveId): void; // dur = clamp(ceil(t - start), 1, 3)
}
