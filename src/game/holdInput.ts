// Входът за задържане (раздел 2.2). Без Phaser, за да върви тестът.
// Натискане върху активен елемент започва задържането. Свършва САМО при пускане на бутона,
// където и да е (и при R, край на пускането или загуба на фокус). Ако мишката излезе от елемента,
// задържането продължава. Sim сама пуска на 3.0 сек. и закръгля dur нагоре до цяла секунда.
import type { ActiveId, EntityView, SimApi } from '../sim/types';

export class HoldInput {
  private held: ActiveId | null = null;

  get current(): ActiveId | null {
    return this.held;
  }

  press(sim: SimApi, id: ActiveId): boolean {
    if (this.held) return false;
    if (!sim.beginHold(id)) return false;
    this.held = id;
    return true;
  }

  release(sim: SimApi): void {
    if (!this.held) return;
    sim.endHold(this.held);
    this.held = null;
  }
}

// Прогресът за HoldRing: докато се държи и след пускането до закръглената секунда
// (Sim дава holdProgress, докато задържането не изтече). 0 → кръгът не се рисува.
export function holdRingProgress(view: EntityView): number {
  return view.holdProgress ?? 0;
}
