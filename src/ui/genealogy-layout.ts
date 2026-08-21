import type { Genealogy, Person } from '../metrics/genealogy';

/** One person placed in the family graph: `gen` is its generation layer (0 =
 * oldest in view), `col` its order within that layer. */
export interface GraphNode {
  id: number;
  person: Person;
  gen: number;
  col: number;
  /** A married-in spouse shown for context but not expanded. */
  leaf: boolean;
}

/** A parenting union: a distinct (mother, father) pair and their shared children
 * (full siblings). A person can belong to several unions (many-to-many mating),
 * so the layout unit is the union, not a "couple". */
export interface Union {
  id: string;
  motherId: number;
  fatherId: number;
  childIds: number[];
  /** Generation of the children (parents sit one layer above). */
  gen: number;
}

export interface FamilyGraph {
  nodes: GraphNode[];
  unions: Union[];
  focusId: number;
  /** True when the node cap was hit (view is partial). */
  truncated: boolean;
}

export interface ReachOpts {
  /** Generations of ancestors to include (parents, grandparents, …). */
  ancestorDepth: number;
  /** Generations of descendants of the focus to include (deep = "tall"). */
  descendantDepth: number;
  /** How far collateral branches (siblings, cousins, …) extend below each
   * ancestor — kept small so the view is not "wide". */
  collateralBreadth: number;
  maxNodes: number;
}

/**
 * Build the focus's **bloodline** family graph: ancestors up, descendants down,
 * bounded collaterals, and married-in spouses as non-expanded **leaves** (so
 * in-law families do not sprawl). Laid out as a layered DAG of people plus
 * **unions** (parent-pair + shared children), which handles many-to-many mating.
 * Pure and deterministic; generations from a topological longest-path, order
 * refined by a few barycenter sweeps.
 */
