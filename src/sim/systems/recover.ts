import type { SchedulableSystem } from '@pierre/ecs/scheduler';

import type { SimContext } from '../context';

import { EAT_CONSUME, FOOD_REGROW_TICKS, NEEDS_MAX } from '../../config';
import { Action, BrainDef, NeedsDef, PositionDef, SpeciesIdDef } from '../components';
import { EventType } from '../events';
import { biomeAt, FORAGEABLE, tileIndex } from '../map';
import { Satisfier, SPECIES } from '../species';

/**
 * Apply the active need's recovery at its satisfier: drink at water, forage a
 * bush (depleting it), graze grassland, or rest in place. Returns to Idle when
 * the need is full or the satisfier is no longer available. Emits ate/drank.
 */
export const recoverSystem: SchedulableSystem<SimContext> = {
  name: 'recover',
  runAfter: ['movement'],
  run(ctx) {
    const brains = ctx.world.getStore(BrainDef);
    const needs = ctx.world.getStore(NeedsDef);
    const positions = ctx.world.getStore(PositionDef);
    const speciesIds = ctx.world.getStore(SpeciesIdDef);
    const { amount, regrowAt, regrowQueue } = ctx.food;

    for (const [id, b] of brains) {
      if (b.action !== Action.Recover)
        continue;
      const species = SPECIES[speciesIds.get(id)!];
      const cfg = species.needs[b.activeNeed];
      const n = needs.get(id)!;
      const p = positions.get(id)!;

      switch (cfg.satisfier) {
        case Satisfier.ForageBush: {
          const ti = tileIndex(Math.floor(p.x), Math.floor(p.y), ctx.terrain.w);
          if (amount[ti] <= 0) {
            b.action = Action.Idle;
            break;
          }
          n[b.activeNeed] = Math.min(NEEDS_MAX, n[b.activeNeed] + cfg.recover);
          amount[ti] -= Math.min(EAT_CONSUME, amount[ti]);
          if (amount[ti] === 0) {
            // INVARIANT: uniform FOOD_REGROW_TICKS keeps regrowQueue sorted by
            // ready-tick; if the delay ever becomes per-bush, use a heap instead.
            regrowAt[ti] = ctx.tick + FOOD_REGROW_TICKS;
            regrowQueue.push(ti);
          }
          if (n[b.activeNeed] >= NEEDS_MAX) {
            b.action = Action.Idle;
            ctx.events.push({ type: EventType.Ate, entity: id, tick: ctx.tick, x: p.x, y: p.y });
          }
          break;
        }
        case Satisfier.GrazeGround: {
          if (FORAGEABLE[biomeAt(ctx.terrain, Math.floor(p.x), Math.floor(p.y))] !== true) {
            b.action = Action.Idle;
            break;
          }
          n[b.activeNeed] = Math.min(NEEDS_MAX, n[b.activeNeed] + cfg.recover);
          if (n[b.activeNeed] >= NEEDS_MAX) {
            b.action = Action.Idle;
            ctx.events.push({ type: EventType.Ate, entity: id, tick: ctx.tick, x: p.x, y: p.y });
          }
          break;
        }
        case Satisfier.DrinkAtWater: {
          // Position is frozen during Recover (movement ignores it), so the
          // creature stays at the water it arrived at — no re-check needed.
          n[b.activeNeed] = Math.min(NEEDS_MAX, n[b.activeNeed] + cfg.recover);
          if (n[b.activeNeed] >= NEEDS_MAX) {
            b.action = Action.Idle;
            ctx.events.push({ type: EventType.Drank, entity: id, tick: ctx.tick, x: p.x, y: p.y });
          }
          break;
        }
        default: { // RestInPlace
          n[b.activeNeed] = Math.min(NEEDS_MAX, n[b.activeNeed] + cfg.recover);
          if (n[b.activeNeed] >= NEEDS_MAX)
            b.action = Action.Idle;
          break;
        }
      }
    }
  },
};
