// Балончето "Hi" само по време на срещата на Човек 1 и Човек 2. Без Phaser, за да върви тестът.
import type { SimEvent, SimState } from '../sim/types';
import { placeOnBg, type PlaceCtx, type Point } from './bgTransform';
import { KIND_META } from './render';

// waiting: MEET е дошъл, но p1/p2 минават в 'talk' от следващия тик (а замразен p1 — след задържането).
export type MeetBubble = 'off' | 'waiting' | 'on';

// Видимо от MEET, докато p1 или p2 е в 'talk' (P1.TALK игрово време). Щом и двамата продължат → off.
export function nextMeetBubble(cur: MeetBubble, events: SimEvent[], state: SimState): MeetBubble {
  const next = events.some((e) => e.type === 'MEET') ? 'waiting' : cur;
  const talking = state.entities.some((e) => (e.id === 'p1' || e.id === 'p2') && e.anim === 'talk');
  if (next === 'waiting' && talking) return 'on';
  if (next === 'on' && !talking) return 'off';
  return next;
}

// Над средата между p1 и p2 върху фона.
export function meetBubblePos(state: SimState, ctx: PlaceCtx): Point | null {
  const p1 = state.entities.find((e) => e.id === 'p1');
  const p2 = state.entities.find((e) => e.id === 'p2');
  if (!p1 || !p2) return null;
  const a = placeOnBg(p1, state, ctx);
  const b = placeOnBg(p2, state, ctx);
  const head = KIND_META.p1.frameHeight * KIND_META.p1.scale;
  return { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - head - 4 };
}
