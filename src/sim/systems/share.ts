import type { EntityId } from '@pierre/ecs/entity-id';
import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { KinMemory, Life } from '../components';
import type { SimContext } from '../context';

import { SHARE_MAX_PARTNERS, SHARE_TICKS } from '../../config';
import { BondsDef, BrainDef, KinMemoryDef, LifeDef, MemoryDef, PositionDef, SpeciesIdDef } from '../components';
import { mergeMemory } from '../memory';
import { SPECIES } from '../species';

/**
 * Proximity knowledge-sharing: nearby same-species creatures merge their
 * remembered water/food, so a discovery spreads through a crowd, and gossip the
 * last-known position of any kin they *both* track (a shared bond, or a shared
 * parent) so scattered families can find their way back together. Staggered by
 * id (cost spreads across ticks). Each unordered pair merges once (only the
 * lower id initiates) and each creature merges at most `SHARE_MAX_PARTNERS`;
 * gossip carries the rest over later ticks. Each side keeps only its nearest
 * (see memory.ts). Deterministic: ascending-id iteration, partners sorted by id.
 */
export const shareSystem: SchedulableSystem<SimContext> = {
  name: 'share',
  runAfter: ['sight'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const memories = ctx.world.getStore(MemoryDef);
    const kinStore = ctx.world.getStore(KinMemoryDef);
    const bondsStore = ctx.world.getStore(BondsDef);
    const lifes = ctx.world.getStore(LifeDef);
    const spatial = ctx.spatial;
    const w = ctx.terrain.w;
    const partners: EntityId[] = [];

    for (const [id] of brains) {
      if ((ctx.tick + id) % SHARE_TICKS !== 0)
        continue;
      const sp = speciesIds.get(id)!;
      const p = positions.get(id)!;
      const r = SPECIES[sp].shareRadius;
      const r2 = r * r;
      partners.length = 0;
      for (const other of spatial.queryRect({ x: p.x - r, y: p.y - r }, { x: p.x + r, y: p.y + r })) {
        if (other <= id || speciesIds.get(other) !== sp)
          continue;
        const op = positions.get(other)!;
        const dx = op.x - p.x;
        const dy = op.y - p.y;
        if (dx * dx + dy * dy <= r2)
          partners.push(other);
      }
      if (partners.length === 0)
        continue;
      partners.sort((a, b) => a - b);

      const mem = memories.get(id)!;
      const kinA = kinStore.get(id)!;
      const bondsA = bondsStore.get(id)!;
      const lifeA = lifes.get(id)!;
      const n = Math.min(partners.length, SHARE_MAX_PARTNERS);
      for (let k = 0; k < n; k++) {
        const oid = partners[k];
        const omem = memories.get(oid)!;
        const op = positions.get(oid)!;
        // Mutual union, each side capped to its own nearest. Transitive within a
        // tick: a partner already merged carries that knowledge forward.
        mergeMemory(mem.water, omem.water, p.x, p.y, w);
        mergeMemory(omem.water, mem.water, op.x, op.y, w);
        mergeMemory(mem.food, omem.food, p.x, p.y, w);
        mergeMemory(omem.food, mem.food, op.x, op.y, w);
        gossipKin(kinA, kinStore.get(oid)!, bondsA, lifeA, bondsStore.get(oid)!, lifes.get(oid)!);
      }
    }
  },
};

/** Does this creature track `tid` (a bonded partner or a parent)? */
function tracks(bonds: ReadonlySet<EntityId>, life: Life, tid: EntityId): boolean {
  return bonds.has(tid) || tid === life.motherId || tid === life.fatherId;
}

/**
 * Exchange last-known kin positions between two nearby creatures, but only for
 * individuals they *both* track (a shared bond or a shared parent). Fills gaps
 * only — a creature that already knows where its kin is keeps its own sighting.
 * Deterministic: Maps iterate in insertion order.
 */
function gossipKin(kinA: KinMemory, kinB: KinMemory, bondsA: ReadonlySet<EntityId>, lifeA: Life, bondsB: ReadonlySet<EntityId>, lifeB: Life): void {
  for (const [tid, tile] of kinA) {
    if (!kinB.has(tid) && tracks(bondsB, lifeB, tid))
      kinB.set(tid, tile);
  }
  for (const [tid, tile] of kinB) {
    if (!kinA.has(tid) && tracks(bondsA, lifeA, tid))
      kinA.set(tid, tile);
  }
}
