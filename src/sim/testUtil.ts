// Помощни функции за тестовете на пъзела (стъпки, звезди). Само за *.test.ts.
import { simulate } from './sim';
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

// ── Sweep: всеки активен елемент × dur 1/2/3 × start 0.0–29.9 през 0.1 ──

export const SWEEP_IDS = ['p1', 'tree', 'granny', 'bus', 'p2', 'dog'] as const;
export const SWEEP_DURS = [1, 2, 3] as const;
export const SWEEP_STARTS = starts(0.0, 29.9);

// Резултат за една точка: кои звезди дава, или 'refused', ако beginHold е отказан (невидим елемент).
export type SweepCell = { hair: boolean; crash: boolean; meet: boolean } | 'refused';

// Слепва поредни start (през 0.1), за които pred е true, в диапазони "a–b" (или "a" за една точка).
export function mergeRanges(points: number[], pred: (i: number) => boolean): string[] {
  const out: string[] = [];
  let from: number | null = null;
  for (let i = 0; i <= points.length; i++) {
    const on = i < points.length && pred(i);
    if (on && from === null) from = points[i];
    if (!on && from !== null) {
      const to = points[i - 1];
      out.push(from === to ? `${from.toFixed(1)}` : `${from.toFixed(1)}–${to.toFixed(1)}`);
      from = null;
    }
  }
  return out;
}

// Обобщение по елемент и dur: слепените диапазони за всяка звезда и за отказ.
export interface SweepRow {
  id: (typeof SWEEP_IDS)[number];
  dur: (typeof SWEEP_DURS)[number];
  hair: string[];
  crash: string[];
  meet: string[];
  refused: string[];
}

export function summarize(
  id: SweepRow['id'],
  dur: SweepRow['dur'],
  cells: SweepCell[],
): SweepRow {
  const star = (k: 'hair' | 'crash' | 'meet') => (i: number) => cells[i] !== 'refused' && (cells[i] as { [x: string]: boolean })[k];
  return {
    id, dur,
    hair: mergeRanges(SWEEP_STARTS, star('hair')),
    crash: mergeRanges(SWEEP_STARTS, star('crash')),
    meet: mergeRanges(SWEEP_STARTS, star('meet')),
    refused: mergeRanges(SWEEP_STARTS, (i) => cells[i] === 'refused'),
  };
}

// Пуска всички start за даден елемент и dur. Отказан beginHold (невидим елемент) → 'refused'.
export function sweepCells(id: SweepRow['id'], dur: SweepRow['dur']): SweepCell[] {
  return SWEEP_STARTS.map((start) => {
    try {
      return starsOf(simulate([{ id, start, dur }]));
    } catch {
      return 'refused';
    }
  });
}