export function buildFamilyGraph(g: Genealogy, focusId: number, opts: ReachOpts): FamilyGraph {
  const empty: FamilyGraph = { nodes: [], unions: [], focusId, truncated: false };
  if (!g.get(focusId))
    return empty;

  const included = new Set<number>();
  const leaves = new Set<number>();
  let truncated = false;
  const add = (id: number): boolean => {
    if (id < 0 || !g.get(id))
      return false;
    if (included.has(id))
      return true;
    if (included.size >= opts.maxNodes) {
      truncated = true;
      return false;
    }
    included.add(id);
    return true;
  };

  add(focusId);

  // Ancestors, recording each one's distance up from the focus.
  const ancestorLevel = new Map<number, number>([[focusId, 0]]);
  let frontier = [focusId];
  for (let u = 1; u <= opts.ancestorDepth; u++) {
    const next: number[] = [];
    for (const id of frontier) {
      const p = g.get(id)!;
      for (const parent of [p.motherId, p.fatherId]) {
        if (parent >= 0 && g.get(parent) && !ancestorLevel.has(parent) && add(parent)) {
          ancestorLevel.set(parent, u);
          next.push(parent);
        }
      }
    }
    frontier = next;
  }

  // Descendants: deep for the focus, shallow (collateral) for each ancestor.
  const addDescendants = (rootId: number, maxDepth: number): void => {
    let fr = [rootId];
    for (let d = 0; d < maxDepth && fr.length > 0; d++) {
      const next: number[] = [];
      for (const id of fr) {
        const p = g.get(id);
        if (!p)
          continue;
        for (const c of p.childrenIds) {
          if (!g.get(c))
            continue;
          if (included.has(c) || add(c))
            next.push(c);
        }
      }
      fr = next;
    }
  };
  addDescendants(focusId, opts.descendantDepth);
  for (const [id, u] of ancestorLevel)
    if (u >= 1)
      addDescendants(id, opts.collateralBreadth);

  // Spouses-as-leaves: the other parent of any in-set child, shown but not expanded.
  for (const id of [...included]) {
    const p = g.get(id)!;
    for (const c of p.childrenIds) {
      if (!included.has(c))
        continue;
      const cp = g.get(c)!;
      const other = cp.motherId === id ? cp.fatherId : cp.fatherId === id ? cp.motherId : -1;
      if (other >= 0 && !included.has(other) && add(other))
        leaves.add(other);
    }
  }

  const ids = [...included];

  // Generations: longest path from an in-view founder (process oldest first)…
  const gen = new Map<number, number>();
  const byBirth = ids.slice().sort((a, b) => g.get(a)!.birthTick - g.get(b)!.birthTick || a - b);
  for (const id of byBirth) {
    const p = g.get(id)!;
    let parentGen = -1;
    if (included.has(p.motherId))
      parentGen = Math.max(parentGen, gen.get(p.motherId) ?? 0);
    if (included.has(p.fatherId))
      parentGen = Math.max(parentGen, gen.get(p.fatherId) ?? 0);
    gen.set(id, parentGen + 1);
  }
  // …then seat each spouse-leaf beside its mate (one layer above its children).
  for (const id of leaves) {
    let min = Infinity;
    for (const c of g.get(id)!.childrenIds)
      if (included.has(c))
        min = Math.min(min, gen.get(c)!);
    if (min !== Infinity)
      gen.set(id, min - 1);
  }

  // Unions: group in-set people by their (mother, father) pair. All children of a
  // union share the same parents and therefore the same computed generation, so
  // the gen cached from the first child applies to the whole sibling group.
  const unionMap = new Map<string, Union>();
  for (const id of ids) {
    const p = g.get(id)!;
    if (p.motherId < 0 && p.fatherId < 0)
      continue;
    if (!included.has(p.motherId) && !included.has(p.fatherId))
      continue;
    const key = `${p.motherId}:${p.fatherId}`;
    const u = unionMap.get(key) ?? { id: key, motherId: p.motherId, fatherId: p.fatherId, childIds: [], gen: gen.get(id)! };
    u.childIds.push(id);
    unionMap.set(key, u);
  }

  // Layers, ordered by birth then refined by barycenter to cluster siblings.
  const layers = new Map<number, number[]>();
  for (const id of ids) {
    const layer = layers.get(gen.get(id)!) ?? [];
    layer.push(id);
    layers.set(gen.get(id)!, layer);
  }
  for (const arr of layers.values())
    arr.sort((a, b) => g.get(a)!.birthTick - g.get(b)!.birthTick || a - b);

  const col = new Map<number, number>();
  const reindex = (): void => { for (const arr of layers.values()) arr.forEach((id, i) => col.set(id, i)); };
  reindex();
  const maxGen = Math.max(0, ...layers.keys());
  // Alternating down/up barycenter sweeps order each layer near its neighbours
  // (parents on a down sweep, children on an up sweep), clustering full siblings
  // and centring families to cut edge crossings.
  for (let sweep = 0; sweep < 6; sweep++) {
    const down = sweep % 2 === 0;
    for (let gg = down ? 1 : maxGen; down ? gg <= maxGen : gg >= 0; gg += down ? 1 : -1) {
      const arr = layers.get(gg);
      if (!arr)
        continue;
      const bary = new Map<number, number>();
      for (const id of arr) {
        const p = g.get(id)!;
        const refs: number[] = [];
        if (down) {
          if (included.has(p.motherId))
            refs.push(col.get(p.motherId)!);
          if (included.has(p.fatherId))
            refs.push(col.get(p.fatherId)!);
        }
        else {
          for (const c of p.childrenIds)
            if (included.has(c))
              refs.push(col.get(c)!);
        }
        bary.set(id, refs.length > 0 ? refs.reduce((s, v) => s + v, 0) / refs.length : col.get(id)!);
      }
      arr.sort((a, b) => bary.get(a)! - bary.get(b)! || col.get(a)! - col.get(b)!);
      arr.forEach((id, i) => col.set(id, i));
    }
  }

  const nodes: GraphNode[] = ids.map(id => ({ id, person: g.get(id)!, gen: gen.get(id)!, col: col.get(id)!, leaf: leaves.has(id) }));
  return { nodes, unions: [...unionMap.values()], focusId, truncated };
}

