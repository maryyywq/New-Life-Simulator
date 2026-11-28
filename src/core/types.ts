export type CellType = 'land' | 'grass' | 'water' | 'snow' | 'sand';
export type Weather = 'sunny' | 'rainy' | 'windy' | 'storm' | 'snowy';
export type MapType = 'empty' | 'forest' | 'swamp' | 'winter' | 'desert';
export type Sex = 'male' | 'female';

export type AnimalId =
  | 'bear' | 'camel' | 'chamaeleon' | 'crocodile' | 'fish' | 'fox' | 'frog'
  | 'giraffe' | 'hog' | 'kangaroo' | 'moose' | 'panther' | 'penguin'
  | 'polarBear' | 'rabbit' | 'scorpion' | 'seal' | 'snake' | 'wolf' | 'yeti';

export type PlantId =
  | 'birch' | 'blueberry' | 'cactus' | 'crowsEye' | 'palm' | 'spruce'
  | 'strawberry' | 'tumbleweed' | 'wolfberry';

/** What an animal decided to do this tick. Shown in the Inspect panel. */
export type Intent =
  | 'wander' | 'rest' | 'graze' | 'hunt' | 'flee' | 'mate' | 'seekMate' | 'herd' | 'heal' | 'swim';

export type DeathCause = 'age' | 'hunger' | 'predator' | 'cold' | 'poison' | 'plant' | 'removed';

/** Ticks per "year". Animal and plant ages are specified in years. */
export const YEAR_TICKS = 20;

export interface Poison {
  damage: number;
  ticks: number;
}

export interface Animal {
  id: number;
  species: AnimalId;
  sex: Sex;
  /** Age in ticks (years = ageTicks / YEAR_TICKS). */
  ageTicks: number;
  health: number;
  /** Satiety 0..100. Drops every tick when hunger is enabled. */
  satiety: number;
  x: number;
  y: number;
  /** Position at the start of the last tick, for smooth movement animation. */
  prevX: number;
  prevY: number;
  /** Ticks until it can breed again. Stored on the animal, not on the cell. */
  reproCooldown: number;
  /** Ticks of rest after attacking. */
  attackCooldown: number;
  /** Injury ticks: the animal heals, doesn't move and can't be attacked. */
  injury: number;
  poison: Poison | null;
  /** Id of the battle/mating event the animal is in; 0 means free. */
  busy: number;
  /** Direction of travel (index into the 8 compass directions), -1 when standing still. */
  heading: number;
  intent: Intent;
}

export interface Plant {
  id: number;
  species: PlantId;
  ageTicks: number;
  health: number;
  x: number;
  y: number;
  /** Ticks since the last seeding. */
  sinceSeed: number;
}

export interface WorldEvent {
  id: number;
  kind: 'battle' | 'mating';
  /** Attacker / initiator. */
  a: number;
  /** Defender / partner. */
  b: number;
  /** Cell where the animation is shown. */
  x: number;
  y: number;
  ticksLeft: number;
}

export interface WorldConfig {
  width: number;
  height: number;
  mapType: MapType;
  weatherInterval: number;
  seed: string;
  /** New mechanic: hunger. Turn it off for behaviour closer to the original. */
  hunger: boolean;
  /** New mechanic: a native species that nearly died out may wander back in from the map edge. */
  migration?: boolean;
}
