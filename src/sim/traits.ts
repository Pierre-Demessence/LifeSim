/**
 * Creature data taxonomy — the DECLARATION of individual-depth data axes
 * (bodyparts / capacities / attributes / personality / skills). See
 * docs/design/creature-data.md for the design rationale.
 *
 * This file only DECLARES the shape and catalogs; it wires nothing. There are no
 * `ComponentDef`s and no systems here yet, so it costs nothing per creature — an
 * axis becomes real only when a system that reads it is added and allocates its
 * per-creature array. Keeping the catalogs in code (not just the doc) makes them
 * refactor-visible so they are not forgotten.
 *
 * Const-object + union-type instead of `enum` because the tsconfig sets
 * `erasableSyntaxOnly`.
 */

// --- Capacities -------------------------------------------------------------
// The interface systems read: a value in [0,1] per capacity, derived from the
// bodyparts that provide it. With the body group disabled every capacity is 1.0.
// `Smell` and `Digestion` are named in the design but omitted here until a system
// reads them (no reader → no slot).

export const Capacity = {
  Consciousness: 0,
  Sight: 1,
  Hearing: 2,
  Moving: 3,
  Manipulation: 4,
  Eating: 5,
  Talking: 6,
  Breathing: 7,
  BloodPumping: 8,
} as const;
export type CapacityId = (typeof Capacity)[keyof typeof Capacity];
export const CAPACITY_COUNT = 9;

// --- Bodyparts --------------------------------------------------------------
// A global catalog of part types; each species picks a body PLAN (part → count)
// over it, so a quadruped, a 2-armed human and a 4-armed morph share one catalog.

export const PartType = {
  Brain: 0,
  Eye: 1,
  Ear: 2,
  Nose: 3,
  Mouth: 4,
  Neck: 5,
  Torso: 6,
  Heart: 7,
  Lung: 8,
  Stomach: 9,
  Arm: 10,
  Leg: 11,
} as const;
export type PartTypeId = (typeof PartType)[keyof typeof PartType];

export interface PartSpec {
  readonly label: string;
  /** Capacities this part contributes to (empty = structural or deferred organ). */
  readonly provides: readonly CapacityId[];
  /** No capacity of its own, but a hit location that hosts other parts. */
  readonly structural: boolean;
  /** Destruction ends the creature. */
  readonly lethal: boolean;
}

export const PART_CATALOG: Readonly<Record<PartTypeId, PartSpec>> = {
  [PartType.Brain]: { label: 'Brain', provides: [Capacity.Consciousness], structural: false, lethal: true },
  [PartType.Eye]: { label: 'Eye', provides: [Capacity.Sight], structural: false, lethal: false },
  [PartType.Ear]: { label: 'Ear', provides: [Capacity.Hearing], structural: false, lethal: false },
  [PartType.Nose]: { label: 'Nose', provides: [], structural: false, lethal: false },
  [PartType.Mouth]: { label: 'Mouth', provides: [Capacity.Eating, Capacity.Talking], structural: false, lethal: false },
  [PartType.Neck]: { label: 'Neck', provides: [], structural: true, lethal: true },
  [PartType.Torso]: { label: 'Torso', provides: [], structural: true, lethal: true },
  [PartType.Heart]: { label: 'Heart', provides: [Capacity.BloodPumping], structural: false, lethal: true },
  [PartType.Lung]: { label: 'Lung', provides: [Capacity.Breathing], structural: false, lethal: false },
  [PartType.Stomach]: { label: 'Stomach', provides: [], structural: false, lethal: false },
  [PartType.Arm]: { label: 'Arm', provides: [Capacity.Manipulation], structural: false, lethal: false },
  [PartType.Leg]: { label: 'Leg', provides: [Capacity.Moving], structural: false, lethal: false },
};

export interface BodyPlanEntry {
  readonly part: PartTypeId;
  readonly count: number;
}
export type BodyPlan = readonly BodyPlanEntry[];

// Per-species body plans live with the species data in `species.ts`.

