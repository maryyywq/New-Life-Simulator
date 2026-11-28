import { ANIMALS, ANIMAL_SPRITE, PLANTS, PLANT_SPRITE } from '../core/species';
import { YEAR_TICKS, type Animal, type Plant } from '../core/types';
import { COMPASS, type World } from '../core/world';
import { ANIMAL_LOOK, PLANT_LOOK, TERRAIN_SPRITE, clearSpriteCache, fitted, spriteUrl, tile } from './sprites';

export type Highlight = { x: number; y: number; kind: 'ok' | 'replace' | 'invalid' | 'erase' } | null;

const WEATHER_TINT: Partial<Record<World['weather'], string>> = {
  rainy: 'rgba(40, 80, 140, 0.10)',
  storm: 'rgba(20, 20, 50, 0.24)',
  snowy: 'rgba(235, 245, 255, 0.16)',
  sunny: 'rgba(255, 220, 120, 0.06)',
};

const HIGHLIGHT: Record<NonNullable<Highlight>['kind'], string> = {
  ok: 'rgba(37, 125, 224, 0.45)',
  replace: 'rgba(242, 166, 0, 0.5)',
  invalid: 'rgba(220, 60, 61, 0.5)',
  erase: 'rgba(220, 60, 61, 0.35)',
};

/** Where an animal's feet are inside its cell (0 = top, 1 = bottom). */
const FOOT = 0.86;
/** How much of a swimming animal shows above the water. */
const ABOVE_WATER = 0.7;

