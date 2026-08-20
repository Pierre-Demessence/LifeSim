import { DEER } from './deer';
import { HUMAN } from './human';
import type { Species } from './shared';

export { Satisfier, SpeciesId } from './shared';
export type { NeedConfig, SatisfierId, Species, SpeciesKind } from './shared';

/** Registry, indexed by SpeciesId. A creature stores its index (`speciesId`). */
// Individual species objects are private; consumers read them via `SPECIES`.
export const SPECIES: readonly Species[] = [HUMAN, DEER];
