import type { AnimalId, PlantId } from './types';

/**
 * Every species is described by data instead of 20 near-identical classes.
 * Numbers (maturity, strength, escape, lifespan, litter size) come from the original unless noted.
 */
export interface AnimalSpecies {
  id: AnimalId;
  diet: 'herbivore' | 'carnivore';
  /** Maturity age, years. */
  maturityAge: number;
  /** Minimum health to breed. */
  reproduceHealth: number;
  baseStrength: number;
  /** Base chance to escape a lost battle (0..1). */
  escapeProbability: number;
  /** Maximum age, years. */
  maxAge: number;
  minLitter: number;
  maxLitter: number;
  /** Can appear (be born / be placed) on land / in water. */
  spawnLand: boolean;
  spawnWater: boolean;
  /** Can enter water. Walking on land is allowed for whoever can spawn on land. */
  swims: boolean;
  /** Does not freeze during snowfall. */
  coldResistant: boolean;
  /** What a predator can eat. Unset means any other species (except the yeti). */
  prey?: AnimalId[];
  /** Venom applied to the victim after a bite. */
  venom?: { damage: number; ticks: number };
  /** Herbivore that feeds on algae while standing in water. */
  grazesWater?: boolean;
  /** Can reach tree foliage. */
  eatsTrees?: boolean;
  /**
   * Top predator: breeds slower, tolerates fewer neighbours of its kind and gets
   * hungry slower. Without this, predators eat all prey within a few hundred ticks.
   */
  apex?: boolean;
  /** Eats thorny plants (cactus) without taking damage. */
  ignoresThorns?: boolean;
  /** Secret animal: never ages, starves, freezes or gets poisoned. */
  secret?: boolean;
}

export interface PlantSpecies {
  id: PlantId;
  /** Maximum age, years. */
  maxAge: number;
  /** Damage when eaten. With poisonTicks > 0 it is poison (damage every tick), otherwise one-off (thorns). */
  damage: number;
  poisonTicks: number;
  spawnLand: boolean;
  spawnWater: boolean;
  coldResistant: boolean;
  /** Ticks that must pass between seedings. */
  seedInterval: number;
  /** Whether it reproduces at all. */
  seeds: boolean;
  /** Tumbleweed: rolls with the wind. */
  tumbles?: boolean;
  tree?: boolean;
  /** Its fruit can be eaten by every herbivore. */
  fruits?: boolean;
}

const A = (s: AnimalSpecies) => s;

