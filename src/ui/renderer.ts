import { ANIMAL_SPRITE, PLANT_SPRITE } from '../core/species';
import type { World } from '../core/world';
import { TERRAIN_SPRITE, clearSpriteCache, sprite, spriteUrl } from './sprites';

export type Highlight = { x: number; y: number; kind: 'ok' | 'replace' | 'invalid' | 'erase' } | null;

const WEATHER_TINT: Partial<Record<World['weather'], string>> = {
  rainy: 'rgba(40, 80, 140, 0.10)',
  storm: 'rgba(20, 20, 50, 0.22)',
  snowy: 'rgba(235, 245, 255, 0.18)',
  sunny: 'rgba(255, 220, 120, 0.06)',
};

const HIGHLIGHT: Record<NonNullable<Highlight>['kind'], string> = {
  ok: 'rgba(37, 125, 224, 0.45)',
  replace: 'rgba(242, 166, 0, 0.5)',
  invalid: 'rgba(220, 60, 61, 0.5)',
  erase: 'rgba(220, 60, 61, 0.35)',
};

/**
 * Draws the world on a canvas. Terrain is cached in an offscreen canvas and only
 * redrawn when it changes; animals glide between their previous and current cell.
 */
export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fx: HTMLElement;
  private readonly fxImages = new Map<number, HTMLImageElement>();
  private terrain = document.createElement('canvas');
  private terrainKey = '';

  /** CSS pixels per cell. */
  cell = 16;
  private dpr = 1;
  showBars = true;

  constructor(private readonly stage: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'world-canvas';
    this.ctx = this.canvas.getContext('2d')!;
    this.fx = document.createElement('div');
    this.fx.className = 'fx-layer';
    this.fx.setAttribute('aria-hidden', 'true');
    stage.append(this.canvas, this.fx);
  }

  /** Fits the map into the stage. Call on resize and when a new world starts. */
  layout(world: World): void {
    const rect = this.stage.getBoundingClientRect();
    const cell = Math.max(4, Math.floor(Math.min(rect.width / world.width, rect.height / world.height)));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (cell === this.cell && dpr === this.dpr && this.canvas.width === Math.round(world.width * cell * dpr)) return;
    this.cell = cell;
    this.dpr = dpr;
    const w = world.width * cell, h = world.height * cell;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.fx.style.width = `${w}px`;
    this.fx.style.height = `${h}px`;
    this.terrainKey = '';
    clearSpriteCache();
  }

  /** Converts a pointer position to a cell, or null outside the map. */
  cellAt(world: World, clientX: number, clientY: number): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - r.left) / this.cell);
    const y = Math.floor((clientY - r.top) / this.cell);
    return world.inBounds(x, y) ? { x, y } : null;
  }

  private drawTerrain(world: World): void {
    const key = `${world.terrainVersion}:${this.cell}:${this.dpr}:${world.width}x${world.height}`;
    if (key === this.terrainKey) return;
    this.terrainKey = key;
    const px = Math.round(this.cell * this.dpr);
    this.terrain.width = world.width * px;
    this.terrain.height = world.height * px;
    const g = this.terrain.getContext('2d')!;
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const img = sprite(TERRAIN_SPRITE[world.getCell(x, y)], px);
        if (img) g.drawImage(img, x * px, y * px);
      }
    }
  }

  /**
   * @param progress 0..1 — how far animals have moved from their previous cell.
   */
  draw(world: World, progress: number, hover: Highlight, selected: { x: number; y: number } | null): void {
    const { ctx } = this;
    const px = Math.round(this.cell * this.dpr);
    this.drawTerrain(world);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.terrain, 0, 0);

    for (const p of world.plants.values()) {
      const img = sprite(PLANT_SPRITE[p.species], px);
      if (img) ctx.drawImage(img, p.x * px, p.y * px);
    }

    const ease = progress < 1 ? 1 - (1 - progress) * (1 - progress) : 1;
    for (const a of world.animals.values()) {
      const x = (a.prevX + (a.x - a.prevX) * ease) * px;
      const y = (a.prevY + (a.y - a.prevY) * ease) * px;
      const img = sprite(ANIMAL_SPRITE[a.species], px);
      if (img) ctx.drawImage(img, x, y);
      if (this.showBars && px >= 12) {
        const bw = px * 0.7, bh = Math.max(2, px * 0.08);
        const bx = x + (px - bw) / 2, by = y + px - bh - 1;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = a.health > 60 ? '#0aac23' : a.health > 30 ? '#fbb315' : '#dc3c3d';
        ctx.fillRect(bx, by, (bw * a.health) / 100, bh);
      }
    }

    const tint = WEATHER_TINT[world.weather];
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    if (selected) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, this.dpr * 2);
      ctx.strokeRect(selected.x * px + 1, selected.y * px + 1, px - 2, px - 2);
      ctx.strokeStyle = '#191919';
      ctx.lineWidth = Math.max(1, this.dpr);
      ctx.strokeRect(selected.x * px - 1, selected.y * px - 1, px + 2, px + 2);
    }
    if (hover) {
      ctx.fillStyle = HIGHLIGHT[hover.kind];
      ctx.fillRect(hover.x * px, hover.y * px, px, px);
    }

    this.syncEffects(world);
  }

  /** Animated GIFs for battles and mating live in DOM <img> elements over the canvas. */
  private syncEffects(world: World): void {
    const alive = new Set<number>();
    for (const ev of world.events.values()) {
      alive.add(ev.id);
      let img = this.fxImages.get(ev.id);
      if (!img) {
        img = document.createElement('img');
        img.src = spriteUrl(ev.kind === 'battle' ? 'Battle' : 'Reproduce', 'gif');
        img.alt = '';
        this.fx.append(img);
        this.fxImages.set(ev.id, img);
      }
      img.style.left = `${ev.x * this.cell}px`;
      img.style.top = `${ev.y * this.cell}px`;
      img.style.width = img.style.height = `${this.cell}px`;
    }
    for (const [id, img] of this.fxImages) {
      if (!alive.has(id)) { img.remove(); this.fxImages.delete(id); }
    }
  }

  clearEffects(): void {
    for (const img of this.fxImages.values()) img.remove();
    this.fxImages.clear();
  }
}
