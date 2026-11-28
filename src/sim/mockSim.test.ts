import { describe, expect, it } from 'vitest';
import { MockSim } from './mockSim';

describe('Deterministic Simulation', () => {
  it('Normal peaceful run gives 0 stars and ends cleanly', () => {
    const sim = new MockSim();
    for (let t = 0; t < 30 * 60; t++) {
      sim.step();
    }
    const state = sim.state();
    expect(state.t).toBe(30);
    expect(state.stars.hair).toBe(false);
    expect(state.stars.crash).toBe(false);
    expect(state.stars.meet).toBe(false);
  });

  it('Star 1: Holding tree for 1s causes coffee to hit Person 1', () => {
    const sim = new MockSim();
    // Step to t = 1.0s
    for (let t = 0; t < 60; t++) sim.step();

    // Hold tree for 1s
    sim.beginHold('tree');
    for (let t = 0; t < 60; t++) sim.step();
    sim.endHold('tree');

    // Run to t = 15s
    for (let t = 0; t < 13 * 60; t++) sim.step();

    const state = sim.state();
    expect(state.stars.hair).toBe(true);
  });

  it('Star 2: Holding dog for 2s causes car crash', () => {
    const sim = new MockSim();
    // Step to t = 1.0s
    for (let t = 0; t < 60; t++) sim.step();

    // Hold dog for 2s
    sim.beginHold('dog');
    for (let t = 0; t < 120; t++) sim.step();
    sim.endHold('dog');

    // Run to t = 22s
    for (let t = 0; t < 19 * 60; t++) sim.step();

    const state = sim.state();
    expect(state.stars.crash).toBe(true);
  });

  it('Star 3: Holding bus for 2s causes Person 1 and Person 2 to meet', () => {
    const sim = new MockSim();
    // Step to t = 6.0s (bus is on screen)
    for (let t = 0; t < 6 * 60; t++) sim.step();

    // Hold bus for 2s
    sim.beginHold('bus');
    for (let t = 0; t < 120; t++) sim.step();
    sim.endHold('bus');

    // Run to t = 25s
    for (let t = 0; t < 17 * 60; t++) sim.step();

    const state = sim.state();
    expect(state.stars.meet).toBe(true);
  });
});