export const ANIMALS: Record<AnimalId, AnimalSpecies> = {
  rabbit: A({ id: 'rabbit', diet: 'herbivore', maturityAge: 1, reproduceHealth: 40, baseStrength: 10, escapeProbability: 0.9, maxAge: 10, minLitter: 1, maxLitter: 8, spawnLand: true, spawnWater: false, swims: false, coldResistant: true }),
  moose: A({ id: 'moose', diet: 'herbivore', maturityAge: 3, reproduceHealth: 55, baseStrength: 25, escapeProbability: 0.5, maxAge: 60, minLitter: 1, maxLitter: 2, spawnLand: true, spawnWater: false, swims: false, coldResistant: true, eatsTrees: true }),
  giraffe: A({ id: 'giraffe', diet: 'herbivore', maturityAge: 4, reproduceHealth: 55, baseStrength: 25, escapeProbability: 0.4, maxAge: 35, minLitter: 1, maxLitter: 3, spawnLand: true, spawnWater: false, swims: false, coldResistant: false, eatsTrees: true }),
  kangaroo: A({ id: 'kangaroo', diet: 'herbivore', maturityAge: 1, reproduceHealth: 55, baseStrength: 20, escapeProbability: 0.8, maxAge: 25, minLitter: 1, maxLitter: 2, spawnLand: true, spawnWater: false, swims: false, coldResistant: false }),
  hog: A({ id: 'hog', diet: 'herbivore', maturityAge: 3, reproduceHealth: 45, baseStrength: 25, escapeProbability: 0.6, maxAge: 30, minLitter: 1, maxLitter: 11, spawnLand: true, spawnWater: false, swims: false, coldResistant: false }),
  camel: A({ id: 'camel', diet: 'herbivore', maturityAge: 5, reproduceHealth: 40, baseStrength: 15, escapeProbability: 0.3, maxAge: 40, minLitter: 1, maxLitter: 1, spawnLand: true, spawnWater: false, swims: false, coldResistant: false, eatsTrees: true, ignoresThorns: true }),
  frog: A({ id: 'frog', diet: 'herbivore', maturityAge: 4, reproduceHealth: 40, baseStrength: 6, escapeProbability: 0.8, maxAge: 10, minLitter: 1, maxLitter: 10, spawnLand: true, spawnWater: true, swims: true, coldResistant: false, grazesWater: true }),
  // In the original fish were predators that even attacked crocodiles. Now they feed
  // on algae and are food for penguins, seals, crocodiles and snakes.
  fish: A({ id: 'fish', diet: 'herbivore', maturityAge: 1, reproduceHealth: 20, baseStrength: 5, escapeProbability: 0.1, maxAge: 8, minLitter: 2, maxLitter: 5, spawnLand: false, spawnWater: true, swims: true, coldResistant: true, grazesWater: true }),

  bear: A({ id: 'bear', diet: 'carnivore', maturityAge: 10, reproduceHealth: 50, baseStrength: 70, escapeProbability: 0.2, maxAge: 40, minLitter: 1, maxLitter: 5, spawnLand: true, spawnWater: false, swims: true, coldResistant: true, apex: true }),
  panther: A({ id: 'panther', diet: 'carnivore', maturityAge: 3, reproduceHealth: 60, baseStrength: 75, escapeProbability: 0.6, maxAge: 15, minLitter: 1, maxLitter: 5, spawnLand: true, spawnWater: false, swims: false, coldResistant: false, apex: true }),
  wolf: A({ id: 'wolf', diet: 'carnivore', maturityAge: 3, reproduceHealth: 60, baseStrength: 40, escapeProbability: 0.4, maxAge: 20, minLitter: 1, maxLitter: 10, spawnLand: true, spawnWater: false, swims: false, coldResistant: true, apex: true }),
  fox: A({ id: 'fox', diet: 'carnivore', maturityAge: 2, reproduceHealth: 40, baseStrength: 15, escapeProbability: 0.7, maxAge: 40, minLitter: 1, maxLitter: 8, spawnLand: true, spawnWater: false, swims: false, coldResistant: true, prey: ['rabbit', 'frog', 'chamaeleon'] }),
  crocodile: A({ id: 'crocodile', diet: 'carnivore', maturityAge: 8, reproduceHealth: 45, baseStrength: 80, escapeProbability: 0.3, maxAge: 65, minLitter: 1, maxLitter: 12, spawnLand: false, spawnWater: true, swims: true, coldResistant: false, apex: true }),
  snake: A({ id: 'snake', diet: 'carnivore', maturityAge: 2, reproduceHealth: 30, baseStrength: 30, escapeProbability: 0.5, maxAge: 15, minLitter: 1, maxLitter: 8, spawnLand: true, spawnWater: true, swims: true, coldResistant: false, prey: ['rabbit', 'frog', 'fish', 'chamaeleon', 'scorpion'], venom: { damage: 2, ticks: 5 }, apex: true }),
  scorpion: A({ id: 'scorpion', diet: 'carnivore', maturityAge: 3, reproduceHealth: 30, baseStrength: 20, escapeProbability: 0.3, maxAge: 10, minLitter: 1, maxLitter: 4, spawnLand: true, spawnWater: false, swims: false, coldResistant: false, prey: ['chamaeleon', 'rabbit', 'snake'], venom: { damage: 5, ticks: 5 } }),
  chamaeleon: A({ id: 'chamaeleon', diet: 'carnivore', maturityAge: 2, reproduceHealth: 20, baseStrength: 10, escapeProbability: 0.95, maxAge: 20, minLitter: 1, maxLitter: 3, spawnLand: true, spawnWater: false, swims: false, coldResistant: false, prey: ['scorpion'] }),
  penguin: A({ id: 'penguin', diet: 'carnivore', maturityAge: 2, reproduceHealth: 30, baseStrength: 15, escapeProbability: 0.3, maxAge: 15, minLitter: 1, maxLitter: 3, spawnLand: true, spawnWater: true, swims: true, coldResistant: true, prey: ['fish'] }),
  seal: A({ id: 'seal', diet: 'carnivore', maturityAge: 3, reproduceHealth: 30, baseStrength: 20, escapeProbability: 0.25, maxAge: 25, minLitter: 1, maxLitter: 4, spawnLand: true, spawnWater: true, swims: true, coldResistant: true, prey: ['fish'], apex: true }),
  polarBear: A({ id: 'polarBear', diet: 'carnivore', maturityAge: 8, reproduceHealth: 50, baseStrength: 80, escapeProbability: 0.15, maxAge: 40, minLitter: 1, maxLitter: 3, spawnLand: true, spawnWater: false, swims: false, coldResistant: true, apex: true }),
  yeti: A({ id: 'yeti', diet: 'carnivore', maturityAge: 0, reproduceHealth: 0, baseStrength: 1_000_000, escapeProbability: 1, maxAge: Infinity, minLitter: 0, maxLitter: 0, spawnLand: true, spawnWater: true, swims: true, coldResistant: true, secret: true }),
};

