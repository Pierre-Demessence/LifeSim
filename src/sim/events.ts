/**
 * Domain events raised by systems as they run. Emitted from the start (per the
 * roadmap) so the future chronicle and statistics layers can hook in without a
 * retrofit. Produced deterministically: system order × ascending-id iteration.
 * The simulation clears the list at the start of each tick.
 */

import type { EntityId } from '@pierre/ecs/entity-id';

import type { MaybeEntityId } from './components';

export const EventType = {
  Died: 0,
  Ate: 1,
  Drank: 2,
  Born: 3,
  Bonded: 4,
} as const;
export type EventTypeId = (typeof EventType)[keyof typeof EventType];

/** Death-cause marker for old age, stored in `SimEvent.need` (past the real
 * NeedType range 0..2 so it reads as a distinct cause). */
export const OLD_AGE_CAUSE = 3;

export interface SimEvent {
  type: EventTypeId;
  entity: EntityId;
  tick: number;
  x: number;
  y: number;
  /** For `died`: the cause (a NeedType, or `OLD_AGE_CAUSE`). For `ate`/`drank`:
   * the need refilled. */
  need?: number;
  /** Species id of the subject (set on `died` / `born`). */
  species?: number;
  /** Mother of a `born` child. */
  mother?: MaybeEntityId;
  /** Father of a `born` child. */
  father?: MaybeEntityId;
  /** The other party of a `bonded` pairing (subject is `entity`). */
  partner?: MaybeEntityId;
}
