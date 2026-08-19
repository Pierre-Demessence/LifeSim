import {
  AGENT_SPEED,
  DEATH_GRACE_TICKS,
  DRINK_RATE,
  EAT_RATE,
  ENERGY_DECAY,
  ENERGY_REST,
  HUNGER_DECAY,
  HUNGER_SEEK,
  REST_RATE,
  SHARE_RADIUS,
  SIGHT_RADIUS,
  SIGHT_SCAN_TICKS,
  THIRST_DECAY,
  THIRST_SEEK,
  WANDER_RADIUS,
} from '../config';
import { NEED_COUNT } from './components';

/**
 * How a need is satisfied — the data-driven action-set. `Seek`-type satisfiers
 * route via a flow-field / target; in-place ones recover where the creature
 * stands. New diets (hunt prey, etc.) are added here as new strategies.
 */
export const Satisfier = {
  None: 0,
  DrinkAtWater: 1, // seek the water flow-field, drink adjacent to water
  ForageBush: 2, //  seek the food flow-field, eat a bush on the tile
  GrazeGround: 3, // graze while standing on a grassland/forest tile
  RestInPlace: 4, // recover by staying put
} as const;
export type SatisfierId = (typeof Satisfier)[keyof typeof Satisfier];

export interface NeedConfig {
  /** Per-tick decay of this need's satisfaction. 0 = the species lacks it. */
  decay: number;
  /** Act once the value drops below this threshold. */
  seekAt: number;
  /** Per-tick recovery at the satisfier. */
  recover: number;
  /** Empty past the death grace period kills the creature. */
  lethal: boolean;
  /** How this need is fulfilled. `None` = inactive for this species. */
  satisfier: SatisfierId;
}

export interface Species {
  readonly id: number;
  readonly name: string;
  /** Tiles travelled per tick. */
  readonly speed: number;
  readonly wanderRadius: number;
  readonly deathGraceTicks: number;
  /** Tiles this species can see around itself (field of view). */
  readonly sightRadius: number;
  /** Rescan surroundings every N ticks. */
  readonly sightEvery: number;
  /** Talking distance (tiles) within which same-species creatures share memory. */
  readonly shareRadius: number;
  /** Render tint. */
  readonly color: string;
  /** One entry per NeedType slot (length NEED_COUNT). */
  readonly needs: readonly NeedConfig[];
}

export const SpeciesId = {
  Human: 0,
  Deer: 1,
} as const;
export type SpeciesKind = (typeof SpeciesId)[keyof typeof SpeciesId];

/** Build a needs array in NeedType order, guarding the slot count. */
function needs(list: readonly NeedConfig[]): readonly NeedConfig[] {
  if (list.length !== NEED_COUNT)
    throw new Error(`species needs must have ${NEED_COUNT} entries`);
  return list;
}

const HUMAN: Species = {
  id: SpeciesId.Human,
  name: 'Human',
  speed: AGENT_SPEED,
  wanderRadius: WANDER_RADIUS,
  deathGraceTicks: DEATH_GRACE_TICKS,
  sightRadius: SIGHT_RADIUS,
  sightEvery: SIGHT_SCAN_TICKS,
  shareRadius: SHARE_RADIUS,
  color: '#dcd0b0',
  needs: needs([
    { decay: THIRST_DECAY, seekAt: THIRST_SEEK, recover: DRINK_RATE, lethal: true, satisfier: Satisfier.DrinkAtWater },
    { decay: HUNGER_DECAY, seekAt: HUNGER_SEEK, recover: EAT_RATE, lethal: true, satisfier: Satisfier.ForageBush },
    { decay: ENERGY_DECAY, seekAt: ENERGY_REST, recover: REST_RATE, lethal: true, satisfier: Satisfier.RestInPlace },
  ]),
};

const DEER: Species = {
  id: SpeciesId.Deer,
  name: 'Deer',
  speed: 0.6,
  wanderRadius: 18,
  deathGraceTicks: DEATH_GRACE_TICKS,
  sightRadius: SIGHT_RADIUS + 1,
  sightEvery: SIGHT_SCAN_TICKS,
  shareRadius: SHARE_RADIUS + 1,
  color: '#b0703c',
  needs: needs([
    { decay: 0.1, seekAt: 45, recover: 4, lethal: true, satisfier: Satisfier.DrinkAtWater },
    { decay: 0.06, seekAt: 55, recover: 5, lethal: true, satisfier: Satisfier.GrazeGround },
    { decay: 0.05, seekAt: 30, recover: 3, lethal: true, satisfier: Satisfier.RestInPlace },
  ]),
};

/** Registry, indexed by SpeciesId. A creature stores its index (`speciesId`). */
export const SPECIES: readonly Species[] = [HUMAN, DEER];
