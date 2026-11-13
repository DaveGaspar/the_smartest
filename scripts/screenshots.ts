// Capture README screenshots from a running server (docs/screenshots/*.jpg).
//   npm run screenshots -- --url http://localhost:3000 --pin 1234
// Uses the Edge or Chrome already installed on the machine (playwright-core, no browser download).
// Warning: aborts the current game and opens a fresh demo lobby.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type ClientToServerEvents, type PlayerState, type ServerToClientEvents, AVATARS } from '@smartest/shared';
import { type Browser, chromium } from 'playwright-core';
import { io, type Socket } from 'socket.io-client';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
};
const URL = arg('url', 'http://localhost:3000');
const PIN = arg('pin', process.env.ADMIN_PIN ?? '1234');
const OUT = join(import.meta.dirname, '..', 'docs', 'screenshots');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type S = Socket<ServerToClientEvents, ClientToServerEvents>;

async function launch(): Promise<Browser> {
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel });
    } catch {
      /* try the next one */
    }
  }
  return chromium.launch(); // needs: npx playwright install chromium
}

const { token } = (await (await fetch(`${URL}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: PIN }) })).json()) as { token: string };
const admin: S = io(URL, { auth: { role: 'admin', token }, transports: ['websocket'] });
let phase = '';
admin.on('state:admin', (s) => (phase = s?.game.phase ?? ''));
await new Promise((r) => admin.on('connect', () => r(null)));
await sleep(300);
if (phase && phase !== 'WINNER' && phase !== 'ABORTED') await admin.emitWithAck('admin:action', { type: 'abort' });
const quick = await fetch(`${URL}/api/game/quick`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ language: 'hy' }) });
if (!quick.ok) throw new Error(`Could not open a lobby: ${await quick.text()}`);

mkdirSync(OUT, { recursive: true });
const browser = await launch();
const shot = (page: import('playwright-core').Page, name: string) => page.screenshot({ path: join(OUT, `${name}.jpg`), type: 'jpeg', quality: 86 });

// Phone joins through the real UI.
const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await phone.goto(`${URL}/play`);
await phone.fill('#name', 'Անի');
await phone.getByRole('button', { name: 'Միանալ' }).click();

const names = ['Արամ', 'Նարե', 'Դավիթ', 'Մարիամ', 'Lilit'];
const players: S[] = names.map((name, i) => {
  const s: S = io(URL, { auth: { role: 'player' }, transports: ['websocket'] });
  s.on('connect', () => void s.emitWithAck('player:join', { name, avatar: AVATARS[(i + 3) % AVATARS.length]! }));
  return s;
});
let latest: PlayerState | null = null;
players[0]!.on('state:player', (s) => (latest = s));

const dash = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await dash.goto(URL);
await dash.locator('button').first().click(); // "click to enable sound"
const adminPage = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await adminPage.goto(`${URL}/admin`);
await adminPage.evaluate((t) => localStorage.setItem('smartest.admin.token', t), token);
await adminPage.reload();
await sleep(2500);
await shot(dash, 'dashboard-lobby');
await shot(phone, 'player-lobby');

// Into round 1, with a few answers in.
await admin.emitWithAck('admin:action', { type: 'next', phase: 'LOBBY' });
await admin.emitWithAck('admin:action', { type: 'next', phase: 'R1_INTRO' });
await sleep(800);
const qid = (latest as PlayerState | null)?.r1?.question?.id;
if (!qid) throw new Error('No round 1 question on screen');
for (const p of players.slice(0, 3)) await p.emitWithAck('player:intent', { type: 'r1Answer', questionId: qid, choice: 1 });
await admin.emitWithAck('admin:action', { type: 'timer', op: 'pause' });
await sleep(1800);
await shot(dash, 'dashboard-question');
await shot(phone, 'player-question');
await shot(adminPage, 'admin-live');

await browser.close();
admin.emitWithAck('admin:action', { type: 'abort' }).finally(() => process.exit(0));
console.log(`Screenshots written to ${OUT}`);
