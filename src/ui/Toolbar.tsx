import type { PanelId } from './store';

import { FAST_MULTIPLIER } from '../config';
import { panels, togglePanel, uiFps, uiFpsLow, uiPopulation, uiSimMs, uiSpeed, uiTick } from './store';

const SPEEDS: readonly { label: string; value: number }[] = [
  { label: 'Pause', value: 0 },
  { label: '1×', value: 1 },
  { label: 'Fast', value: FAST_MULTIPLIER },
];

const PANEL_TOGGLES: readonly { id: PanelId; label: string }[] = [
  { id: 'population', label: 'Population' },
  { id: 'activity', label: 'Activity' },
  { id: 'deaths', label: 'Deaths' },
  { id: 'events', label: 'Events' },
];

export function Toolbar({ onSetSpeed, onNewSimulation }: { onSetSpeed: (s: number) => void; onNewSimulation: () => void }) {
  const open = panels.value;
  return (
    <div class="ls-bar">
      <div class="ls-stats">
        {`tick ${uiTick.value} · pop ${uiPopulation.value} · ${uiFps.value.toFixed(0)} fps (${uiFpsLow.value.toFixed(0)} low) · sim ${uiSimMs.value.toFixed(1)}ms`}
      </div>
      <div class="ls-controls">
        {SPEEDS.map(s => (
          <button
            key={s.value}
            type="button"
            class={`ls-btn${uiSpeed.value === s.value ? ' active' : ''}`}
            onClick={() => onSetSpeed(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div class="ls-sep" />
      <div class="ls-controls">
        {PANEL_TOGGLES.map(p => (
          <button
            key={p.id}
            type="button"
            class={`ls-btn${open[p.id] ? ' active' : ''}`}
            onClick={() => togglePanel(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div class="ls-sep" />
      <div class="ls-controls">
        <button type="button" class="ls-btn" onClick={onNewSimulation}>New simulation</button>
      </div>
    </div>
  );
}
