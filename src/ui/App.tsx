import type { Metrics } from '../metrics/collector';
import type { SetupConfig } from '../sim/setup';
import type { Simulation } from '../sim/simulation';

import { Window, WindowLayer } from '../winkit';
import { ActivityChart, DeathsChart, PopulationChart } from './Charts';
import { EventTicker } from './EventTicker';
import { InspectPanel } from './InspectPanel';
import { PerfPanel } from './PerfPanel';
import { windowLayoutStorage } from './persistence';
import { Setup } from './Setup';
import { panels, setPanel, setupConfig, setupOpen, uiInspect } from './store';
import { Toolbar } from './Toolbar';

interface AppProps {
  sim: Simulation;
  metrics: Metrics;
  onSetSpeed: (s: number) => void;
  onStart: (config: SetupConfig) => void;
  onNewSimulation: () => void;
}

export function App({ sim, metrics, onSetSpeed, onStart, onNewSimulation }: AppProps) {
  const open = panels.value;
  const inspect = uiInspect.value;
  return (
    <>
      <Toolbar onSetSpeed={onSetSpeed} onNewSimulation={onNewSimulation} />
      <div class="ls-hint">Drag to pan · Scroll to zoom · Click a creature to inspect</div>
      <WindowLayer>
        <Window
          title="Population"
          open={open.population}
          persistKey="lifesim.win.population"
          storage={windowLayoutStorage}
          defaultPosition={{ x: 24, y: 64 }}
          defaultSize={{ w: 380, h: 240 }}
          onClose={() => setPanel('population', false)}
        >
          <PopulationChart metrics={metrics} />
        </Window>
        <Window
          title="Activity by species"
          open={open.activity}
          persistKey="lifesim.win.activity"
          storage={windowLayoutStorage}
          defaultPosition={{ x: 24, y: 320 }}
          defaultSize={{ w: 380, h: 220 }}
          onClose={() => setPanel('activity', false)}
        >
          <ActivityChart sim={sim} metrics={metrics} />
        </Window>
        <Window
          title="Deaths by cause"
          open={open.deaths}
          persistKey="lifesim.win.deaths"
          storage={windowLayoutStorage}
          defaultPosition={{ x: 420, y: 64 }}
          defaultSize={{ w: 380, h: 240 }}
          onClose={() => setPanel('deaths', false)}
        >
          <DeathsChart metrics={metrics} />
        </Window>
        <Window
          title="Events"
          open={open.events}
          persistKey="lifesim.win.events"
          storage={windowLayoutStorage}
          defaultPosition={{ x: 420, y: 320 }}
          defaultSize={{ w: 300, h: 200 }}
          onClose={() => setPanel('events', false)}
        >
          <EventTicker />
        </Window>
        <Window
          title="Perf"
          open={open.perf}
          persistKey="lifesim.win.perf"
          storage={windowLayoutStorage}
          defaultPosition={{ x: 730, y: 320 }}
          defaultSize={{ w: 320, h: 320 }}
          onClose={() => setPanel('perf', false)}
        >
          <PerfPanel />
        </Window>
        <Window
          title={inspect ? `${inspect.species} #${inspect.id}` : 'Inspect'}
          open={open.inspect}
          persistKey="lifesim.win.inspect"
          storage={windowLayoutStorage}
          defaultPosition={{ x: 820, y: 64 }}
          defaultSize={{ w: 230, h: 200 }}
          onClose={() => setPanel('inspect', false)}
        >
          <InspectPanel />
        </Window>
      </WindowLayer>
      {setupOpen.value && <Setup initial={setupConfig.value} onStart={onStart} />}
    </>
  );
}
