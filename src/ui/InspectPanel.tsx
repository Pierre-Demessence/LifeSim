import { Fragment } from 'preact';

import { ATTRIBUTE_NAMES, PERSONALITY_NAMES } from '../sim/traits';
import { CAUSE_LABELS } from './Charts';
import { uiGenealogyFocus, uiInspect } from './store';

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

function StatGrid({ names, values, format }: { names: readonly string[]; values: readonly number[]; format: (v: number) => string }) {
  return (
    <div class="ls-attrs">
      {values.map((v, i) => (
        <div class="ls-attr"><span>{names[i] ?? `#${i}`}</span><b>{format(v)}</b></div>
      ))}
    </div>
  );
}

/** A clickable list of other creatures; clicking re-focuses the whole app. */
function PeopleRow({ label, ids }: { label: string; ids: readonly number[] }) {
  if (ids.length === 0)
    return <div class="ls-row ls-muted">{label}: none</div>;
  return (
    <div class="ls-row">
      {label}:{' '}
      {ids.map((id, i) => (
        <Fragment key={id}>
          {i > 0 ? ', ' : ''}
          <button type="button" class="ls-link" onClick={() => { uiGenealogyFocus.value = id; }}>#{id}</button>
        </Fragment>
      ))}
    </div>
  );
}

export function InspectPanel() {
  const info = uiInspect.value;
  if (!info)
    return <div class="ls-muted">Click a creature to inspect it.</div>;

  const attributes = info.attributes.length > 0 && <StatGrid names={ATTRIBUTE_NAMES} values={info.attributes} format={v => `${v}`} />;
  const personality = info.personality.length > 0 && <StatGrid names={PERSONALITY_NAMES} values={info.personality} format={v => v.toFixed(2)} />;

  if (!info.alive) {
    const cause = info.deathCause !== undefined && info.deathCause >= 0 ? CAUSE_LABELS[info.deathCause] ?? '?' : undefined;
    return (
      <div>
        <div class="ls-row"><b>#{info.id}</b> · {info.species} · {info.sex} · <b class="ls-dead">dead</b></div>
        <div class="ls-row">b.{info.birthYear ?? '?'}{(info.deathYear ?? -1) >= 0 ? ` – d.${info.deathYear}` : ''} · age <b>{info.ageYears.toFixed(0)}</b>{cause ? ` · ${cause}` : ''}</div>
        <PeopleRow label="Parents" ids={[info.motherId ?? -1, info.fatherId ?? -1].filter(id => id >= 0)} />
        <div class="ls-row">Children: <b>{info.childrenCount ?? 0}</b></div>
        <PeopleRow label="Partners" ids={info.partners} />
        {attributes}
        {personality}
      </div>
    );
  }

  return (
    <div>
      <div class="ls-row"><b>#{info.id}</b> · {info.species} · Action: <b>{ACTION_NAMES[info.action ?? -1] ?? '?'}</b></div>
      <div class="ls-row">{info.sex} · {info.stage} · <b>{info.ageYears.toFixed(1)}</b> yr{info.pregnant ? ' · pregnant' : ''}</div>
      <div class="ls-row">{`Pos: ${(info.x ?? 0).toFixed(1)}, ${(info.y ?? 0).toFixed(1)}`}</div>
      <NeedBar label="Thirst" value={info.thirst ?? 0} />
      <NeedBar label="Hunger" value={info.hunger ?? 0} />
      <NeedBar label="Energy" value={info.energy ?? 0} />
      <div class="ls-row">Knows: <b>{info.knownWater ?? 0}</b> water, <b>{info.knownFood ?? 0}</b> food</div>
      <PeopleRow label="Partners" ids={info.partners} />
      {attributes}
      {personality}
    </div>
  );
}

const ACTION_NAMES: Record<number, string> = {
  0: 'Idle',
  1: 'Wander',
  2: 'Seek',
  3: 'Recover',
};
