// Тук, а не в src/sim/, защото src/sim не трябва да зависи от Vite.
import { MockSim } from './sim/mockSim';
import type { SimApi } from './sim/types';

export function createSim(): SimApi {
  if (import.meta.env.VITE_USE_MOCK_SIM === 'true') {
    return new MockSim();
  }
  // TODO(be/04): да връща истинската Sim.
  console.warn('Истинската Sim още не е готова, ползвам MockSim');
  return new MockSim();
}
