// ============================================================
// src/game/scenes/StreetScene.ts
// Main playable scene: 1280x720, pixelArt, full English UI,
// deterministic simulation, real scaled sprites, debug overlay (Key D)
// ============================================================

import Phaser from 'phaser';
import type { ActiveId, EntityId, EntityView, Hold, SimApi, SimEvent, SimState } from '../../sim/types';
import { createSim } from '../../createSim';
import anchors from '../../../public/assets/anchors.json';
import { hiddenBehindBuilding, p1BenchProgress, placeOnBg, roadLine, simToBg, type PlaceCtx, type Placed } from '../bgTransform';
import { frameBounds, pickHit, type HitCandidate, type Rect } from '../hitTest';
import { holdRingProgress, HoldInput } from '../holdInput';
import { canStartHold, holdCounterText, holdListLines, MAX_HOLDS } from '../holds';
import { entityDepth } from '../depth';
import { entityLook, TINT_FROZEN } from '../look';
import { meetBubblePos, nextMeetBubble, type MeetBubble } from '../meetBubble';
import { StarStore } from '../StarStore';
import { ANIMS, AVAILABLE_STRIPS, KIND_META, resolveEntityTexture } from '../render';
import { isVehicle, vehicleAngle, vehicleSpriteScale } from '../vehicles';
import { EventLog } from '../ui/EventLog';
import { HoldRing } from '../ui/HoldRing';
import { StarsPanel } from '../ui/StarsPanel';
import { Timeline } from '../ui/Timeline';

const FIXED_DT = 1000 / 60; // 60 ticks per simulated second
const ACTIVE_IDS = new Set<string>(['p1', 'tree', 'granny', 'bus', 'p2', 'dog']);
// Debug (D): q на симулацията → линия на фона. walk: през walkQ (пешеходци), иначе roadQ.
const DEBUG_ROAD_LINES = [
  { q: 115, walk: false, color: 0x94a3b8 }, // ляв бордюр
  { q: 185, walk: false, color: 0x10b981 }, // лента D
  { q: 240, walk: false, color: 0xffffff }, // ос
  { q: 295, walk: false, color: 0x06b6d4 }, // лента U
  { q: 365, walk: false, color: 0x94a3b8 }, // десен бордюр
  { q: 115, walk: true, color: 0xf472b6 }, // среда на левия тротоар
  { q: 400, walk: true, color: 0xf472b6 }, // среда на десния тротоар
];
// Запас около непрозрачната част на кадъра за клик и hover, в px на екрана.
const HIT_PAD = 6;

interface SpriteRecord {
  sprite: Phaser.GameObjects.Sprite;
  placeholder?: Phaser.GameObjects.Rectangle;
  placeholderLabel?: Phaser.GameObjects.Text;
  ring: HoldRing | null;
  id: EntityId;
  frozen: boolean;
}

export class StreetScene extends Phaser.Scene {
  private sim!: SimApi;

  // Fixed timestep loop
  private accumulator = 0;
  private isPaused = false;
  private speedMultiplier = 1; // 1x or 2x

  // Sprite mapping
  private records = new Map<EntityId, SpriteRecord>();
  private loadedKeys = new Set<string>();
  // Непрозрачният правоъгълник на всеки кадър по strip (за hit test-а).
  private frameRects = new Map<string, (Rect | null)[]>();
  // Активният елемент под мишката (за hover оцветяването).
  private hovered: ActiveId | null = null;

  // UI Components
  private timeline!: Timeline;
  private starsPanel!: StarsPanel;
  private eventLog!: EventLog;

  // End Screen elements
  private endContainer!: Phaser.GameObjects.Container;
  private endSummaryText!: Phaser.GameObjects.Text;
  private endStarsText!: Phaser.GameObjects.Text;
  private endHoldsText!: Phaser.GameObjects.Text;

  // Debug Overlay (Key D)
  private debugGfx!: Phaser.GameObjects.Graphics;
  private debugLabels: Phaser.GameObjects.Text[] = [];
  private showDebug = false;

