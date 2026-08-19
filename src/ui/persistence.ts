// localStorage persistence for the setup screen: the last-started config (so a
// reload resumes the same world) and named presets. We store the CONFIG (the
// recipe), not the generated map — generation is deterministic, so rebuilding
// from the config reproduces the identical world at a fraction of the size.

import { DEFAULT_SETUP, type SetupConfig } from '../sim/setup';

/** Bump when the generation algorithm changes in a way that invalidates saves. */
const CONFIG_VERSION = 1;
const ACTIVE_KEY = 'lifesim.setup.active';
const PRESETS_KEY = 'lifesim.setup.presets';

interface Stored<T> {
  version: number;
  data: T;
}

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw)
      return null;
    const parsed = JSON.parse(raw) as Stored<T>;
    if (!parsed || parsed.version !== CONFIG_VERSION)
      return null;
    return parsed.data;
  }
  catch {
    return null;
  }
}

function writeJSON<T>(key: string, data: T): void {
  try {
    localStorage.setItem(key, JSON.stringify({ version: CONFIG_VERSION, data }));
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
  const data = readJSON<Partial<SetupConfig>>(ACTIVE_KEY);
  return data ? normalize(data) : null;
}

export function saveActiveConfig(config: SetupConfig): void {
  writeJSON(ACTIVE_KEY, config);
}

export function loadPresets(): Record<string, SetupConfig> {
  const data = readJSON<Record<string, Partial<SetupConfig>>>(PRESETS_KEY) ?? {};
  const out: Record<string, SetupConfig> = {};
  for (const [name, cfg] of Object.entries(data))
    out[name] = normalize(cfg);
  return out;
}

export function savePreset(name: string, config: SetupConfig): Record<string, SetupConfig> {
  const presets = loadPresets();
  presets[name] = config;
  writeJSON(PRESETS_KEY, presets);
  return presets;
}

export function deletePreset(name: string): Record<string, SetupConfig> {
  const presets = loadPresets();
  delete presets[name];
  writeJSON(PRESETS_KEY, presets);
  return presets;
}
