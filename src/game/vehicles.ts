// Размер и ъгъл на превозните средства върху фона. Без Phaser, за да върви тестът.
import { BUS, CAR } from '../sim/config';
import type { EntityId } from '../sim/types';
import { LANE_DEG, PX_PER_S } from './bgTransform';
import { VEHICLE_SCALE, VEHICLE_SPRITE_AXIS_DEG, VEHICLE_SPRITE_LEN, type VehicleId } from './render';

export function isVehicle(id: EntityId): id is VehicleId {
  return id in VEHICLE_SPRITE_AXIS_DEG;
}

// Дължината в симулацията, в px на фона.
export function vehicleSimLen(id: VehicleId): number {
  return (id === 'bus' ? BUS.LEN : CAR.LEN) * PX_PER_S;
}

// Видимата дължина по лентата на фона, px.
export function vehicleVisibleLen(id: VehicleId): number {
  return VEHICLE_SCALE * vehicleSimLen(id);
}

// Мащабът на спрайта, при който е толкова дълъг.
export function vehicleSpriteScale(id: VehicleId): number {
  return vehicleVisibleLen(id) / VEHICLE_SPRITE_LEN[id];
}

// Завъртане на спрайта: посоката на лентата върху фона минус оста в спрайта.
export function vehicleAngle(id: VehicleId): number {
  return LANE_DEG - VEHICLE_SPRITE_AXIS_DEG[id];
}
