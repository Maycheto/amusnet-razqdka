// ============================================================
// src/game/ui/HoldRing.ts
// 3-segment circular gauge + counter for active hold actions
// ============================================================

import Phaser from 'phaser';

const SEG_COLOURS = [0x38bdf8, 0x0ea5e9, 0x0284c7] as const;
const RING_WIDTH = 6;
const RING_RADIUS = 38;
const SEGMENT_GAP_DEG = 8;
const SEGMENT_SPAN_DEG = 120 - SEGMENT_GAP_DEG;

const SEG_STARTS_DEG = [
  -90, // Top: 0..1s
  -90 + 120, // Bottom-Right: 1..2s
  -90 + 240, // Bottom-Left: 2..3s
] as const;

function deg2rad(d: number): number {
  return (d * Math.PI) / 180;
}

export class HoldRing {
  private gfx: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.gfx = scene.add.graphics();
    this.gfx.setDepth(9000);

    this.label = scene.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '22px',
        color: '#38bdf8',
        stroke: '#000000',
        strokeThickness: 5,
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(9001)
      .setVisible(false);
  }

  public update(
    x: number,
    y: number,
    halfHeight: number,
    progress: number,
    visible: boolean
  ): void {
    this.gfx.clear();
    this.label.setVisible(false);

    if (!visible || progress <= 0) return;

    // Center above ground anchor
    const cx = x;
    const cy = y - halfHeight;

    const counter = Math.min(3, Math.floor(progress) + 1);

    // Draw background dim segments
    for (let seg = 0; seg < 3; seg++) {
      const segStart = deg2rad(SEG_STARTS_DEG[seg] + SEGMENT_GAP_DEG / 2);
      const segFull = deg2rad(SEGMENT_SPAN_DEG);

      this.gfx.lineStyle(RING_WIDTH, 0x1e293b, 0.7);
      this.gfx.beginPath();
      this.gfx.arc(cx, cy, RING_RADIUS, segStart, segStart + segFull, false);
      this.gfx.strokePath();
    }

    // Draw active filled progress
    for (let seg = 0; seg < 3; seg++) {
      const segStart = deg2rad(SEG_STARTS_DEG[seg] + SEGMENT_GAP_DEG / 2);
      const segFull = deg2rad(SEGMENT_SPAN_DEG);

      const segProgress = Math.max(0, Math.min(1, progress - seg));
      if (segProgress <= 0) continue;

      const fillAngle = segFull * segProgress;

      this.gfx.lineStyle(RING_WIDTH, SEG_COLOURS[seg], 1);
      this.gfx.beginPath();
      this.gfx.arc(cx, cy, RING_RADIUS, segStart, segStart + fillAngle, false);
      this.gfx.strokePath();
    }

    this.label.setText(`${counter}`).setPosition(cx, cy).setVisible(true);
  }

  public destroy(): void {
    this.gfx.destroy();
    this.label.destroy();
  }
}
