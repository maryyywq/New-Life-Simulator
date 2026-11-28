import { ANIMAL_SPRITE, PLANT_SPRITE } from '../core/species';
import type { CellType, Weather } from '../core/types';

export const TERRAIN_SPRITE: Record<CellType, string> = {
  land: 'Ground', grass: 'Grass', water: 'Swamp', snow: 'Snow', sand: 'Sand',
};

export const WEATHER_SPRITE: Record<Weather, string> = {
  sunny: 'Sun', rainy: 'Rain', windy: 'Wind', storm: 'Storm', snowy: 'Snowy',
};

export const spriteUrl = (name: string, ext = 'png') => `./sprites/${name}.${ext}`;

const images = new Map<string, HTMLImageElement>();
/** Pre-scaled copies, keyed by "name@size", so drawing many sprites per frame stays cheap. */
const scaled = new Map<string, HTMLCanvasElement>();

/** Loads every sprite used by the map. Resolves even if some images fail. */
export function loadSprites(): Promise<void> {
  const names = [
    ...Object.values(ANIMAL_SPRITE), ...Object.values(PLANT_SPRITE), ...Object.values(TERRAIN_SPRITE),
  ];
  return Promise.all(names.map((name) => new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = spriteUrl(name);
    images.set(name, img);
  }))).then(() => undefined);
}

/** Returns the sprite scaled to `size` device pixels (cached). */
export function sprite(name: string, size: number): CanvasImageSource | null {
  const key = `${name}@${size}`;
  const hit = scaled.get(key);
  if (hit) return hit;
  const img = images.get(name);
  if (!img || !img.complete || !img.naturalWidth) return null;
  const c = document.createElement('canvas');
  c.width = c.height = Math.max(1, size);
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, c.width, c.height);
  scaled.set(key, c);
  return c;
}

export function clearSpriteCache(): void {
  scaled.clear();
}
