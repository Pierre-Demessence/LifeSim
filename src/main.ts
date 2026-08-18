import { BUSH_FRACTION, INITIAL_DEER, INITIAL_HUMANS, MAX_TICKS_PER_FRAME, SEED, SIM_DT_MS } from './config';
import { clampCamera, fitCamera, screenToWorld } from './render/camera';
import { renderScene } from './render/render';
import { buildTerrainCanvas } from './render/terrain-cache';
import { BrainDef, NeedsDef, NeedType, PositionDef, SpeciesIdDef } from './sim/components';
import { createSimulation } from './sim/simulation';
import { SPECIES } from './sim/species';
import { createOverlay } from './ui/overlay';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 24;
const CLICK_MOVE_THRESHOLD = 4; // px of pointer travel below which a drag counts as a click
const SELECT_RADIUS_TILES = 2;

export function start(container: HTMLElement): () => void {
  container.innerHTML = '';

  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.cursor = 'grab';
  container.append(canvas);

  const ctx2d = canvas.getContext('2d')!;
  const sizeToContainer = (): void => {
    canvas.width = container.clientWidth || window.innerWidth;
    canvas.height = container.clientHeight || window.innerHeight;
  };
  sizeToContainer();

  const sim = createSimulation(SEED, INITIAL_HUMANS, BUSH_FRACTION, INITIAL_DEER);
  const terrainCanvas = buildTerrainCanvas(sim.terrain);

  const positions = sim.world.getStore(PositionDef);
  const needs = sim.world.getStore(NeedsDef);
  const brains = sim.world.getStore(BrainDef);
  const speciesIds = sim.world.getStore(SpeciesIdDef);

  const cam = { x: 0, y: 0, zoom: 1 };
  fitCamera(cam, canvas.width, canvas.height, sim.terrain.w, sim.terrain.h);

  let speed = 1;
  let selectedId: number | null = null;

  const overlay = createOverlay(container, (s) => {
    speed = s;
    overlay.setSpeed(s);
  });
  overlay.setSpeed(speed);

  // --- Input: pan / zoom / select ------------------------------------------
  let dragging = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragTravel = 0;

  const onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0)
      return;
    dragging = true;
    dragTravel = 0;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    canvas.style.cursor = 'grabbing';
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (!dragging)
      return;
    const dxs = e.clientX - lastPointerX;
    const dys = e.clientY - lastPointerY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    dragTravel += Math.abs(dxs) + Math.abs(dys);
    cam.x -= dxs / cam.zoom;
    cam.y -= dys / cam.zoom;
    clampCamera(cam, canvas.width, canvas.height, sim.terrain.w, sim.terrain.h);
  };

  const onPointerUp = (e: PointerEvent): void => {
    if (!dragging)
      return;
    dragging = false;
    canvas.style.cursor = 'grab';
    if (dragTravel < CLICK_MOVE_THRESHOLD)
      selectAt(e.clientX, e.clientY);
  };

  const onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    const before = screenToWorld(cam, lx, ly);
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
    cam.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, cam.zoom * factor));
    cam.x = before.x - lx / cam.zoom;
    cam.y = before.y - ly / cam.zoom;
    clampCamera(cam, canvas.width, canvas.height, sim.terrain.w, sim.terrain.h);
  };

  const onResize = (): void => {
    sizeToContainer();
    clampCamera(cam, canvas.width, canvas.height, sim.terrain.w, sim.terrain.h);
  };

  function selectAt(clientX: number, clientY: number): void {
    const rect = canvas.getBoundingClientRect();
    const w = screenToWorld(cam, clientX - rect.left, clientY - rect.top);
    let best: number | null = null;
    let bestD = SELECT_RADIUS_TILES * SELECT_RADIUS_TILES;
    for (const [id, p] of positions) {
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    selectedId = best;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onResize);

  // --- Loop: fixed-timestep sim decoupled from render ----------------------
  let raf = 0;
  let last = performance.now();
  let acc = 0;
  let emaDt = 1000 / 60;

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(100, now - last);
    last = now;
    emaDt += (dt - emaDt) * 0.1;

    if (speed > 0) {
      acc += dt * speed;
      let ticks = 0;
      while (acc >= SIM_DT_MS && ticks < MAX_TICKS_PER_FRAME) {
        sim.step();
        acc -= SIM_DT_MS;
        ticks += 1;
      }
    }
    else {
      // Paused: freeze the sim. Drop accumulated time so resuming does not
      // fast-forward to "catch up" on the paused wall-clock.
      acc = 0;
    }

    renderScene(ctx2d, canvas, sim, cam, terrainCanvas, selectedId);
    refreshInspect();
    overlay.setStats(sim.tick, sim.population(), 1000 / emaDt);
  };

  function refreshInspect(): void {
    if (selectedId === null) {
      overlay.setInspect(null);
      return;
    }
    const p = positions.get(selectedId);
    const n = needs.get(selectedId);
    const b = brains.get(selectedId);
    if (!p || !n || !b) {
      selectedId = null;
      overlay.setInspect(null);
      return;
    }
    overlay.setInspect({
      id: selectedId,
      species: SPECIES[speciesIds.get(selectedId)!].name,
      action: b.action,
      thirst: n[NeedType.Thirst],
      hunger: n[NeedType.Hunger],
      energy: n[NeedType.Energy],
      x: p.x,
      y: p.y,
    });
  }

  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('resize', onResize);
    overlay.destroy();
    canvas.remove();
  };
}
