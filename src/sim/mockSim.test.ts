import { describe, expect, it } from 'vitest';
import { DT } from './config';
import { MockSim } from './mockSim';

function steps(sim: MockSim, n: number): void {
  for (let i = 0; i < n; i++) sim.step();
}

describe('MockSim', () => {
  it('след 1800 стъпки t е 30', () => {
    const sim = new MockSim();
    steps(sim, 1800);
    expect(sim.state().t).toBe(30);
  });

  it('drainEvents връща 5-те фалшиви събития и изчиства опашката', () => {
    const sim = new MockSim();
    steps(sim, 1800);
    expect(sim.drainEvents().map((e) => [e.type, e.t])).toEqual([
      ['TREE_IMPACT', 7.2],
      ['CUP_DROP', 9.4],
      ['LIGHT_RED', 12.5],
      ['LIGHT_GREEN', 20.5],
      ['MEET', 21.4],
    ]);
    expect(sim.drainEvents()).toEqual([]);
  });

  it('задържане 1.3 сек. дава Hold с dur 2', () => {
    const sim = new MockSim();
    steps(sim, 60);
    expect(sim.beginHold('p1')).toBe(true);
    steps(sim, Math.round(1.3 / DT));
    sim.endHold('p1');
    expect(sim.state().holds).toEqual([{ id: 'p1', start: 1, dur: 2 }]);
  });

  it('второ beginHold връща false', () => {
    const sim = new MockSim();
    expect(sim.beginHold('dog')).toBe(true);
    sim.endHold('dog');
    expect(sim.beginHold('tree')).toBe(false);
    expect(sim.state().canHold).toBe(false);
  });
});
