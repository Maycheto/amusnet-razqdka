import { describe, expect, it } from 'vitest';
import { DT } from '../sim/config';
import { Sim } from '../sim/sim';
import { entityLook, TINT_FROZEN, TINT_HOVER } from './look';

const TPS = Math.round(1 / DT);

describe('entityLook', () => {
  it('след задържане (canHold = false) никой не избледнява и няма оттенък', () => {
    const sim = new Sim();
    for (let tick = 0; tick < 5 * TPS; tick++) {
      if (tick === 1 * TPS) sim.beginHold('p1');
      if (tick === 2 * TPS) sim.endHold('p1');
      sim.step();
    }
    const state = sim.state();
    expect(state.canHold).toBe(false);
    for (const v of state.entities) expect(entityLook(v, false)).toEqual({ alpha: 1, tint: null });
  });

  it('синьо само докато е замразен', () => {
    const sim = new Sim();
    sim.beginHold('p1');
    for (let tick = 0; tick < 30; tick++) sim.step();
    for (const v of sim.state().entities) {
      expect(entityLook(v, false)).toEqual({ alpha: 1, tint: v.id === 'p1' ? TINT_FROZEN : null });
    }
  });

  it('hover дава жълто само на незамразен', () => {
    expect(entityLook({ frozen: false }, true)).toEqual({ alpha: 1, tint: TINT_HOVER });
    expect(entityLook({ frozen: true }, true)).toEqual({ alpha: 1, tint: TINT_FROZEN });
  });
});
