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

    const graph = buildFamilyGraph(g, focusId, { ancestorDepth: 3, descendantDepth: 5, collateralBreadth: 2, maxNodes: 400 });
    expect(graph.nodes.some(n => n.id === focusId)).toBe(true);
    expect(graph.nodes.length).toBeGreaterThan(1);
    expect(graph.nodes.length).toBeLessThanOrEqual(400);

    // Node ids are unique.
    const idSet = new Set(graph.nodes.map(n => n.id));
    expect(idSet.size).toBe(graph.nodes.length);

    // Each union groups full siblings, has an in-view parent, and children sit
    // one generation below any in-view parent.
    const genOf = new Map(graph.nodes.map(n => [n.id, n.gen]));
    for (const u of graph.unions) {
      expect(idSet.has(u.motherId) || idSet.has(u.fatherId)).toBe(true);
      for (const c of u.childIds) {
        expect(idSet.has(c)).toBe(true);
        const cp = g.get(c)!;
        expect(cp.motherId).toBe(u.motherId);
        expect(cp.fatherId).toBe(u.fatherId);
        if (idSet.has(u.motherId))
          expect(genOf.get(c)!).toBeGreaterThan(genOf.get(u.motherId)!);
        if (idSet.has(u.fatherId))
          expect(genOf.get(c)!).toBeGreaterThan(genOf.get(u.fatherId)!);
      }
    }
  });

  it('returns an empty graph for an unknown focus', () => {
    const g = createGenealogy();
    const graph = buildFamilyGraph(g, 999999, { ancestorDepth: 3, descendantDepth: 5, collateralBreadth: 2, maxNodes: 400 });
    expect(graph.nodes).toHaveLength(0);
    expect(graph.unions).toHaveLength(0);
  });

  it('splits a parent with several partners into several unions', () => {
    const sim = createSimulation(cfg(11, 0, 500));
    const g = createGenealogy();
    g.seedFounders(sim);
    const born: number[] = [];
    for (let i = 0; i < 5000; i++) {
      sim.step();
      g.record(sim);
      for (const e of sim.events)
        if (e.type === EventType.Born)
          born.push(e.entity);
    }
    // A creature that had children with at least two different partners.
    let multi = -1;
    for (const id of born) {
      const partners = new Set<number>();
      for (const c of g.get(id)!.childrenIds) {
        const cp = g.get(c)!;
        const other = cp.motherId === id ? cp.fatherId : cp.motherId;
        if (other >= 0)
          partners.add(other);
      }
      if (partners.size >= 2) {
        multi = id;
        break;
      }
    }
    expect(multi).toBeGreaterThanOrEqual(0);

    const graph = buildFamilyGraph(g, multi, { ancestorDepth: 2, descendantDepth: 3, collateralBreadth: 1, maxNodes: 400 });
    const asParent = graph.unions.filter(u => u.motherId === multi || u.fatherId === multi);
    expect(asParent.length).toBeGreaterThanOrEqual(2);
  });
});
