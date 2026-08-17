// All tunable simulation constants live here so behaviour can be tuned in one
// place. Values are expressed per simulation tick (the sim runs at SIM_HZ).

/** Master seed. Same seed → same run (see docs/plans determinism notes). */
export const SEED = 1337;

export const MAP_W = 256;
export const MAP_H = 256;

/** Simulation ticks per second. Rendering runs independently at display rate. */
export const SIM_HZ = 10;
export const SIM_DT_MS = 1000 / SIM_HZ;

/** How many agents to spawn at world start. */
export const INITIAL_AGENTS = 1200;

/** Cap on sim ticks processed per rendered frame (prevents spiral-of-death). */
export const MAX_TICKS_PER_FRAME = 50;
/** Fast-forward multiplier for the "Fast" speed control. */
export const FAST_MULTIPLIER = 8;

// --- Needs -----------------------------------------------------------------
// Satisfaction meters in [0, NEEDS_MAX]. 100 = fully satisfied, 0 = critical.
// Each decays by its rate every tick; recovery refills it.

export const NEEDS_MAX = 100;

export const THIRST_DECAY = 0.12; // ~14 min-of-sim to empty from full at 10 Hz
export const ENERGY_DECAY = 0.05;
export const HUNGER_DECAY = 0.08; // now lethal in M2; refilled by eating

/** Act on a need once it drops below these thresholds. */
export const THIRST_SEEK = 45;
export const ENERGY_REST = 30;

/** Per-tick recovery while drinking / resting. */
export const DRINK_RATE = 4;
export const REST_RATE = 2.5;

// --- Movement --------------------------------------------------------------
/** Tiles travelled per tick. */
export const AGENT_SPEED = 0.4;
/** Radius (tiles) within which a wandering agent picks its next target. */
export const WANDER_RADIUS = 12;
/** Distance (tiles) at which a target counts as reached. */
export const ARRIVE_EPS = 0.5;

// --- Death -----------------------------------------------------------------
/** A lethal need stuck at 0 for this many consecutive ticks kills the agent. */
export const DEATH_GRACE_TICKS = 120;

// --- Food (M2) -------------------------------------------------------------
/** Act on hunger once it drops below this threshold. */
export const HUNGER_SEEK = 45;
/** Per-tick hunger refill while eating. */
export const EAT_RATE = 4;
/** Per-tick food units consumed from a bush while eating. */
export const EAT_CONSUME = 3;
/** Food units a full bush holds. */
export const BUSH_CAPACITY = 60;
/** Ticks for a depleted bush to regrow. */
export const FOOD_REGROW_TICKS = 600;
/** Fraction of grass tiles that start as bushes. */
export const BUSH_FRACTION = 0.02;
/** Rebuild the food flow-field every N ticks (food is dynamic). */
export const FOOD_FLOW_REBUILD_TICKS = 15;
