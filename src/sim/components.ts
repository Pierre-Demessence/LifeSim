import type { ComponentDef, TagDef } from '@pierre/ecs/component-store';
import type { EntityId } from '@pierre/ecs/entity-id';

import { PositionDef } from '@pierre/ecs/modules/transform';

export { PositionDef };

/**
 * The kinds of need a creature can have. A species enables and tunes each one
 * (see `species.ts`); a creature stores one satisfaction value per slot. Adding
 * a need later is a new entry here plus per-species config — no system rewrite.
 */
export const NeedType = {
  Thirst: 0,
  Hunger: 1,
  Energy: 2,
} as const;
export type NeedTypeId = (typeof NeedType)[keyof typeof NeedType];
export const NEED_COUNT = 3;

/** Satisfaction values in [0, NEEDS_MAX], one per NeedType slot. Higher = better. */
export type Needs = Float32Array;

export const NeedsDef: ComponentDef<Needs> = {
  name: 'needs',
  serialize: v => v,
  deserialize: raw => raw as Needs,
};

/**
 * What a creature is currently doing. Generic phases (not per-need): the active
 * need + its species satisfier decide the concrete behaviour. Plain
 * const-object + union because the tsconfig sets `erasableSyntaxOnly`.
 */
export const Action = {
  Idle: 0,
  Wander: 1,
  Seek: 2,
  Recover: 3,
} as const;
export type ActionId = (typeof Action)[keyof typeof Action];

export interface Brain {
  action: ActionId;
  /** NeedType currently being serviced, or -1 when idle/wandering. */
  activeNeed: number;
  targetX: number;
  targetY: number;
  /** Remembered tile the creature is steering toward while seeking, or -1. */
  goalTile: number;
  /** Consecutive ticks with a lethal need at 0 (drives death). */
  sinceEmptyTicks: number;
}

export const BrainDef: ComponentDef<Brain> = {
  name: 'brain',
  serialize: v => v,
  deserialize: raw => raw as Brain,
};

/**
 * What a creature has personally discovered and remembers. Tiles are stored as
 * indices (row-major). Water spots are static so they never go stale; food
 * tiles are a snapshot — a remembered bush may be gone when the creature
 * arrives, which is discovered (and forgotten) on contact.
 */
export interface Memory {
  /** Known drinking spots (passable tiles adjacent to water). */
  water: Set<number>;
  /** Known food tiles (held bushes as last seen). */
  food: Set<number>;
}

export const MemoryDef: ComponentDef<Memory> = {
  name: 'memory',
  serialize: v => v,
  deserialize: raw => raw as Memory,
};

/** Which species (index into the SPECIES registry) a creature is. */
export const SpeciesIdDef: ComponentDef<number> = {
  name: 'speciesId',
  serialize: v => v,
  deserialize: raw => raw as number,
};

/**
 * Per-creature attribute values (one Uint16 per Attribute slot; see `traits.ts`).
 * Sampled at spawn from the species-tuned bell curve; read by systems (e.g.
 * Agility scales movement speed).
 */
export type Attributes = Uint16Array;

export const AttributesDef: ComponentDef<Attributes> = {
  name: 'attributes',
  serialize: v => v,
  deserialize: raw => raw as Attributes,
};

/**
 * Per-creature personality axis values (one Float32 in [0,1] per Personality
 * axis; see `traits.ts`). Sampled at spawn from the species-tuned bell curve and
 * inherited (parent blend + mutation); read by reproduction (Fidelity /
 * Possessiveness) and future decision tilts.
 */
export type Personalities = Float32Array;

export const PersonalityDef: ComponentDef<Personalities> = {
  name: 'personality',
  serialize: v => v,
  deserialize: raw => raw as Personalities,
};

/**
 * Persistent mate bonds: the ids of partners a creature has paired with, kept
 * past birth (unlike `Life.mateId`, which is only the current pregnancy's
 * father). Capped (see `BOND_MAX`); reproduction prefers a reachable bonded
 * partner and cohesion steers toward one's last-known position. Insertion order
 * is stable, so eviction (oldest-first) and the state hash stay deterministic.
 */
export type Bonds = Set<EntityId>;

/** An entity reference that may be absent: `-1` means none (no mate, founder). */
export type MaybeEntityId = EntityId | -1;

export const BondsDef: ComponentDef<Bonds> = {
  name: 'bonds',
  serialize: v => v,
  deserialize: raw => raw as Bonds,
};

/**
 * Last-known tile of tracked kin — bonded partners, and parents while still
 * young. Filled by the sight system when a tracked individual is in view and
 * spread by co-bonded gossip in the share system; cohesion steers an otherwise-
 * idle creature toward the nearest one. Maps a tracked id to a tile index. No
 * omniscience: a stale entry is corrected the next time that individual is seen.
 */
export type KinMemory = Map<EntityId, number>;

export const KinMemoryDef: ComponentDef<KinMemory> = {
  name: 'kinMemory',
  serialize: v => v,
  deserialize: raw => raw as KinMemory,
};

/** Biological sex — decides pairing (a birth needs one of each). */
export const Sex = {
  Male: 0,
  Female: 1,
} as const;
export type SexId = (typeof Sex)[keyof typeof Sex];

/**
 * Age, sex, and reproduction state. Age is *derived* from `birthTick` (no
 * per-tick write); `birthTick` may be negative for the starting population
 * (born before tick 0). A female carries a pregnancy between conception and
 * term; the father id is kept only to attribute parentage in the `Born` event.
 */
export interface Life {
  sex: SexId;
  /** Tick the creature was born (negative for the initial population). */
  birthTick: number;
  /** Earliest tick it may conceive again; 0 = ready. */
  cooldownUntilTick: number;
  /** Tick the current pregnancy comes to term, or -1 when not pregnant. */
  pregnantUntilTick: number;
  /** Offspring to bear at term (rolled at conception). */
  pendingOffspring: number;
  /** Father of the current pregnancy, or -1. */
  mateId: MaybeEntityId;
  /** Parents, or -1 for a founder — read by reproduction to avoid close-kin mating. */
  motherId: MaybeEntityId;
  fatherId: MaybeEntityId;
  /** Earliest tick this creature will form a *new* bond after a partner died,
   * or -1 when not grieving. Suppresses new bonds, not re-mating with survivors. */
  grievingUntilTick: number;
}

export const LifeDef: ComponentDef<Life> = {
  name: 'life',
  serialize: v => v,
  deserialize: raw => raw as Life,
};

export const CreatureTag: TagDef = { name: 'creature' };