/** Cheap deterministic hash of two integers into [0, 1). */
function hash(x: number, y: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

type Drawable =
  | { order: number; kind: 'plant'; p: Plant }
  | { order: number; kind: 'animal'; a: Animal; fx: number; fy: number; moving: boolean };

/**
 * Draws the world on a canvas. Terrain is cached in an offscreen canvas and only
 * redrawn when it changes. Animals and plants are drawn back to front with their
 * real proportions, so a tree hides what stands behind it and a rabbit peeks out of a bush.
 */
export class Renderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fx: HTMLElement;
  private readonly fxImages = new Map<number, HTMLImageElement>();
  private terrain = document.createElement('canvas');
  private terrainKey = '';
  /** Last horizontal direction of each animal: true = right. Keeps facing when moving straight up/down. */
  private readonly facingRight = new Map<number, boolean>();
  private readonly reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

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

  // =====================================================================
  //  Terrain
  // =====================================================================

  /**
   * Tiles are turned and shaded per cell, so the map doesn't look like a grid of
   * identical squares, and shores get a wet edge and a line of foam.
   */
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
        const type = world.getCell(x, y);
        const img = tile(TERRAIN_SPRITE[type], px);
        if (!img) continue;
        const r = hash(x, y);
        g.save();
        g.translate(x * px + px / 2, y * px + px / 2);
        // Water has a wave direction, so it is only mirrored; other tiles can be turned
        if (type === 'water') { if (r < 0.5) g.scale(-1, 1); }
        else g.rotate(Math.floor(r * 4) * (Math.PI / 2));
        g.drawImage(img, -px / 2, -px / 2);
        g.restore();
        const shade = hash(y + 101, x + 17) - 0.5;
        g.fillStyle = shade > 0 ? `rgba(255,255,255,${shade * 0.08})` : `rgba(0,0,0,${-shade * 0.1})`;
        g.fillRect(x * px, y * px, px, px);
      }
    }
    // Shores
    const edge = Math.max(1, Math.round(px * 0.09));
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        const water = world.getCell(x, y) === 'water';
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx, ny = y + dy;
          if (!world.inBounds(nx, ny) || (world.getCell(nx, ny) === 'water') === water) continue;
          g.fillStyle = water ? 'rgba(255,255,255,0.28)' : 'rgba(40,30,20,0.28)';
          const ex = dx === 1 ? (x + 1) * px - edge : x * px;
          const ey = dy === 1 ? (y + 1) * px - edge : y * px;
          g.fillRect(ex, ey, dx ? edge : px, dy ? edge : px);
        }
      }
    }
  }

  /** Water with plenty of algae looks greener; grazed-out water turns clear. */
  private drawAlgae(world: World, px: number): void {
    const { ctx } = this;
    for (let y = 0; y < world.height; y++) {
      for (let x = 0; x < world.width; x++) {
        if (world.getCell(x, y) !== 'water') continue;
        const v = world.algae[y * world.width + x] / 100;
        ctx.fillStyle = `rgba(70, 150, 60, ${0.05 + v * 0.22})`;
        ctx.fillRect(x * px, y * px, px, px);
      }
    }
  }

  // =====================================================================
  //  Frame
  // =====================================================================

  /**
   * @param progress 0..1 — how far animals have moved from their previous cell.
   */
  draw(world: World, progress: number, hover: Highlight, selected: { x: number; y: number } | null): void {
    const { ctx } = this;
    const px = Math.round(this.cell * this.dpr);
    const now = performance.now();
    this.drawTerrain(world);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.terrain, 0, 0);
    this.drawAlgae(world, px);

    // Collect everything that stands on the map and sort it back to front
    const ease = progress < 1 ? 1 - (1 - progress) * (1 - progress) : 1;
    const items: Drawable[] = [];
    for (const p of world.plants.values()) items.push({ order: p.y + 0.5, kind: 'plant', p });
    for (const a of world.animals.values()) {
      const fx = a.prevX + (a.x - a.prevX) * ease;
      const fy = a.prevY + (a.y - a.prevY) * ease;
      const moving = progress < 1 && (a.prevX !== a.x || a.prevY !== a.y);
      // An animal hiding in a bush is drawn first, so the leaves cover it
      const order = (world.isHidden(a) && !moving ? a.y + 0.49 : fy + 0.51);
      items.push({ order, kind: 'animal', a, fx, fy, moving });
    }
    items.sort((p, q) => p.order - q.order);

    for (const it of items) if (it.kind === 'animal') this.drawShadow(world, it, px);
    for (const it of items) {
      if (it.kind === 'plant') this.drawPlant(it.p, px);
      else this.drawAnimal(world, it, px, ease, now);
    }

    const tint = WEATHER_TINT[world.weather];
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    if (!this.reducedMotion) this.drawWeather(world, now);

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
    if (this.facingRight.size > world.animals.size * 2 + 64) {
      for (const id of this.facingRight.keys()) if (!world.animals.has(id)) this.facingRight.delete(id);
    }
  }

  /** Plants grow: saplings are small, and a grazed-down bush shrinks until it regrows. */
  private drawPlant(p: Plant, px: number): void {
    const s = PLANTS[p.species];
    const look = PLANT_LOOK[p.species];
    const years = p.ageTicks / YEAR_TICKS;
    const growth = s.tree ? 0.4 + 0.6 * Math.min(1, years / 4) : 0.6 + 0.4 * Math.min(1, p.health / 70);
    const longest = Math.max(2, Math.round(px * look.size * growth));
    // A gentle per-plant variation so a meadow of strawberries isn't a stamp
    const flip = hash(p.id, 7) < 0.5;
    const f = fitted(PLANT_SPRITE[p.species], longest, flip);
    if (!f) return;
    const cx = (p.x + 0.5) * px;
    const base = (p.y + (s.tree ? 0.95 : 0.9)) * px;
    if (s.tree) {
      this.ctx.fillStyle = 'rgba(0,0,0,0.16)';
      this.ctx.beginPath();
      this.ctx.ellipse(cx, base - px * 0.02, f.w * 0.32, px * 0.09, 0, 0, Math.PI * 2);
      this.ctx.fill();
    }
    this.ctx.drawImage(f.img, Math.round(cx - f.w / 2), Math.round(base - f.h));
  }

  /** Visual size of an animal: its species' size, smaller while young. */
  private animalLongest(a: Animal, px: number): number {
    const s = ANIMALS[a.species];
    const grown = s.maturityAge > 0 ? Math.min(1, a.ageTicks / YEAR_TICKS / s.maturityAge) : 1;
    return Math.max(2, Math.round(px * ANIMAL_LOOK[a.species].size * (0.55 + 0.45 * grown)));
  }

  private drawShadow(world: World, it: Extract<Drawable, { kind: 'animal' }>, px: number): void {
    if (world.getCell(it.a.x, it.a.y) === 'water') return;
    const longest = this.animalLongest(it.a, px);
    const { ctx } = this;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse((it.fx + 0.5) * px, (it.fy + FOOT) * px, Math.max(2, longest * 0.32), Math.max(1, px * 0.08), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawAnimal(world: World, it: Extract<Drawable, { kind: 'animal' }>, px: number, ease: number, now: number): void {
    const { ctx } = this;
    const a = it.a;
    const look = ANIMAL_LOOK[a.species];

    // Face the way it is going
    const dx = a.heading >= 0 ? COMPASS[a.heading][0] : 0;
    if (dx) this.facingRight.set(a.id, dx > 0);
    const right = this.facingRight.get(a.id) ?? hash(a.id, 3) < 0.5;
    const flip = (look.facing === 'left' && right) || (look.facing === 'right' && !right);

    const longest = this.animalLongest(a, px);
    const f = fitted(ANIMAL_SPRITE[a.species], longest, flip);
    if (!f) return;

    const inWater = world.getCell(a.x, a.y) === 'water';
    const phase = a.id * 1.7;
    let lift = 0, squash = 1;
    if (it.moving && !inWater) lift = Math.sin(Math.PI * ease) * px * 0.12; // a little hop per step
    else if (inWater) lift = Math.sin(now / 520 + phase) * px * 0.03; // bobbing on the water
    else if (a.intent === 'rest' && !this.reducedMotion) squash = 1 + Math.sin(now / 650 + phase) * 0.025; // breathing

    const cx = (it.fx + 0.5) * px;
    const base = (it.fy + FOOT) * px - lift;
    const h = f.h * squash;
    const x = Math.round(cx - f.w / 2);
    const y = Math.round(base - h);

    if (inWater && a.species !== 'fish') {
      // Swimming: only the upper part shows above the water
      const visible = h * ABOVE_WATER;
      const sy = y + (h - visible);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 2, y - px, f.w + 4, visible + (sy - y) + px);
      ctx.clip();
      ctx.drawImage(f.img, x, sy, f.w, h);
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1, px * 0.04);
      ctx.beginPath();
      ctx.ellipse(cx, sy + visible, f.w * 0.45, Math.max(1, px * 0.05), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (a.species === 'fish') {
      ctx.globalAlpha = 0.82;
      ctx.drawImage(f.img, x, y - px * 0.2, f.w, h);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(f.img, x, y, f.w, h);
    }

    if (this.showBars && px >= 12) {
      const bw = px * 0.62, bh = Math.max(2, px * 0.07);
      const bx = cx - bw / 2, by = (it.fy + 1) * px - bh - 1;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = a.health > 60 ? '#0aac23' : a.health > 30 ? '#fbb315' : '#dc3c3d';
      ctx.fillRect(bx, by, (bw * Math.max(0, a.health)) / 100, bh);
    }
  }

  // =====================================================================
  //  Weather
  // =====================================================================

  /** Falling rain and snow, wind streaks and lightning. Positions come from time, so no state is kept. */
  private drawWeather(world: World, now: number): void {
    const { ctx } = this;
    const W = this.canvas.width, H = this.canvas.height;
    const cells = world.width * world.height;
    const d = this.dpr;
    const wrap = (v: number, m: number) => ((v % m) + m) % m;
    switch (world.weather) {
      case 'rainy':
      case 'storm': {
        const storm = world.weather === 'storm';
        const n = Math.min(600, Math.round(cells * (storm ? 0.9 : 0.45)));
        const slant = storm ? 0.35 : 0.12;
        ctx.strokeStyle = storm ? 'rgba(190,205,235,0.5)' : 'rgba(170,200,255,0.45)';
        ctx.lineWidth = Math.max(1, d);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const speed = (0.55 + hash(i, 1) * 0.35) * d;
          const len = (6 + hash(i, 2) * 6) * d;
          const y = wrap(hash(i, 3) * H + now * speed, H + len) - len;
          const x = wrap(hash(i, 4) * W - y * slant, W);
          ctx.moveTo(x, y);
          ctx.lineTo(x - len * slant, y + len);
        }
        ctx.stroke();
        if (storm) {
          // Occasional lightning flash
          const slot = Math.floor(now / 2600);
          const t = now - slot * 2600;
          if (hash(slot, 9) < 0.3 && t < 140) {
            ctx.fillStyle = `rgba(255,255,255,${0.28 * (1 - t / 140)})`;
            ctx.fillRect(0, 0, W, H);
          }
        }
        break;
      }
      case 'snowy': {
        const n = Math.min(500, Math.round(cells * 0.5));
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < n; i++) {
          const r = (0.8 + hash(i, 5) * 1.6) * d;
          const y = wrap(hash(i, 6) * H + now * (0.04 + hash(i, 7) * 0.05) * d, H + 8) - 4;
          const x = wrap(hash(i, 8) * W + Math.sin(now / 900 + i) * 6 * d, W);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'windy': {
        const n = Math.min(120, Math.round(cells * 0.08));
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = Math.max(1, d);
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const len = (14 + hash(i, 10) * 26) * d;
          const x = wrap(hash(i, 11) * W + now * (0.5 + hash(i, 12) * 0.4) * d, W + len) - len;
          const y = hash(i, 13) * H + Math.sin(now / 300 + i) * 2 * d;
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + len / 2, y - 3 * d, x + len, y);
        }
        ctx.stroke();
        break;
      }
      default:
        break;
    }
  }

  // =====================================================================
  //  Battle and mating animations
  // =====================================================================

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
