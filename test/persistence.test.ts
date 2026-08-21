import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_SETUP } from '../src/sim/setup';

// A minimal in-memory localStorage stand-in, since vitest runs in Node.
class MemoryStorage {
  private store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  key(index: number): string | null {
    return [...this.store.keys()][index] ?? null;
  }

  get length(): number {
    return this.store.size;
  }
}

// The persistence module keeps an in-memory singleton, so each test gets a
// fresh module instance and a fresh localStorage shim.
let storage: MemoryStorage;
let persistence: typeof import('../src/ui/persistence');

beforeEach(async () => {
  storage = new MemoryStorage();
  (globalThis as unknown as { localStorage: MemoryStorage }).localStorage = storage;
  vi.resetModules();
  persistence = await import('../src/ui/persistence');
});

describe('localStorage persistence (single blob)', () => {
  it('returns defaults when storage is empty', () => {
    expect(persistence.loadActiveConfig()).toBeNull();
    expect(persistence.loadPresets()).toEqual({});
    expect(persistence.loadPanels()).toEqual({
      population: true,
      activity: true,
      deaths: true,
      pyramid: false,
      stats: false,
      personality: false,
      genealogy: false,
      events: true,
      perf: false,
      inspect: false,
    });
  });

  it('falls back to defaults on a corrupt blob', () => {
    storage.setItem('lifesim.state', '{oops');
    expect(persistence.loadActiveConfig()).toBeNull();
    expect(persistence.loadPresets()).toEqual({});
  });

  it('survives a partial blob (missing sections)', () => {
    storage.setItem('lifesim.state', JSON.stringify({}));
    expect(persistence.loadActiveConfig()).toBeNull();
    expect(persistence.loadPresets()).toEqual({});
    expect(persistence.loadPanels().population).toBe(true);
    expect(() => persistence.savePanels({
      population: false,
      activity: true,
      deaths: true,
      pyramid: false,
      stats: false,
      personality: false,
      genealogy: false,
      events: true,
      perf: false,
      inspect: false,
    })).not.toThrow();
  });

  it('persists across a module reload (flush writes to storage)', async () => {
    persistence.saveActiveConfig({ ...DEFAULT_SETUP, seed: 7 });
    persistence.savePreset('big', { ...DEFAULT_SETUP, humanCount: 200 });
    persistence.windowLayoutStorage.setItem('lifesim.win.activity', JSON.stringify({ minimized: true }));

    // A fresh module instance reads the same localStorage back.
    vi.resetModules();
    const fresh = await import('../src/ui/persistence');
    expect(fresh.loadActiveConfig()).toMatchObject({ seed: 7 });
    expect(fresh.loadPresets().big.humanCount).toBe(200);
    expect(JSON.parse(fresh.windowLayoutStorage.getItem('lifesim.win.activity')!)).toEqual({ minimized: true });
  });

  it('resets wrong-typed sections to defaults (hand-edited blob)', () => {
    storage.setItem('lifesim.state', JSON.stringify({
      setup: { active: 42, presets: 'garbage' },
      ui: { panels: 'garbage' },
      windows: 'garbage',
    }));
    expect(persistence.loadActiveConfig()).toBeNull();
    expect(persistence.loadPresets()).toEqual({});
    expect(() => persistence.savePreset('x', { ...DEFAULT_SETUP })).not.toThrow();
    expect(persistence.loadPanels().population).toBe(true);
    expect(persistence.windowLayoutStorage.getItem('lifesim.win.population')).toBeNull();
  });

  it('round-trips config, presets, panels and window layouts', () => {
    persistence.saveActiveConfig({ ...DEFAULT_SETUP, seed: 42 });
    expect(persistence.loadActiveConfig()).toMatchObject({ seed: 42 });

    persistence.savePreset('small', { ...DEFAULT_SETUP, humanCount: 10 });
    expect(persistence.loadPresets().small.humanCount).toBe(10);
    persistence.deletePreset('small');
    expect(persistence.loadPresets()).toEqual({});

    persistence.savePanels({
      population: false,
      activity: false,
      deaths: false,
      pyramid: false,
      stats: false,
      personality: false,
      genealogy: false,
      events: false,
      perf: true,
      inspect: true,
    });
    expect(persistence.loadPanels()).toEqual({
      population: false,
      activity: false,
      deaths: false,
      pyramid: false,
      stats: false,
      personality: false,
      genealogy: false,
      events: false,
      perf: true,
      inspect: false,
    });

    persistence.windowLayoutStorage.setItem('lifesim.win.events', JSON.stringify({ minimized: true }));
    expect(JSON.parse(persistence.windowLayoutStorage.getItem('lifesim.win.events')!)).toEqual({ minimized: true });
  });

  it('ignores non-window keys in the layout adapter', () => {
    expect(persistence.windowLayoutStorage.getItem('something.else')).toBeNull();
    persistence.windowLayoutStorage.setItem('something.else', '{}');
    expect(storage.getItem('something.else')).toBeNull();
  });
});
