// Договорът между симулацията и рендера (спецификация, раздел 9.1).
// Променя се само след разговор и с нова версия на файла.

// Активните елементи, които играчът може да задържи.
export type ActiveId = 'p1' | 'tree' | 'granny' | 'bus' | 'p2' | 'dog';

// Пасивните елементи: реагират, но не се задържат.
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

// Всеки елемент в сцената.
export type EntityId = ActiveId | PassiveId;

// Посока на гледане.
// 4 диагонални посоки в ¾. ul/ur = гръб към нас, dl/dr = лице към нас.
// Рисуваме само ul и dl. ur и dr са същите с flipX.
export type Dir = 'ul' | 'ur' | 'dl' | 'dr';

// Как изглежда един елемент в даден тик; рендерът рисува по него.
export interface EntityView {
  id: EntityId;
  x: number; // точка на земята, екранни px
  y: number;
  anim: string; // име от таблица 9.3
  dir: Dir;
  visible: boolean;
  frozen: boolean; // true → син оттенък, анимацията спира
  angle?: number; // само за tree (0→90) и ball
  holdProgress?: number; // 0..3, само докато се задържа
}

// Едно задържане: кой елемент, кога започва и колко секунди трае.
export interface Hold {
  id: ActiveId;
  start: number;
  dur: 1 | 2 | 3;
}

// Състоянието на цялата сцена в даден тик.
export interface SimState {
  t: number; // 0..30
  light: 'green' | 'red'; // за колите
  entities: EntityView[];
  holds: Hold[];
  stars: { hair: boolean; crash: boolean; meet: boolean };
  canHold: boolean; // false след едно задържане (MVP)
}

// Всички видове събития от таблица 9.4.
export type EventType =
  | 'HOLD_START'
  | 'HOLD_END'
  | 'TREE_CRACK'
  | 'TREE_IMPACT'
  | 'P1_STARTLE'
  | 'TREE_BONK_P1'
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

// Едно събитие: кога се е случило, какво и с кой елемент.
export interface SimEvent {
  t: number;
  type: EventType;
  id?: EntityId;
}

// Това, което симулацията дава на фронтенда.
export interface SimApi {
  step(): void; // един тик, dt = 1/60
  state(): SimState;
  drainEvents(): SimEvent[];
  beginHold(id: ActiveId): boolean; // false, ако не е позволено
  endHold(id: ActiveId): void; // dur = clamp(ceil(t − start), 1, 3); на 3.0 се вика само
}

// Пуска цялата симулация наведнъж. За тестове и повторения.
export type Simulate = (holds: Hold[], tEnd?: number) => SimEvent[];
