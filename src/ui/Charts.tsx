import type { Chart as ChartType, ChartConfiguration } from 'chart.js/auto';
import type { RefObject } from 'preact';

import type { Metrics } from '../metrics/collector';
import type { Simulation } from '../sim/simulation';

import { Chart } from 'chart.js/auto';
import { useEffect, useRef } from 'preact/hooks';

import { ACTIVITY_LABELS } from '../metrics/collector';
import { SPECIES } from '../sim/species';
import { PERSONALITY_COUNT, PERSONALITY_NAMES } from '../sim/traits';
import { uiSampleVersion, uiSelectedSpecies } from './store';

const ACTIVITY_COLORS = ['#4a90d9', '#6fbf4f', '#e8c15a', '#c9b98a', '#8a949e'];
export const CAUSE_LABELS = ['Thirst', 'Hunger', 'Energy', 'Old age'];
const CAUSE_COLORS = ['#4a90d9', '#6fbf4f', '#e8c15a', '#9b8cc4'];
const PYRAMID_COLORS = { male: '#4a90d9', female: '#d96a90' };
// One colour per personality axis (indexed by PersonalityId).
const PERSONALITY_COLORS = ['#8a949e', '#6fbf4f', '#e8c15a', '#c9905a', '#5cc8a0', '#4a90d9', '#b06fd9', '#d96a90', '#d94a4a'];
// The first system-read axes (Fidelity=7, Possessiveness=8) show by default; the
// rest are declared-but-unread, so they start hidden (toggle via the legend).
const PERSONALITY_DEFAULT_SHOWN = 7;

