import { createServer } from 'node:http';
import { DEFAULT_PIN, IS_DEV, ensureDataDirs, env } from './env';
import { Orchestrator } from './game/orchestrator';
import { createApp } from './http/app';
import { printUrls } from './lan';
import { attachSocketHandlers, createSocketServer } from './socket';

ensureDataDirs();

const http = createServer();
const io = createSocketServer(http);
const game = new Orchestrator(io);
const app = createApp(game);
http.on('request', app);
attachSocketHandlers(io, game);

http.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Port ${env.port} is already in use. Stop the other program or set PORT in .env.\n`);
    process.exit(1);
  }
  throw err;
});

http.listen(env.port, '0.0.0.0', () => {
  printUrls(env.clientPort, IS_DEV);
  if (env.adminPin === DEFAULT_PIN) {
    console.warn(`  ⚠  The admin PIN is still the default (${DEFAULT_PIN}). Change ADMIN_PIN in .env or in Admin → Settings.\n`);
  }
});

const shutdown = () => {
  io.close();
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
