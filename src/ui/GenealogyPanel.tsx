import type { Genealogy, Person } from '../metrics/genealogy';
import type { GraphNode } from './genealogy-layout';
import type { Simulation } from '../sim/simulation';

import { clamp } from '@pierre/ecs/modules/math';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';

import { TICKS_PER_YEAR } from '../config';
import { Sex } from '../sim/components';
import { SPECIES } from '../sim/species';
import { ATTRIBUTE_NAMES } from '../sim/traits';
import { CAUSE_LABELS } from './Charts';
import { buildFamilyGraph } from './genealogy-layout';
import { uiGenealogyFocus, uiSampleVersion } from './store';

const COL_W = 74;
const ROW_H = 64;
const NODE_W = 60;
const NODE_H = 30;
const MAX_NODES = 300;
const MALE = '#4a90d9';
const FEMALE = '#d96a90';

function yearOf(tick: number): number {
  return Math.floor(tick / TICKS_PER_YEAR) + 1;
}

function focusLabel(p: Person, sim: Simulation): string {
  const sex = p.sex === Sex.Female ? '♀' : '♂';
  const name = `#${p.id} ${sex} ${SPECIES[p.species]?.name ?? '?'}`;
  if (p.deathTick >= 0) {
    const age = Math.round((p.deathTick - p.birthTick) / TICKS_PER_YEAR);
    const cause = p.deathCause >= 0 ? CAUSE_LABELS[p.deathCause] ?? '?' : '?';
    return `${name} · b.${yearOf(p.birthTick)} d.${yearOf(p.deathTick)} (age ${age}, ${cause})`;
  }
  const age = Math.round((sim.tick - p.birthTick) / TICKS_PER_YEAR);
  return `${name} · b.${yearOf(p.birthTick)} · alive (age ${age})`;
}

function Knob({ label, value, set, min, max }: { label: string; value: number; set: (u: (n: number) => number) => void; min: number; max: number }) {
  return (
    <span class="ls-knob">
      {label}
      <button type="button" class="ls-btn ls-mini" onClick={() => set(v => Math.max(min, v - 1))}>−</button>
      <b>{value}</b>
      <button type="button" class="ls-btn ls-mini" onClick={() => set(v => Math.min(max, v + 1))}>+</button>
    </span>
  );
}

interface View {
  tx: number;
  ty: number;
  scale: number;
}