const P = (s: PlantSpecies) => s;

export const PLANTS: Record<PlantId, PlantSpecies> = {
  birch: P({ id: 'birch', maxAge: 100, damage: 0, poisonTicks: 0, spawnLand: true, spawnWater: true, coldResistant: false, seedInterval: 25, seeds: true, tree: true }),
  spruce: P({ id: 'spruce', maxAge: 100, damage: 0, poisonTicks: 0, spawnLand: true, spawnWater: false, coldResistant: true, seedInterval: 60, seeds: true, tree: true }),
  palm: P({ id: 'palm', maxAge: 200, damage: 0, poisonTicks: 0, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 40, seeds: true, tree: true, fruits: true }),
  strawberry: P({ id: 'strawberry', maxAge: 4, damage: 0, poisonTicks: 0, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 4, seeds: true }),
  blueberry: P({ id: 'blueberry', maxAge: 7, damage: 0, poisonTicks: 0, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 4, seeds: true }),
  wolfberry: P({ id: 'wolfberry', maxAge: 5, damage: 10, poisonTicks: 3, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 4, seeds: true }),
  crowsEye: P({ id: 'crowsEye', maxAge: 4, damage: 15, poisonTicks: 2, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 4, seeds: true }),
  cactus: P({ id: 'cactus', maxAge: 10, damage: 20, poisonTicks: 0, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 4, seeds: true }),
  tumbleweed: P({ id: 'tumbleweed', maxAge: 100, damage: 0, poisonTicks: 0, spawnLand: true, spawnWater: false, coldResistant: false, seedInterval: 0, seeds: false, tumbles: true }),
};

/** Fixed menu order (the original order was random because of a HashMap). */
export const ANIMAL_ORDER: AnimalId[] = [
  'rabbit', 'moose', 'giraffe', 'kangaroo', 'hog', 'camel', 'frog', 'fish',
  'wolf', 'fox', 'bear', 'panther', 'crocodile', 'snake', 'scorpion', 'chamaeleon',
  'penguin', 'seal', 'polarBear',
];

export const PLANT_ORDER: PlantId[] = [
  'birch', 'spruce', 'palm', 'strawberry', 'blueberry', 'wolfberry', 'crowsEye', 'cactus', 'tumbleweed',
];

/** Sprite file names (sprites are carried over from the original). */
export const ANIMAL_SPRITE: Record<AnimalId, string> = {
  bear: 'Bear', camel: 'Camel', chamaeleon: 'Chamaeleon', crocodile: 'Crocodile', fish: 'Fish',
  fox: 'Fox', frog: 'Frog', giraffe: 'Giraffe', hog: 'Hog', kangaroo: 'Kangaroo', moose: 'Moose',
  panther: 'Panther', penguin: 'Penguin', polarBear: 'PolarBear', rabbit: 'Rabbit',
  scorpion: 'Scorpion', seal: 'Seal', snake: 'Snake', wolf: 'Wolf', yeti: 'Yeti',
};

export const PLANT_SPRITE: Record<PlantId, string> = {
  birch: 'Birch', blueberry: 'Blueberry', cactus: 'Cactus', crowsEye: 'CrowsEye', palm: 'Palm',
  spruce: 'Spruce', strawberry: 'Strawberry', tumbleweed: 'Tumbleweed', wolfberry: 'Wolfberry',
};

/** Whether `hunter` can eat an animal of species `target`. */
export function canEat(hunter: AnimalSpecies, target: AnimalId): boolean {
  if (hunter.diet !== 'carnivore') return false;
  if (target === hunter.id || target === 'yeti') return false;
  return hunter.prey ? hunter.prey.includes(target) : true;
}
