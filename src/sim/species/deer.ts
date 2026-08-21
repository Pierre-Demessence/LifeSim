import { DEATH_GRACE_TICKS, SHARE_RADIUS, SIGHT_RADIUS, SIGHT_SCAN_TICKS } from '../../config';
import { Attribute, PartType, Personality } from '../traits';
import { CORE_PLAN, needs, Satisfier, type Species, SpeciesId } from './shared';

export const DEER: Species = {
  id: SpeciesId.Deer,
  name: 'Deer',
  speed: 0.6,
  wanderRadius: 18,
  deathGraceTicks: DEATH_GRACE_TICKS,
  sightRadius: SIGHT_RADIUS + 1,
  sightEvery: SIGHT_SCAN_TICKS,
  shareRadius: SHARE_RADIUS + 1,
  color: '#b0703c',
  needs: needs([
    { decay: 0.1, seekAt: 45, recover: 4, lethal: true, satisfier: Satisfier.DrinkAtWater },
    { decay: 0.06, seekAt: 55, recover: 5, lethal: true, satisfier: Satisfier.GrazeGround },
    { decay: 0.05, seekAt: 30, recover: 3, lethal: true, satisfier: Satisfier.RestInPlace },
  ]),
  bodyPlan: [...CORE_PLAN, { part: PartType.Leg, count: 4 }],
  attributes: {
    [Attribute.Strength]: { median: 45 },
    [Attribute.Agility]: { median: 78 },
    [Attribute.Perception]: { median: 72 },
    [Attribute.Intelligence]: { median: 12, max: 25 },
  },
  // Deer lean promiscuous and tolerant — loose seasonal pairings, not stable
  // couples — so their family graph fans out where humans stay paired.
  personality: {
    [Personality.Fidelity]: { median: 0.3 },
    [Personality.Possessiveness]: { median: 0.3 },
  },
  repro: {
    strategy: 'singleton',
    twinRate: 0.01,
    maturityYears: 2,
    gestationDays: 250,
    cooldownDays: 90,
  },
  life: {
    oldStageYears: 10,
    mortalityMedianYears: 12,
    mortalityRareYears: 18,
  },
};
