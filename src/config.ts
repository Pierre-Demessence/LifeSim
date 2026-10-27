// All tunable simulation constants live here so behaviour can be tuned in one
// place. Values are expressed per simulation tick (the sim runs at SIM_HZ).

/** Master seed. Same seed → same run (see the determinism conventions in AGENTS.md). */
export const SEED = 1337;

export const MAP_W = 512;
export const MAP_H = 512;

// --- World generation (Tier A) ---------------------------------------------
// Fields (elevation / temperature / moisture) come from fractal noise, are
// classified into biomes, then water is carved. Biome size is decoupled from
// map size so a tiny dev map can still span several biomes.

/** Noise feature size in tiles: bigger = larger biomes, independent of map size. */
export const BIOME_SCALE = 48;
/** Normalized elevation (0..1) below which a tile is ocean/sea. */
export const SEA_LEVEL = 0.38;
/** Normalized elevation above which a tile is mountain (impassable rock). */
export const MOUNTAIN_LEVEL = 0.74;
/** Height band above sea level, next to water, that becomes beach. */
export const BEACH_BAND = 0.03;
/** Rivers traced downhill from high-and-wet sources to the sea. */
export const RIVER_COUNT = 14;
/** Weight (0..1) of the latitude gradient in temperature vs. pure noise. */
export const LATITUDE_TEMPERATURE = 0.5;
/** Island edge-falloff strength (0 = edge-to-edge land, 1 = strong ocean ring). */
export const ISLAND_FALLOFF = 0.3;

/** Simulation ticks per second. Rendering runs independently at display rate. */
export const SIM_HZ = 10;
export const SIM_DT_MS = 1000 / SIM_HZ;

/** How many creatures to spawn at world start, per species. */
export const INITIAL_HUMANS = 1200;
export const INITIAL_DEER = 200;

/** Cap on sim ticks processed per rendered frame (prevents spiral-of-death). */
export const MAX_TICKS_PER_FRAME = 50;
/** Selectable fast-forward multipliers (Pause and 1× are always offered too).
 * The high ones are CPU-bound at large populations but reachable at a few
 * hundred creatures. */
export const SPEED_MULTIPLIERS = [5, 10, 50, 100, 500] as const;

/**
 * A rendered frame counts as a "hitch" (visible stutter) when it takes longer
 * than this multiple of the measured frame budget (the display's refresh
 * interval). Relative to the budget, not a fixed ms, so it adapts to 60 / 75 /
 * 144 Hz displays.
 */
export const HITCH_BUDGET_MULTIPLE = 3;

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

// --- Attribute effects -----------------------------------------------------
// A creature's speed is its species speed times an Agility factor that runs
// linearly from MIN (weakest) to MAX (strongest); the median attribute (~50)
// lands near 1.0, so average speed is unchanged.
export const AGILITY_SPEED_MIN = 0.6;
export const AGILITY_SPEED_MAX = 1.4;

// --- Spatial index ---------------------------------------------------------
/**
 * Side length (tiles) of a spatial-hash cell. Creature positions are bucketed
 * into cells so "who is near here?" checks scan a local neighbourhood instead
 * of every creature. Bigger cells = fewer cells to visit but more creatures per
 * cell; this middle value suits click-select and the later field-of-view query.
 */
export const SPATIAL_CELL_SIZE = 8;

// --- Field of view / knowledge ---------------------------------------------
// Creatures are not omniscient: they navigate by resources they have seen and
// remembered. Eyes reveal tiles within a radius on a fixed cadence.
/** Tiles a creature can see around itself (per-species; this is the default). */
export const SIGHT_RADIUS = 6;
/** Rescan the surroundings every N ticks (per-species; this is the default). */
export const SIGHT_SCAN_TICKS = 5;
/**
 * Max remembered tiles per resource kind (water, food). The nearest are kept;
 * farther/older ones are evicted. Navigation only needs the closest known
 * resource, so this bounds memory (and the cost of sharing/nearest-search)
 * instead of letting it grow toward "every tile ever seen".
 */
