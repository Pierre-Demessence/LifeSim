import type { Point, Size, StorageLike, WindowProps } from './types';

import { useEffect, useRef, useState } from 'preact/hooks';

import { useWindowLayer } from './WindowLayer';

interface SavedLayout {
  pos?: Point;
  size?: Size;
  minimized?: boolean;
}

const defaultStorage: StorageLike = {
  getItem: key => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

function loadLayout(storage: StorageLike, key: string): SavedLayout | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as SavedLayout) : null;
  }
  catch {
    return null;
  }
}

function saveLayout(storage: StorageLike, key: string, data: SavedLayout): void {
  try {
    storage.setItem(key, JSON.stringify(data));
  }
  catch {
    // Ignore storage failures (private mode, quota).
  }
}

const DEFAULT_POS: Point = { x: 24, y: 64 };
const DEFAULT_SIZE: Size = { w: 320, h: 220 };
const DEFAULT_MIN: Size = { w: 180, h: 120 };

/**
 * A floating, draggable, resizable panel. Self-manages position / size /
 * minimized; visibility is controlled by the parent via `open`. With a
 * `persistKey`, layout survives reloads (and open/close toggles).
 */
export function Window(props: WindowProps) {
  const { title, open, defaultPosition, defaultSize, minSize, persistKey, storage: storageProp, onClose, children } = props;
  const layer = useWindowLayer();

  // Capture the storage once so its identity is stable across renders: the
  // debounced save and unmount-flush effects depend on it not changing.
  const [storage] = useState(() => storageProp ?? defaultStorage);

  const [initial] = useState(() => (persistKey ? loadLayout(storage, persistKey) : null));
  const [pos, setPos] = useState<Point>(initial?.pos ?? defaultPosition ?? DEFAULT_POS);
  const [size, setSize] = useState<Size>(initial?.size ?? defaultSize ?? DEFAULT_SIZE);
  const [minimized, setMinimized] = useState<boolean>(initial?.minimized ?? false);
  const [z, setZ] = useState(1);

  const latest = useRef<SavedLayout>({ pos, size, minimized });
  latest.current = { pos, size, minimized };

  useEffect(() => {
    if (!persistKey)
      return;
    const t = setTimeout(() => saveLayout(storage, persistKey, { pos, size, minimized }), 300);
    return () => clearTimeout(t);
  }, [persistKey, pos, size, minimized, storage]);

  // Reopening a closed window shows it restored, not minimized: clear the
  // minimized flag when `open` flips from false to true. This relies on the
  // window staying mounted while closed (rendering null), so the transition is
  // observable; a fresh page load is not a transition, so a window minimized at
  // reload stays minimized.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current)
      setMinimized(false);
    wasOpen.current = open;
  }, [open]);

  // Flush the latest layout on unmount (e.g. window closed) so a quick
  // move-then-close is not lost by the debounce.
  useEffect(() => {
    return () => {
      if (persistKey)
        saveLayout(storage, persistKey, latest.current);
    };
  }, [persistKey, storage]);

  const bringToFront = (): void => setZ(layer.focus());

  const startDrag = (e: PointerEvent): void => {
    bringToFront();
    e.stopPropagation();
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = pos.x;
    const oy = pos.y;
    const move = (ev: PointerEvent): void => {
      const nx = Math.max(0, Math.min(window.innerWidth - 48, ox + (ev.clientX - sx)));
      const ny = Math.max(0, Math.min(window.innerHeight - 24, oy + (ev.clientY - sy)));
      setPos({ x: nx, y: ny });
    };
    const up = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    e.preventDefault();
  };

  const startResize = (e: PointerEvent): void => {
    bringToFront();
    const sx = e.clientX;
    const sy = e.clientY;
    const ow = size.w;
    const oh = size.h;
    const min = minSize ?? DEFAULT_MIN;
    const move = (ev: PointerEvent): void => {
      setSize({
        w: Math.max(min.w, ow + (ev.clientX - sx)),
        h: Math.max(min.h, oh + (ev.clientY - sy)),
      });
    };
    const up = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    e.preventDefault();
    e.stopPropagation();
  };

  if (!open)
    return null;

  return (
    <div
      class="wk-window"
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${size.w}px`, height: minimized ? undefined : `${size.h}px`, zIndex: z }}
      onPointerDown={bringToFront}
    >
      <div class="wk-title" onPointerDown={startDrag}>
        <span class="wk-title-text">{title}</span>
        <button type="button" class="wk-btn" onClick={() => setMinimized(m => !m)} title={minimized ? 'Restore' : 'Minimize'}>
          {minimized ? '□' : '–'}
        </button>
        {onClose && (
          <button type="button" class="wk-btn" onClick={onClose} title="Close">×</button>
        )}
      </div>
      {!minimized && <div class="wk-body">{children}</div>}
      {!minimized && <div class="wk-resize" onPointerDown={startResize} />}
    </div>
  );
}
