// Play-test helper: socket.io bots that join the lobby and play along.
//   npm run bots -- --url http://localhost:3000 --players 12
// Bots answer round 1 and tie-break questions at random after a random delay, solve the
// decipher after a random delay, and pick a topic / grid cell when it's their turn.

import {
  type ClientToServerEvents,
  type PlayerState,
  type ServerToClientEvents,
  AVATARS,
  getKeypad,
} from '@smartest/shared';
import { io, type Socket } from 'socket.io-client';

type BotSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1]! : fallback;
}

const URL = arg('url', 'http://localhost:3000');
const COUNT = Math.max(1, Math.min(40, Number(arg('players', '6'))));
const SPEED = Math.max(0.1, Number(arg('speed', '1')));

const NAMES = ['Անի', 'Արամ', 'Նարե', 'Դավիթ', 'Մարիամ', 'Տիգրան', 'Lilit', 'Gor', 'Sona', 'Hayk', 'Elen', 'Narek', 'Mane', 'Levon', 'Ani B', 'Erik'];
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const delay = (min: number, max: number) => new Promise((r) => setTimeout(r, rand(min, max) / SPEED));

/** A wrong guess built from keypad letters, for realism. */
function wrongGuess(lang: 'hy' | 'en', length: number): string {
  const letters = getKeypad(lang).flatMap((k) => [...k.letters]);
  return Array.from({ length }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
}

class Bot {
  socket: BotSocket;
  state: PlayerState | null = null;
  private done = new Set<string>();

  constructor(
    readonly name: string,
    private readonly index: number,
  ) {
    let token: string | undefined;
    this.socket = io(URL, { auth: (cb) => cb({ role: 'player', ...(token ? { token } : {}) }), transports: ['websocket'] });
    this.socket.on('connect', async () => {
      if (token) return;
      const res = await this.socket.timeout(5000).emitWithAck('player:join', { name, avatar: AVATARS[index % AVATARS.length]! });
      if (res.ok && res.data) {
        token = res.data.token;
        console.log(`✓ ${name} joined`);
      } else if (!res.ok) {
        console.log(`✗ ${name}: ${res.error.key}`);
      }
    });
    this.socket.on('state:player', (s) => {
      this.state = s;
      void this.act();
    });
    this.socket.on('session:invalid', () => console.log(`✗ ${name}: session ended`));
  }

  /** Act once per situation (keyed so repeated snapshots don't double-act). */
  private once(key: string, fn: () => Promise<void>) {
    if (this.done.has(key)) return;
    this.done.add(key);
    void fn().catch(() => undefined);
  }

  private async act() {
    const s = this.state;
    const me = s?.me;
    if (!s || !me || me.status !== 'active') return;

    if (s.phase === 'R1_QUESTION' && s.r1?.question && !s.r1.closed && me.r1.choice === null) {
      const qid = s.r1.question.id;
      this.once(`r1:${qid}`, async () => {
        await delay(800, 9000);
        await this.socket.timeout(5000).emitWithAck('player:intent', { type: 'r1Answer', questionId: qid, choice: Math.floor(Math.random() * 4) });
      });
    }

    if (s.phase === 'TIEBREAK_QUESTION' && s.tiebreak?.question && s.tiebreak.contenders.includes(me.id) && me.tiebreak.choice === null) {
      const qid = s.tiebreak.question.id;
      this.once(`tb:${qid}`, async () => {
        await delay(700, 6000);
        await this.socket.timeout(5000).emitWithAck('player:intent', { type: 'tbAnswer', questionId: qid, choice: Math.floor(Math.random() * 4) });
      });
    }

    if (s.phase === 'DECIPHER' && s.decipher?.code && !me.decipher.solved) {
      this.once(`decipher:${s.gameId}`, async () => {
        const lang = s.decipher!.lang ?? 'hy';
        // A wrong try first, sometimes; then the bot "solves" it by asking the real code's letters:
        // bots can't read the word, so they brute-force from the keypad legend (good enough for a demo).
        await delay(3000, 25000);
        await this.socket.timeout(5000).emitWithAck('player:intent', { type: 'decipherGuess', guess: wrongGuess(lang, s.decipher!.length) });
        const word = await this.solve(s.decipher!.code!, lang);
        if (word) await this.socket.timeout(5000).emitWithAck('player:intent', { type: 'decipherGuess', guess: word });
      });
    }

    if (s.phase === 'R2_TOPIC_PICK' && me.r2.canPick && me.r2.availableTopics.length) {
      this.once(`r2pick:${s.r2?.circle}:${s.r2?.slot}`, async () => {
        await delay(1500, 4000);
        const topics = me.r2.availableTopics;
        await this.socket.timeout(5000).emitWithAck('player:intent', { type: 'pickTopic', topicId: topics[Math.floor(Math.random() * topics.length)]! });
      });
    }

    if (s.phase === 'R3_PICK' && me.r3.canPick && s.r3) {
      this.once(`r3pick:${s.r3.turn}`, async () => {
        await delay(1500, 4000);
        const open = s.r3!.cells.map((c, i) => (c.open ? i : -1)).filter((i) => i >= 0);
        if (open.length) await this.socket.timeout(5000).emitWithAck('player:intent', { type: 'pickCell', cell: open[Math.floor(Math.random() * open.length)]! });
      });
    }
  }

  /** Try every word in the decipher list that matches the code (bots get the list from the server's demo set). */
  private async solve(code: number[], lang: 'hy' | 'en'): Promise<string | null> {
    // Try the demo words first; real events use their own words and bots simply won't solve them.
    const { DEMO_WORDS } = await import('../apps/server/src/seed/demoData');
    const { encodeWord } = await import('@smartest/shared');
    for (const [hy, en] of DEMO_WORDS) {
      const w = lang === 'hy' ? hy : en;
      if (encodeWord(w, lang).join() === code.join()) return w;
    }
    return null;
  }
}

console.log(`Starting ${COUNT} bots against ${URL} …`);
const bots = Array.from({ length: COUNT }, (_, i) => new Bot(NAMES[i % NAMES.length]! + (i >= NAMES.length ? ` ${i}` : ''), i));
process.on('SIGINT', () => {
  for (const b of bots) b.socket.disconnect();
  process.exit(0);
});
