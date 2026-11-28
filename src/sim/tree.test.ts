import { describe, expect, it } from 'vitest';
import { TREE } from './config';
import { Tree } from './entities/tree';
import { runSim, simulate } from './sim';
import type { EventType, Hold, SimEvent } from './types';

function times(events: SimEvent[], type: EventType): number[] {
  return events.filter((e) => e.type === type).map((e) => e.t);
}

function treeAngle(holds: Hold[], tEnd: number): number {
  return runSim(holds, tEnd).sim.state().entities.find((e) => e.id === 'tree')!.angle!;
}

describe('дърво (раздел 4.3)', () => {
  it('без задържания TREE_CRACK на 6.4 и TREE_IMPACT на 7.2', () => {
    const events = simulate([]);
    expect(times(events, 'TREE_CRACK')).toEqual([6.4]);
    expect(times(events, 'TREE_IMPACT')).toEqual([7.2]);
  });

  it('задържане 1 сек. от 3 → TREE_IMPACT на 8.2', () => {
    const t = times(simulate([{ id: 'tree', start: 3, dur: 1 }]), 'TREE_IMPACT');
    expect(t).toHaveLength(1);
    expect(t[0]).toBeCloseTo(8.2, 9);
  });

  it('задържане 1 сек. от 6.8 спира ъгъла по време на падането → TREE_IMPACT на 8.2', () => {
    const hold: Hold = { id: 'tree', start: 6.8, dur: 1 };
    const mid = treeAngle([hold], 7.3);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(90);
    // Замразено: ъгълът е същият в началото и в края на задържането.
    // Тикът 6.8 още се обновява, затова началото е 6.8 + 1 тик.
    expect(treeAngle([hold], 6.8 + 1 / 60)).toBe(mid);
    expect(treeAngle([hold], 7.75)).toBe(mid);
    const t = times(simulate([hold]), 'TREE_IMPACT');
    expect(t).toHaveLength(1);
    expect(t[0]).toBeCloseTo(8.2, 9);
  });

  it('след падането anim е down и angle 90', () => {
    const v = runSim([], 8).sim.state().entities.find((e) => e.id === 'tree')!;
    expect(v.anim).toBe('down');
    expect(v.angle).toBe(90);
  });

  it('distToTrunk: 0 върху ствола, перпендикулярно и до краищата', () => {
    const tree = new Tree();
    const [[bs, bq], [ts, tq]] = TREE.TRUNK;
    expect(tree.distToTrunk({ s: bs, q: bq })).toBe(0);
    expect(tree.distToTrunk({ s: (bs + ts) / 2, q: (bq + tq) / 2 })).toBeCloseTo(0, 9);
    expect(tree.distToTrunk({ s: bs - 30, q: bq - 40 })).toBeCloseTo(50, 9); // отвъд основата
    expect(tree.distToTrunk({ s: ts, q: tq + 25 })).toBeCloseTo(25, 9); // под върха
    // Ствол (50, 80): единичната нормала е (80, −50)/√8900.
    const n = 10 / Math.hypot(80, 50);
    expect(tree.distToTrunk({ s: 925 + 80 * n, q: 100 - 50 * n })).toBeCloseTo(10, 9);
  });
});
