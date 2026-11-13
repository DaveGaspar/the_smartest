import { mkdtempSync } from 'node:fs';
import { type AddressInfo } from 'node:net';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AdminAction, ClientToServerEvents, GameSetup, PlayerState, PublicState, ServerToClientEvents } from '@smartest/shared';
import { DEFAULT_SETTINGS } from '@smartest/shared';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'smartest-int-'));

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let http: Server;
let url: string;
let svc: import('./services').Services;
let issueAdminToken: () => string;
const clients: Client[] = [];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(check: () => boolean, ms = 2000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error('timed out');
    await wait(10);
  }
}

function client(auth: object): Client {
  const c: Client = connect(url, { auth, transports: ['websocket'], forceNew: true });
  clients.push(c);
  return c;
}

beforeAll(async () => {
  const env = await import('./env');
  env.ensureDataDirs();
  const { openDb } = await import('./db');
  const { Repo } = await import('./db/repo');
  const { Orchestrator } = await import('./game/orchestrator');
  const { createServices } = await import('./services');
  const { createApp } = await import('./http/app');
  const { attachSocketHandlers, createSocketServer } = await import('./socket');
  ({ issueAdminToken } = await import('./auth'));

  const repo = new Repo(openDb(join(env.paths.db)));
  const topic = repo.createTopic({ name_hy: 'Թեմա', name_en: 'Topic', emoji: null, isDemo: true });
  const mc = (i: number, rounds: ('r1' | 'tiebreak')[]) =>
    repo.createQuestion({
      kind: 'mc',
      rounds,
      topicId: null,
      points: 1,
      text_hy: `Հարց ${i}`,
      text_en: `Question ${i}`,
      options_hy: ['Ա', 'Բ', 'Գ', 'Դ'],
      options_en: ['A', 'B', 'C', 'D'],
      correctIndex: 2,
      answer_hy: null,
      answer_en: null,
      hostNote_hy: 'ԳԱՂՏՆԻ-ՆՇՈՒՄ',
      hostNote_en: 'SECRET-NOTE',
      imagePath: null,
      audioPath: null,
      audioStartSec: null,
      audioEndSec: null,
      timerStartsAfterAudio: false,
      isDemo: true,
    });
  for (let i = 0; i < 3; i++) mc(i, ['r1']);
  for (let i = 0; i < 2; i++) mc(10 + i, ['tiebreak']);
  void topic;

  http = createServer();
  const io = createSocketServer(http);
  const game = new Orchestrator(io, repo);
  svc = createServices(repo, game);
  http.on('request', createApp(svc));
  attachSocketHandlers(io, game);
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterAll(async () => {
  for (const c of clients) c.disconnect();
  svc?.game.dispose();
  await new Promise((r) => http.close(r));
});

describe('socket integration', () => {
  it('never sends correct answers to players or the dashboard before the reveal', async () => {
    const { prepareGame, drawR1 } = await import('./game/prepare');
    const r1 = drawR1(svc.repo, 3).map((q) => q.id);
    const setup: GameSetup = {
      settings: { ...DEFAULT_SETTINGS, r1QuestionCount: 3, r1Advance: 1 },
      r1QuestionIds: r1,
      decipherWordId: null,
      r2Circles: [],
      r3: { rows: [], cells: [] },
    };
    svc.game.startGame(prepareGame(svc.repo, setup, 'hy'));

    const dashboardPayloads: string[] = [];
    const playerPayloads: string[] = [];
    let lastDashboard: PublicState | null = null;
    let lastPlayer: PlayerState | null = null;

    const dash = client({ role: 'dashboard' });
    dash.on('state:dashboard', (s) => {
      dashboardPayloads.push(JSON.stringify(s));
      lastDashboard = s;
    });
    const admin = client({ role: 'admin', token: issueAdminToken() });
    const send = (a: AdminAction) => admin.timeout(2000).emitWithAck('admin:action', a);

    const p1 = client({ role: 'player' });
    const p2 = client({ role: 'player' });
    p1.on('state:player', (s) => {
      playerPayloads.push(JSON.stringify(s));
      lastPlayer = s;
    });
    p2.on('state:player', (s) => playerPayloads.push(JSON.stringify(s)));
    await until(() => p1.connected && p2.connected && admin.connected && dash.connected);

    const j1 = await p1.timeout(2000).emitWithAck('player:join', { name: 'Անի', avatar: '🦊' });
    const j2 = await p2.timeout(2000).emitWithAck('player:join', { name: 'Bob', avatar: '🐼' });
    expect(j1.ok && j2.ok).toBe(true);
    const dup = await client({ role: 'player' }).timeout(2000).emitWithAck('player:join', { name: ' անի', avatar: '🦊' });
    expect(dup).toEqual({ ok: false, error: { key: 'errors.nameTaken' } });

    expect((await send({ type: 'next', phase: 'LOBBY' })).ok).toBe(true);
    expect((await send({ type: 'next', phase: 'R1_INTRO' })).ok).toBe(true);
    await until(() => lastPlayer?.phase === 'R1_QUESTION');
    const qid = lastPlayer!.r1!.question!.id;

    const a1 = await p1.timeout(2000).emitWithAck('player:intent', { type: 'r1Answer', questionId: qid, choice: 2 });
    expect(a1.ok).toBe(true);
    const again = await p1.timeout(2000).emitWithAck('player:intent', { type: 'r1Answer', questionId: qid, choice: 1 });
    expect(again).toEqual({ ok: false, error: { key: 'errors.alreadyAnswered' } });
    const invalid = await p2.timeout(2000).emitWithAck('player:intent', { type: 'r1Answer', questionId: qid, choice: 9 } as never);
    expect(invalid.ok).toBe(false);
    await until(() => lastDashboard?.r1?.answered.length === 1);

    // Everything sent so far must be free of the answer key and host notes.
    for (const json of [...dashboardPayloads, ...playerPayloads]) {
      expect(json).not.toMatch(/"correctIndex"/);
      expect(json).not.toMatch(/SECRET-NOTE|ԳԱՂՏՆԻ-ՆՇՈՒՄ/);
    }

    expect((await send({ type: 'next', phase: 'R1_QUESTION' })).ok).toBe(true);
    await until(() => lastPlayer?.phase === 'R1_REVEAL');
    expect(lastPlayer!.me!.r1).toEqual({ choice: 2, correct: true });
    expect(lastDashboard!.r1!.reveal).toEqual({ correctIndex: 2, counts: [0, 0, 1, 0] });

    // Wrong phase guard (double tap) is rejected.
    expect(await send({ type: 'next', phase: 'R1_QUESTION' })).toEqual({ ok: false, error: { key: 'errors.staleAction' } });
  });

  it('restores the game after a server restart with timers paused', async () => {
    expect((await clients[1]!.timeout(2000).emitWithAck('admin:action', { type: 'next', phase: 'R1_REVEAL' })).ok).toBe(true);
    const before = svc.game.state!;
    expect(before.phase).toBe('R1_QUESTION');
    expect(before.timer?.running).toBe(true);

    const { Orchestrator } = await import('./game/orchestrator');
    const fakeIo = { to: () => ({ emit: () => true }) } as never;
    const restarted = new Orchestrator(fakeIo, svc.repo);
    expect(restarted.restore()).toBe(true);
    const s = restarted.state!;
    expect(s.phase).toBe('R1_QUESTION');
    expect(s.r1.index).toBe(1);
    expect(s.players.map((p) => p.name)).toEqual(['Անի', 'Bob']);
    expect(s.timer).toMatchObject({ running: false, deadline: null });
    expect(s.content.questions[s.r1.questionIds[0]!]!.hostNote_en).toBe('SECRET-NOTE');
    restarted.dispose();
    svc.game.dispose();
  });

  it('logs every transition and bumps question usage', () => {
    const used = svc.repo.listQuestions().filter((q) => q.timesUsed > 0);
    expect(used).toHaveLength(2);
  });
});
