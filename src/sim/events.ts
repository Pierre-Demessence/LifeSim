/**
 * Domain events raised by systems as they run. Emitted from the start (per the
 * roadmap) so the future chronicle and statistics layers can hook in without a
 * retrofit. Produced deterministically: system order × ascending-id iteration.
 * The simulation clears the list at the start of each tick.
 */

export const EventType = {
  Died: 0,
  Ate: 1,
  Drank: 2,
  Born: 3,
} as const;
export type EventTypeId = (typeof EventType)[keyof typeof EventType];

export interface SimEvent {
  type: EventTypeId;
  entity: number;
  tick: number;
  x: number;
  y: number;
  /** For `died`: the NeedType that ran out. For `ate`/`drank`: the need refilled. */
  need?: number;
  /** Species id of the subject (set on `died`). */
  species?: number;
}
