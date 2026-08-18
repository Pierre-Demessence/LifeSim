import { signal } from '@preact/signals';

export interface InspectInfo {
  id: number;
  species: string;
  action: number;
  thirst: number;
  hunger: number;
  energy: number;
  x: number;
  y: number;
}

export interface TickerEntry {
  key: number;
  text: string;
}

/** Live sim readouts, written (throttled) by the render loop, read by the UI. */
export const uiTick = signal(0);
export const uiPopulation = signal(0);
export const uiFps = signal(0);
export const uiSpeed = signal(1);
export const uiInspect = signal<InspectInfo | null>(null);
/** Bumped each time the metrics collector samples, to refresh the charts. */
export const uiSampleVersion = signal(0);
/** Most recent notable events, newest first (capped). */
export const uiEvents = signal<TickerEntry[]>([]);

export type PanelId = 'population' | 'activity' | 'deaths' | 'events' | 'inspect';

/** Which windows are open. App-owned; the toolbar toggles these. */
export const panels = signal<Record<PanelId, boolean>>({
  population: true,
  activity: true,
  deaths: true,
  events: true,
  inspect: false,
});

export function setPanel(id: PanelId, open: boolean): void {
  if (panels.value[id] !== open)
    panels.value = { ...panels.value, [id]: open };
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
