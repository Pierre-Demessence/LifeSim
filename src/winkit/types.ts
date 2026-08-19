import type { ComponentChildren } from 'preact';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

/** Minimal key/value storage, so window layout persistence can be routed to
 * anywhere (e.g. a shared app blob) instead of always hitting localStorage. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface WindowProps {
  /** Title-bar text. */
  title: string;
  /** Parent-controlled visibility. When false the window renders nothing but
   * stays mounted, so its layout state (position/size/minimized) is kept. */
  open: boolean;
  /** Initial top-left, used when no persisted layout exists. */
  defaultPosition?: Point;
  /** Initial size, used when no persisted layout exists. */
  defaultSize?: Size;
  /** Minimum size while resizing. */
  minSize?: Size;
  /** Key for layout persistence; when set, position/size/minimized persist
   * across reloads. Reopening a window that was closed shows it restored (not
   * minimized). */
  persistKey?: string;
  /** Where the layout is persisted. Defaults to `localStorage`. Must be a
   * referentially stable object (a module-level singleton or memoized). */
  storage?: StorageLike;
  /** Called when the close button is pressed. */
  onClose?: () => void;
  children?: ComponentChildren;
}
