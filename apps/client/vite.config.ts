import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const repoRoot = resolve(import.meta.dirname, '..', '..');

export default defineConfig(({ mode }) => {
  // Read PORT from the root .env so the proxy points at the API server.
  const env = loadEnv(mode, repoRoot, '');
  const apiPort = Number(env.PORT) || 3000;
  const target = `http://localhost:${apiPort}`;

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': resolve(import.meta.dirname, 'src') },
    },
    server: {
      host: '0.0.0.0',
      port: Number(env.CLIENT_PORT) || 5173,
      strictPort: true,
      proxy: {
        '/api': target,
        '/uploads': target,
        '/socket.io': { target, ws: true },
      },
    },
    build: {
      outDir: 'dist',
      chunkSizeWarningLimit: 1500,
    },
  };
});
