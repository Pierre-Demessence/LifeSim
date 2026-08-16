import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { drinkSystem, restSystem } from './consume';
import { deathSystem } from './death';
import { decisionSystem } from './decision';
import { movementSystem } from './movement';
import { needsDecaySystem } from './needs';

/** All simulation systems. Order is enforced by their `runAfter` declarations. */
export const SYSTEMS: readonly SchedulableSystem<SimContext>[] = [
  needsDecaySystem,
  decisionSystem,
  movementSystem,
  drinkSystem,
  restSystem,
  deathSystem,
];