  // Anchors for debug
  private anchorsData: Record<string, { x: number; y: number; desc: string }> = {};

  // За placeOnBg: t на CUP_DROP и дали p1 е минал J. Нулира се при R.
  private placeCtx: PlaceCtx = { p1PassedJ: false };

  // Controls & Pause text
  private pauseBanner!: Phaser.GameObjects.Text;
  private speedBanner!: Phaser.GameObjects.Text;

  // Hi speech bubble for Meet event
  private hiBubble!: Phaser.GameObjects.Sprite;
  private meetBubble: MeetBubble = 'off';

  // Натрупаните звезди от всички пускания (раздел 2.1).
  private readonly starStore = new StarStore();

  // Текущото задържане: свършва само при пускане на бутона на мишката (където и да е).
  private readonly holdInput = new HoldInput();
  // false в първото пускане (само за гледане), после true.
  private holdsEnabledRun = false;
  // Може ли сега да започне ново задържане (holds.ts). Иначе нищо не се кликва и не свети при hover.
  private canStartNow = false;

  constructor() {
    super('StreetScene');
  }

  // ---------------------------------------------------------------------------
  // Preload
  // ---------------------------------------------------------------------------
  preload(): void {
    // 1. Background image
    this.load.image('bg', 'assets/bg.png');

    // 2. Опорните точки, нарисувани върху bg.png. Ползват се само в debug режима (D).
    // assets/anchors.json са точките на симулацията (раздел 3.1).
    this.load.json('anchors', 'assets/bg-anchors.json');

    // 3. Load all sprite strips
    for (const strip of AVAILABLE_STRIPS) {
      this.load.spritesheet(strip.key, strip.path, {
        frameWidth: strip.frameWidth,
        frameHeight: strip.frameHeight,
      });
    }

    this.load.on('filecomplete', (key: string) => {
      this.loadedKeys.add(key);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn(`[Asset Missing] ${file.key} at ${file.src}`);
    });
  }

