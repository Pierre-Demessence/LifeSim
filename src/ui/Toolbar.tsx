import type { PanelId } from './store';

import { SPEED_MULTIPLIERS, TICKS_PER_YEAR } from '../config';
import { panels, togglePanel, uiPopulation, uiSpeed, uiTick } from './store';

const SPEEDS: readonly { label: string; value: number }[] = [
  { label: 'Pause', value: 0 },
  { label: '1×', value: 1 },
  ...SPEED_MULTIPLIERS.map(m => ({ label: `${m}×`, value: m })),
];

const PANEL_TOGGLES: readonly { id: PanelId; label: string }[] = [
  { id: 'population', label: 'Population' },
  { id: 'activity', label: 'Activity' },
  { id: 'deaths', label: 'Deaths' },
  { id: 'pyramid', label: 'Pyramid' },
  { id: 'stats', label: 'Stats' },
  { id: 'personality', label: 'Personality' },
  { id: 'genealogy', label: 'Genealogy' },
  { id: 'events', label: 'Events' },
  { id: 'perf', label: 'Perf' },
];

export function Toolbar({ onSetSpeed, onNewSimulation }: { onSetSpeed: (s: number) => void; onNewSimulation: () => void }) {
  const open = panels.value;
  const year = Math.floor(uiTick.value / TICKS_PER_YEAR) + 1;
  return (
    <div class="ls-bar">
      <div class="ls-stats">
        {`tick ${uiTick.value} · year ${year} · pop ${uiPopulation.value}`}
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
