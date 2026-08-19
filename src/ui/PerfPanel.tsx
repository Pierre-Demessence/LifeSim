import type { Chart as ChartType, ChartConfiguration } from 'chart.js/auto';

import type { PerfSnapshot } from './store';

import { Chart } from 'chart.js/auto';
import { useEffect, useRef } from 'preact/hooks';

import { HITCH_BUDGET_MULTIPLE } from '../config';
import { perfSnapshot } from './store';

const GRID = '#2a3138';
const AXIS = '#8a949e';
const LEGEND = '#c8ccd2';
const AVG_COLOR = '#4a90d9';
const MAX_COLOR = '#e8c15a';
const BUDGET_COLOR = '#e05252';
const PEAK_FILL = 'rgba(232, 193, 90, 0.35)';

const LEGEND_OPTS = { labels: { color: LEGEND, boxWidth: 10, font: { size: 10 } } };

function frameChartConfig(): ChartConfiguration {
  return {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        { label: 'avg ms', data: [], borderColor: AVG_COLOR, backgroundColor: AVG_COLOR, borderWidth: 1.5, pointRadius: 0, tension: 0.25 },
        { label: 'worst ms', data: [], borderColor: MAX_COLOR, backgroundColor: MAX_COLOR, borderWidth: 1, pointRadius: 0, tension: 0.25 },
        { label: 'budget', data: [], borderColor: BUDGET_COLOR, borderWidth: 1, borderDash: [4, 4], pointRadius: 0 },
      ],
    },
    options: {
      animation: false,
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: LEGEND_OPTS },
      scales: {
        x: { display: false, grid: { color: GRID } },
        y: { ticks: { color: AXIS, font: { size: 9 } }, grid: { color: GRID }, beginAtZero: true },
      },
    },
  };
}

/** Frame time over a long window: per-second avg + worst, with a dashed budget line. */
function FrameChart({ snap }: { snap: PerfSnapshot }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const chart = useRef<ChartType | null>(null);
  useEffect(() => {
    chart.current = new Chart(ref.current!, frameChartConfig());
    return () => {
      chart.current?.destroy();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    const c = chart.current;
    if (!c)
      return;
    const avg = snap.historyAvg;
    c.data.labels = avg.map((_, i) => `${avg.length - 1 - i}s`);
    c.data.datasets[0]!.data = avg.slice();
    c.data.datasets[1]!.data = snap.historyMax.slice();
    c.data.datasets[2]!.data = avg.map(() => snap.budgetMs);
    c.update('none');
  }, [snap]);
  return <div class="ls-perf-graph"><canvas ref={ref} /></div>;
}

function systemChartConfig(): ChartConfiguration {
  return {
    type: 'bar',
    data: {
      labels: [],
      datasets: [
        { label: 'peak ms', data: [], backgroundColor: PEAK_FILL, grouped: false, order: 1, borderWidth: 0, categoryPercentage: 0.8, barPercentage: 0.9 },
        { label: 'avg ms', data: [], backgroundColor: AVG_COLOR, grouped: false, order: 0, borderWidth: 0, categoryPercentage: 0.8, barPercentage: 0.9 },
      ],
    },
    options: {
      indexAxis: 'y',
      animation: false,
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: LEGEND_OPTS },
      scales: {
        x: { ticks: { color: AXIS, font: { size: 9 } }, grid: { color: GRID }, beginAtZero: true, title: { display: true, text: 'ms', color: AXIS, font: { size: 9 } } },
        y: { ticks: { color: AXIS, font: { size: 9 } }, grid: { color: GRID } },
      },
    },
  };
}

/** Per-system cost: avg bar with the window peak overlaid (tooltip shows both). */
function SystemChart({ snap }: { snap: PerfSnapshot }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const chart = useRef<ChartType | null>(null);
  useEffect(() => {
    chart.current = new Chart(ref.current!, systemChartConfig());
    return () => {
      chart.current?.destroy();
      chart.current = null;
    };
  }, []);
  useEffect(() => {
    const c = chart.current;
    if (!c)
      return;
    c.data.labels = snap.systems.map(s => s.name);
    c.data.datasets[0]!.data = snap.systems.map(s => s.peakMs);
    c.data.datasets[1]!.data = snap.systems.map(s => s.avgMs);
    c.update('none');
  }, [snap]);
  return <div class="ls-perf-systems"><canvas ref={ref} /></div>;
}

export function PerfPanel() {
  const snap = perfSnapshot.value;
  const hitchMs = snap.budgetMs * HITCH_BUDGET_MULTIPLE;
  return (
    <div class="ls-perf">
      <div class="ls-perf-stats">
        <div class="ls-row">
          <b>{snap.fps.toFixed(0)}</b> fps <span class="ls-muted">avg</span> · {snap.fpsLow1.toFixed(0)} <span class="ls-muted">1% low</span> · {snap.fpsLow01.toFixed(0)} <span class="ls-muted">0.1% low</span>
        </div>
        <div class="ls-row">
          frame <b>{snap.frameMsAvg.toFixed(1)}</b> <span class="ls-muted">ms avg</span> · {snap.frameMsMin.toFixed(1)}–{snap.frameMsMax.toFixed(1)} <span class="ls-muted">min–max</span>
        </div>
        <div class="ls-row">
          sim <b>{snap.simMs.toFixed(1)}</b> · render <b>{snap.renderMs.toFixed(1)}</b> · other {snap.otherMs.toFixed(1)} <span class="ls-muted">ms</span>
        </div>
        <div class="ls-row">
          {snap.stepsPerFrame} <span class="ls-muted">steps/frame</span> · {snap.creatures} <span class="ls-muted">creatures</span> · {snap.hitches} <span class="ls-muted">hitches (&gt;{hitchMs.toFixed(0)}ms)</span>
        </div>
      </div>
      <FrameChart snap={snap} />
      <SystemChart snap={snap} />
    </div>
  );
}