// --- Trait tuning & distribution -------------------------------------------
// Attributes and personality both spawn from a bell curve: the median is common,
// extremes are rare. Two knobs shape the curve, and a species may shift the
// median or cap the range per trait (e.g. deer have a low, capped Intelligence).

export interface TraitTuning {
  /** Expected middle of the bell; defaults to the group midpoint. */
  readonly median?: number;
  /** Species floor/ceiling for this trait; default to the group min/max. */
  readonly min?: number;
  readonly max?: number;
}

export interface TraitDistribution {
  /**
   * Probability a draw lands near the median (within ±10% of the range). Higher
   * = averages are more common.
   */
  readonly centerMass: number;
  /**
   * Probability a draw lands in one extreme end band (the outer 10% at that
   * end). ≈0.004 = 0.4%; the opposite end is symmetric, so ~0.8% are extreme.
   */
  readonly extremeMass: number;
}

// Separate configs per group (identical for now, kept apart to tune independently).
export const ATTRIBUTE_DISTRIBUTION: TraitDistribution = { centerMass: 0.78, extremeMass: 0.004 };
export const PERSONALITY_DISTRIBUTION: TraitDistribution = { centerMass: 0.78, extremeMass: 0.004 };

// --- Attributes -------------------------------------------------------------
// Integer stat multipliers on a 1..100 scale for every attribute and species.
// Per-species tuning shifts the median / caps; unlisted attributes stay neutral
// (median 50, full 1..100).

export const Attribute = {
  Strength: 0,
  Agility: 1,
  Endurance: 2,
  Intelligence: 3,
  Focus: 4,
  Perception: 5,
} as const;
export type AttributeId = (typeof Attribute)[keyof typeof Attribute];
export const ATTRIBUTE_COUNT = 6;
export const ATTRIBUTE_MIN = 1;
export const ATTRIBUTE_MAX = 100;

/** Display labels, indexed by `AttributeId`. */
export const ATTRIBUTE_NAMES: readonly string[] = [
  'Strength',
  'Agility',
  'Endurance',
  'Intelligence',
  'Focus',
  'Perception',
];

// --- Personality ------------------------------------------------------------
// Bipolar axes: one value in [0,1] per axis, named by its high (1) pole; 0 is the
// opposite pole. Decisions combine several axes (e.g. hoarding follows Generosity
// alone, but stealing needs low Generosity AND low Honesty). Per-species tuning is
// neutral for now.

export const Personality = {
  Generosity: 0, //      0 = greedy      ↔ 1 = generous
  Honesty: 1, //         0 = deceitful   ↔ 1 = honest
  Bravery: 2, //         0 = cowardly    ↔ 1 = brave
  Industriousness: 3, // 0 = lazy        ↔ 1 = industrious
  Empathy: 4, //         0 = callous     ↔ 1 = empathetic
  Sociability: 5, //     0 = solitary    ↔ 1 = social
  Curiosity: 6, //       0 = cautious    ↔ 1 = curious
  Fidelity: 7, //        0 = promiscuous ↔ 1 = faithful (seek beyond current bond?)
  Possessiveness: 8, //  0 = sharing     ↔ 1 = possessive (accept an already-bonded mate?)
} as const;
export type PersonalityId = (typeof Personality)[keyof typeof Personality];
export const PERSONALITY_COUNT = 9;
export const PERSONALITY_MIN = 0;
export const PERSONALITY_MAX = 1;

/** Display labels, indexed by `PersonalityId`. */
export const PERSONALITY_NAMES: readonly string[] = [
  'Generosity',
  'Honesty',
  'Bravery',
  'Industriousness',
  'Empathy',
  'Sociability',
  'Curiosity',
  'Fidelity',
  'Possessiveness',
];

// --- Skills -----------------------------------------------------------------
// Learn-by-doing aptitudes, one per role a creature can drift into. Rise with use.

export const Skill = {
  Foraging: 0,
  Hunting: 1,
  WaterCarrying: 2,
  Building: 3,
  Crafting: 4,
} as const;
export type SkillId = (typeof Skill)[keyof typeof Skill];
export const SKILL_COUNT = 5;