  // ---------------------------------------------------------------------------
  // Create
  // ---------------------------------------------------------------------------
  create(): void {
    this.cameras.main.setZoom(1);
    this.cameras.main.setScroll(0, 0);

    // 1. Background - display size strictly 1280x720
    const bg = this.add.image(0, 0, 'bg')
      .setOrigin(0, 0)
      .setDisplaySize(1280, 720)
      .setDepth(-1000);

    if (!this.textures.exists('bg')) {
      bg.destroy();
      this.add.rectangle(640, 360, 1280, 720, 0x1e293b).setDepth(-1000);
    }

    // 2. Load anchors json if present
    if (this.cache.json.has('anchors')) {
      this.anchorsData = this.cache.json.get('anchors');
    }

    // 3. Create sprite animations
    this.registerAnimations();
    this.computeFrameRects();

    // 4. Първото пускане е само за гледане (раздел 2.1).
    this.sim = createSim({ holdsEnabled: false, maxHolds: MAX_HOLDS });

    // 5. Initialise UI
    this.timeline = new Timeline(this);
    this.starsPanel = new StarsPanel(this);
    this.eventLog = new EventLog(this);

    // Hi speech bubble (for MEET event)
    this.hiBubble = this.add.sprite(0, 0, 'ui_hi_bubble')
      .setOrigin(0.5, 1)
      .setScale(1.8)
      .setDepth(9050)
      .setVisible(false);

    // Banners for Pause and 2x speed
    this.pauseBanner = this.add
      .text(640, 240, 'PAUSED', {
        fontFamily: 'monospace',
        fontSize: '44px',
        color: '#facc15',
        stroke: '#000000',
        strokeThickness: 6,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(9500)
      .setVisible(false);

    this.speedBanner = this.add
      .text(640, 48, '[ 2x Speed ]', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#38bdf8',
        stroke: '#000000',
        strokeThickness: 3,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(9202)
      .setVisible(false);

    // 6. Debug Overlay
    this.debugGfx = this.add.graphics().setDepth(9400);

    // 7. End Screen modal container
    this.createEndScreen();

    // 8. Register Hotkeys: R, Space, F, D
    const kb = this.input.keyboard;
    if (kb) {
      kb.on('keydown-R', () => this.restartGame());
      kb.on('keydown-SPACE', () => this.togglePause());
      kb.on('keydown-F', () => this.toggleSpeed());
      kb.on('keydown-D', () => this.toggleDebug());
    }

    // Клик и hover: собствен hit test по непрозрачната част на текущия кадър.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length > 0) return; // бутонът на екрана "Край"
      if (!this.canStartNow) return;
      const id = this.hitAt(p.x, p.y);
      if (id) this.holdInput.press(this.sim, id);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.refreshHover(p.x, p.y));

    // Задържането свършва само при пускане на бутона: върху играта или извън нея.
    // Излизането на мишката от елемента или от прозореца на играта не го спира.
    this.input.on('pointerup', () => this.releaseHolds());
    this.input.on('pointerupoutside', () => this.releaseHolds());
    // Без фокус (Alt+Tab) pointerup може да не дойде.
    const onBlur = () => this.releaseHolds();
    window.addEventListener('blur', onBlur);
    this.events.once('shutdown', () => window.removeEventListener('blur', onBlur));

    // Initial render pass
    this.syncScene(this.sim.state());
  }

  // ---------------------------------------------------------------------------
  // Update Loop (Fixed Timestep Accumulator)
  // ---------------------------------------------------------------------------
  update(time: number, delta: number): void {
    if (this.isPaused) return;

    this.accumulator += delta;

    let stepsThisFrame = 0;
    while (this.accumulator >= FIXED_DT) {
      for (let s = 0; s < this.speedMultiplier; s++) {
        this.sim.step();
      }
      this.accumulator -= FIXED_DT;
      stepsThisFrame++;
    }

    if (stepsThisFrame === 0) return;

    // 1. Drain events and dispatch to UI
    const events = this.sim.drainEvents();
    if (events.length > 0) {
      this.eventLog.pushEvents(events);
      this.timeline.recordEvents(events);

      for (const ev of events) {
        if (ev.type === 'CUP_DROP') this.placeCtx.cupDropT = ev.t;
      }
    }

    // 2. Get state snapshot
    const state = this.sim.state();

    // 3. Render all entities
    this.syncScene(state);
    // Героят се мести и под неподвижна мишка.
    this.refreshHover(this.input.activePointer.x, this.input.activePointer.y);
    this.updateHiBubble(events, state);

    // 4. Update UI
    this.timeline.update(state.t, state.holds);
    this.starsPanel.update(this.starStore.add(state.stars));

    // 5. Check game completion at t = 30s
    if (state.t >= 30.0 && !this.endContainer.visible) {
      this.releaseHolds();
      this.meetBubble = 'off';
      this.hiBubble.setVisible(false);
      this.showEndScreen(this.sim.state().holds);
    }
  }

  // ---------------------------------------------------------------------------
  // Sprite Synchronization
  // ---------------------------------------------------------------------------
  private syncScene(state: SimState): void {
    const activeOnScreen = new Set<EntityId>();

    // До MAX_HOLDS последователни задържания: брояч до звездите и дали може ново.
    this.canStartNow = canStartHold(state, MAX_HOLDS, this.holdsEnabledRun);
    this.starsPanel.setHolds(holdCounterText(state.holds.length, MAX_HOLDS, this.holdsEnabledRun));

    const p1 = state.entities.find((e) => e.id === 'p1');
    if (p1 && !this.placeCtx.p1PassedJ && p1BenchProgress(p1) >= 1) this.placeCtx.p1PassedJ = true;

    for (const ent of state.entities) {
      if (!ent.visible) continue;
      const pos = placeOnBg(ent, state, this.placeCtx);
      if (hiddenBehindBuilding(ent.id, pos)) continue; // момчето зад блока в началото
      activeOnScreen.add(ent.id);

      let record = this.records.get(ent.id);
      if (!record) {
        record = this.createRecord(ent, pos);
        this.records.set(ent.id, record);
      }
      this.updateRecord(record, ent, pos);
    }

    // Clean up vanished entities
    for (const [id, rec] of this.records) {
      if (!activeOnScreen.has(id)) {
        this.destroyRecord(rec);
        this.records.delete(id);
      }
    }
  }

  private createRecord(ent: EntityView, { x, y }: Placed): SpriteRecord {
    const meta = KIND_META[ent.id] ?? {
      frameWidth: 48,
      frameHeight: 64,
      placeholderColor: 0xff00ff,
      isVehicle: false,
      defaultAnim: 'idle',
      scale: 2.0,
    };

    const isActive = ACTIVE_IDS.has(ent.id);
    const scale = this.scaleOf(ent.id);
    const oy = this.originYOf(ent.id);

    // Try resolving texture
    const { textureKey } = resolveEntityTexture(ent.id, ent.anim, ent.dir, this.loadedKeys);

    let sprite: Phaser.GameObjects.Sprite;
    let placeholder: Phaser.GameObjects.Rectangle | undefined;
    let placeholderLabel: Phaser.GameObjects.Text | undefined;

    if (textureKey && this.textures.exists(textureKey)) {
      sprite = this.add.sprite(x, y, textureKey)
        .setOrigin(0.5, oy)
        .setScale(scale);
    } else {
      placeholder = this.add
        .rectangle(x, y, meta.frameWidth * scale, meta.frameHeight * scale, meta.placeholderColor, 0.85)
        .setOrigin(0.5, oy)
        .setStrokeStyle(1, 0x000000);

      placeholderLabel = this.add
        .text(x, y - (meta.frameHeight * scale) / 2, ent.id, {
          fontFamily: 'monospace',
          fontSize: '11px',
          color: '#ffffff',
          stroke: '#000000',
          strokeThickness: 2,
        })
        .setOrigin(0.5);

      sprite = this.add.sprite(x, y, '__MISSING').setOrigin(0.5, oy).setVisible(false);
    }

    const ring = isActive ? new HoldRing(this) : null;

    return { sprite, placeholder, placeholderLabel, ring, id: ent.id, frozen: ent.frozen };
  }

  private updateRecord(rec: SpriteRecord, ent: EntityView, pos: Placed): void {
    const meta = KIND_META[ent.id];
    const scale = this.scaleOf(ent.id);

    // 1. Position & Depth
    // Ground point is (x, y) on bg.png -> origin (0.5, 1); превозните средства: центърът, origin (0.5, 0.5).
    // Depth: по-голям y = по-отпред (depth.ts).
    const depth = entityDepth(ent.id, pos);

    // Frozen subtle wobble
    let renderX = pos.x;
    if (ent.frozen) {
      const wobble = Math.sin(this.time.now / 40) * 2;
      renderX += wobble;
    }

    rec.sprite.setPosition(renderX, pos.y).setDepth(depth);
    if (rec.placeholder) {
      rec.placeholder.setPosition(renderX, pos.y).setDepth(depth);
      rec.placeholderLabel
        ?.setPosition(renderX, pos.y - ((meta?.frameHeight ?? 64) * scale) / 2)
        .setDepth(depth + 0.1);
    }

    // 2. Texture & Animation
    const { textureKey, flipX, animKey } = resolveEntityTexture(ent.id, ent.anim, ent.dir, this.loadedKeys);

    if (textureKey && this.textures.exists(textureKey)) {
      const a = rec.sprite.anims;
      if (animKey && this.anims.exists(animKey)) {
        // Друга анимация (напр. p2 от гръб към лице) → смяна; замразен → пауза на текущия кадър.
        if (a.currentAnim?.key !== animKey || (!a.isPlaying && !a.isPaused)) rec.sprite.play(animKey);
        if (ent.frozen && !a.isPaused) a.pause();
        else if (!ent.frozen && a.isPaused) a.resume();
      } else {
        if (a.isPlaying || a.isPaused) rec.sprite.stop();
        if (rec.sprite.texture.key !== textureKey) rec.sprite.setTexture(textureKey);
      }
      rec.sprite.setFlipX(flipX);
    }

    // 3. Rotation (vehicles tilted clockwise to match road slope, tree topples, ball rolls)
    if (isVehicle(ent.id)) {
      rec.sprite.setAngle(vehicleAngle(ent));
      rec.placeholder?.setAngle(vehicleAngle(ent));
    } else if (pos.angle !== undefined) {
      rec.sprite.setAngle(pos.angle);
      rec.placeholder?.setAngle(pos.angle);
    } else {
      rec.sprite.setAngle(0);
      rec.placeholder?.setAngle(0);
    }

    // 4. Alpha и оттенък (look.ts): винаги плътни, синьо само докато е замразен.
    rec.frozen = ent.frozen;
    this.applyLook(rec);

    // 5. HoldRing gauge
    if (rec.ring) {
      // Над средата на героя; при превозните средства (origin в центъра) — в центъра.
      const hh = isVehicle(ent.id) ? 0 : ((meta?.frameHeight ?? 64) * scale) / 2;
      rec.ring.update(pos.x, pos.y, hh, holdRingProgress(ent), true);
    }
  }

  // Превозните средства: мащаб от vehicles.ts (видима дължина VEHICLE_SCALE × LEN), origin в центъра.
  private scaleOf(id: EntityId): number {
    return isVehicle(id) ? vehicleSpriteScale(id) : (KIND_META[id]?.scale ?? 2.0);
  }

  private originYOf(id: EntityId): number {
    return isVehicle(id) ? 0.5 : 1;
  }

  private applyLook(rec: SpriteRecord): void {
    const { alpha, tint } = entityLook(rec, this.hovered === rec.id);
    rec.sprite.setAlpha(alpha);
    if (tint === null) rec.sprite.clearTint();
    else rec.sprite.setTint(tint);
    if (tint === TINT_FROZEN) rec.placeholder?.setFillStyle(TINT_FROZEN, 0.9);
  }

  // ---------------------------------------------------------------------------
  // Hit test: точката в локални координати на спрайта (позиция, scale, origin, ъгъл; flip ръчно)
  // срещу непрозрачния правоъгълник на ТЕКУЩИЯ кадър + HIT_PAD. Така зоната следва героя.
  // ---------------------------------------------------------------------------
  private computeFrameRects(): void {
    for (const strip of AVAILABLE_STRIPS) {
      if (!this.textures.exists(strip.key)) continue;
      const img = this.textures.get(strip.key).getSourceImage();
      if (!(img instanceof HTMLImageElement || img instanceof HTMLCanvasElement)) continue;
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) continue;
      ctx.drawImage(img, 0, 0);
      const { data } = ctx.getImageData(0, 0, img.width, img.height);
      this.frameRects.set(strip.key, frameBounds(data, img.width, img.height, strip.frameWidth, strip.frameHeight));
    }
  }

  private hitAt(x: number, y: number): ActiveId | null {
    const cands: HitCandidate<ActiveId>[] = [];
    for (const rec of this.records.values()) {
      if (!ACTIVE_IDS.has(rec.id)) continue;
      const obj = rec.placeholder ?? rec.sprite;
      const local = obj.getLocalPoint(x, y);
      let bounds: Rect | null;
      if (rec.placeholder) {
        bounds = { x: 0, y: 0, w: rec.placeholder.width, h: rec.placeholder.height };
      } else {
        const frame = Number(rec.sprite.frame.name);
        bounds = this.frameRects.get(rec.sprite.texture.key)?.[Number.isFinite(frame) ? frame : 0] ?? null;
        // getLocalPoint не отчита flipX: огледалният кадър е обърнат по ширината си.
        if (rec.sprite.flipX) local.x = rec.sprite.frame.width - local.x;
      }
      cands.push({
        id: rec.id as ActiveId,
        visible: obj.visible,
        depth: obj.depth,
        local,
        bounds,
        pad: HIT_PAD / Math.abs(obj.scaleX),
      });
    }
    return pickHit(cands);
  }

  private refreshHover(x: number, y: number): void {
    const id = this.canStartNow ? this.hitAt(x, y) : null;
    if (id === this.hovered) return;
    this.hovered = id;
    for (const rec of this.records.values()) this.applyLook(rec);
  }

  private destroyRecord(rec: SpriteRecord): void {
    rec.sprite.destroy();
    rec.placeholder?.destroy();
    rec.placeholderLabel?.destroy();
    rec.ring?.destroy();
  }

  // ---------------------------------------------------------------------------
  // Register Animations
  // ---------------------------------------------------------------------------
  // Всички анимации от render.ts, включително по обхват от кадри (p2_walk_front, p2_phone_call, p2_talk).
  private registerAnimations(): void {
    for (const def of ANIMS) {
      if (!this.loadedKeys.has(def.texture) || this.anims.exists(def.key)) continue;
      this.anims.create({
        key: def.key,
        frames: this.anims.generateFrameNumbers(def.texture, { frames: def.frames }),
        frameRate: def.frameRate,
        repeat: -1,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Hotkeys & Actions
  // ---------------------------------------------------------------------------
  // Пуска задържането, ако има такова (dur по правилото от раздел 2.2).
  private releaseHolds(): void {
    this.holdInput.release(this.sim);
  }

  // "Hi" само по време на срещата (виж meetBubble.ts). При пауза стои, при ×2 изчезва по-бързо.
  private updateHiBubble(events: SimEvent[], state: SimState): void {
    this.meetBubble = nextMeetBubble(this.meetBubble, events, state);
    const pos = this.meetBubble === 'off' ? null : meetBubblePos(state, this.placeCtx);
    if (pos) this.hiBubble.setPosition(pos.x, pos.y);
    this.hiBubble.setVisible(pos !== null);
  }

  private restartGame(): void {
    this.releaseHolds();
    for (const rec of this.records.values()) {
      this.destroyRecord(rec);
    }
    this.records.clear();

    // Всяко следващо пускане (R или бутонът на екрана "Край") е с до MAX_HOLDS задържания.
    this.holdsEnabledRun = true;
    this.sim = createSim({ holdsEnabled: true, maxHolds: MAX_HOLDS });
    this.accumulator = 0;
    this.isPaused = false;
    this.speedMultiplier = 1;

    this.timeline.reset();
    this.eventLog.reset();
    // Звездите не се нулират (раздел 2.1).
    this.starsPanel.update(this.starStore.stars);
    this.pauseBanner.setVisible(false);
    this.speedBanner.setVisible(false);
    this.endContainer.setVisible(false);
    this.hiBubble.setVisible(false);
    this.meetBubble = 'off';
    this.placeCtx = { p1PassedJ: false };

    this.syncScene(this.sim.state());
  }

  private togglePause(): void {
    this.isPaused = !this.isPaused;
    this.pauseBanner.setVisible(this.isPaused);
  }

  private toggleSpeed(): void {
    this.speedMultiplier = this.speedMultiplier === 1 ? 2 : 1;
    this.speedBanner.setVisible(this.speedMultiplier === 2);
  }

  private toggleDebug(): void {
    this.showDebug = !this.showDebug;
    this.debugGfx.clear();
    for (const lbl of this.debugLabels) lbl.destroy();
    this.debugLabels = [];

    if (!this.showDebug) return;

    // Линиите на пътя през перспективната корекция (roadQ): бордюри, ленти, ос;
    // и средите на тротоарите, по които вървят пешеходците (walkQ).
    for (const line of DEBUG_ROAD_LINES) {
      this.debugGfx.lineStyle(2, line.color, 0.8);
      this.debugGfx.strokePoints(roadLine(line.q, line.walk).map((p) => new Phaser.Math.Vector2(p.x, p.y)), false);
    }

    // Опорните точки на симулацията (anchors.json) след simToBg, в зелено.
    // Трябва да паднат върху червените (bg-anchors.json).
    for (const [id, a] of Object.entries(anchors)) {
      const p = simToBg(a.x, a.y);
      this.debugGfx.lineStyle(2, 0x22c55e, 1);
      this.debugGfx.strokeCircle(p.x, p.y, 6);

      const lbl = this.add
        .text(p.x + 6, p.y + 4, id, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#4ade80',
          backgroundColor: '#000000cc',
          padding: { x: 3, y: 1 },
        })
        .setDepth(9401);
      this.debugLabels.push(lbl);
    }

    // Anchors
    for (const [id, data] of Object.entries(this.anchorsData)) {
      this.debugGfx.fillStyle(0xef4444, 1);
      this.debugGfx.fillCircle(data.x, data.y, 5);

      const lbl = this.add
        .text(data.x + 6, data.y - 6, `${id} (${data.x}, ${data.y})`, {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#ffffff',
          backgroundColor: '#000000cc',
          padding: { x: 3, y: 1 },
        })
        .setDepth(9401);
      this.debugLabels.push(lbl);
    }
  }

  // ---------------------------------------------------------------------------
  // End Screen Modal
  // ---------------------------------------------------------------------------
  private createEndScreen(): void {
    this.endContainer = this.add.container(640, 360).setDepth(9900).setVisible(false);

    const modalBg = this.add.graphics();
    modalBg.fillStyle(0x020617, 0.94);
    modalBg.fillRoundedRect(-240, -200, 480, 400, 12);
    modalBg.lineStyle(2, 0x38bdf8, 1);
    modalBg.strokeRoundedRect(-240, -200, 480, 400, 12);

    const title = this.add
      .text(0, -160, 'RUN COMPLETE', {
        fontFamily: 'monospace',
        fontSize: '28px',
        color: '#f8fafc',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.endStarsText = this.add
      .text(0, -105, 'Stars: 0 / 3', {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#facc15',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    this.endSummaryText = this.add
      .text(0, -55, '', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#cbd5e1',
        align: 'center',
      })
      .setOrigin(0.5);

    // Задържанията на пускането: герой, начало, секунди.
    this.endHoldsText = this.add
      .text(0, -15, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5, 0);

    const btnBg = this.add.graphics();
    btnBg.fillStyle(0x0284c7, 1);
    btnBg.fillRoundedRect(-90, 110, 180, 44, 8);

    const btnText = this.add
      .text(0, 132, 'Play Again (R)', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const hitArea = this.add
      .rectangle(0, 132, 180, 44, 0x000000, 0)
      .setInteractive({ useHandCursor: true });
    hitArea.on('pointerdown', () => this.restartGame());

    this.endContainer.add([modalBg, title, this.endStarsText, this.endSummaryText, this.endHoldsText, btnBg, btnText, hitArea]);
  }

  // Показва натрупаните звезди от всички пускания, не само от това, и задържанията на пускането.
  private showEndScreen(holds: readonly Hold[]): void {
    this.endHoldsText.setText(holdListLines(holds).join('\n'));

    const starCount = this.starStore.count;

    this.endStarsText.setText(`Stars Earned: ${starCount} / 3`);

    let summary = '';
    if (starCount === 3) {
      summary = 'Grandmaster of Chaos! All 3 chain reactions triggered!';
    } else if (starCount > 0) {
      summary = 'Well done! Press R to experiment with other objects.';
    } else {
      summary = 'A peaceful morning... Nothing unusual happened.\nTry delaying an object for 1-3 seconds!';
    }
    this.endSummaryText.setText(summary);

    this.endContainer.setVisible(true);
  }
}
