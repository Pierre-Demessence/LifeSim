import type { EntityId } from '@pierre/ecs/entity-id';

import type { SexId } from '../sim/components';
import type { Simulation } from '../sim/simulation';

import { AttributesDef, LifeDef, PersonalityDef, SpeciesIdDef } from '../sim/components';
import { EventType } from '../sim/events';

/** A persistent record of one creature — kept after death so lineage survives. */
export interface Person {
  id: EntityId;
  species: number;
  sex: SexId;
  birthTick: number;
  /** Parents, or -1 for a founder / unknown parent. */
  motherId: number;
  fatherId: number;
  /** Attributes copied at birth (fixed for life). */
  attributes: number[];
  /** Personality copied at birth (fixed for life). */
  personality: number[];
  /** -1 while alive. */
  deathTick: number;
  /** Death cause (NeedType or OLD_AGE_CAUSE), -1 while alive. */
  deathCause: number;
  childrenIds: number[];
}

/**
 * Family-tree registry: a display-only side-table (like the metrics collector)
 * that keeps a permanent copy of every creature so ancestors survive their own
 * death. Fed by the `born` / `died` events and read-only against sim state, so
 * it never touches the hot loop or the determinism hash. It stores only the
 * stable data (identity, sex, birth, parents, attributes, death) — not transient
 * state like position or needs. Unbounded for now (records are tiny).
 */
export interface Genealogy {
  get: (id: number) => Person | undefined;
  /** One-time: record the current (founder) population as rootless people. */
  seedFounders: (sim: Simulation) => void;
  /** Fold this tick's births/deaths into the tree. */
  record: (sim: Simulation) => void;
}

export function createGenealogy(): Genealogy {
  const people = new Map<number, Person>();

  const add = (sim: Simulation, id: EntityId, motherId: number, fatherId: number): Person => {
    const life = sim.world.getStore(LifeDef).get(id);
    const attrs = sim.world.getStore(AttributesDef).get(id);
    const pers = sim.world.getStore(PersonalityDef).get(id);
    const person: Person = {
      id,
      species: sim.world.getStore(SpeciesIdDef).get(id) ?? 0,
      sex: life ? life.sex : 0,
      birthTick: life ? life.birthTick : sim.tick,
      motherId,
      fatherId,
      attributes: attrs ? Array.from(attrs) : [],
      personality: pers ? Array.from(pers) : [],
      deathTick: -1,
      deathCause: -1,
      childrenIds: [],
    };
    people.set(id, person);
    return person;
  };

  return {
    get: id => people.get(id),
    seedFounders(sim) {
      for (const [id] of sim.world.getStore(LifeDef)) {
        if (!people.has(id))
          add(sim, id, -1, -1);
      }
    },
    record(sim) {
      for (const e of sim.events) {
        if (e.type === EventType.Born) {
          if (people.has(e.entity))
            continue;
          const child = add(sim, e.entity, e.mother ?? -1, e.father ?? -1);
          people.get(child.motherId)?.childrenIds.push(child.id);
          people.get(child.fatherId)?.childrenIds.push(child.id);
        }
        else if (e.type === EventType.Died) {
          const person = people.get(e.entity);
          if (person) {
            person.deathTick = e.tick;
            person.deathCause = e.need ?? -1;
          }
        }
      }
    },
  };
}
