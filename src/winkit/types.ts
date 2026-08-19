import type { ComponentChildren } from 'preact';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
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
  /** localStorage key; when set, position/size/minimized persist across reloads.
   * Reopening a window that was closed shows it restored (not minimized). */
  persistKey?: string;
  /** Called when the close button is pressed. */
  onClose?: () => void;
  children?: ComponentChildren;
}
