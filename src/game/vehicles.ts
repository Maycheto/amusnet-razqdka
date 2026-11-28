// Размер и ъгъл на превозните средства върху фона. Без Phaser, за да върви тестът.
import { BUS, CAR, GEO } from '../sim/config';
import type { EntityId, EntityView } from '../sim/types';
import { laneDegAt, PX_PER_S, vehicleCenter } from './bgTransform';
import { VEHICLE_SCALE, VEHICLE_SPRITE_AXIS_DEG, VEHICLE_SPRITE_LEN, type VehicleId } from './render';

export function isVehicle(id: EntityId): id is VehicleId {
  return id in VEHICLE_SPRITE_AXIS_DEG;
}

function simLen(id: VehicleId): number {
  return id === 'bus' ? BUS.LEN : CAR.LEN;
}

// Дължината в симулацията, в px на фона.
export function vehicleSimLen(id: VehicleId): number {
  return simLen(id) * PX_PER_S;
}

// Видимата дължина по лентата на фона, px.
export function vehicleVisibleLen(id: VehicleId): number {
  return VEHICLE_SCALE * vehicleSimLen(id);
}

// Мащабът на спрайта, при който е толкова дълъг.
export function vehicleSpriteScale(id: VehicleId): number {
  return vehicleVisibleLen(id) / VEHICLE_SPRITE_LEN[id];
}

// Завъртане на спрайта: посоката на лентата на фона в центъра му (числена производна на поставянето
// от задницата до предницата) минус оста в спрайта. Автобусът се води по линията на десния бордюр
// (q = 365) при своето s, за да са колелата му точно успоредни на бордюра при спирката.
export function vehicleAngle(view: EntityView): number {
  const id = view.id as VehicleId;
  const c = vehicleCenter(view)!;
  const q = id === 'bus' ? GEO.RSW : c.q;
  return laneDegAt(c.s, q, simLen(id) / 2) - VEHICLE_SPRITE_AXIS_DEG[id];
}
