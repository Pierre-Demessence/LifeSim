import { describe, expect, it } from 'vitest';

import { createGenealogy } from '../src/metrics/genealogy';
import { EventType } from '../src/sim/events';
import { DEFAULT_SETUP } from '../src/sim/setup';
import { createSimulation } from '../src/sim/simulation';
import { buildFamilyGraph } from '../src/ui/genealogy-layout';

function cfg(seed: number, humanCount: number, deerCount = 0, bushFraction = DEFAULT_SETUP.bushFraction) {
  return { ...DEFAULT_SETUP, seed, humanCount, deerCount, bushFraction };
}

describe('family graph layout', () => {
  it('builds a layered DAG with unique nodes and parent-before-child generations', () => {
    const sim = createSimulation(cfg(7, 0, 400));
    const g = createGenealogy();
    g.seedFounders(sim);
    const born: number[] = [];
    for (let i = 0; i < 4000; i++) {
      sim.step();
      g.record(sim);
      for (const e of sim.events)
        if (e.type === EventType.Born)
          born.push(e.entity);
    }
    // A creature that has both a recorded parent and a child (a middle generation).
    let focusId = -1;
    for (const id of born) {
      const p = g.get(id)!;
      if (p.motherId >= 0 && p.childrenIds.length > 0) {
        focusId = id;
        break;
      }
    }
    expect(focusId).toBeGreaterThanOrEqual(0);

    const graph = buildFamilyGraph(g, focusId, 4, 300);
    expect(graph.nodes.some(n => n.id === focusId)).toBe(true);
    expect(graph.nodes.length).toBeGreaterThan(1);
    expect(graph.nodes.length).toBeLessThanOrEqual(300);

    // Node ids are unique.
    const idSet = new Set(graph.nodes.map(n => n.id));
    expect(idSet.size).toBe(graph.nodes.length);

    // Every edge connects in-set people, always parent (earlier gen) → child.
    const genOf = new Map(graph.nodes.map(n => [n.id, n.gen]));
    for (const e of graph.edges) {
      expect(idSet.has(e.parent)).toBe(true);
      expect(idSet.has(e.child)).toBe(true);
      expect(genOf.get(e.parent)!).toBeLessThan(genOf.get(e.child)!);
    }
  });

  it('returns an empty graph for an unknown focus', () => {
    const g = createGenealogy();
    const graph = buildFamilyGraph(g, 999999, 4, 300);
    expect(graph.nodes).toHaveLength(0);
    expect(graph.edges).toHaveLength(0);
  });
});
