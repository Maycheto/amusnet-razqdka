// Помощни функции за тестовете в src/game.
import { DT } from '../sim/config';
import { Sim } from '../sim/sim';
import type { EntityId, EntityView, Hold, SimEvent, SimState } from '../sim/types';
import { p1BenchProgress, type PlaceCtx } from './bgTransform';
import { nextMeetBubble, type MeetBubble } from './meetBubble';

const TPS = Math.round(1 / DT);

export interface SceneFrame {
  tick: number;
  state: SimState;
  events: SimEvent[];
  ctx: PlaceCtx;
  bubble: MeetBubble;
}

export function find(state: SimState, id: EntityId): EntityView | undefined {
  return state.entities.find((e) => e.id === id);
}

// Пуска Sim тик по тик като StreetScene (кадър на всеки тик): пази t на CUP_DROP,
// латча p1PassedJ и състоянието на балончето "Hi". Задържанията са като в runSim.
export function* runLikeScene(holds: Hold[] = []): Generator<SceneFrame> {
  const sim = new Sim();
  const ctx: PlaceCtx = { p1PassedJ: false };
  let bubble: MeetBubble = 'off';
  for (let tick = 0; ; tick++) {
    const events = sim.drainEvents();
    const drop = events.find((e) => e.type === 'CUP_DROP');
    if (drop) ctx.cupDropT = drop.t;
    const state = sim.state();
    const p1 = find(state, 'p1');
    if (p1 && !ctx.p1PassedJ && p1BenchProgress(p1) >= 1) ctx.p1PassedJ = true;
    bubble = nextMeetBubble(bubble, events, state);
    yield { tick, state, events, ctx, bubble };

    if (tick >= 30 * TPS) return;
    for (const h of holds) {
      if (tick === Math.round((h.start + h.dur) * TPS)) sim.endHold(h.id);
      if (tick === Math.round(h.start * TPS) && !sim.beginHold(h.id)) throw new Error(`beginHold(${h.id}) отказан`);
    }
    sim.step();
  }
}
