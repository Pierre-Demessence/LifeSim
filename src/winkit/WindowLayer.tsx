import type { ComponentChildren } from 'preact';

import { createContext } from 'preact';
import { useContext, useRef } from 'preact/hooks';

interface LayerContext {
  /** Bring the caller to the front; returns the new z-index to apply. */
  focus: () => number;
}

const Ctx = createContext<LayerContext>({ focus: () => 1 });

export function useWindowLayer(): LayerContext {
  return useContext(Ctx);
}

/**
 * Full-viewport, click-through container that hosts floating `Window`s and
 * manages their stacking order (clicking a window raises it). Empty areas pass
 * pointer events through to whatever is behind (e.g. a game canvas).
 */
export function WindowLayer({ children }: { children?: ComponentChildren }) {
  const top = useRef(1);
  const focus = (): number => {
    top.current += 1;
    return top.current;
  };
  return (
    <div class="wk-layer">
      <Ctx.Provider value={{ focus }}>{children}</Ctx.Provider>
    </div>
  );
}
