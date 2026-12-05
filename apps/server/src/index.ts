import { createServer } from 'node:http';
import { setStoredPinHash } from './auth';
import { openDb } from './db';
import { Repo } from './db/repo';
import { DEFAULT_PIN, IS_DEV, ensureDataDirs, env, paths } from './env';
import { Orchestrator } from './game/orchestrator';
import { createApp } from './http/app';
import { printUrls } from './lan';
import { createServices } from './services';
import { attachSocketHandlers, createSocketServer } from './socket';
import { startQuickTunnel } from './tunnel';

ensureDataDirs();

let repo: Repo;
try {
  repo = new Repo(openDb(paths.db));
} catch (err) {
  console.error('\n  Could not open the database at', paths.db);
  console.error('  If better-sqlite3 failed to load, see https://github.com/DaveGaspar/the_smartest/wiki/Troubleshooting\n');
  throw err;
}
const pinHash = repo.getSetting<string>('adminPinHash');
setStoredPinHash(pinHash ?? null);

const http = createServer();
const io = createSocketServer(http);
const game = new Orchestrator(io, repo);
if (game.restore()) console.log('  Restored the running game (timers are paused).');
const services = createServices(repo, game);
http.on('request', createApp(services));
attachSocketHandlers(io, game);

http.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Port ${env.port} is already in use. Stop the other program or set PORT in .env.\n`);
    process.exit(1);
  }
  throw err;
});

http.listen(env.port, '0.0.0.0', () => {
  printUrls(env.clientPort, IS_DEV, env.publicUrl);
  const defaultPin = !pinHash && env.adminPin === DEFAULT_PIN;
  if (defaultPin) {
    console.warn(`  ⚠  The admin PIN is still the default (${DEFAULT_PIN}). Change ADMIN_PIN in .env or in Admin → Settings.\n`);
  }
  if (env.tunnel && !env.publicUrl) {
    if (defaultPin) {
      console.warn('  Tunnel not started: it would put /admin on the internet with the default PIN. Change the PIN, then restart.\n');
    } else {
      startQuickTunnel(env.port, (url) => {
        env.publicUrl = url;
        console.log(`  Tunnel ready. Players from anywhere (shown in the QR code): ${url}/play\n`);
        game.broadcast();
      });
    }
  }
});

const shutdown = () => {
  io.close();
  http.close(() => {
    repo.db.$client.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 2000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
