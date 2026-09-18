import { defineConfig } from 'vite';

// The engine and winkit are `file:` dependencies in sibling folders. The engine's
// package `exports` point at TypeScript sources, so `optimizeDeps.exclude` skips
// esbuild prebundling to let the linked TS sources resolve through their subpath
// exports. `fs.allow: ['../..']` lets Vite serve those out-of-root files in dev,
// reaching both `../Entity-Cornponent-System-Engine` and `../../Packages/winkit`.
export default defineConfig({
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'preact',
  },
  server: {
    port: 5180,
    fs: { allow: ['../..'] },
  },
  optimizeDeps: {
    exclude: ['@pierre/ecs'],
  },
});
