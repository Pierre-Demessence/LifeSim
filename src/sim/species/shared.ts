import { NEED_COUNT } from '../components';
import type { SexId } from '../components';
import { type AttributeId, type BodyPlan, PartType, type PersonalityId, type TraitTuning } from '../traits';

/**
 * How a need is satisfied — the data-driven action-set. `Seek`-type satisfiers
 * steer toward a remembered target or suitable ground (see movement.ts);
 * in-place ones recover where the creature stands. New diets (hunt prey, etc.) are added here as new strategies.
 */
export const Satisfier = {
  None: 0,
  DrinkAtWater: 1,
  ForageBush: 2,
  GrazeGround: 3,
  RestInPlace: 4,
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

/**
 * How a species bears young. `singleton` (one at a time, rare multiples via
 * Hellin's law) is the only strategy wired; `litter` (many at once) and `clutch`
 * (eggs + incubation) are declared for future animals but not yet handled.
 */
export type ReproStrategy = 'singleton';

export interface ReproConfig {
  readonly strategy: ReproStrategy;
  /** Hellin twin rate *p*: P(≥2 offspring)=p, P(≥3)=p², P(≥4)=p³… */
  readonly twinRate: number;
  /** Age (years) at which a creature can start reproducing. */
  readonly maturityYears: number;
  /** Female breeding cutoff (menopause); omit for none (e.g. animals). */
  readonly menopauseYears?: number;
  /** Gestation length in days (authored in days, derived to ticks). */
  readonly gestationDays: number;
  /** Post-birth cooldown in days before the mother can conceive again. */
  readonly cooldownDays: number;
  /** Days a creature grieves a dead partner before forming a *new* bond (0 =
   * re-pairs immediately). */
  readonly grievingDays?: number;
}

export interface LifeConfig {
  /** Age (years) at which the creature reads as "old" (stage + future maluses). */
  readonly oldStageYears: number;
  /** Age by which 50% have died of old age (Gompertz median). */
  readonly mortalityMedianYears: number;
  /** Age by which 99% have died of old age (Gompertz tail; rare elders pass it). */
  readonly mortalityRareYears: number;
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
  /** Tiles a bonded pair (and a young child from a parent) tolerates being apart
   * before cohesion steers them back together; omit for free-roaming species. */
  readonly cohesionComfort?: number;
  /** Render tint. */
  readonly color: string;
  /** One entry per NeedType slot (length NEED_COUNT). */
  readonly needs: readonly NeedConfig[];
  /** Bodyparts this species has (part → count); see `traits.ts`. Declared, not yet wired. */
  readonly bodyPlan: BodyPlan;
  /** Per-attribute median/cap overrides; unset attributes stay neutral. */
  readonly attributes: Partial<Record<AttributeId, TraitTuning>>;
  /** Per-personality-axis median/cap overrides; unset axes stay neutral. */
  readonly personality: Partial<Record<PersonalityId, TraitTuning>>;
  /** Additive per-sex offset applied to a personality axis when a system reads
   * it (e.g. a lower male Fidelity). Heritable value stays sex-neutral; this is
   * the sex-expressed phenotype, so the asymmetry holds across generations. */
  readonly personalitySexBias?: Partial<Record<SexId, Partial<Record<PersonalityId, number>>>>;
  /** How and how often it reproduces. */
  readonly repro: ReproConfig;
  /** Aging thresholds and old-age mortality curve. */
  readonly life: LifeConfig;
}

export const SpeciesId = {
  Human: 0,
  Deer: 1,
} as const;
export type SpeciesKind = (typeof SpeciesId)[keyof typeof SpeciesId];

/** Build a needs array in NeedType order, guarding the slot count. */
export function needs(list: readonly NeedConfig[]): readonly NeedConfig[] {
  if (list.length !== NEED_COUNT)
    throw new Error(`species needs must have ${NEED_COUNT} entries`);
  return list;
}

/** Organs shared by every species here; each species adds its own limbs on top. */
export const CORE_PLAN: BodyPlan = [
  { part: PartType.Brain, count: 1 },
  { part: PartType.Eye, count: 2 },
  { part: PartType.Ear, count: 2 },
  { part: PartType.Nose, count: 1 },
  { part: PartType.Mouth, count: 1 },
  { part: PartType.Neck, count: 1 },
  { part: PartType.Torso, count: 1 },
  { part: PartType.Heart, count: 1 },
  { part: PartType.Lung, count: 2 },
  { part: PartType.Stomach, count: 1 },
];
