import { describe, expect, it } from 'vitest';
import { DT, P1 } from '../sim/config';
import type { Hold } from '../sim/types';
import { placeOnBg } from './bgTransform';
import { meetBubblePos } from './meetBubble';
import { find, runLikeScene } from './testUtil';

describe('балончето "Hi"', () => {
  it.each<[string, Hold[]]>([
    ['нормално пускане', []],
    ['дърво 1 сек. от 5 (★1)', [{ id: 'tree', start: 5, dur: 1 }]],
    ['куче 2 сек. от 10 (★2)', [{ id: 'dog', start: 10, dur: 2 }]],
  ])('без MEET никога не се показва: %s', (_, holds) => {
    for (const { events, bubble } of runLikeScene(holds)) {
      expect(events.some((e) => e.type === 'MEET')).toBe(false);
      expect(bubble).toBe('off');
    }
  });

  // Раздел 7.1: автобус 2 сек. от 6.0 → MEET.
  it('показва се от MEET, докато p1 или p2 говори (P1.TALK), после изчезва до края', () => {
    let meetTick = -1;
    const shown: number[] = [];
    for (const { tick, state, events, ctx, bubble } of runLikeScene([{ id: 'bus', start: 6, dur: 2 }])) {
      if (events.some((e) => e.type === 'MEET')) meetTick = tick;
      if (bubble === 'off') continue;
      shown.push(tick);
      expect(meetTick).toBeGreaterThanOrEqual(0);
      if (bubble === 'on') {
        const talking = ['p1', 'p2'].some((id) => find(state, id as 'p1' | 'p2')!.anim === 'talk');
        expect(talking).toBe(true);
      }
      // Над средата между p1 и p2 върху фона.
      const pos = meetBubblePos(state, ctx)!;
      const a = placeOnBg(find(state, 'p1')!, state, ctx);
      const b = placeOnBg(find(state, 'p2')!, state, ctx);
      expect(pos.x).toBeCloseTo((a.x + b.x) / 2, 6);
      expect(pos.y).toBeLessThan(Math.min(a.y, b.y));
    }
    expect(meetTick).toBeGreaterThan(0);
    // Непрекъснато от тика на MEET, P1.TALK сек. разговор плюс тика, в който MEET е дошъл.
    expect(shown[0]).toBe(meetTick);
    expect(shown.length).toBe(shown[shown.length - 1] - shown[0] + 1);
    expect(shown.length * DT).toBeCloseTo(P1.TALK + DT, 6);
  });
});
