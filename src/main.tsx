import type { EntityId } from '@pierre/ecs/entity-id';

import { render } from 'preact';

import { FrameStats } from '@pierre/ecs/modules/stats';

import { HITCH_BUDGET_MULTIPLE, MAX_TICKS_PER_FRAME, SIM_DT_MS, TICKS_PER_YEAR } from './config';
import { createMetrics, SAMPLE_TICKS } from './metrics/collector';
import { createGenealogy } from './metrics/genealogy';
import { clampCamera, fitCamera, screenToWorld } from './render/camera';
import { renderScene } from './render/render';
import { buildTerrainCanvas } from './render/terrain-cache';
import { AttributesDef, BondsDef, BrainDef, LifeDef, MemoryDef, NeedsDef, NeedType, PersonalityDef, PositionDef, Sex, SpeciesIdDef } from './sim/components';
import { EventType } from './sim/events';
import { ageInYears, LIFE_STAGE_NAMES, lifeStage } from './sim/life';
import { createSimulation } from './sim/simulation';
import { DEFAULT_SETUP, type SetupConfig } from './sim/setup';
import { SPECIES } from './sim/species';
import { App } from './ui/App';
import { loadActiveConfig, saveActiveConfig } from './ui/persistence';
import { clearEvents, panels, perfSnapshot, pushEvent, setPanel, setupConfig, setupOpen, uiGenealogyFocus, uiInspect, uiPopulation, uiSampleVersion, uiSpeed, uiTick } from './ui/store';
import '@pierre/winkit/styles.css';
import './ui/styles.css';

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 24;
const CLICK_MOVE_THRESHOLD = 4; // px of pointer travel below which a drag counts as a click
const SELECT_RADIUS_TILES = 2;
const NEED_NAMES = ['thirst', 'hunger', 'energy', 'old age'];
const UI_UPDATE_MS = 100; // throttle live HUD signal writes to ~10 Hz
const HISTORY_SAMPLE_MS = 1000; // cadence for the perf graph's long history ring
const HISTORY_SAMPLES = 300; // ~5 min of per-second frame-time samples

/**
 * Estimate the display's frame budget (refresh interval, ms) from recent frame
 * times. rAF fires once per refresh, so the *fastest* typical frames approximate
 * one refresh interval; a low percentile ignores the odd sub-refresh double-fire
 * while staying immune to slow frames inflating the estimate. Falls back to 60Hz
 * until enough samples exist.
 */
