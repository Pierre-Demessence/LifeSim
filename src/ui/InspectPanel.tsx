import { ATTRIBUTE_NAMES } from '../sim/traits';
import { uiInspect } from './store';

function NeedBar({ label, value }: { label: string; value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  const color = pct < 20 ? '#e05252' : pct < 45 ? '#e8c15a' : '#5cc8a0';
  return (
    <div class="ls-need">
      <span>{label}</span>
      <div class="ls-track"><div class="ls-fill" style={{ width: `${pct}%`, background: color }} /></div>
      <b>{value.toFixed(0)}</b>
    </div>
  );
}

export function InspectPanel() {
  const info = uiInspect.value;
  if (!info)
    return <div class="ls-muted">Click a creature to inspect it.</div>;
  return (
    <div>
      <div class="ls-row">Action: <b>{ACTION_NAMES[info.action] ?? '?'}</b></div>
      <div class="ls-row">{info.sex} · {info.stage} · <b>{info.ageYears.toFixed(1)}</b> yr{info.pregnant ? ' · pregnant' : ''}</div>
      <div class="ls-row">{`Pos: ${info.x.toFixed(1)}, ${info.y.toFixed(1)}`}</div>
      <NeedBar label="Thirst" value={info.thirst} />
      <NeedBar label="Hunger" value={info.hunger} />
      <NeedBar label="Energy" value={info.energy} />
      <div class="ls-row">Knows: <b>{info.knownWater}</b> water, <b>{info.knownFood}</b> food</div>
      {info.attributes.length > 0 && (
        <div class="ls-attrs">
          {info.attributes.map((v, i) => (
            <div class="ls-attr"><span>{ATTRIBUTE_NAMES[i] ?? `#${i}`}</span><b>{v}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}

const ACTION_NAMES: Record<number, string> = {
  0: 'Idle',
  1: 'Wander',
  2: 'Seek',
  3: 'Recover',
};
