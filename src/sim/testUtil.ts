// Помощни функции за тестовете на пъзела (стъпки, звезди). Само за *.test.ts.
import type { EventType, SimEvent } from './types';

// start от a до b включително през step, закръглени до 0.1 (без 6.1000000001).
export function starts(a: number, b: number, step = 0.1): number[] {
  const out: number[] = [];
  const n = Math.round((b - a) / step);
  for (let i = 0; i <= n; i++) out.push(Math.round((a + i * step) * 10) / 10);
  return out;
}

export function has(events: SimEvent[], type: EventType): boolean {
  return events.some((e) => e.type === type);
}

// Звездите от събитията (раздел 7): ★1 COFFEE_ON_P1, ★2 CRASH, ★3 MEET.
export function starsOf(events: SimEvent[]): { hair: boolean; crash: boolean; meet: boolean } {
  return { hair: has(events, 'COFFEE_ON_P1'), crash: has(events, 'CRASH'), meet: has(events, 'MEET') };
}
