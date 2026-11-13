import { defineConfig } from 'tsup';

// Bundles the server and the shared package into dist/index.js. Native and heavy
// runtime dependencies stay external and load from node_modules.
export default defineConfig({
  entry: ['src/index.ts', 'src/db/migrateCli.ts', 'src/seed/index.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  splitting: true,
  noExternal: ['@smartest/shared'],
  external: ['better-sqlite3'],
});
