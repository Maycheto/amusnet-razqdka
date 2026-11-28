// ============================================================
// src/game/render.ts
// Sprite and animation catalog based on actual packed files
// ============================================================

import type { Dir, EntityId } from '../sim/types';

export type VehicleId = 'bus' | 'D0' | 'D1' | 'D2' | 'D3' | 'D4' | 'U1';

// Видимата дължина на превозното средство по лентата на фона спрямо дължината му в симулацията
// (CAR.LEN, BUS.LEN), общо за всички. Мащабът на всеки спрайт се смята от него (vehicles.ts).
// 1.6: колите не изглеждат като играчки, а D1 и D2 при влизане в кадър пак имат ~7 px празнина.
// На опашка на червено (FOLLOW_GAP = 12) се застъпват; задната се рисува зад предната (depth.ts).
export const VEHICLE_SCALE = 1.6;

// Под какъв ъгъл (градуси, по часовника) е надлъжната ос в спрайта. Завъртането е посоката на
// лентата на фона в точката на превозното средство (vehicles.ts) минус него.
// Колите D: 36° → около +12°, колкото колежката е нагласила на ръка (колелата им са ~24°, но при
// пълно завъртане каросерията изглежда наклонена). Лента D след перспективата е 46.3–49°, т.е. 10–13°.
// U1: лента U след перспективата е 43.6–48°; с 36° щеше да падне до ~8°, с 34° остава 9.6–14°.
// Автобусът: линията на колелата (и жълтата лента) в спрайта е 23.2°; завърта се по десния бордюр.
export const VEHICLE_SPRITE_AXIS_DEG: Record<VehicleId, number> = {
  D0: 36, D1: 36, D2: 36, D3: 36, D4: 36, U1: 34, bus: 23.2,
};

// Дължина на непрозрачните пиксели на drive_*.png по оста от VEHICLE_SPRITE_AXIS_DEG, в px на спрайта.
// Измерена веднъж от PNG-тата; при нов спрайт или нова ос се мери наново.
export const VEHICLE_SPRITE_LEN: Record<VehicleId, number> = {
  D0: 94.6, D1: 94.6, D2: 94.6, D3: 94.6, D4: 94.6, U1: 91.5, bus: 212.1,
};

export interface StripDef {
  key: string; // Phaser texture key e.g. "p1_walk_dl"
  path: string; // Assets path e.g. "assets/sprites/p1/walk_dl.png"
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  frameRate: number;
}

export interface KindMeta {
  frameWidth: number;
  frameHeight: number;
  placeholderColor: number;
  isVehicle: boolean;
  defaultAnim: string;
  scale: number; // Render scaling factor (за превозните средства не се ползва, виж vehicles.ts)
}

export const KIND_META: Record<string, KindMeta> = {
  p1: { frameWidth: 48, frameHeight: 64, placeholderColor: 0x3b82f6, isVehicle: false, defaultAnim: 'sit', scale: 2.4 },
  p2: { frameWidth: 48, frameHeight: 64, placeholderColor: 0xec4899, isVehicle: false, defaultAnim: 'walk', scale: 2.4 },
  boy: { frameWidth: 40, frameHeight: 52, placeholderColor: 0x10b981, isVehicle: false, defaultAnim: 'walk', scale: 2.2 },
  dog: { frameWidth: 48, frameHeight: 40, placeholderColor: 0xf59e0b, isVehicle: false, defaultAnim: 'sit', scale: 2.3 },
  // 48 × 1.15 ≈ 55 px: побира се в нарисувания отвор на прозореца (~70 px).
  granny: { frameWidth: 48, frameHeight: 48, placeholderColor: 0x8b5cf6, isVehicle: false, defaultAnim: 'idle', scale: 1.15 },
  tree: { frameWidth: 96, frameHeight: 110, placeholderColor: 0x15803d, isVehicle: false, defaultAnim: 'idle', scale: 2.1 },
  bus: { frameWidth: 200, frameHeight: 140, placeholderColor: 0xeab308, isVehicle: true, defaultAnim: 'drive', scale: 1.85 },
  D0: { frameWidth: 100, frameHeight: 72, placeholderColor: 0xef4444, isVehicle: true, defaultAnim: 'drive', scale: 1.8 },
  D1: { frameWidth: 100, frameHeight: 72, placeholderColor: 0xf97316, isVehicle: true, defaultAnim: 'drive', scale: 1.8 },
  D2: { frameWidth: 100, frameHeight: 72, placeholderColor: 0xe11d48, isVehicle: true, defaultAnim: 'drive', scale: 1.8 },
  D3: { frameWidth: 100, frameHeight: 72, placeholderColor: 0xd97706, isVehicle: true, defaultAnim: 'drive', scale: 1.8 },
  D4: { frameWidth: 100, frameHeight: 72, placeholderColor: 0xb45309, isVehicle: true, defaultAnim: 'drive', scale: 1.8 },
  U1: { frameWidth: 100, frameHeight: 72, placeholderColor: 0x06b6d4, isVehicle: true, defaultAnim: 'drive', scale: 1.8 },
  light: { frameWidth: 24, frameHeight: 80, placeholderColor: 0x64748b, isVehicle: false, defaultAnim: 'green', scale: 2.2 },
  cup: { frameWidth: 16, frameHeight: 16, placeholderColor: 0xffffff, isVehicle: false, defaultAnim: 'fall', scale: 2.0 },
  puddle: { frameWidth: 40, frameHeight: 20, placeholderColor: 0x78350f, isVehicle: false, defaultAnim: 'fresh', scale: 2.0 },
  ball: { frameWidth: 16, frameHeight: 16, placeholderColor: 0xdc2626, isVehicle: false, defaultAnim: 'roll', scale: 2.0 },
};

