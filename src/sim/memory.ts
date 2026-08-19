import { MEMORY_MAX } from '../config';

/**
 * Add a discovered tile to a memory set, keeping at most `MEMORY_MAX` tiles —
 * the ones nearest to `(px, py)`. Navigation only needs the closest known
 * resources, so unbounded memory (which sharing would otherwise balloon toward
 * "every discovered tile") is both wasteful and a scaling hazard. A discovery
 * farther than the worst kept tile is dropped — locality over coverage. O(cap)
 * on overflow, O(1) otherwise. Deterministic: at capacity it evicts the first
 * tile at max distance in set-iteration order, which reflects the discovery /
 * merge sequence and reproduces for a fixed seed.
 */
export function remember(set: Set<number>, ti: number, px: number, py: number, w: number): void {
  if (set.has(ti))
    return;
  if (set.size < MEMORY_MAX) {
    set.add(ti);
    return;
  }
  // At capacity: evict the farthest tile, but only if the newcomer is nearer.
  let far = -1;
  let farD = -1;
  for (const t of set) {
    const tx = (t % w) + 0.5;
    const ty = ((t / w) | 0) + 0.5;
    const d = (tx - px) ** 2 + (ty - py) ** 2;
    if (d > farD) {
      farD = d;
      far = t;
    }
  }
  const nx = (ti % w) + 0.5;
  const ny = ((ti / w) | 0) + 0.5;
  if ((nx - px) ** 2 + (ny - py) ** 2 >= farD)
    return;
  set.delete(far);
  set.add(ti);
}

/** Merge `src` tiles into `dst`, keeping `dst` capped to its nearest to `(px, py)`. */
export function mergeMemory(dst: Set<number>, src: ReadonlySet<number>, px: number, py: number, w: number): void {
  for (const ti of src)
    remember(dst, ti, px, py, w);
}
