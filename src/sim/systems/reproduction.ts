import type { EntityId } from '@pierre/ecs/entity-id';
import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';
import type { Life, MaybeEntityId, SexId } from '../components';
import type { Species } from '../species';

import { clamp } from '@pierre/ecs/modules/math';

import { BIRTH_JITTER, BOND_MAX, INCEST_PARENT_CHILD_AVOID, INCEST_SIBLING_AVOID, MAX_POPULATION, MUTATION_STDDEV, NEEDS_MAX, NEWBORN_NEED_FRACTION, PERSONALITY_MUTATION_STDDEV, REPRO_CHECK_TICKS, REPRO_RADIUS, REPRO_SURPLUS_FRACTION, TICKS_PER_YEAR } from '../../config';
import { AttributesDef, BondsDef, CreatureTag, LifeDef, NEED_COUNT, NeedsDef, PersonalityDef, PositionDef, Sex, SpeciesIdDef } from '../components';
import { hellinCount, standardNormal } from '../distribution';
import { EventType } from '../events';
import { daysToTicks } from '../life';
import { isPassable } from '../map';
import { spawnCreature } from '../spawn';
import { SPECIES } from '../species';
import { ATTRIBUTE_COUNT, ATTRIBUTE_MAX, ATTRIBUTE_MIN, Personality, type PersonalityId, PERSONALITY_COUNT, PERSONALITY_MAX, PERSONALITY_MIN } from '../traits';

/**
 * Sexed, proximity two-parent reproduction with gestation. A well-fed mature
 * female near a well-fed mature male conceives (offspring count via Hellin's
 * law); after the species' gestation she bears the young near herself and enters
 * a post-birth cooldown. Conception attempts are staggered by id; a pregnancy is
 * resolved the tick it comes to term. Runs after both death systems so a
 * creature dying this tick neither breeds nor is chosen as a mate (a mother
 * dying at term loses the pregnancy). Deterministic: the id set is snapshotted
 * before spawning (births add entities), iterated ascending, and all randomness
 * flows through `ctx.lifeRng`.
 */