/**
 * All real PNG strips present in public/assets/sprites/
 */
export const AVAILABLE_STRIPS: StripDef[] = [
  // p1
  { key: 'p1_walk_dl', path: 'assets/sprites/p1/walk_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 4, frameRate: 8 },
  { key: 'p1_walk_ul', path: 'assets/sprites/p1/walk_ul.png', frameWidth: 48, frameHeight: 64, frameCount: 4, frameRate: 8 },
  { key: 'p1_sit_dl', path: 'assets/sprites/p1/sit_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 1, frameRate: 1 },
  { key: 'p1_startle_dl', path: 'assets/sprites/p1/startle_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 1, frameRate: 1 },
  { key: 'p1_dazed_dl', path: 'assets/sprites/p1/dazed_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 1, frameRate: 1 },
  { key: 'p1_sad_dl', path: 'assets/sprites/p1/sad_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 1, frameRate: 1 },

  // p2
  { key: 'p2_walk_dl', path: 'assets/sprites/p2/walk_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 4, frameRate: 8 },
  { key: 'p2_phone_dl', path: 'assets/sprites/p2/phone_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 4, frameRate: 8 },
  { key: 'p2_idle_dl', path: 'assets/sprites/p2/idle_dl.png', frameWidth: 48, frameHeight: 64, frameCount: 1, frameRate: 1 },

  // boy
  { key: 'boy_walk_dl', path: 'assets/sprites/boy/walk_dl.png', frameWidth: 40, frameHeight: 52, frameCount: 4, frameRate: 8 },
  { key: 'boy_slip_dl', path: 'assets/sprites/boy/slip_dl.png', frameWidth: 40, frameHeight: 52, frameCount: 1, frameRate: 1 },
  { key: 'boy_flinch_dl', path: 'assets/sprites/boy/flinch_dl.png', frameWidth: 40, frameHeight: 52, frameCount: 1, frameRate: 1 },
  { key: 'boy_getup_dl', path: 'assets/sprites/boy/getup_dl.png', frameWidth: 40, frameHeight: 52, frameCount: 1, frameRate: 1 },
  { key: 'boy_idle_dl', path: 'assets/sprites/boy/idle_dl.png', frameWidth: 40, frameHeight: 52, frameCount: 1, frameRate: 1 },

  // dog
  { key: 'dog_sit_dl', path: 'assets/sprites/dog/sit_dl.png', frameWidth: 48, frameHeight: 40, frameCount: 2, frameRate: 4 },
  { key: 'dog_run_dl', path: 'assets/sprites/dog/run_dl.png', frameWidth: 48, frameHeight: 40, frameCount: 4, frameRate: 8 },

  // granny
  { key: 'granny_idle_dl', path: 'assets/sprites/granny/idle_dl.png', frameWidth: 48, frameHeight: 48, frameCount: 2, frameRate: 4 },
  { key: 'granny_lean_dl', path: 'assets/sprites/granny/lean_dl.png', frameWidth: 48, frameHeight: 48, frameCount: 1, frameRate: 1 },
  { key: 'granny_shocked_dl', path: 'assets/sprites/granny/shocked_dl.png', frameWidth: 48, frameHeight: 48, frameCount: 1, frameRate: 1 },

  // tree
  { key: 'tree_idle_dl', path: 'assets/sprites/tree/idle_dl.png', frameWidth: 96, frameHeight: 110, frameCount: 1, frameRate: 1 },

  // bus
  { key: 'bus_drive_ul', path: 'assets/sprites/bus/drive_ul.png', frameWidth: 200, frameHeight: 140, frameCount: 1, frameRate: 1 },

  // cars
  { key: 'D0_drive_dr', path: 'assets/sprites/D0/drive_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D1_drive_dr', path: 'assets/sprites/D1/drive_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D1_crashed_dr', path: 'assets/sprites/D1/crashed_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D2_drive_dr', path: 'assets/sprites/D2/drive_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D2_crashed_dr', path: 'assets/sprites/D2/crashed_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D3_drive_dr', path: 'assets/sprites/D3/drive_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D3_crashed_dr', path: 'assets/sprites/D3/crashed_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D4_drive_dr', path: 'assets/sprites/D4/drive_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'D4_crashed_dr', path: 'assets/sprites/D4/crashed_dr.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },
  { key: 'U1_drive_ul', path: 'assets/sprites/U1/drive_ul.png', frameWidth: 100, frameHeight: 72, frameCount: 1, frameRate: 1 },

  // props & UI
  { key: 'light_green_dl', path: 'assets/sprites/light/green_dl.png', frameWidth: 24, frameHeight: 80, frameCount: 1, frameRate: 1 },
  { key: 'light_red_dl', path: 'assets/sprites/light/red_dl.png', frameWidth: 24, frameHeight: 80, frameCount: 1, frameRate: 1 },
  { key: 'cup_fall_dl', path: 'assets/sprites/cup/fall_dl.png', frameWidth: 16, frameHeight: 16, frameCount: 1, frameRate: 1 },
  { key: 'puddle_fresh_dl', path: 'assets/sprites/puddle/fresh_dl.png', frameWidth: 40, frameHeight: 20, frameCount: 1, frameRate: 1 },
  { key: 'ball_roll_dl', path: 'assets/sprites/ball/roll_dl.png', frameWidth: 16, frameHeight: 16, frameCount: 1, frameRate: 1 },
  { key: 'ui_hi_bubble', path: 'assets/sprites/ui/hi_bubble.png', frameWidth: 32, frameHeight: 24, frameCount: 1, frameRate: 1 },
];

export interface AnimDef {
  key: string;
  texture: string;
  frames: number[];
  frameRate: number;
}

// PNG-та, в които различните кадри са различни неща. За тях няма обща анимация по всички кадри.
const MIXED_STRIPS = new Set(['p2_phone_dl']);

const STRIP_BY_KEY = new Map(AVAILABLE_STRIPS.map((s) => [s.key, s]));

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

// Анимациите: по една за всеки strip с няколко кадъра (`<strip>_anim`, всички кадри),
// плюс отделни по обхват от кадри. p2/phone_dl.png: кадри 0–2 ходене с лице, кадър 3 с телефон.
export const ANIMS: AnimDef[] = [
  ...AVAILABLE_STRIPS.filter((s) => s.frameCount > 1 && !MIXED_STRIPS.has(s.key)).map((s) => ({
    key: `${s.key}_anim`, texture: s.key, frames: range(s.frameCount), frameRate: s.frameRate,
  })),
  { key: 'p2_walk_front', texture: 'p2_phone_dl', frames: [0, 1, 2], frameRate: 8 },
  { key: 'p2_phone_call', texture: 'p2_phone_dl', frames: [3], frameRate: 1 },
  { key: 'p2_talk', texture: 'p2_phone_dl', frames: [0], frameRate: 1 },
];

export interface ResolvedTexture {
  textureKey: string | null;
  flipX: boolean;
  animKey: string | null; // null → стои на кадър 0 на textureKey
}

// p2: walk_dl.png е с гръб (нагоре), phone_dl.png кадри 0–2 с лице (надолу), кадър 3 с телефон.
// flipX по посоката, както при другите герои (кадрите са нарисувани за dl/ul).
function resolveP2(anim: string, dir: Dir, loadedKeys: Set<string>): ResolvedTexture | null {
  const flipX = dir === 'ur' || dir === 'dr';
  const away = dir === 'ul' || dir === 'ur';
  if (anim === 'walk' && away && loadedKeys.has('p2_walk_dl')) {
    return { textureKey: 'p2_walk_dl', flipX, animKey: 'p2_walk_dl_anim' };
  }
  if (!loadedKeys.has('p2_phone_dl')) return null;
  if (anim === 'walk') return { textureKey: 'p2_phone_dl', flipX, animKey: 'p2_walk_front' };
  if (anim === 'phone') return { textureKey: 'p2_phone_dl', flipX, animKey: 'p2_phone_call' };
  if (anim === 'talk') return { textureKey: 'p2_phone_dl', flipX, animKey: 'p2_talk' };
  return null;
}

/**
 * Resolve strip key, flipX and the animation to play based on entity state and available textures
 */
export function resolveEntityTexture(id: EntityId, anim: string, dir: Dir, loadedKeys: Set<string>): ResolvedTexture {
  if (id === 'p2') {
    const p2 = resolveP2(anim, dir, loadedKeys);
    if (p2) return p2;
  }
  const base = resolveStrip(id, anim, dir, loadedKeys);
  const strip = base.textureKey ? STRIP_BY_KEY.get(base.textureKey) : undefined;
  const animated = strip !== undefined && strip.frameCount > 1 && !MIXED_STRIPS.has(strip.key);
  return { ...base, animKey: animated ? `${strip.key}_anim` : null };
}

function resolveStrip(
  id: EntityId,
  anim: string,
  dir: Dir,
  loadedKeys: Set<string>
): { textureKey: string | null; flipX: boolean } {
  const meta = KIND_META[id];

  // 1. VEHICLES: Never flipX, already drawn at 45 deg
  if (meta?.isVehicle) {
    const vehicleKey = `${id}_${anim}_${dir}`;
    if (loadedKeys.has(vehicleKey)) return { textureKey: vehicleKey, flipX: false };

    const driveKey = id === 'bus' || id === 'U1' ? `${id}_drive_ul` : `${id}_drive_dr`;
    if (loadedKeys.has(driveKey)) return { textureKey: driveKey, flipX: false };

    if (loadedKeys.has('D0_drive_dr')) return { textureKey: 'D0_drive_dr', flipX: false };
    return { textureKey: null, flipX: false };
  }

  // 2. PROPS (tree, light, cup, puddle, ball)
  if (id === 'tree') {
    return { textureKey: loadedKeys.has('tree_idle_dl') ? 'tree_idle_dl' : null, flipX: false };
  }
  if (id === 'light') {
    const k = anim === 'red' ? 'light_red_dl' : 'light_green_dl';
    return { textureKey: loadedKeys.has(k) ? k : 'light_green_dl', flipX: false };
  }
  if (id === 'cup') {
    return { textureKey: loadedKeys.has('cup_fall_dl') ? 'cup_fall_dl' : null, flipX: false };
  }
  if (id === 'puddle') {
    return { textureKey: loadedKeys.has('puddle_fresh_dl') ? 'puddle_fresh_dl' : null, flipX: false };
  }
  if (id === 'ball') {
    return { textureKey: loadedKeys.has('ball_roll_dl') ? 'ball_roll_dl' : null, flipX: false };
  }

  // 3. CHARACTERS (p1, p2, boy, dog, granny)
  const wantsFacingAway = dir === 'ul' || dir === 'ur';
  const wantsRight = dir === 'ur' || dir === 'dr';

  if (id === 'p1' && wantsFacingAway && (anim === 'walk' || anim === 'idle')) {
    if (loadedKeys.has('p1_walk_ul')) {
      return { textureKey: 'p1_walk_ul', flipX: dir === 'ur' };
    }
  }

  const exactDl = `${id}_${anim}_dl`;
  if (loadedKeys.has(exactDl)) {
    return { textureKey: exactDl, flipX: wantsRight };
  }

  const walkDl = `${id}_walk_dl`;
  if (loadedKeys.has(walkDl)) return { textureKey: walkDl, flipX: wantsRight };

  const idleDl = `${id}_idle_dl`;
  if (loadedKeys.has(idleDl)) return { textureKey: idleDl, flipX: wantsRight };

  const sitDl = `${id}_sit_dl`;
  if (loadedKeys.has(sitDl)) return { textureKey: sitDl, flipX: wantsRight };

  return { textureKey: null, flipX: false };
}
