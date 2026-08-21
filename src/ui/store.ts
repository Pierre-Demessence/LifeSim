import { signal } from '@preact/signals';

import { loadPanels, savePanels } from './persistence';
import { DEFAULT_SETUP, type SetupConfig } from '../sim/setup';

export interface InspectInfo {
  id: number;
  species: string;
  /** Sex label (Male / Female). */
  sex: string;
  /** False when this is a genealogy record of a dead creature. */
  alive: boolean;
  /** Current age (alive) or age at death (dead), in displayed years. */
  ageYears: number;
  /** Attribute values, indexed by AttributeId (see traits.ts). */
  attributes: readonly number[];
  /** Personality axis values, indexed by PersonalityId (see traits.ts). */
  personality: readonly number[];
  /** Partner ids. A bond only forms at reproduction today, so these are the
   * creatures it has had children with: the live bond set for the living, or the
   * co-parents reconstructed from children for the dead. */
  partners: readonly number[];

  // Live-only (undefined for the dead).
  action?: number;
  thirst?: number;
  hunger?: number;
  energy?: number;
  x?: number;
  y?: number;
  /** Life stage name (Kid / Adult / Old). */
  stage?: string;
  /** True while gestating. */
  pregnant?: boolean;
  /** How many water spots this creature has discovered. */
  knownWater?: number;
  /** How many food tiles this creature remembers. */
  knownFood?: number;

  // Dead-only lineage (from the genealogy record).
  motherId?: number;
  fatherId?: number;
  childrenCount?: number;
  /** Death cause (a NeedType, or OLD_AGE_CAUSE). */
  deathCause?: number;
  birthYear?: number;
  deathYear?: number;
}

export interface TickerEntry {
  key: number;
  text: string;
}

/** One system's cost for the perf panel's breakdown bars. */
export interface PerfSystem {
  name: string;
  avgMs: number;
  peakMs: number;
}

/** A full frame-timing snapshot, published on the UI throttle by the render
 * loop and read by the perf panel. One signal (not one-per-number) so the
 * panel re-renders once per update. */
export interface PerfSnapshot {
  /** Average / 1% low / 0.1% low / instantaneous fps. */
  fps: number;
  fpsLow1: number;
  fpsLow01: number;
  fpsInstant: number;
  /** Whole-frame wall time (ms): average, best, worst in the window. */
  frameMsAvg: number;
  frameMsMin: number;
  frameMsMax: number;
  /** Split of the average frame: sim step, render, everything else. */
  simMs: number;
  renderMs: number;
  otherMs: number;
  /** Measured frame budget (display refresh interval, ms). */
  budgetMs: number;
  /** Frames over the hitch threshold in the recent window. */
  hitches: number;
  /** Sim steps run in the most recent frame (>1 under fast-forward). */
  stepsPerFrame: number;
  /** Living creatures. */
  creatures: number;
  /** Per-second average frame time (ms), oldest→newest, over a long window
   * (~5 min) so the graph retains history rather than a 1-second slice. */
  historyAvg: number[];
  /** Per-second worst frame time (ms), aligned with `historyAvg` — surfaces
   * past hitches the average smooths away. */
  historyMax: number[];
  /** Per-system cost breakdown, in scheduler execution order. */
  systems: PerfSystem[];
}

const EMPTY_PERF: PerfSnapshot = {
  fps: 0,
  fpsLow1: 0,
  fpsLow01: 0,
  fpsInstant: 0,
  frameMsAvg: 0,
  frameMsMin: 0,
  frameMsMax: 0,
  simMs: 0,
  renderMs: 0,
  otherMs: 0,
  budgetMs: 1000 / 60,
  hitches: 0,
  stepsPerFrame: 0,
  creatures: 0,
  historyAvg: [],
  historyMax: [],
  systems: [],
};

/** Live frame-timing snapshot for the perf panel (throttled writes). */
export const perfSnapshot = signal<PerfSnapshot>(EMPTY_PERF);

/** Live sim readouts, written (throttled) by the render loop, read by the UI. */
export const uiTick = signal(0);
export const uiPopulation = signal(0);
export const uiSpeed = signal(1);
export const uiInspect = signal<InspectInfo | null>(null);
/** Bumped each time the metrics collector samples, to refresh the charts. */
export const uiSampleVersion = signal(0);
/** Which species the per-species panels (pyramid, deaths, stats) show. */
export const uiSelectedSpecies = signal(0);
/** The person the genealogy panel is focused on (entity id), or -1 for none. */
export const uiGenealogyFocus = signal(-1);
/** Most recent notable events, newest first (capped). */
export const uiEvents = signal<TickerEntry[]>([]);

/** True while the setup screen is shown (the sim is paused behind it). */
export const setupOpen = signal(true);
/** The config the setup screen edits (seeded from the last-started world). */
export const setupConfig = signal<SetupConfig>(DEFAULT_SETUP);

export type PanelId = 'population' | 'activity' | 'deaths' | 'pyramid' | 'stats' | 'personality' | 'genealogy' | 'events' | 'perf' | 'inspect';

/** Which windows are open. App-owned; the toolbar toggles these. Loaded from
 * localStorage so closed windows stay closed across reloads. The `inspect`
 * window is transient (auto-opens on creature click) and always starts closed. */
export const panels = signal<Record<PanelId, boolean>>(loadPanels());

export function setPanel(id: PanelId, open: boolean): void {
  if (panels.value[id] !== open) {
    panels.value = { ...panels.value, [id]: open };
    savePanels(panels.value);
  }
}

export function togglePanel(id: PanelId): void {
  setPanel(id, !panels.value[id]);
}

const MAX_TICKER = 14;

export function pushEvent(key: number, text: string): void {
  const next = [{ key, text }, ...uiEvents.value];
  if (next.length > MAX_TICKER)
    next.length = MAX_TICKER;
  uiEvents.value = next;
}

/** Clear the ticker (e.g. when a new simulation starts). */
export function clearEvents(): void {
  uiEvents.value = [];
}
