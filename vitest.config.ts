import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'shared', root: './packages/shared', include: ['src/**/*.test.ts'] } },
      { test: { name: 'server', root: './apps/server', include: ['src/**/*.test.ts'], environment: 'node' } },
      { test: { name: 'client', root: './apps/client', include: ['src/**/*.test.ts'] } },
      { test: { name: 'repo', include: ['tests/**/*.test.ts'] } },
    ],
  },
});
