import type { RoadPoint } from '../geometry';
import type { EntityId, EntityView, EventType } from '../types';

// id на обект в Sim. 'cars' е един обект за всички коли, а техните id (D0…U1) са във view().
export type SlotId = EntityId | 'cars';

// Лентите на пътя (раздел 3.2): D към растящо s, U към намаляващо.
export type Lane = 'D' | 'U';

// Пречка на платното (R10): кой е и къде е по s.
export interface Obstacle {
  id: SlotId;
  s: number;
}

// Това, което Sim дава на обектите в един тик.
export interface SimContext {
  // Глобалното време в секунди: t = tick * DT.
  readonly t: number;
  // Номерът на текущия тик (цяло число).
  readonly tick: number;
  // Светофарът за колите.
  readonly light: 'green' | 'red';
  // Локалното време на обекта в секунди (раздел 2.2). За пасивните е t.
  lt(id: EntityId): number;
  // Дали обектът е замразен от задържане.
  isFrozen(id: EntityId): boolean;
  // Добавя събитие с текущото t в опашката.
  emit(type: EventType, id?: EntityId): void;
  // Друг обект в сцената, или undefined, ако го няма (например чашата преди да падне).
  get<T extends Entity>(id: SlotId): T | undefined;
  // Добавя нов обект в сцената (чашата, локвата). Обновява се от следващия му слот в UPDATE_ORDER.
  spawn(entity: Entity): void;
  // R10: всички пречки, чиято точка е в границите на лентата по q.
  obstaclesInLane(lane: Lane): Obstacle[];
}

// Един обект в симулацията. Не знае нищо за спрайтове.
export interface Entity {
  readonly id: SlotId;
  update(ctx: SimContext): void;
  view(): EntityView | EntityView[];
  // R10: точката, ако обектът е пречка на платното (p1 пресича, кучето тича, топката), иначе null.
  obstaclePoint?(): RoadPoint | null;
}