export const reproductionSystem: SchedulableSystem<SimContext> = {
  name: 'reproduction',
  runAfter: ['mortality'],
  run(ctx) {
    const lifes = ctx.world.getStore(LifeDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const needsStore = ctx.world.getStore(NeedsDef);
    const bondsStore = ctx.world.getStore(BondsDef);
    const persStore = ctx.world.getStore(PersonalityDef);
    const positions = ctx.world.getStore(PositionDef);
    const creatures = ctx.world.getTag(CreatureTag);

    // Snapshot the ids: births below add to the life store, and a live iterator
    // could then visit the newborns in an undefined position. Stores iterate in
    // insertion order = ascending id (the repo determinism invariant every system
    // relies on), so the snapshot is order-stable across identical runs without an
    // explicit sort. Determinism is covered by test/lifecycle.test.ts.
    const ids = [...lifes.keys()];
    // Population budget: counted once (queued destroys stay in the live size
    // until end-of-tick, so subtract this tick's deaths), then advanced by the
    // births this pass adds.
    let population = creatures.size - ctx.dying.size;
    for (const id of ids) {
      const life = lifes.get(id);
      if (!life || ctx.dying.has(id))
        continue;
      const sid = speciesIds.get(id)!;
      const species = SPECIES[sid];

      // 1) A pregnancy that has reached term: bear the young now.
      if (life.pregnantUntilTick >= 0 && ctx.tick >= life.pregnantUntilTick) {
        population += life.pendingOffspring;
        giveBirth(ctx, id, life, sid, species);
        continue;
      }

      // 2) Conception (females initiate; staggered to spread the mate query).
      if ((ctx.tick + id) % REPRO_CHECK_TICKS !== 0)
        continue;
      if (population >= MAX_POPULATION)
        continue;
      const ageYears = (ctx.tick - life.birthTick) / TICKS_PER_YEAR;
      if (!fertileFemale(life, ageYears, species, ctx.tick, needsStore.get(id)!))
        continue;

      // Bonds are symmetric (see addBond), so a death detaches itself from every
      // partner and starts their grief (see kill.ts): only living ids remain.
      const bonds = bondsStore.get(id)!;
      const livingBond = bonds.size > 0;

      // Prefer re-mating with a reachable existing partner (any Fidelity).
      let mate = findBondedMate(ctx, id, sid, species, bonds);
      let newBond = false;
      if (mate === -1) {
        // No partner in reach: forming a *new* bond is gated by grief + Fidelity.
        if (ctx.tick < life.grievingUntilTick)
          continue;
        const pers = persStore.get(id)!;
        if (livingBond) {
          // She already has a partner elsewhere; the faithful wait for him.
          const fidelity = effectiveTrait(pers, Personality.Fidelity, species, life.sex);
          if (ctx.lifeRng() < fidelity)
            continue;
        }
        const cand = findMate(ctx, id, sid, species);
        if (cand === -1)
          continue;
        // Possessiveness: reject a male already bonded to someone else. Either a
        // possessive female or a faithful taken male can veto (noisy-OR).
        if (isBondedToAnother(bondsStore.get(cand)!, id, lifes)) {
          const candLife = lifes.get(cand)!;
          const possessiveness = effectiveTrait(pers, Personality.Possessiveness, species, life.sex);
          const candFidelity = effectiveTrait(persStore.get(cand)!, Personality.Fidelity, species, candLife.sex);
          const reject = possessiveness + candFidelity - possessiveness * candFidelity;
          if (ctx.lifeRng() < reject)
            continue;
        }
        // Graded close-kin avoidance: a related pair may skip breeding this attempt.
        const avoid = kinAvoidance(life, lifes.get(cand)!, id, cand);
        if (avoid > 0 && ctx.lifeRng() < avoid)
          continue;
        mate = cand;
        newBond = true;
      }

      life.pregnantUntilTick = ctx.tick + daysToTicks(species.repro.gestationDays);
      life.pendingOffspring = hellinCount(ctx.lifeRng, species.repro.twinRate);
      life.mateId = mate;
      if (newBond) {
        addBond(bondsStore, id, mate);
        const p = positions.get(id)!;
        ctx.events.push({ type: EventType.Bonded, entity: id, tick: ctx.tick, x: p.x, y: p.y, partner: mate });
      }
    }
  },
};

/** Reject probability for a close-kin pair (0 = unrelated / distant). Only
 * parent/child and siblings are checkable from the stored parent ids. */
export function kinAvoidance(a: Life, b: Life, aId: number, bId: number): number {
  if (a.motherId === bId || a.fatherId === bId || b.motherId === aId || b.fatherId === aId)
    return INCEST_PARENT_CHILD_AVOID;
  if ((a.motherId !== -1 && a.motherId === b.motherId) || (a.fatherId !== -1 && a.fatherId === b.fatherId))
    return INCEST_SIBLING_AVOID;
  return 0;
}

/** Every active (decaying) need at or above the surplus fraction of NEEDS_MAX. */
function wellFed(n: Float32Array, species: Species): boolean {
  const threshold = REPRO_SURPLUS_FRACTION * NEEDS_MAX;
  for (let k = 0; k < NEED_COUNT; k++) {
    if (species.needs[k].decay > 0 && n[k] < threshold)
      return false;
  }
  return true;
}

function fertileFemale(life: Life, ageYears: number, species: Species, tick: number, n: Float32Array): boolean {
  if (life.sex !== Sex.Female || life.pregnantUntilTick >= 0 || tick < life.cooldownUntilTick)
    return false;
  if (ageYears < species.repro.maturityYears)
    return false;
  const menopause = species.repro.menopauseYears;
  if (menopause !== undefined && ageYears >= menopause)
    return false;
  return wellFed(n, species);
}

/** Nearest fertile male of the same species within the reproduction radius;
 * ties broken by lower id so the choice is iteration-order independent. */
function findMate(ctx: SimContext, femaleId: EntityId, sid: number, species: Species): MaybeEntityId {
  const positions = ctx.world.getStore(PositionDef);
  const speciesIds = ctx.world.getStore(SpeciesIdDef);
  const lifes = ctx.world.getStore(LifeDef);
  const needsStore = ctx.world.getStore(NeedsDef);
  const p = positions.get(femaleId)!;
  const r = REPRO_RADIUS;
  const r2 = r * r;
  let mate: MaybeEntityId = -1;
  let bestD = Infinity;
  for (const other of ctx.spatial.queryRect({ x: p.x - r, y: p.y - r }, { x: p.x + r, y: p.y + r })) {
    if (other === femaleId || speciesIds.get(other) !== sid || ctx.dying.has(other))
      continue;
    const ol = lifes.get(other)!;
    if (ol.sex !== Sex.Male)
      continue;
    const oAge = (ctx.tick - ol.birthTick) / TICKS_PER_YEAR;
    if (oAge < species.repro.maturityYears)
      continue;
    if (!wellFed(needsStore.get(other)!, species))
      continue;
    const op = positions.get(other)!;
    const dx = op.x - p.x;
    const dy = op.y - p.y;
    const d = dx * dx + dy * dy;
    if (d > r2)
      continue;
    if (d < bestD || (d === bestD && other < mate)) {
      bestD = d;
      mate = other;
    }
  }
  return mate;
}

/** Nearest reachable eligible partner from the creature's bond set, or -1;
 * ties broken by lower id. Lets an established (or harem) partner be preferred
 * over forming a new bond. */
function findBondedMate(ctx: SimContext, femaleId: EntityId, sid: number, species: Species, bonds: Set<EntityId>): MaybeEntityId {
  const positions = ctx.world.getStore(PositionDef);
  const speciesIds = ctx.world.getStore(SpeciesIdDef);
  const lifes = ctx.world.getStore(LifeDef);
  const needsStore = ctx.world.getStore(NeedsDef);
  const p = positions.get(femaleId)!;
  const r2 = REPRO_RADIUS * REPRO_RADIUS;
  let mate: MaybeEntityId = -1;
  let bestD = Infinity;
  for (const otherId of bonds) {
    const ol = lifes.get(otherId);
    if (!ol || ol.sex !== Sex.Male || speciesIds.get(otherId) !== sid || ctx.dying.has(otherId))
      continue;
    const oAge = (ctx.tick - ol.birthTick) / TICKS_PER_YEAR;
    if (oAge < species.repro.maturityYears)
      continue;
    if (!wellFed(needsStore.get(otherId)!, species))
      continue;
    const op = positions.get(otherId)!;
    const dx = op.x - p.x;
    const dy = op.y - p.y;
    const d = dx * dx + dy * dy;
    if (d > r2)
      continue;
    if (d < bestD || (d === bestD && otherId < mate)) {
      bestD = d;
      mate = otherId;
    }
  }
  return mate;
}

/** True if this bond set holds a living partner other than `exceptId`. */
function isBondedToAnother(bonds: Set<EntityId>, exceptId: EntityId, lifes: { get: (id: EntityId) => Life | undefined }): boolean {
  for (const bId of bonds) {
    if (bId !== exceptId && lifes.get(bId))
      return true;
  }
  return false;
}

/**
 * Bond two creatures, evicting each side's oldest bond once past BOND_MAX.
 * Eviction detaches both sides, keeping bonds symmetric — which is what lets
 * `killCreature` clean up a death by walking only the dead creature's own set.
 */
export function addBond(store: { get: (id: EntityId) => Set<EntityId> | undefined }, a: EntityId, b: EntityId): void {
  link(store, a, b);
  link(store, b, a);
}

function link(store: { get: (id: EntityId) => Set<EntityId> | undefined }, owner: EntityId, partnerId: EntityId): void {
  const bonds = store.get(owner)!;
  if (bonds.has(partnerId))
    return;
  if (bonds.size >= BOND_MAX) {
    const oldest = bonds.values().next().value;
    if (oldest !== undefined) {
      bonds.delete(oldest);
      store.get(oldest)?.delete(owner);
    }
  }
  bonds.add(partnerId);
}

/** A personality axis value shifted by the species' per-sex bias, clamped to
 * [0,1]. The stored gene stays sex-neutral; this is the sex-expressed reading. */
function effectiveTrait(pers: Float32Array, axis: PersonalityId, species: Species, sex: SexId): number {
  const bias = species.personalitySexBias?.[sex]?.[axis] ?? 0;
  return clamp(pers[axis] + bias, PERSONALITY_MIN, PERSONALITY_MAX);
}

/** Bear the pending offspring near the mother, then start her cooldown. */
function giveBirth(ctx: SimContext, motherId: EntityId, life: Life, sid: number, species: Species): void {
  const positions = ctx.world.getStore(PositionDef);
  const attrs = ctx.world.getStore(AttributesDef);
  const pers = ctx.world.getStore(PersonalityDef);
  const mp = positions.get(motherId) as { x: number; y: number };
  const motherAttrs = attrs.get(motherId) as Uint16Array;
  const motherPers = pers.get(motherId) as Float32Array;
  // Father may have died while she was pregnant; fall back to a single parent.
  const fatherId = life.mateId;
  const fatherAttrs = (fatherId === -1 ? undefined : attrs.get(fatherId) as Uint16Array | undefined) ?? motherAttrs;
  const fatherPers = (fatherId === -1 ? undefined : pers.get(fatherId) as Float32Array | undefined) ?? motherPers;

  for (let k = 0; k < life.pendingOffspring; k++) {
    let bx = mp.x + (ctx.lifeRng() * 2 - 1) * BIRTH_JITTER;
    let by = mp.y + (ctx.lifeRng() * 2 - 1) * BIRTH_JITTER;
    if (!isPassable(ctx.terrain, Math.floor(bx), Math.floor(by))) {
      bx = mp.x;
      by = mp.y;
    }
    const childAttrs = inherit(ctx.lifeRng, motherAttrs, fatherAttrs);
    const childPers = inheritPersonality(ctx.lifeRng, motherPers, fatherPers);
    const sex = ctx.lifeRng() < 0.5 ? Sex.Male : Sex.Female;
    const n = new Float32Array(NEED_COUNT).fill(NEWBORN_NEED_FRACTION * NEEDS_MAX);
    const childId = spawnCreature(ctx.world, {
      speciesId: sid,
      x: bx,
      y: by,
      needs: n,
      attributes: childAttrs,
      personality: childPers,
      life: { sex, birthTick: ctx.tick, cooldownUntilTick: 0, pregnantUntilTick: -1, pendingOffspring: 0, mateId: -1, motherId, fatherId: life.mateId, grievingUntilTick: -1 },
    });
    ctx.events.push({ type: EventType.Born, entity: childId, tick: ctx.tick, x: bx, y: by, species: sid, mother: motherId, father: life.mateId });
  }

  life.pregnantUntilTick = -1;
  life.pendingOffspring = 0;
  life.mateId = -1;
  life.cooldownUntilTick = ctx.tick + daysToTicks(species.repro.cooldownDays);
}

/** Child attribute = parents' blend + a small seeded mutation, clamped. */
function inherit(rng: () => number, mother: Uint16Array, father: Uint16Array): Uint16Array {
  const child = new Uint16Array(ATTRIBUTE_COUNT);
  for (let a = 0; a < ATTRIBUTE_COUNT; a++) {
    const blend = (mother[a] + father[a]) / 2 + standardNormal(rng) * MUTATION_STDDEV;
    child[a] = Math.round(clamp(blend, ATTRIBUTE_MIN, ATTRIBUTE_MAX));
  }
  return child;
}

/** Child personality = parents' blend + a small seeded mutation, clamped to [0,1]. */
function inheritPersonality(rng: () => number, mother: Float32Array, father: Float32Array): Float32Array {
  const child = new Float32Array(PERSONALITY_COUNT);
  for (let a = 0; a < PERSONALITY_COUNT; a++) {
    const blend = (mother[a] + father[a]) / 2 + standardNormal(rng) * PERSONALITY_MUTATION_STDDEV;
    child[a] = clamp(blend, PERSONALITY_MIN, PERSONALITY_MAX);
  }
  return child;
}
