import type { Metrics } from '../metrics/collector';
import type { Simulation } from '../sim/simulation';

import { CAUSE_LABELS, SpeciesSelect } from './Charts';
import { uiSampleVersion, uiSelectedSpecies } from './store';

/** Per-species readouts (live counts + cumulative births/deaths since start). */
export function StatsPanel({ sim, metrics }: { sim: Simulation; metrics: Metrics }) {
  uiSampleVersion.value; // subscribe: refresh on each metrics sample
  const s = metrics.snapshotStats(sim, uiSelectedSpecies.value);
  return (
    <div class="ls-panel-col">
      <SpeciesSelect />
      <div class="ls-stats-body">
        <div class="ls-row">Population: <b>{s.count}</b> ({s.males}♂ / {s.females}♀ · {s.pregnant} pregnant)</div>
        <div class="ls-row">Age: youngest <b>{s.youngestAge.toFixed(1)}</b> · avg <b>{s.averageAge.toFixed(1)}</b> · oldest <b>{s.oldestAge.toFixed(1)}</b> yr</div>
        <div class="ls-row">Since start: <b>{s.births}</b> births · <b>{s.deaths}</b> deaths</div>
        <div class="ls-subhead">Deaths by cause (since start)</div>
        {CAUSE_LABELS.map((label, i) => {
          const n = s.deathsByCause[i] ?? 0;
          const pct = s.deaths > 0 ? (n / s.deaths) * 100 : 0;
          return <div class="ls-row" key={label}>{label}: <b>{n}</b> ({pct.toFixed(0)}%)</div>;
        })}
      </div>
    </div>
  );
}
