import { ANIMAL_SPRITE, PLANT_SPRITE } from '../core/species';
import type { AnimalId, CellType, PlantId, Weather } from '../core/types';

export const TERRAIN_SPRITE: Record<CellType, string> = {
  land: 'Ground', grass: 'Grass', water: 'Swamp', snow: 'Snow', sand: 'Sand',
};

export const WEATHER_SPRITE: Record<Weather, string> = {
  sunny: 'Sun', rainy: 'Rain', windy: 'Wind', storm: 'Storm', snowy: 'Snowy',
};

export const spriteUrl = (name: string, ext = 'png') => `./sprites/${name}.${ext}`;

/** Which way the head points in the original picture. "front" sprites are never mirrored. */
export type Facing = 'left' | 'right' | 'front';

export interface Look {
  /** Longest side of the drawn sprite, in cells. Above 1 the sprite rises above its cell. */
  size: number;
  facing: Facing;
}

/**
 * The original pictures fill their 128×128 canvas very differently: a scorpion
 * covered the whole cell and a fox a third of it, so a fox looked smaller than a frog.
 * Every sprite is cropped to its visible pixels and drawn at a size that follows
 * the real animal (squeezed so that the smallest stay readable).
 */
export const ANIMAL_LOOK: Record<AnimalId, Look> = {
  rabbit: { size: 0.5, facing: 'left' },
  frog: { size: 0.42, facing: 'front' },
  fish: { size: 0.5, facing: 'right' },
  scorpion: { size: 0.46, facing: 'front' },
  chamaeleon: { size: 0.52, facing: 'right' },
  fox: { size: 0.6, facing: 'front' },
  penguin: { size: 0.62, facing: 'front' },
  snake: { size: 0.62, facing: 'front' },
  hog: { size: 0.72, facing: 'right' },
  kangaroo: { size: 0.8, facing: 'right' },
  wolf: { size: 0.82, facing: 'left' },
  seal: { size: 0.86, facing: 'left' },
  panther: { size: 0.92, facing: 'left' },
  camel: { size: 1, facing: 'left' },
  moose: { size: 1.02, facing: 'right' },
  bear: { size: 1, facing: 'front' },
  polarBear: { size: 1.05, facing: 'left' },
  crocodile: { size: 1.05, facing: 'right' },
  giraffe: { size: 1.2, facing: 'front' },
  yeti: { size: 1.3, facing: 'front' },
};

export const PLANT_LOOK: Record<PlantId, Look> = {
  strawberry: { size: 0.5, facing: 'front' },
  crowsEye: { size: 0.5, facing: 'front' },
  wolfberry: { size: 0.5, facing: 'front' },
  blueberry: { size: 0.58, facing: 'front' },
  tumbleweed: { size: 0.56, facing: 'front' },
  cactus: { size: 0.85, facing: 'front' },
  birch: { size: 1.25, facing: 'front' },
  spruce: { size: 1.3, facing: 'front' },
  palm: { size: 1.3, facing: 'front' },
};

interface Loaded {
  img: HTMLImageElement;
  /** Visible part of the picture: x, y, width, height. */
  crop: [number, number, number, number];
}

const images = new Map<string, Loaded>();
/** Pre-scaled copies, keyed by "name@WxH[f]", so drawing many sprites per frame stays cheap. */
const scaled = new Map<string, HTMLCanvasElement>();

/** Bounding box of the pixels that aren't (almost) transparent. */
function measure(img: HTMLImageElement): [number, number, number, number] {
  const w = img.naturalWidth, h = img.naturalHeight;
  try {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] > 24) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return [0, 0, w, h];
    return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  } catch {
    // A tainted canvas (file:// in some browsers): fall back to the full picture
    return [0, 0, w, h];
  }
}

/** Loads every sprite used by the map. Resolves even if some images fail. */
export function loadSprites(): Promise<void> {
  const names = [
    ...Object.values(ANIMAL_SPRITE), ...Object.values(PLANT_SPRITE), ...Object.values(TERRAIN_SPRITE),
  ];
  return Promise.all(names.map((name) => new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      images.set(name, { img, crop: measure(img) });
      resolve();
    };
    img.onerror = () => resolve();
    img.src = spriteUrl(name);
  }))).then(() => undefined);
}

/** Aspect ratio (width / height) of the visible part of a sprite. */
export function spriteAspect(name: string): number {
  const s = images.get(name);
  return s ? s.crop[2] / s.crop[3] : 1;
}

/** A tile-sized copy of a terrain picture (uncropped). */
export function tile(name: string, size: number): CanvasImageSource | null {
  return scaledCopy(name, size, size, false, false);
}

/**
 * The visible part of a sprite fitted into a box whose longest side is `longest`
 * device pixels, optionally mirrored. Returns the image and its size.
 */
export function fitted(name: string, longest: number, flip = false): { img: CanvasImageSource; w: number; h: number } | null {
  const aspect = spriteAspect(name);
  const w = Math.max(1, Math.round(aspect >= 1 ? longest : longest * aspect));
  const h = Math.max(1, Math.round(aspect >= 1 ? longest / aspect : longest));
  const img = scaledCopy(name, w, h, flip, true);
  return img ? { img, w, h } : null;
}

function scaledCopy(name: string, w: number, h: number, flip: boolean, crop: boolean): HTMLCanvasElement | null {
  const key = `${name}@${w}x${h}${flip ? 'f' : ''}${crop ? 'c' : ''}`;
  const hit = scaled.get(key);
  if (hit) return hit;
  const s = images.get(name);
  if (!s) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  if (flip) { g.translate(w, 0); g.scale(-1, 1); }
  const [sx, sy, sw, sh] = crop ? s.crop : [0, 0, s.img.naturalWidth, s.img.naturalHeight];
  g.drawImage(s.img, sx, sy, sw, sh, 0, 0, w, h);
  scaled.set(key, c);
  return c;
}

const iconUrls = new Map<string, string>();

/**
 * URL of a sprite cropped to its visible pixels and centred on a square, for
 * palettes and info cards (the originals have wide empty margins). Falls back to
 * the original file until the sprites have loaded.
 */
export function iconUrl(name: string): string {
  const hit = iconUrls.get(name);
  if (hit) return hit;
  const f = images.has(name) ? fitted(name, 96) : null;
  if (!f) return spriteUrl(name);
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  c.getContext('2d')!.drawImage(f.img, Math.round((96 - f.w) / 2), Math.round((96 - f.h) / 2));
  try {
    const url = c.toDataURL('image/png');
    iconUrls.set(name, url);
    return url;
  } catch {
    return spriteUrl(name);
  }
}

export function clearSpriteCache(): void {
  scaled.clear();
}
