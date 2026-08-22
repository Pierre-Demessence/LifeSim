import {
  AGENT_SPEED,
  DEATH_GRACE_TICKS,
  DRINK_RATE,
  EAT_RATE,
  ENERGY_DECAY,
  ENERGY_REST,
  HUNGER_DECAY,
  HUNGER_SEEK,
  REST_RATE,
  SHARE_RADIUS,
  SIGHT_RADIUS,
  SIGHT_SCAN_TICKS,
  THIRST_DECAY,
  THIRST_SEEK,
  WANDER_RADIUS,
} from '../../config';
import { Sex } from '../components';
import { PartType, Personality } from '../traits';
import { CORE_PLAN, needs, Satisfier, type Species, SpeciesId } from './shared';

export const HUMAN: Species = {
  id: SpeciesId.Human,
  name: 'Human',
  speed: AGENT_SPEED,
  wanderRadius: WANDER_RADIUS,
  deathGraceTicks: DEATH_GRACE_TICKS,
  sightRadius: SIGHT_RADIUS,
  sightEvery: SIGHT_SCAN_TICKS,
  shareRadius: SHARE_RADIUS,
  cohesionComfort: 4,
  color: '#dcd0b0',
  needs: needs([
    { decay: THIRST_DECAY, seekAt: THIRST_SEEK, recover: DRINK_RATE, lethal: true, satisfier: Satisfier.DrinkAtWater },
    { decay: HUNGER_DECAY, seekAt: HUNGER_SEEK, recover: EAT_RATE, lethal: true, satisfier: Satisfier.ForageBush },
    { decay: ENERGY_DECAY, seekAt: ENERGY_REST, recover: REST_RATE, lethal: true, satisfier: Satisfier.RestInPlace },
  ]),
  bodyPlan: [...CORE_PLAN, { part: PartType.Arm, count: 2 }, { part: PartType.Leg, count: 2 }],
  attributes: {},
  // Humans lean faithful (stable pairs → legible family trees) but the spread
  // still yields the promiscuous minority. A mild sex asymmetry lets polygyny
  // emerge more readily than polyandry without hardcoding it.
  personality: {
    [Personality.Fidelity]: { median: 0.7 },
    [Personality.Possessiveness]: { median: 0.6 },
  },
  personalitySexBias: {
    [Sex.Male]: { [Personality.Fidelity]: -0.15 },
    [Sex.Female]: { [Personality.Possessiveness]: -0.15 },
  },
  repro: {
    strategy: 'singleton',
    twinRate: 0.03,
    maturityYears: 18,
    menopauseYears: 50,
    gestationDays: 270,
    cooldownDays: 730,
    grievingDays: 365,
  },
  life: {
    oldStageYears: 55,
    mortalityMedianYears: 80,
    mortalityRareYears: 100,
  },
};
