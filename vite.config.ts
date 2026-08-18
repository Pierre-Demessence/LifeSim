import { defineConfig } from 'vite';

// The engine is a sibling folder consumed via a `file:` dependency whose
// package `exports` point at TypeScript sources. `fs.allow: ['..']` lets Vite
// serve those out-of-root files in dev; `optimizeDeps.exclude` skips esbuild
// prebundling so the linked TS sources resolve through their subpath exports.
export default defineConfig({
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'preact',
  },
  server: {
    port: 5180,
    fs: { allow: ['..'] },
  },
  optimizeDeps: {
    exclude: ['@pierre/ecs'],
  },
});
