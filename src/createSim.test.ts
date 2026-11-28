import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSim } from './createSim';
import { MockSim } from './sim/mockSim';
import { Sim } from './sim/sim';

describe('createSim', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('VITE_USE_MOCK_SIM=false → Sim, holdsEnabled стига до нея', () => {
    vi.stubEnv('VITE_USE_MOCK_SIM', 'false');
    const watch = createSim({ holdsEnabled: false });
    expect(watch).toBeInstanceOf(Sim);
    expect(watch.state().canHold).toBe(false);
    expect(watch.beginHold('p1')).toBe(false);

    expect(createSim({ holdsEnabled: true }).state().canHold).toBe(true);
    expect(createSim().state().canHold).toBe(true);
  });

  it('VITE_USE_MOCK_SIM=true → MockSim, опциите се игнорират', () => {
    vi.stubEnv('VITE_USE_MOCK_SIM', 'true');
    const mock = createSim({ holdsEnabled: false });
    expect(mock).toBeInstanceOf(MockSim);
    expect(mock.state().canHold).toBe(true);
  });
});
