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

interface View {
  tx: number;
  ty: number;
  scale: number;
}

export function GenealogyPanel({ sim, genealogy }: { sim: Simulation; genealogy: Genealogy }) {
  uiSampleVersion.value; // subscribe: refresh as records update
  const focusId = uiGenealogyFocus.value;
  const [radius, setRadius] = useState(4);
  const [view, setView] = useState<View>({ tx: 0, ty: 0, scale: 1 });
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; active: boolean; pid: number } | null>(null);

  const focus = focusId >= 0 ? genealogy.get(focusId) : undefined;
  const graph = focus ? buildFamilyGraph(genealogy, focusId, radius, MAX_NODES) : undefined;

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
  }, [focusId, radius]);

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
        <span>Relatives: {graph.nodes.length}{graph.truncated ? '+' : ''}</span>
        <span>
          reach
          <button type="button" class="ls-btn ls-mini" onClick={() => setRadius(r => Math.max(2, r - 1))}>−</button>
          <b>{radius}</b>
          <button type="button" class="ls-btn ls-mini" onClick={() => setRadius(r => Math.min(6, r + 1))}>+</button>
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
            {graph.edges.map((e) => {
              const a = pos.get(e.parent);
              const b = pos.get(e.child);
              if (!a || !b)
                return null;
              return <line key={`${e.parent}-${e.child}`} x1={a.x} y1={a.y + NODE_H / 2} x2={b.x} y2={b.y - NODE_H / 2} stroke="#3a444e" stroke-width={1.2} />;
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
                    stroke={isFocus ? '#ff4d6d' : '#1b2128'}
                    stroke-width={isFocus ? 2.5 : 1}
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
