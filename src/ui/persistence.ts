// localStorage persistence for UI state: the setup screen (the last-started
// config so a reload resumes the same world, plus named presets), which
// windows are open/closed, and each window's layout (position/size/minimized).
// All of it lives in ONE blob (`lifesim.state`) so DevTools shows a single
// entry. We store the CONFIG (the recipe), not the generated map — generation
// is deterministic, so rebuilding from the config reproduces the identical
// world at a fraction of the size.
//
// PRE-PROD: the blob is deliberately UNVERSIONED — a missing, corrupt or
// partial save simply resets to defaults. No migration / backward-compat is
// needed until there are real saves to protect; add a version field + a
// migration step only when the app ships (see docs/agent/README.md).

import type { PanelId } from './store';
import type { StorageLike } from '../winkit/types';
import { DEFAULT_SETUP, type SetupConfig } from '../sim/setup';

const STATE_KEY = 'lifesim.state';
/** winkit `persistKey` prefix routed into the blob's `windows` section. */
const WINDOWS_PREFIX = 'lifesim.win.';

interface PersistedState {
  setup: {
    /** Last-started config, so a reload resumes the same world. */
    active?: Partial<SetupConfig>;
    /** Named presets saved from the setup screen. */
    presets: Record<string, Partial<SetupConfig>>;
  };
  ui: {
    /** Which windows were open last session. */
    panels?: Partial<Record<PanelId, boolean>>;
  };
  /** Per-window layout (position/size/minimized), keyed by the winkit
   * `persistKey` suffix (e.g. `population`). Stored as parsed objects. */
  windows: Record<string, unknown>;
}

/** In-memory copy of the blob. All writes go through this then flush(), so a
 * debounced window save can never clobber the setup/presets/panels sections. */
let state: PersistedState | null = null;

function defaultState(): PersistedState {
  return { setup: { presets: {} }, ui: {}, windows: {} };
}

/** Read the blob, tolerating a missing or corrupt entry (falls back to
 * defaults). No versioning pre-prod — see the header note. */
function loadState(): PersistedState {
  if (state === null) {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Partial<PersistedState>) : null;
      state = parsed && typeof parsed === 'object' ? normalizeBlob(parsed) : defaultState();
    }
    catch {
      state = defaultState();
    }
  }
  return state;
}

/** Coalesce a stored section that must be a plain object; anything else
 * (missing, an array, or a non-object from a hand-edited blob) resets to
 * defaults. */
function asObject<T>(value: unknown): T | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as T) : undefined;
}

/** Fill any missing or wrong-typed sections with defaults so a hand-edited or
 * corrupt blob can never crash the public getters. */
function normalizeBlob(parsed: Partial<PersistedState>): PersistedState {
  return {
    setup: {
      active: asObject<Partial<SetupConfig>>(parsed.setup?.active),
      presets: asObject<Record<string, Partial<SetupConfig>>>(parsed.setup?.presets) ?? {},
    },
    ui: {
      panels: asObject<Partial<Record<PanelId, boolean>>>(parsed.ui?.panels),
    },
    windows: asObject<Record<string, unknown>>(parsed.windows) ?? {},
  };
}

function flush(): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(loadState()));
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
  const data = loadState().setup.active;
  return data ? normalize(data) : null;
}

export function saveActiveConfig(config: SetupConfig): void {
  loadState().setup.active = config;
  flush();
}

export function loadPresets(): Record<string, SetupConfig> {
  const out: Record<string, SetupConfig> = {};
  for (const [name, cfg] of Object.entries(loadState().setup.presets))
    out[name] = normalize(cfg);
  return out;
}

export function savePreset(name: string, config: SetupConfig): Record<string, SetupConfig> {
  loadState().setup.presets[name] = config;
  flush();
  return loadPresets();
}

export function deletePreset(name: string): Record<string, SetupConfig> {
  delete loadState().setup.presets[name];
  flush();
  return loadPresets();
}

const DEFAULT_PANELS: Record<PanelId, boolean> = {
  population: true,
  activity: true,
  deaths: true,
  pyramid: false,
  stats: false,
  personality: false,
  genealogy: false,
  events: true,
  perf: false,
  inspect: false,
};

/** The toolbar-toggleable panels whose open/closed state is persisted. The
 * `inspect` window is transient (auto-opens on creature click) and always
 * starts closed, so it is deliberately excluded. */
const PERSISTED_PANELS: readonly PanelId[] = ['population', 'activity', 'deaths', 'pyramid', 'stats', 'personality', 'genealogy', 'events', 'perf'];

/** Which windows were open last session, merged over the defaults so a missing
 * or partial save (or a future panel id) degrades to the normal layout. */
export function loadPanels(): Record<PanelId, boolean> {
  return { ...DEFAULT_PANELS, ...loadState().ui.panels, inspect: false };
}

export function savePanels(open: Record<PanelId, boolean>): void {
  const persisted: Partial<Record<PanelId, boolean>> = {};
  for (const id of PERSISTED_PANELS)
    persisted[id] = open[id];
  loadState().ui.panels = persisted;
  flush();
}

/** Storage adapter that routes winkit `persistKey`s (e.g. `lifesim.win.population`)
 * into the blob's `windows` section instead of separate localStorage entries.
 * Any other key is ignored (returns null / drops the write). */
export const windowLayoutStorage: StorageLike = {
  getItem(key) {
    if (!key.startsWith(WINDOWS_PREFIX))
      return null;
    const layout = loadState().windows[key.slice(WINDOWS_PREFIX.length)];
    return layout == null ? null : JSON.stringify(layout);
  },
  setItem(key, value) {
    if (!key.startsWith(WINDOWS_PREFIX))
      return;
    try {
      loadState().windows[key.slice(WINDOWS_PREFIX.length)] = JSON.parse(value);
      flush();
    }
    catch {
      // Malformed layout payload — ignore, keep the previous state.
    }
  },
};
