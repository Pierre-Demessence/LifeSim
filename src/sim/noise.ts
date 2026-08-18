// Deterministic 2D value noise + fractal (fBm). Pure functions of world
// coordinates and a seed — no shared state, no Math.random — so a tile can be
// evaluated in isolation (chunk-ready) and the same seed always reproduces the
// same field.

/** Integer-lattice hash → float in [0, 1) from two coords and a seed. */
function hash2(ix: number, iy: number, seed: number): number {
  let h = seed | 0;
  h = Math.imul(h ^ (ix | 0), 0x27D4EB2D);
  h = Math.imul(h ^ (iy | 0), 0x165667B1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85EBCA6B);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Smoothstep easing for interpolation between lattice points. */
function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** 2D value noise in [0, 1) at real-valued coords for the given seed. */
export function valueNoise2D(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smooth(x - x0);
  const fy = smooth(y - y0);
  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x0 + 1, y0, seed);
  const v01 = hash2(x0, y0 + 1, seed);
  const v11 = hash2(x0 + 1, y0 + 1, seed);
  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

export interface FbmOptions {
  /** Number of noise layers summed. More = finer detail. */
  octaves?: number;
  /** Frequency multiplier per octave. */
  lacunarity?: number;
  /** Amplitude multiplier per octave. */
  gain?: number;
}

/**
 * Fractal (fBm) value noise in [0, 1): sums octaves of {@link valueNoise2D} at
 * rising frequency and falling amplitude — big smooth shapes plus finer bumps.
 * Each octave uses a decorrelated seed so layers don't align.
 */
export function fbm2D(x: number, y: number, seed: number, opts: FbmOptions = {}): number {
  const octaves = opts.octaves ?? 4;
  const lacunarity = opts.lacunarity ?? 2;
  const gain = opts.gain ?? 0.5;
  let amp = 1;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise2D(x * freq, y * freq, (seed + o * 0x9E3779B1) | 0);
    norm += amp;
    amp *= gain;
    freq *= lacunarity;
  }
  return sum / norm;
}
