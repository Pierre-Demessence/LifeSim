import { uiEvents } from './store';

export function EventTicker() {
  const events = uiEvents.value;
  if (events.length === 0)
    return <div class="ls-muted">No events yet.</div>;
  return (
    <div>
      {events.map(e => <div class="ls-ticker-row" key={e.key}>{e.text}</div>)}
    </div>
  );
}
