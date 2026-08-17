import { FAST_MULTIPLIER } from '../config';
import { Action } from '../sim/components';

export interface InspectInfo {
  id: number;
  action: number;
  thirst: number;
  hunger: number;
  energy: number;
  x: number;
  y: number;
}

export interface OverlayHandles {
  setStats: (tick: number, pop: number, fps: number) => void;
  setSpeed: (speed: number) => void;
  setInspect: (info: InspectInfo | null) => void;
  destroy: () => void;
}

const ACTION_NAMES: Record<number, string> = {
  [Action.Idle]: 'Idle',
  [Action.Wander]: 'Wander',
  [Action.SeekWater]: 'Seek water',
  [Action.Drink]: 'Drink',
  [Action.Rest]: 'Rest',
  [Action.SeekFood]: 'Seek food',
  [Action.Eat]: 'Eat',
};

export function createOverlay(parent: HTMLElement, onSetSpeed: (speed: number) => void): OverlayHandles {
  const style = document.createElement('style');
  style.textContent = CSS;

  const bar = div('ls-bar');
  const stats = div('ls-stats');
  const controls = div('ls-controls');
  const btnPause = button('Pause', () => onSetSpeed(0));
  const btn1x = button('1x', () => onSetSpeed(1));
  const btnFast = button('Fast', () => onSetSpeed(FAST_MULTIPLIER));
  controls.append(btnPause, btn1x, btnFast);
  bar.append(stats, controls);

  const hint = div('ls-hint');
  hint.textContent = 'Drag to pan · Scroll to zoom · Click an agent to inspect';

  const panel = div('ls-panel');
  panel.style.display = 'none';

  parent.append(style, bar, hint, panel);

  const speedButtons: readonly { s: number; b: HTMLButtonElement }[] = [
    { s: 0, b: btnPause },
    { s: 1, b: btn1x },
    { s: FAST_MULTIPLIER, b: btnFast },
  ];

  return {
    setStats(tick, pop, fps) {
      stats.textContent = `tick ${tick} · pop ${pop} · ${fps.toFixed(0)} fps`;
    },
    setSpeed(speed) {
      for (const { s, b } of speedButtons)
        b.classList.toggle('active', s === speed);
    },
    setInspect(info) {
      if (!info) {
        panel.style.display = 'none';
        return;
      }
      panel.style.display = 'block';
      panel.innerHTML = renderInspect(info);
    },
    destroy() {
      style.remove();
      bar.remove();
      hint.remove();
      panel.remove();
    },
  };
}

function renderInspect(info: InspectInfo): string {
  return `<div class="ls-panel-h">Agent #${info.id}</div>`
    + `<div class="ls-row">Action: <b>${ACTION_NAMES[info.action] ?? '?'}</b></div>`
    + `<div class="ls-row">Pos: ${info.x.toFixed(1)}, ${info.y.toFixed(1)}</div>`
    + needBar('Thirst', info.thirst)
    + needBar('Hunger', info.hunger)
    + needBar('Energy', info.energy);
}

function needBar(label: string, value: number): string {
  const pct = Math.max(0, Math.min(100, value));
  const color = pct < 20 ? '#e05252' : pct < 45 ? '#e8c15a' : '#5cc8a0';
  return `<div class="ls-need"><span>${label}</span>`
    + `<div class="ls-track"><div class="ls-fill" style="width:${pct}%;background:${color}"></div></div>`
    + `<b>${value.toFixed(0)}</b></div>`;
}

function div(cls: string): HTMLDivElement {
  const e = document.createElement('div');
  e.className = cls;
  return e;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = 'ls-btn';
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

const CSS = `
.ls-bar, .ls-panel, .ls-hint {
  position: fixed;
  z-index: 10;
  font: 13px system-ui, sans-serif;
  color: #e6e8ea;
  user-select: none;
}
.ls-bar {
  top: 12px;
  left: 12px;
  display: flex;
  gap: 12px;
  align-items: center;
  background: rgba(16, 20, 26, 0.82);
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid #2a3138;
}
.ls-stats { font-variant-numeric: tabular-nums; opacity: 0.92; }
.ls-controls { display: flex; gap: 6px; }
.ls-btn {
  font: 12px system-ui, sans-serif;
  color: #e6e8ea;
  background: #222a32;
  border: 1px solid #39424c;
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
}
.ls-btn:hover { background: #2c3742; }
.ls-btn.active { background: #3b6ea5; border-color: #4d86c6; }
.ls-hint {
  bottom: 12px;
  left: 12px;
  opacity: 0.6;
  background: rgba(16, 20, 26, 0.7);
  padding: 5px 9px;
  border-radius: 6px;
}
.ls-panel {
  top: 12px;
  right: 12px;
  width: 200px;
  background: rgba(16, 20, 26, 0.9);
  padding: 12px;
  border-radius: 8px;
  border: 1px solid #2a3138;
}
.ls-panel-h { font-weight: 600; margin-bottom: 6px; }
.ls-row { opacity: 0.85; margin-bottom: 4px; font-variant-numeric: tabular-nums; }
.ls-need { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
.ls-need span { width: 46px; opacity: 0.8; }
.ls-need b { width: 26px; text-align: right; font-variant-numeric: tabular-nums; }
.ls-track { flex: 1; height: 8px; background: #222a32; border-radius: 4px; overflow: hidden; }
.ls-fill { height: 100%; }
`;
