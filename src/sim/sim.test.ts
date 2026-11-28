import { describe, expect, it } from 'vitest';
import { MockSim } from './mockSim';
import { Sim } from './sim';

describe('Sim', () => {
  it('след 1800 step() t е точно 30', () => {
    const sim = new Sim();
    for (let i = 0; i < 1800; i++) sim.step();
    expect(sim.state().t === 30).toBe(true);
  });

  it('step() след T_END не прави нищо', () => {
    const sim = new Sim();
    for (let i = 0; i < 1900; i++) sim.step();
    expect(sim.state().t === 30).toBe(true);
  });

  it('state().entities съдържа p1, tree, granny, bus, p2, dog и boy', () => {
    const ids = new Sim().state().entities.map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(['p1', 'tree', 'granny', 'bus', 'p2', 'dog', 'boy']));
  });

  it('активните елементи в state() са същите като в MockSim', () => {
    const active = new Set<string>(['p1', 'tree', 'granny', 'bus', 'p2', 'dog']);
    const ids = (s: { state(): { entities: { id: string }[] } }) =>
      s.state().entities.map((e) => e.id).filter((id) => active.has(id)).sort();
    expect(ids(new Sim())).toEqual(ids(new MockSim()));
    expect(ids(new Sim())).toEqual([...active].sort());
  });

  it('drainEvents() на празна опашка връща []', () => {
    expect(new Sim().drainEvents()).toEqual([]);
  });
});
