import type { ComponentDef, TagDef } from '@pierre/ecs/component-store';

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
  /** Consecutive ticks with a lethal need at 0 (drives death). */
  sinceEmptyTicks: number;
}

export const BrainDef: ComponentDef<Brain> = {
  name: 'brain',
  serialize: v => v,
  deserialize: raw => raw as Brain,
};

/** Which species (index into the SPECIES registry) a creature is. */
export const SpeciesIdDef: ComponentDef<number> = {
  name: 'speciesId',
  serialize: v => v,
  deserialize: raw => raw as number,
};

export const CreatureTag: TagDef = { name: 'creature' };
