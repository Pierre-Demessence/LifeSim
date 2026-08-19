import { signal } from '@preact/signals';

import { loadPanels, savePanels } from './persistence';
import { DEFAULT_SETUP, type SetupConfig } from '../sim/setup';

export interface InspectInfo {
  id: number;
  species: string;
  action: number;
  thirst: number;
  hunger: number;
  energy: number;
  x: number;
  y: number;
  /** How many water spots this creature has discovered. */
  knownWater: number;
  /** How many food tiles this creature remembers. */
  knownFood: number;
}

export interface TickerEntry {
  key: number;
  text: string;
}

/** Live sim readouts, written (throttled) by the render loop, read by the UI. */
export const uiTick = signal(0);
export const uiPopulation = signal(0);
export const uiFps = signal(0);
/** 1% low fps over the recent window (surfaces stalls the average hides). */
export const uiFpsLow = signal(0);
/** Average per-frame cost of stepping the sim, ms (the fast-mode bottleneck). */
export const uiSimMs = signal(0);
export const uiSpeed = signal(1);
export const uiInspect = signal<InspectInfo | null>(null);
/** Bumped each time the metrics collector samples, to refresh the charts. */
export const uiSampleVersion = signal(0);
/** Most recent notable events, newest first (capped). */
export const uiEvents = signal<TickerEntry[]>([]);

/** True while the setup screen is shown (the sim is paused behind it). */
export const setupOpen = signal(true);
/** The config the setup screen edits (seeded from the last-started world). */
export const setupConfig = signal<SetupConfig>(DEFAULT_SETUP);

export type PanelId = 'population' | 'activity' | 'deaths' | 'events' | 'inspect';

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