const BASE_OPTS: ChartConfiguration['options'] = {
  animation: false,
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#c8ccd2', boxWidth: 10, font: { size: 10 } } } },
  scales: {
    x: { ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' } },
    y: { ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' }, beginAtZero: true },
  },
};

type CanvasRef = RefObject<HTMLCanvasElement>;

/** Create a Chart.js instance on mount, destroy on unmount, update on each sample
 * (and whenever `extra` changes, e.g. the selected species). */
function useChart(makeConfig: () => ChartConfiguration, update: (c: ChartType) => void, extra = 0): CanvasRef {
  const version = uiSampleVersion.value; // subscribe: re-render each sample
  const ref = useRef<HTMLCanvasElement | null>(null);
  const chart = useRef<ChartType | null>(null);
  useEffect(() => {
    chart.current = new Chart(ref.current!, makeConfig());
    return () => {
      chart.current?.destroy();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    if (chart.current)
      update(chart.current);
  }, [version, extra]);
  return ref;
}

function ChartBody({ canvasRef }: { canvasRef: CanvasRef }) {
  return <div class="ls-chart-fill"><canvas ref={canvasRef} /></div>;
}

/** Dropdown bound to the shared per-species selector (pyramid / deaths / stats). */
export function SpeciesSelect() {
  const sel = uiSelectedSpecies.value;
  return (
    <select
      class="ls-select"
      value={sel}
      onChange={e => { uiSelectedSpecies.value = Number((e.currentTarget as HTMLSelectElement).value); }}
    >
      {SPECIES.map(s => <option value={s.id}>{s.name}</option>)}
    </select>
  );
}

export function PopulationChart({ metrics }: { metrics: Metrics }) {
  const ref = useChart(
    () => ({
      type: 'line',
      data: {
        labels: [],
        datasets: SPECIES.map(s => ({
          label: s.name,
          data: [],
          borderColor: s.color,
          backgroundColor: s.color,
          borderWidth: 1.5,
          pointRadius: 0,
          tension: 0.25,
        })),
      },
      options: BASE_OPTS,
    }),
    (c) => {
      c.data.labels = metrics.labels.slice();
      metrics.population.forEach((series, s) => {
        const ds = c.data.datasets[s];
        if (ds)
          ds.data = series.slice();
      });
      c.update('none');
    },
  );
  return <ChartBody canvasRef={ref} />;
}

export function PersonalityChart({ metrics }: { metrics: Metrics }) {
  const species = uiSelectedSpecies.value;
  const ref = useChart(
    () => ({
      type: 'line',
      data: {
        labels: [],
        datasets: PERSONALITY_NAMES.map((name, a) => ({
          label: name,
          data: [],
          borderColor: PERSONALITY_COLORS[a],
          backgroundColor: PERSONALITY_COLORS[a],
          borderWidth: 1.2,
          pointRadius: 0,
          tension: 0.25,
          hidden: a < PERSONALITY_DEFAULT_SHOWN,
        })),
      },
      // Personality axes are 0..1, so pin the y-axis to that range.
      options: { ...BASE_OPTS, scales: { ...BASE_OPTS!.scales, y: { ...BASE_OPTS!.scales!.y, min: 0, max: 1 } } },
    }),
    (c) => {
      c.data.labels = metrics.labels.slice();
      const series = metrics.personalityMean[uiSelectedSpecies.value] ?? [];
      for (let a = 0; a < PERSONALITY_COUNT; a++) {
        const ds = c.data.datasets[a];
        if (ds)
          ds.data = (series[a] ?? []).slice();
      }
      c.update('none');
    },
    species,
  );
  return (
    <div class="ls-panel-col">
      <SpeciesSelect />
      <ChartBody canvasRef={ref} />
    </div>
  );
}

export function ActivityChart({ sim, metrics }: { sim: Simulation; metrics: Metrics }) {
  const species = uiSelectedSpecies.value;
  const ref = useChart(
    () => ({
      type: 'bar',
      data: {
        labels: ACTIVITY_LABELS.slice(),
        datasets: [{ label: 'Creatures', data: ACTIVITY_LABELS.map(() => 0), backgroundColor: ACTIVITY_LABELS.map((_, b) => ACTIVITY_COLORS[b]) }],
      },
      // Horizontal bar of the selected species' activity mix. The category axis
      // must NOT carry beginAtZero, or the bars fail to render.
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' } },
          y: { ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' } },
        },
      },
    }),
    (c) => {
      const row = metrics.snapshotActivity(sim)[uiSelectedSpecies.value] ?? [];
      const ds = c.data.datasets[0];
      if (ds)
        ds.data = ACTIVITY_LABELS.map((_, b) => row[b] ?? 0);
      c.update('none');
    },
    species,
  );
  return (
    <div class="ls-panel-col">
      <SpeciesSelect />
      <ChartBody canvasRef={ref} />
    </div>
  );
}

export function DeathsChart({ metrics }: { metrics: Metrics }) {
  const species = uiSelectedSpecies.value;
  const ref = useChart(
    () => ({
      type: 'line',
      data: {
        labels: [],
        datasets: CAUSE_LABELS.map((label, c) => ({
          label,
          data: [],
          borderColor: CAUSE_COLORS[c],
          backgroundColor: `${CAUSE_COLORS[c]}55`,
          borderWidth: 1.5,
          pointRadius: 0,
          fill: true,
          tension: 0.25,
        })),
      },
      options: { ...BASE_OPTS, scales: { x: BASE_OPTS!.scales!.x, y: { ...BASE_OPTS!.scales!.y, stacked: true } } },
    }),
    (c) => {
      c.data.labels = metrics.labels.slice();
      const byCause = metrics.deaths[uiSelectedSpecies.value] ?? [];
      byCause.forEach((series, i) => {
        const ds = c.data.datasets[i];
        if (ds)
          ds.data = series.slice();
      });
      c.update('none');
    },
    species,
  );
  return (
    <div class="ls-panel-col">
      <SpeciesSelect />
      <ChartBody canvasRef={ref} />
    </div>
  );
}

export function PyramidChart({ sim, metrics }: { sim: Simulation; metrics: Metrics }) {
  const species = uiSelectedSpecies.value;
  const ref = useChart(
    () => ({
      type: 'bar',
      data: {
        labels: [],
        datasets: [
          { label: 'Male', data: [], backgroundColor: PYRAMID_COLORS.male },
          { label: 'Female', data: [], backgroundColor: PYRAMID_COLORS.female },
        ],
      },
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: {
          legend: { labels: { color: '#c8ccd2', boxWidth: 10, font: { size: 10 } } },
          tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${Math.abs(Number(ctx.parsed.x))}` } },
        },
        scales: {
          // Males are plotted negative so the bars diverge left/right; ticks show
          // the absolute count on both sides.
          x: { stacked: true, ticks: { color: '#8a949e', font: { size: 9 }, callback: v => Math.abs(Number(v)) }, grid: { color: '#2a3138' } },
          y: { stacked: true, reverse: true, ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' } },
        },
      },
    }),
    (c) => {
      const pyr = metrics.snapshotPyramid(sim, uiSelectedSpecies.value);
      c.data.labels = pyr.labels;
      if (c.data.datasets[0])
        c.data.datasets[0].data = pyr.male.map(v => -v);
      if (c.data.datasets[1])
        c.data.datasets[1].data = pyr.female.slice();
      // Force a symmetric x-range so the centre line never shifts when one sex
      // outnumbers the other.
      const bound = Math.ceil(Math.max(1, ...pyr.male, ...pyr.female) * 1.1);
      const xScale = c.options.scales?.x as { min?: number; max?: number } | undefined;
      if (xScale) {
        xScale.min = -bound;
        xScale.max = bound;
      }
      c.update('none');
    },
    species,
  );
  return (
    <div class="ls-panel-col">
      <SpeciesSelect />
      <ChartBody canvasRef={ref} />
    </div>
  );
}
