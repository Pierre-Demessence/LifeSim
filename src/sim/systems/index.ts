import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { deathSystem } from './death';
import { decisionSystem } from './decision';
import { regrowSystem } from './food';
import { mortalitySystem } from './mortality';
import { movementSystem } from './movement';
import { needsDecaySystem } from './needs';
import { recoverSystem } from './recover';
import { reproductionSystem } from './reproduction';
import { shareSystem } from './share';
import { sightSystem } from './sight';

/** All simulation systems. Order is enforced by their `runAfter` declarations. */
export const SYSTEMS: readonly SchedulableSystem<SimContext>[] = [
  needsDecaySystem,
  sightSystem,
  shareSystem,
  decisionSystem,
  movementSystem,
  recoverSystem,
  regrowSystem,
  reproductionSystem,
  mortalitySystem,
  deathSystem,
];
