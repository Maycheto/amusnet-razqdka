import { describe, expect, it } from 'vitest';
import { runSim, Sim } from './sim';
import type { SimEvent } from './types';

const stars = (events: SimEvent[]) => events.filter((e) => e.type === 'STAR');

describe('събитие STAR', () => {
  it('нормално пускане → няма STAR', () => {
    expect(stars(runSim([]).events)).toEqual([]);
  });

  it('куче 2 сек. от 10 → точно един STAR веднага след CRASH и stars.crash', () => {
    const { sim, events } = runSim([{ id: 'dog', start: 10, dur: 2 }]);
    expect(stars(events)).toHaveLength(1);
    const i = events.findIndex((e) => e.type === 'STAR');
    expect(events[i - 1].type).toBe('CRASH');
    expect(events[i].t).toBe(events[i - 1].t);
    expect(sim.state().stars.crash).toBe(true);
  });

  it('по един STAR за всяка звезда: дърво 1 сек. → hair', () => {
    const { events } = runSim([{ id: 'tree', start: 5, dur: 1 }]);
    const i = events.findIndex((e) => e.type === 'STAR');
    expect(stars(events)).toHaveLength(1);
    expect(events[i - 1].type).toBe('COFFEE_ON_P1');
  });

  it('втори CRASH в същото пускане не дава втори STAR', () => {
    const sim = new Sim();
    const ctx = (sim as unknown as { ctx: { emit(type: SimEvent['type'], id?: SimEvent['id']): void } }).ctx;
    ctx.emit('CRASH', 'D1');
    ctx.emit('CRASH', 'U1');
    ctx.emit('MEET');
    ctx.emit('MEET');
    expect(sim.drainEvents().map((e) => e.type)).toEqual(['CRASH', 'STAR', 'CRASH', 'MEET', 'STAR', 'MEET']);
  });
});
