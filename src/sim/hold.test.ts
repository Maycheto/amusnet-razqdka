import { describe, expect, it } from 'vitest';
import { Sim } from './sim';

const TPS = 60;

// Стъпва, докато t стане точно sec.
function runTo(sim: Sim, sec: number): void {
  const target = Math.round(sec * TPS);
  while (Math.round(sim.state().t * TPS) < target) sim.step();
}

function frozen(sim: Sim, id: string): boolean {
  return sim.state().entities.find((e) => e.id === id)!.frozen;
}

describe('задържане', () => {
  // Замразен е от тика след натискането (2.0 + 1 тик) до 4.0 + 1 тик включително: пак 2 сек.
  it('натиснато на 2.0, пуснато на 3.3 → dur 2, замразен до 4.0 + 1 тик, HOLD_END на 4.0', () => {
    const sim = new Sim();
    runTo(sim, 2.0);
    expect(sim.beginHold('p1')).toBe(true);
    runTo(sim, 3.3);
    sim.endHold('p1');
    expect(sim.state().holds).toEqual([{ id: 'p1', start: 2, dur: 2 }]);

    runTo(sim, 4.0);
    expect(frozen(sim, 'p1')).toBe(true);
    runTo(sim, 4.0 + 1 / TPS);
    expect(frozen(sim, 'p1')).toBe(false);

    expect(sim.drainEvents()).toEqual([
      { t: 2, type: 'HOLD_START', id: 'p1' },
      { t: 4, type: 'HOLD_END', id: 'p1' },
    ]);
  });

  it('пуснато точно след 1.0 сек. → dur 1', () => {
    const sim = new Sim();
    runTo(sim, 5.0);
    sim.beginHold('dog');
    runTo(sim, 6.0);
    sim.endHold('dog');
    expect(sim.state().holds[0].dur).toBe(1);
    // Последният замразен тик е 6.0 (задържането започва да важи от тика след 5.0).
    expect(frozen(sim, 'dog')).toBe(true);
    runTo(sim, 6.0 + 1 / TPS);
    expect(frozen(sim, 'dog')).toBe(false);
  });

  it('без endHold → автоматично dur 3', () => {
    const sim = new Sim();
    runTo(sim, 1.0);
    sim.beginHold('tree');
    runTo(sim, 10.0);
    expect(sim.state().holds).toEqual([{ id: 'tree', start: 1, dur: 3 }]);
    expect(sim.drainEvents().find((e) => e.type === 'HOLD_END')?.t).toBe(4);
  });

  it('lt на замразения изостава точно с dur, а lt на другите е t', () => {
    const sim = new Sim();
    runTo(sim, 2.0);
    sim.beginHold('p1');
    runTo(sim, 3.3);
    sim.endHold('p1');
    runTo(sim, 10.0);
    expect(sim.lt('p1')).toBe(8);
    for (const id of ['tree', 'granny', 'bus', 'p2', 'dog'] as const) {
      expect(sim.lt(id)).toBe(10);
    }
  });

  it('докато се задържа, view има frozen и holdProgress', () => {
    const sim = new Sim();
    runTo(sim, 2.0);
    sim.beginHold('granny');
    runTo(sim, 3.5);
    const v = sim.state().entities.find((e) => e.id === 'granny')!;
    expect(v.frozen).toBe(true);
    expect(v.holdProgress).toBe(1.5);
  });

  it('второ beginHold връща false при maxHolds 1', () => {
    const sim = new Sim();
    sim.beginHold('p1');
    sim.endHold('p1');
    runTo(sim, 5.0);
    expect(sim.state().canHold).toBe(false);
    expect(sim.beginHold('dog')).toBe(false);
  });

  it('holdsEnabled: false → beginHold връща false', () => {
    const sim = new Sim({ holdsEnabled: false });
    expect(sim.state().canHold).toBe(false);
    expect(sim.beginHold('p1')).toBe(false);
  });
});

describe('невидим елемент не може да се задържи', () => {
  it('автобус: на t 2 (извън екрана) → false, на t 6 → true', () => {
    const sim = new Sim();
    runTo(sim, 2);
    expect(sim.beginHold('bus')).toBe(false);
    expect(sim.state().holds).toEqual([]);
    expect(sim.drainEvents().some((e) => e.type === 'HOLD_START')).toBe(false);
    runTo(sim, 6);
    expect(sim.beginHold('bus')).toBe(true);
  });

  it('p1 в автобуса и кучето в парка → false', () => {
    const sim = new Sim({ maxHolds: 3 });
    runTo(sim, 25);
    expect(sim.beginHold('p1')).toBe(false);
    expect(sim.beginHold('dog')).toBe(false);
  });
});
