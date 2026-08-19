import type { SetupConfig } from '../sim/setup';

import { useEffect, useRef, useState } from 'preact/hooks';

import { buildTerrainCanvas } from '../render/terrain-cache';
import { generateWorld } from '../sim/map';
import { deletePreset, loadPresets, savePreset } from './persistence';

/** One tunable numeric knob, rendered as a labelled slider. */
interface Field {
  key: keyof SetupConfig;
  label: string;
  min: number;
  max: number;
  step: number;
}

const MAP_FIELDS: readonly Field[] = [
  { key: 'width', label: 'Map width', min: 128, max: 1024, step: 64 },
  { key: 'height', label: 'Map height', min: 128, max: 1024, step: 64 },
  { key: 'biomeScale', label: 'Biome scale', min: 8, max: 128, step: 1 },
  { key: 'seaLevel', label: 'Sea level', min: 0.1, max: 0.7, step: 0.01 },
  { key: 'mountainLevel', label: 'Mountain level', min: 0.5, max: 0.95, step: 0.01 },
  { key: 'beachBand', label: 'Beach band', min: 0, max: 0.1, step: 0.005 },
  { key: 'riverCount', label: 'Rivers', min: 0, max: 60, step: 1 },
  { key: 'latitudeTemperature', label: 'Latitude temp.', min: 0, max: 1, step: 0.05 },
  { key: 'islandFalloff', label: 'Island falloff', min: 0, max: 1, step: 0.05 },
];

const SIM_FIELDS: readonly Field[] = [
  { key: 'humanCount', label: 'Humans', min: 0, max: 5000, step: 50 },
  { key: 'deerCount', label: 'Deer', min: 0, max: 2000, step: 25 },
  { key: 'bushFraction', label: 'Bush fraction', min: 0, max: 0.1, step: 0.005 },
];

const PREVIEW_MAX = 360; // px — the preview box's longest edge
const REGEN_DEBOUNCE_MS = 20;

function format(value: number, step: number): string {
  if (step >= 1)
    return String(value);
  return value.toFixed(step >= 0.05 ? 2 : 3);
}

/**
 * Pre-game setup screen: tune the map's generation knobs against a live preview,
 * set the starting populations, then start the simulation. Shown before the sim
 * runs and again when the user asks for a new simulation.
 */
export function Setup({ initial, onStart }: { initial: SetupConfig; onStart: (config: SetupConfig) => void }) {
  const [config, setConfig] = useState<SetupConfig>(initial);
  const [presets, setPresets] = useState<Record<string, SetupConfig>>(() => loadPresets());
  const [presetName, setPresetName] = useState('');
  const previewRef = useRef<HTMLCanvasElement | null>(null);

  // Regenerate the preview (debounced) whenever a map knob changes. Population
  // knobs don't affect the map, so they're deliberately absent from the deps.
  useEffect(() => {
    const id = setTimeout(() => {
      const cv = previewRef.current;
      if (!cv)
        return;
      const map = generateWorld(config);
      const terrain = buildTerrainCanvas(map);
      const scale = Math.min(PREVIEW_MAX / map.w, PREVIEW_MAX / map.h);
      cv.width = Math.round(map.w * scale);
      cv.height = Math.round(map.h * scale);
      const g = cv.getContext('2d')!;
      g.imageSmoothingEnabled = false;
      g.drawImage(terrain, 0, 0, cv.width, cv.height);
    }, REGEN_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [
    config.seed,
    config.width,
    config.height,
    config.biomeScale,
    config.seaLevel,
    config.mountainLevel,
    config.beachBand,
    config.riverCount,
    config.latitudeTemperature,
    config.islandFalloff,
  ]);

  const set = (key: keyof SetupConfig, value: number): void =>
    setConfig(c => ({ ...c, [key]: value }));

  const saveCurrentPreset = (): void => {
    const name = presetName.trim();
    if (!name)
      return;
    setPresets(savePreset(name, config));
    setPresetName('');
  };

  const slider = (f: Field) => (
    <label class="ls-setup-field" key={f.key}>
      <span>{f.label}</span>
      <input
        type="range"
        min={f.min}
        max={f.max}
        step={f.step}
        value={config[f.key]}
        onInput={e => set(f.key, Number.parseFloat((e.target as HTMLInputElement).value))}
      />
      <b>{format(config[f.key], f.step)}</b>
    </label>
  );

  return (
    <div class="ls-setup-overlay">
      <div class="ls-setup-panel">
        <h1 class="ls-setup-title">New simulation</h1>
        <div class="ls-setup-cols">
          <div class="ls-setup-preview">
            <canvas ref={previewRef} />
          </div>
          <div class="ls-setup-controls">
            <div class="ls-setup-group">
              <h2>Map</h2>
              <label class="ls-setup-field">
                <span>Seed</span>
                <input
                  type="number"
                  value={config.seed}
                  onInput={e => set('seed', Number.parseInt((e.target as HTMLInputElement).value, 10) || 0)}
                />
                <button
                  type="button"
                  class="ls-btn"
                  onClick={() => set('seed', (Math.random() * 0x7FFFFFFF) | 0)}
                >
                  Randomize
                </button>
              </label>
              {MAP_FIELDS.map(slider)}
            </div>
            <div class="ls-setup-group">
              <h2>Simulation</h2>
              {SIM_FIELDS.map(slider)}
            </div>
            <div class="ls-setup-group">
              <h2>Presets</h2>
              <label class="ls-setup-field">
                <span>Name</span>
                <input
                  type="text"
                  value={presetName}
                  placeholder="my map"
                  onInput={e => setPresetName((e.target as HTMLInputElement).value)}
                />
                <button type="button" class="ls-btn" onClick={saveCurrentPreset}>Save</button>
              </label>
              {Object.keys(presets).sort().map(name => (
                <div class="ls-setup-preset" key={name}>
                  <span>{name}</span>
                  <button type="button" class="ls-btn" onClick={() => setConfig(presets[name])}>Load</button>
                  <button
                    type="button"
                    class="ls-btn"
                    title="Delete preset"
                    onClick={() => setPresets(deletePreset(name))}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div class="ls-setup-actions">
          <button type="button" class="ls-btn ls-setup-start" onClick={() => onStart(config)}>
            Start simulation
          </button>
        </div>
      </div>
    </div>
  );
}