export const MEMORY_MAX = 16;

// --- Knowledge sharing -----------------------------------------------------
// Nearby same-species creatures pool what they have discovered, so a find
// spreads through a crowd (a town will later share the same way, as an
// immobile entity).
/** Talking distance (tiles) for sharing memory (per-species; this is the default). */
export const SHARE_RADIUS = 5;
/** Merge memories every N ticks. */
export const SHARE_TICKS = 10;
/** Cap partners merged per creature per share tick; gossip spreads the rest. */
export const SHARE_MAX_PARTNERS = 6;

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

// --- Life-cycle: aging clock -----------------------------------------------
// The metabolic clock (needs, above) and the aging clock are DECOUPLED so both
// stay watchable despite a real ~1:30,000 gap between "gets hungry" (hours) and
// "grows old" (decades). Needs are tuned for on-screen rhythm; aging runs on its
// own dial so a "year" costs few ticks and generations are a fast-forward view.
/** In-sim ticks per displayed year — the sole aging dial. Age (years) =
 * (tick − birthTick) / TICKS_PER_YEAR. ~700 = "fast dynasties". */
export const TICKS_PER_YEAR = 700;
/** Convenience: ticks per in-sim day, for gestation/cooldown authored in days. */
export const TICKS_PER_DAY = TICKS_PER_YEAR / 365;

// --- Life-cycle: mortality (Gompertz) --------------------------------------
/** Re-roll each creature's old-age death hazard every N ticks (staggered by id,
 * like sight/share). ~monthly: one exp + one rng per creature per check. */
export const MORTALITY_CHECK_TICKS = 58; // ≈ TICKS_PER_YEAR / 12

// --- Life-cycle: reproduction ----------------------------------------------
/** Attempt conception every N ticks (staggered by id) — spreads the spatial
 * mate query across ticks rather than clumping it. */
export const REPRO_CHECK_TICKS = 20;
/** Tiles within which a fertile female finds a mate. */
export const REPRO_RADIUS = 6;
/** A creature is "well-fed enough to breed" when every active need is at least
 * this fraction of NEEDS_MAX — the surplus gate that ties population to food. */
export const REPRO_SURPLUS_FRACTION = 0.6;
/** Newborn needs start at this fraction of NEEDS_MAX (not starving, not full). */
export const NEWBORN_NEED_FRACTION = 0.7;
/** Std-dev (attribute points) of the mutation added to the parent blend. */
export const MUTATION_STDDEV = 4;
/** Std-dev (on the 0..1 personality scale) of the mutation added to the parent
 * blend when a child inherits personality. */
export const PERSONALITY_MUTATION_STDDEV = 0.04;
/** Offspring spawn within this many tiles of the mother. */
export const BIRTH_JITTER = 0.5;
/** Skew exponent for starting-population ages: age = rareAge · rng^skew. 1 =
 * uniform, >1 = young-skewed pyramid (more youngsters than elders). */
export const START_AGE_SKEW = 2;
/** Performance valve: suppress new conceptions above this population (never
 * kills a creature). NOT an anti-extinction safeguard — a pure cost ceiling. */
export const MAX_POPULATION = 20000;

// --- Life-cycle: consanguinity ---------------------------------------------
// Graded close-kin avoidance: when the found mate is close kin, the pairing is
// rejected this attempt with the probability below (graded by relatedness).
// Cousins and beyond are unaffected — only parent/child and siblings (r≈0.5) are
// cheaply checkable from the stored parent ids.
/** Reject probability when the pair is parent ↔ child. */
export const INCEST_PARENT_CHILD_AVOID = 0.98;
/** Reject probability when the pair are siblings (share a parent). */
export const INCEST_SIBLING_AVOID = 0.85;

// --- Life-cycle: pair bonds ------------------------------------------------
/** Max persistent partners a creature tracks; adding beyond this evicts the
 * oldest bond. Small: most creatures hold 0–2, a harem holder a few more. */
export const BOND_MAX = 6;
