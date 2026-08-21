import type { Genealogy, Person } from '../metrics/genealogy';

/** One person placed in the family graph: `gen` is its generation layer (0 =
 * oldest in view), `col` its order within that layer. */
export interface GraphNode {
  id: number;
  person: Person;
  gen: number;
  col: number;
}

export interface GraphEdge {
  child: number;
  parent: number;
}

export interface FamilyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  focusId: number;
  /** True when the relationship radius hit the node cap (view is partial). */
  truncated: boolean;
}

/**
 * Build the connected family graph around `focusId`: everyone within `radius`
 * relationship-steps (parent/child edges), laid out as a layered DAG — one node
 * per person (cousins share grandparents, so it is a graph, not a tree). Pure and
 * deterministic. Generations come from a topological longest-path (a parent is
 * always born before its child), and a few barycenter sweeps reduce edge
 * crossings within each layer.
 */
export function buildFamilyGraph(g: Genealogy, focusId: number, radius: number, maxNodes: number): FamilyGraph {
  if (!g.get(focusId))
    return { nodes: [], edges: [], focusId, truncated: false };

  // 1) BFS the kinship graph (parents + children) out to `radius` steps.
  const dist = new Map<number, number>([[focusId, 0]]);
  const queue = [focusId];
  let truncated = false;
  for (let qi = 0; qi < queue.length; qi++) {
    const id = queue[qi];
    const d = dist.get(id)!;
    if (d >= radius)
      continue;
    const p = g.get(id)!;
    for (const nb of [p.motherId, p.fatherId, ...p.childrenIds]) {
      if (nb < 0 || dist.has(nb) || !g.get(nb))
        continue;
      if (dist.size >= maxNodes) {
        truncated = true;
        continue;
      }
      dist.set(nb, d + 1);
      queue.push(nb);
    }
  }

  const ids = [...dist.keys()];
  const inSet = new Set(ids);

  // 2) Generation = longest path from an in-view founder (process oldest first).
  const gen = new Map<number, number>();
  const byBirth = ids.slice().sort((a, b) => g.get(a)!.birthTick - g.get(b)!.birthTick || a - b);
  for (const id of byBirth) {
    const p = g.get(id)!;
    let parentGen = -1;
    if (inSet.has(p.motherId))
      parentGen = Math.max(parentGen, gen.get(p.motherId) ?? 0);
    if (inSet.has(p.fatherId))
      parentGen = Math.max(parentGen, gen.get(p.fatherId) ?? 0);
    gen.set(id, parentGen + 1);
  }

  // 3) Group into layers, ordered initially by birth then id.
  const layers = new Map<number, number[]>();
  for (const id of ids) {
    const layer = layers.get(gen.get(id)!) ?? [];
    layer.push(id);
    layers.set(gen.get(id)!, layer);
  }
  for (const arr of layers.values())
    arr.sort((a, b) => g.get(a)!.birthTick - g.get(b)!.birthTick || a - b);

  // 4) Barycenter sweeps: order each layer near its neighbours to cut crossings.
  const col = new Map<number, number>();
  const reindex = (): void => { for (const arr of layers.values()) arr.forEach((id, i) => col.set(id, i)); };
  reindex();
  const maxGen = Math.max(0, ...layers.keys());
  for (let sweep = 0; sweep < 4; sweep++) {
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
          if (inSet.has(p.motherId))
            refs.push(col.get(p.motherId)!);
          if (inSet.has(p.fatherId))
            refs.push(col.get(p.fatherId)!);
        }
        else {
          for (const c of p.childrenIds)
            if (inSet.has(c))
              refs.push(col.get(c)!);
        }
        bary.set(id, refs.length > 0 ? refs.reduce((s, v) => s + v, 0) / refs.length : col.get(id)!);
      }
      arr.sort((a, b) => bary.get(a)! - bary.get(b)! || col.get(a)! - col.get(b)!);
      arr.forEach((id, i) => col.set(id, i));
    }
  }

  const nodes: GraphNode[] = ids.map(id => ({ id, person: g.get(id)!, gen: gen.get(id)!, col: col.get(id)! }));
  const edges: GraphEdge[] = [];
  for (const id of ids) {
    const p = g.get(id)!;
    if (inSet.has(p.motherId))
      edges.push({ child: id, parent: p.motherId });
    if (inSet.has(p.fatherId))
      edges.push({ child: id, parent: p.fatherId });
  }
  return { nodes, edges, focusId, truncated };
}
