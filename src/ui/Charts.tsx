import type { Chart as ChartType, ChartConfiguration } from 'chart.js/auto';
import type { RefObject } from 'preact';

import type { Metrics } from '../metrics/collector';
import type { Simulation } from '../sim/simulation';

import { Chart } from 'chart.js/auto';
import { useEffect, useRef } from 'preact/hooks';

import { ACTIVITY_LABELS } from '../metrics/collector';
import { SPECIES } from '../sim/species';
import { uiSampleVersion } from './store';

const ACTIVITY_COLORS = ['#4a90d9', '#6fbf4f', '#e8c15a', '#c9b98a', '#8a949e'];
const CAUSE_LABELS = ['Thirst', 'Hunger', 'Energy'];
const CAUSE_COLORS = ['#4a90d9', '#6fbf4f', '#e8c15a'];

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

/** Create a Chart.js instance on mount, destroy on unmount, update on each sample. */
function useChart(makeConfig: () => ChartConfiguration, update: (c: ChartType) => void): CanvasRef {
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
  }, [version]);
  return ref;
}

function ChartBody({ canvasRef }: { canvasRef: CanvasRef }) {
  return <div class="ls-chart-fill"><canvas ref={canvasRef} /></div>;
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

export function ActivityChart({ sim, metrics }: { sim: Simulation; metrics: Metrics }) {
  const ref = useChart(
    () => ({
      type: 'bar',
      data: {
        labels: SPECIES.map(s => s.name),
        datasets: ACTIVITY_LABELS.map((label, b) => ({
          label,
          data: SPECIES.map(() => 0),
          backgroundColor: ACTIVITY_COLORS[b],
        })),
      },
      // Dedicated config (not the line BASE_OPTS): the category axis must NOT
      // carry beginAtZero, or the horizontal bars fail to render.
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: { legend: { labels: { color: '#c8ccd2', boxWidth: 10, font: { size: 10 } } } },
        scales: {
          x: { stacked: true, beginAtZero: true, ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' } },
          y: { stacked: true, ticks: { color: '#8a949e', font: { size: 9 } }, grid: { color: '#2a3138' } },
        },
      },
    }),
    (c) => {
      const snap = metrics.snapshotActivity(sim);
      c.data.labels = SPECIES.map(s => s.name);
      ACTIVITY_LABELS.forEach((_, b) => {
        const ds = c.data.datasets[b];
        if (ds)
          ds.data = snap.map(sp => sp[b]);
      });
      c.update('none');
    },
  );
  return <ChartBody canvasRef={ref} />;
}

export function DeathsChart({ metrics }: { metrics: Metrics }) {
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
      metrics.deaths.forEach((series, i) => {
        const ds = c.data.datasets[i];
        if (ds)
          ds.data = series.slice();
      });
      c.update('none');
    },
  );
  return <ChartBody canvasRef={ref} />;
}
