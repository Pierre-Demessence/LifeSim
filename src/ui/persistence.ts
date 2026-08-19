// localStorage persistence for UI state: the setup screen (the last-started
// config so a reload resumes the same world, plus named presets) and which
// windows are open/closed. We store the CONFIG (the recipe), not the generated
// map — generation is deterministic, so rebuilding from the config reproduces
// the identical world at a fraction of the size.

import type { PanelId } from './store';
import { DEFAULT_SETUP, type SetupConfig } from '../sim/setup';

/** Bump when the generation algorithm changes in a way that invalidates saves. */
const CONFIG_VERSION = 1;
/** Bump if the panel open/closed layout ever needs migration. */
const PANELS_VERSION = 1;
const ACTIVE_KEY = 'lifesim.setup.active';
const PRESETS_KEY = 'lifesim.setup.presets';
const PANELS_KEY = 'lifesim.ui.panels';

interface Stored<T> {
  version: number;
  data: T;
}

function readJSON<T>(key: string, version: number): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw)
      return null;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (!parsed || parsed.version !== version)
      return null;
    return parsed.data;
  }
  catch {
    return null;
  }
}

function writeJSON<T>(key: string, version: number, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ version, data }));
  }
  catch {
    // localStorage may be unavailable (private mode) or over quota — ignore.
  }
}

/** Fill any missing knobs from the defaults and reject non-finite values, so
 * older or hand-corrupted saves degrade to the defaults instead of producing a
 * broken map (e.g. `width: NaN`). */
function normalize(config: Partial<SetupConfig>): SetupConfig {
  const merged = { ...DEFAULT_SETUP, ...config };
  const out = { ...DEFAULT_SETUP };
  for (const key of Object.keys(DEFAULT_SETUP) as (keyof SetupConfig)[]) {
    const v = merged[key];
    if (typeof v === 'number' && Number.isFinite(v))
      out[key] = v;
  }
  return out;
}

export function loadActiveConfig(): SetupConfig | null {
  const data = readJSON<Partial<SetupConfig>>(ACTIVE_KEY, CONFIG_VERSION);
  return data ? normalize(data) : null;
}

export function saveActiveConfig(config: SetupConfig): void {
  writeJSON(ACTIVE_KEY, CONFIG_VERSION, config);
}

export function loadPresets(): Record<string, SetupConfig> {
  const data = readJSON<Record<string, Partial<SetupConfig>>>(PRESETS_KEY, CONFIG_VERSION) ?? {};
  const out: Record<string, SetupConfig> = {};
  for (const [name, cfg] of Object.entries(data))
    out[name] = normalize(cfg);
  return out;
}

export function savePreset(name: string, config: SetupConfig): Record<string, SetupConfig> {
  const presets = loadPresets();
  presets[name] = config;
  writeJSON(PRESETS_KEY, CONFIG_VERSION, presets);
  return presets;
}

export function deletePreset(name: string): Record<string, SetupConfig> {
  const presets = loadPresets();
  delete presets[name];
  writeJSON(PRESETS_KEY, CONFIG_VERSION, presets);
  return presets;
}

const DEFAULT_PANELS: Record<PanelId, boolean> = {
  population: true,
  activity: true,
  deaths: true,
  events: true,
  inspect: false,
};

/** The toolbar-toggleable panels whose open/closed state is persisted. The
 * `inspect` window is transient (auto-opens on creature click) and always
 * starts closed, so it is deliberately excluded. */
const PERSISTED_PANELS: readonly PanelId[] = ['population', 'activity', 'deaths', 'events'];

/** Which windows were open last session, merged over the defaults so a missing
 * or partial save (or a future panel id) degrades to the normal layout. */
export function loadPanels(): Record<PanelId, boolean> {
  const data = readJSON<Partial<Record<PanelId, boolean>>>(PANELS_KEY, PANELS_VERSION);
  return { ...DEFAULT_PANELS, ...data, inspect: false };
}

export function savePanels(open: Record<PanelId, boolean>): void {
  const persisted: Partial<Record<PanelId, boolean>> = {};
  for (const id of PERSISTED_PANELS)
    persisted[id] = open[id];
  writeJSON(PANELS_KEY, PANELS_VERSION, persisted);
}
