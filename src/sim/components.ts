import type { ComponentDef, TagDef } from '@pierre/ecs/component-store';

import { PositionDef } from '@pierre/ecs/modules/transform';

export { PositionDef };

/** Satisfaction meters, each in [0, NEEDS_MAX]. Higher = better. */
export interface Needs {
  thirst: number;
  hunger: number;
  energy: number;
}

export const NeedsDef: ComponentDef<Needs> = {
  name: 'needs',
  serialize: v => v,
  deserialize: raw => raw as Needs,
};

/**
 * What an agent is currently doing. Plain const-object + union instead of a TS
 * `enum` because the project's tsconfig sets `erasableSyntaxOnly`.
 */
export const Action = {
  Idle: 0,
  Wander: 1,
  SeekWater: 2,
  Drink: 3,
  Rest: 4,
  SeekFood: 5,
  Eat: 6,
} as const;
export type ActionId = (typeof Action)[keyof typeof Action];

export interface Brain {
  action: ActionId;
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

export const AgentTag: TagDef = { name: 'agent' };