export function GenealogyPanel({ sim, genealogy }: { sim: Simulation; genealogy: Genealogy }) {
  uiSampleVersion.value; // subscribe: refresh as records update
  const focusId = uiGenealogyFocus.value;
  const [ancestors, setAncestors] = useState(3);
  const [descendants, setDescendants] = useState(5);
  const [collateral, setCollateral] = useState(2);
  const [view, setView] = useState<View>({ tx: 0, ty: 0, scale: 1 });
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; active: boolean; pid: number } | null>(null);

  const focus = focusId >= 0 ? genealogy.get(focusId) : undefined;
  const graph = focus ? buildFamilyGraph(genealogy, focusId, { ancestorDepth: ancestors, descendantDepth: descendants, collateralBreadth: collateral, maxNodes: MAX_NODES }) : undefined;

  // Node positions: each generation is a row, centred horizontally around x=0.
  const pos = new Map<number, { x: number; y: number }>();
  if (graph) {
    const layers = new Map<number, GraphNode[]>();
    for (const n of graph.nodes) {
      const arr = layers.get(n.gen) ?? [];
      arr.push(n);
      layers.set(n.gen, arr);
    }
    for (const n of graph.nodes) {
      const count = layers.get(n.gen)!.length;
      pos.set(n.id, { x: (n.col - (count - 1) / 2) * COL_W, y: n.gen * ROW_H });
    }
  }

  // Recentre on the focused person whenever the focus / radius changes.
  // (focusId/radius come from a signal + state, so Preact re-runs this on change.)
  useLayoutEffect(() => {
    const box = boxRef.current;
    const fp = pos.get(focusId);
    if (!box || !fp)
      return;
    setView({ scale: 1, tx: box.clientWidth / 2 - fp.x, ty: box.clientHeight / 2 - fp.y });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId, ancestors, descendants, collateral]);

  if (!focus || !graph)
    return <div class="ls-muted">Click a creature to see its family graph.</div>;

  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const box = boxRef.current;
    if (!box)
      return;
    const rect = box.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const next = clamp(view.scale * (e.deltaY < 0 ? 1.1 : 1 / 1.1), 0.2, 3);
    const wx = (mx - view.tx) / view.scale;
    const wy = (my - view.ty) / view.scale;
    setView({ scale: next, tx: mx - wx * next, ty: my - wy * next });
  };
  const onPointerDown = (e: PointerEvent): void => {
    // Don't capture yet — capturing here would swallow node clicks. Capture only
    // once the pointer actually moves past a threshold (a real drag).
    drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, active: false, pid: e.pointerId };
  };
  const onPointerMove = (e: PointerEvent): void => {
    const d = drag.current;
    if (!d)
      return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      if (Math.hypot(dx, dy) < 4)
        return; // still a click, not a drag
      d.active = true;
      (e.currentTarget as HTMLElement).setPointerCapture(d.pid);
    }
    setView(v => ({ ...v, tx: d.tx + dx, ty: d.ty + dy }));
  };
  const onPointerUp = (e: PointerEvent): void => {
    const d = drag.current;
    drag.current = null;
    const el = e.currentTarget as HTMLElement | null;
    if (d?.active && el?.hasPointerCapture?.(d.pid))
      el.releasePointerCapture(d.pid);
  };

  return (
    <div class="ls-panel-col">
      <div class="ls-row">{focusLabel(focus, sim)}</div>
      {focus.attributes.length > 0 && (
        <div class="ls-attrs">
          {focus.attributes.map((v, i) => (
            <div class="ls-attr"><span>{ATTRIBUTE_NAMES[i] ?? `#${i}`}</span><b>{v}</b></div>
          ))}
        </div>
      )}
      <div class="ls-geneal-controls">
        <span>Kin: {graph.nodes.length}{graph.truncated ? '+' : ''}</span>
        <span class="ls-geneal-knobs">
          <Knob label="anc" value={ancestors} set={setAncestors} min={0} max={6} />
          <Knob label="desc" value={descendants} set={setDescendants} min={0} max={8} />
          <Knob label="cous" value={collateral} set={setCollateral} min={0} max={4} />
        </span>
      </div>
      <div
        ref={boxRef}
        class="ls-geneal-graph"
        onWheel={onWheel}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={onPointerUp}
      >
        <svg width="100%" height="100%">
          <g transform={`translate(${view.tx},${view.ty}) scale(${view.scale})`}>
            {graph.unions.map((u) => {
              const kids = u.childIds.map(id => pos.get(id)).filter((q): q is { x: number; y: number } => !!q);
              if (kids.length === 0)
                return null;
              const barY = u.gen * ROW_H - ROW_H / 2;
              const xs = kids.map(k => k.x);
              const minX = Math.min(...xs);
              const maxX = Math.max(...xs);
              const barX = (minX + maxX) / 2;
              const parents = [u.motherId, u.fatherId].map(id => pos.get(id)).filter((q): q is { x: number; y: number } => !!q);
              return (
                <g key={u.id} stroke="#3a444e" stroke-width={1.2} fill="none">
                  <line x1={minX} y1={barY} x2={maxX} y2={barY} />
                  {kids.map((k, i) => <line key={`c${i}`} x1={k.x} y1={barY} x2={k.x} y2={k.y - NODE_H / 2} />)}
                  {parents.map((p, i) => <path key={`p${i}`} d={`M ${p.x} ${p.y + NODE_H / 2} V ${barY} H ${barX}`} />)}
                </g>
              );
            })}
            {graph.nodes.map((n) => {
              const p = pos.get(n.id)!;
              const isFocus = n.id === focusId;
              const dead = n.person.deathTick >= 0;
              return (
                <g key={n.id} transform={`translate(${p.x},${p.y})`} class="ls-geneal-node" onClick={() => { uiGenealogyFocus.value = n.id; }}>
                  <rect
                    x={-NODE_W / 2}
                    y={-NODE_H / 2}
                    width={NODE_W}
                    height={NODE_H}
                    rx={5}
                    fill={n.person.sex === Sex.Female ? FEMALE : MALE}
                    fill-opacity={dead ? 0.5 : 1}
                    stroke={isFocus ? '#ff4d6d' : n.leaf ? '#8a949e' : '#1b2128'}
                    stroke-width={isFocus ? 2.5 : 1}
                    stroke-dasharray={n.leaf ? '3 2' : undefined}
                  />
                  <text x={0} y={-1} text-anchor="middle" fill="#0d1116" font-size={11} font-weight={600}>{`#${n.id}`}</text>
                  <text x={0} y={10} text-anchor="middle" fill="#0d1116" font-size={8}>
                    {`${yearOf(n.person.birthTick)}${dead ? `–${yearOf(n.person.deathTick)}` : '+'}`}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>
    </div>
  );
}