function measureBudgetMs(history: readonly number[]): number {
  const n = history.length;
  if (n < 4)
    return 1000 / 60;
  const sorted = [...history].sort((a, b) => a - b);
  const p = sorted[Math.floor(n * 0.05)] ?? sorted[0]!;
  return p > 0 ? p : 1000 / 60;
}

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

  const cam = { x: 0, y: 0, zoom: 1 };
  let speed = 1;
  let selectedId: EntityId | null = null;

  const setSpeed = (s: number): void => {
    speed = s;
    uiSpeed.value = s;
  };

  const uiRoot = document.createElement('div');
  container.append(uiRoot);

  // The active world (sim + its derived render/metrics state) lives in one
  // holder so `buildSession` can rebuild it from a new SetupConfig (a fresh map,
  // a new simulation) without recreating the canvas or re-binding listeners.
  function makeSession(config: SetupConfig) {
    const sim = createSimulation(config);
    const genealogy = createGenealogy();
    genealogy.seedFounders(sim);
    return {
      sim,
      terrainCanvas: buildTerrainCanvas(sim.terrain),
      metrics: createMetrics(),
      genealogy,
      positions: sim.world.getStore(PositionDef),
      needs: sim.world.getStore(NeedsDef),
      brains: sim.world.getStore(BrainDef),
      speciesIds: sim.world.getStore(SpeciesIdDef),
      memories: sim.world.getStore(MemoryDef),
      attributes: sim.world.getStore(AttributesDef),
      personality: sim.world.getStore(PersonalityDef),
      bonds: sim.world.getStore(BondsDef),
      lifes: sim.world.getStore(LifeDef),
    };
  }

  let session: ReturnType<typeof makeSession>;
  let activeConfig: SetupConfig = DEFAULT_SETUP;

  // Start (or restart) the running world from a config, then hide setup.
  const onStart = (config: SetupConfig): void => {
    activeConfig = config;
    saveActiveConfig(config);
    setupOpen.value = false;
    buildSession(config);
  };

  // Return to the setup screen, pre-filled with the running world's config.
  const onNewSimulation = (): void => {
    setupConfig.value = activeConfig;
    setupOpen.value = true;
  };

  function buildSession(config: SetupConfig): void {
    session = makeSession(config);
    selectedId = null;
    fitCamera(cam, canvas.width, canvas.height, session.sim.terrain.w, session.sim.terrain.h);
    uiTick.value = 0;
    uiPopulation.value = session.sim.population();
    uiInspect.value = null;
    uiGenealogyFocus.value = -1;
    clearEvents();
    render(
      <App
        sim={session.sim}
        metrics={session.metrics}
        genealogy={session.genealogy}
        onSetSpeed={setSpeed}
        onStart={onStart}
        onNewSimulation={onNewSimulation}
      />,
      uiRoot,
    );
    uiSpeed.value = speed;
  }

  // On load: resume the last-started world if one was saved, otherwise open the
  // setup screen over a default session so the canvas/UI always have a sim.
  const saved = loadActiveConfig();
  setupConfig.value = saved ?? DEFAULT_SETUP;
  if (saved)
    onStart(saved);
  else
    buildSession(DEFAULT_SETUP);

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
    clampCamera(cam, canvas.width, canvas.height, session.sim.terrain.w, session.sim.terrain.h);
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
    clampCamera(cam, canvas.width, canvas.height, session.sim.terrain.w, session.sim.terrain.h);
  };

  const onResize = (): void => {
    sizeToContainer();
    clampCamera(cam, canvas.width, canvas.height, session.sim.terrain.w, session.sim.terrain.h);
  };

  function selectAt(clientX: number, clientY: number): void {
    const rect = canvas.getBoundingClientRect();
    const w = screenToWorld(cam, clientX - rect.left, clientY - rect.top);
    let best: EntityId | null = null;
    let bestD = SELECT_RADIUS_TILES * SELECT_RADIUS_TILES;
    const { positions } = session;
    const { spatial } = session.sim;
    const r = SELECT_RADIUS_TILES;
    for (const id of spatial.queryRect({ x: w.x - r, y: w.y - r }, { x: w.x + r, y: w.y + r })) {
      const p = positions.get(id);
      if (!p)
        continue;
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    if (best !== null) {
      setPanel('inspect', true);
      uiGenealogyFocus.value = best;
    }
    else {
      // Clicking empty space deselects everything (inspect + tree + highlight).
      uiGenealogyFocus.value = -1;
    }
    refreshInspect();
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
  const renderStats = new FrameStats(); // whole-frame wall time → fps + lows over a window
  const simStats = new FrameStats(); //    per-frame cost of stepping the sim
  const drawStats = new FrameStats(); //   per-frame cost of just renderScene
  let lastUi = 0;
  let lastSteps = 0; // sim steps run in the most recent frame (>1 under fast-forward)
  // Long history: once-per-second avg/worst frame time, ~5 min deep, so the perf
  // graph shows a trend rather than the 1-second FrameStats window. `histMaxMs`
  // accumulates the worst frame *between* samples so a brief hitch is never
  // missed by reading a windowed max at sample time.
  const historyAvg: number[] = [];
  const historyMax: number[] = [];
  let histMaxMs = 0;
  let lastHistoryAt = last; // skip a spurious 0-sample on the very first frame

  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const rawDt = now - last;
    last = now;
    renderStats.sample(rawDt); // measured wall-time (uncapped) so stalls show up
    if (rawDt > histMaxMs)
      histMaxMs = rawDt;
    const dt = Math.min(100, rawDt); // cap only what the sim consumes (no spiral)

    // Per-system timing is a side-channel; run it only while the perf panel is
    // open so a closed panel adds zero overhead at high speed multipliers.
    session.sim.profiler.enabled = panels.value.perf;

    if (speed > 0 && !setupOpen.value) {
      const simStart = performance.now();
      acc += dt * speed;
      // Clamp the backlog to one frame's worth of ticks. Without this, a high
      // multiplier the CPU can't keep up with banks unbounded time, so dropping
      // to a lower speed keeps draining the backlog (the sim stays fast for a
      // while instead of switching immediately).
      const maxAcc = MAX_TICKS_PER_FRAME * SIM_DT_MS;
      if (acc > maxAcc)
        acc = maxAcc;
      let ticks = 0;
      while (acc >= SIM_DT_MS && ticks < MAX_TICKS_PER_FRAME) {
        session.sim.step();
        collectTick();
        acc -= SIM_DT_MS;
        ticks += 1;
      }
      lastSteps = ticks;
      if (ticks > 0)
        simStats.sample(performance.now() - simStart);
    }
    else {
      // Paused (or in setup): freeze the sim. Drop accumulated time so resuming
      // does not fast-forward to "catch up" on the paused wall-clock.
      acc = 0;
      lastSteps = 0;
    }

    const drawStart = performance.now();
    renderScene(ctx2d, canvas, session.sim, cam, session.terrainCanvas, selectedId);
    drawStats.sample(performance.now() - drawStart);

    if (now - lastHistoryAt >= HISTORY_SAMPLE_MS) {
      lastHistoryAt = now;
      historyAvg.push(renderStats.avgMs);
      historyMax.push(histMaxMs);
      histMaxMs = 0;
      if (historyAvg.length > HISTORY_SAMPLES) {
        historyAvg.shift();
        historyMax.shift();
      }
    }

    if (now - lastUi >= UI_UPDATE_MS) {
      lastUi = now;
      uiTick.value = session.sim.tick;
      uiPopulation.value = session.sim.population();
      if (panels.value.perf)
        publishPerf();
      refreshInspect();
    }
  };

  // Assemble the throttled perf snapshot from the three FrameStats windows plus
  // the profiler. Budget + hitch count derive from the whole-frame history.
  function publishPerf(): void {
    const frameHistory = renderStats.history; // per-frame, last ~1s: budget + hitches
    const budgetMs = measureBudgetMs(frameHistory);
    const threshold = budgetMs * HITCH_BUDGET_MULTIPLE;
    let hitches = 0;
    for (const ms of frameHistory) {
      if (ms > threshold)
        hitches += 1;
    }
    const simMs = simStats.avgMs;
    const renderMs = drawStats.avgMs;
    // Approximate split: simMs averages only stepping frames while frameMsAvg
    // averages every frame, so the three parts don't sum exactly; otherMs is
    // clamped to avoid a negative sliver.
    perfSnapshot.value = {
      fps: renderStats.avgFps,
      fpsLow1: renderStats.low1Fps,
      fpsLow01: renderStats.low01Fps,
      fpsInstant: renderStats.fps,
      frameMsAvg: renderStats.avgMs,
      frameMsMin: renderStats.minMs,
      frameMsMax: renderStats.maxMs,
      simMs,
      renderMs,
      otherMs: Math.max(0, renderStats.avgMs - simMs - renderMs),
      budgetMs,
      hitches,
      stepsPerFrame: lastSteps,
      creatures: session.sim.population(),
      historyAvg: historyAvg.slice(),
      historyMax: historyMax.slice(),
      systems: session.sim.profiler.timings(),
    };
  }

  // Drain the tick's events into metrics + the ticker, and sample on cadence.
  function collectTick(): void {
    const { sim, metrics, genealogy } = session;
    metrics.ingestEvents(sim.events);
    genealogy.record(sim);
    for (const e of sim.events) {
      if (e.type === EventType.Died) {
        const name = SPECIES[e.species ?? 0].name;
        const cause = e.need !== undefined && e.need >= 0 ? NEED_NAMES[e.need] : 'unknown';
        pushEvent(e.tick * 1e6 + e.entity, `${name} #${e.entity} died of ${cause}`);
      }
      else if (e.type === EventType.Born) {
        const name = SPECIES[e.species ?? 0].name;
        pushEvent(e.tick * 1e6 + e.entity, `${name} #${e.entity} born`);
      }
      else if (e.type === EventType.Bonded && e.partner !== undefined) {
        pushEvent(e.tick * 1e6 + e.entity, `#${e.entity} bonded with #${e.partner}`);
      }
    }
    if (sim.tick % SAMPLE_TICKS === 0) {
      metrics.sample(sim);
      uiSampleVersion.value += 1;
    }
  }

  // The focused creature is whatever the app points at — set by a world click OR
  // a click in the genealogy tree (which may be a dead ancestor). Live creatures
  // read from the sim; the dead fall back to the genealogy record.
  function refreshInspect(): void {
    const focus = uiGenealogyFocus.value;
    if (focus < 0) {
      selectedId = null;
      uiInspect.value = null;
      return;
    }
    // The focus signal is a plain number (it may name a dead ancestor); a stale
    // handle just misses every store and falls through to the genealogy record.
    const id = focus as EntityId;
    const p = session.positions.get(id);
    const n = session.needs.get(id);
    const b = session.brains.get(id);
    const life = session.lifes.get(id);
    if (p && n && b && life) {
      // Alive: full readout from live sim state.
      selectedId = id; // highlight it in the world
      const mem = session.memories.get(id);
      const attrs = session.attributes.get(id);
      const pers = session.personality.get(id);
      const bond = session.bonds.get(id);
      const speciesId = session.speciesIds.get(id)!;
      const ageYears = ageInYears(session.sim.tick, life.birthTick);
      uiInspect.value = {
        id,
        species: SPECIES[speciesId].name,
        sex: life.sex === Sex.Female ? 'Female' : 'Male',
        alive: true,
        ageYears,
        attributes: attrs ? Array.from(attrs) : [],
        personality: pers ? Array.from(pers) : [],
        partners: bond ? [...bond] : [],
        motherId: life.motherId,
        fatherId: life.fatherId,
        childrenCount: session.genealogy.get(id)?.childrenIds.length ?? 0,
        action: b.action,
        thirst: n[NeedType.Thirst],
        hunger: n[NeedType.Hunger],
        energy: n[NeedType.Energy],
        x: p.x,
        y: p.y,
        stage: LIFE_STAGE_NAMES[lifeStage(ageYears, SPECIES[speciesId])],
        pregnant: life.pregnantUntilTick >= 0,
        knownWater: mem?.water.size ?? 0,
        knownFood: mem?.food.size ?? 0,
      };
      return;
    }
    // Not in the sim: show the genealogy record of a dead creature, if any.
    selectedId = null; // nothing to highlight in the world
    const person = session.genealogy.get(id);
    if (!person) {
      uiInspect.value = null;
      return;
    }
    const dead = person.deathTick >= 0;
    const endTick = dead ? person.deathTick : session.sim.tick;
    // The dead leave no live bond set, so reconstruct partners from the children
    // (each child's other parent). A bond only forms at reproduction today, so
    // this matches the living bond set in practice.
    const partners = new Set<number>();
    for (const childId of person.childrenIds) {
      const child = session.genealogy.get(childId);
      if (!child)
        continue;
      const other = child.motherId === person.id ? child.fatherId : child.motherId;
      if (other >= 0)
        partners.add(other);
    }
    uiInspect.value = {
      id,
      species: SPECIES[person.species]?.name ?? '?',
      sex: person.sex === Sex.Female ? 'Female' : 'Male',
      alive: false,
      ageYears: (endTick - person.birthTick) / TICKS_PER_YEAR,
      attributes: person.attributes,
      personality: person.personality,
      partners: [...partners],
      motherId: person.motherId,
      fatherId: person.fatherId,
      childrenCount: person.childrenIds.length,
      deathCause: dead ? person.deathCause : -1,
      birthYear: Math.floor(person.birthTick / TICKS_PER_YEAR) + 1,
      deathYear: dead ? Math.floor(person.deathTick / TICKS_PER_YEAR) + 1 : -1,
    };
  }

  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('resize', onResize);
    render(null, uiRoot);
    uiRoot.remove();
    canvas.remove();
  };
}
