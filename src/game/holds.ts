// Задържанията в едно пускане (раздел 2.2, бонус от 10.1): до MAX_HOLDS последователни, не едновременни.
// Без Phaser, за да върви тестът.
import type { ActiveId, Hold, SimState } from '../sim/types';

export const MAX_HOLDS = 3;

const EPS = 1e-9;

// Колко задържания остават. В първото пускане (само за гледане) няма нито едно.
export function holdsLeft(used: number, max: number, enabled: boolean): number {
  return enabled ? Math.max(0, max - used) : 0;
}

// Последното задържане още трае: натиснато или замразено до закръглената секунда.
export function holdRunning(state: Pick<SimState, 't' | 'holds'>): boolean {
  const last = state.holds[state.holds.length - 1];
  return last !== undefined && state.t < last.start + last.dur - EPS;
}

// Може ли сега да започне ново задържане (клик и hover): има оставащи и предишното е свършило.
export function canStartHold(state: Pick<SimState, 't' | 'holds' | 'canHold'>, max: number, enabled: boolean): boolean {
  return state.canHold && holdsLeft(state.holds.length, max, enabled) > 0 && !holdRunning(state);
}

export function holdCounterText(used: number, max: number, enabled: boolean): string {
  return enabled ? `Holds: ${used}/${max}` : 'Holds: watch only';
}

// Цвят и етикет на героя за лентата на времето и екрана "Край".
export const HOLD_STYLE: Record<ActiveId, { label: string; color: number }> = {
  p1: { label: 'Person 1', color: 0x3b82f6 },
  tree: { label: 'Tree', color: 0x22c55e },
  granny: { label: 'Grandma', color: 0xa78bfa },
  bus: { label: 'Bus', color: 0xeab308 },
  p2: { label: 'Person 2', color: 0xec4899 },
  dog: { label: 'Dog', color: 0xf59e0b },
};

// Редовете за екрана "Край": герой, начало, секунди.
export function holdListLines(holds: readonly Hold[]): string[] {
  if (holds.length === 0) return ['No holds this run'];
  return holds.map((h, i) => `${i + 1}. ${HOLD_STYLE[h.id].label}: from ${h.start.toFixed(1)} s, ${h.dur} s`);
}
