// The shared photon: who is here, whose turn it is, and what is saved. The rules are in shared/together.ts.
import type { Vec } from "@free-one-photon/shared/physics";
import { LIVE_VERSION, packPath, pathBytes, pathFrom, readPage, round4, type FromServer } from "@free-one-photon/shared/protocol";
import { boost, boostYears, newShared, push, type Shared } from "@free-one-photon/shared/together";
import type { Env } from "./index";

/** Schools put a whole class behind one address, so these are generous. */
const CONNECTIONS = 60;
const PUSHES_A_DAY = 45_000;
/** One connection may push this fast, and save up this many. */
const PUSHES_A_SECOND = 10, PUSHES_SAVED = 20;
/** Messages of any kind. Far more than a page ever sends. */
const MESSAGES_A_SECOND = 5, MESSAGES_SAVED = 30, TOO_MANY = 300;
/** Moves are sent out together, at most this often. */
const SEND_EVERY = 200;
const SAVE_EVERY = 5000;
const MARKS = 200;
/** Whole paths are kept for this many photons, to replay their escape. */
const REPLAYS = 10;

/**
 * Kept with each connection, because memory is wiped when the object sleeps and connections are not.
 * who is the address, scrambled with key. Both are gone when the connection closes.
 */
type Card = { key: string; who: string; joined: boolean; pushedOn: number };
type Allowance = { pushes: number; messages: number; at: number; ignored: number };
type Row = { number: number; years: number; x: number; y: number; z: number; furthest: number; pushes: number; people: number; tank: number; pushed_at: number; path: ArrayBuffer };

export class Live {
  private photon: Shared;
  /** Browsers that have pushed this photon. */
  private people = 0;
  private marks: Vec[];
  private key: string;
  private allowances = new Map<WebSocket, Allowance>();
  /** Pushes today, for each scrambled address. */
  private today = { day: 0, pushes: new Map<string, number>() };

  /** Moves waiting to be sent, and who made them. */
  private waiting: { points: Vec[]; by: Map<WebSocket, [number, number][]> } = { points: [], by: new Map() };
  private crowd = false;
  private sentAt = 0;
  private sending = 0;
  private saving = 0;
  /** A boost is being shown until then. */
  private busyUntil = 0;

  constructor(private ctx: DurableObjectState, private env: Env) {
    const { sql } = ctx.storage;
    sql.exec(`CREATE TABLE IF NOT EXISTS photon (
      id INTEGER PRIMARY KEY CHECK (id = 1), number INTEGER NOT NULL, years REAL NOT NULL,
      x REAL NOT NULL, y REAL NOT NULL, z REAL NOT NULL, furthest REAL NOT NULL,
      pushes INTEGER NOT NULL, people INTEGER NOT NULL, tank REAL NOT NULL, pushed_at INTEGER NOT NULL, path BLOB NOT NULL)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS escapes (
      number INTEGER PRIMARY KEY, years REAL NOT NULL, x REAL NOT NULL, y REAL NOT NULL, z REAL NOT NULL,
      pushes INTEGER NOT NULL, people INTEGER NOT NULL, closest_flag REAL, ended_at INTEGER NOT NULL, path BLOB)`);

    const [row] = sql.exec<Row>("SELECT * FROM photon").toArray();
    if (row) {
      const { number, years, x, y, z, furthest, pushes, tank } = row;
      this.photon = { number, years, pos: [x, y, z], furthest, pushes, out: false, tank, pushedAt: row.pushed_at, path: pathFrom(row.path) };
      this.people = row.people;
    } else {
      this.photon = newShared(1, Date.now());
      this.save(); // the boost fills from now on, even if nobody comes for days
    }
    this.marks = sql.exec<{ x: number; y: number; z: number }>("SELECT x, y, z FROM escapes ORDER BY number DESC LIMIT ?", MARKS).toArray().map(({ x, y, z }) => round4([x, y, z]));
    // after a sleep, people may still be connected: scramble new addresses the same way as theirs
    this.key = this.card(ctx.getWebSockets()[0])?.key ?? crypto.randomUUID();
  }

  /* ---------- coming and going ---------- */
  async connect(address: string) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${this.key} ${address}`));
    const who = String(new Uint32Array(bytes));
    if (this.ctx.getWebSockets().filter((ws) => this.card(ws)?.who === who).length >= CONNECTIONS) return new Response(null, { status: 429 });
    const { 0: page, 1: ws } = new WebSocketPair();
    this.ctx.acceptWebSocket(ws); // lets the object sleep while people only watch
    this.keep(ws, { key: this.key, who, joined: false, pushedOn: 0 });
    return new Response(null, { status: 101, webSocket: page });
  }

  leave(ws: WebSocket) {
    const card = this.card(ws);
    this.allowances.delete(ws);
    this.waiting.by.delete(ws);
    if (card?.joined) {
      this.keep(ws, { ...card, joined: false });
      this.crowd = true;
      this.sendSoon();
    }
    try {
      ws.close();
    } catch {}
  }

  private card = (ws?: WebSocket) => (ws ? (ws.deserializeAttachment() as Card | null) : null);
  private keep = (ws: WebSocket, card: Card) => ws.serializeAttachment(card);
  private here = () => this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN && this.card(ws)?.joined);

  /* ---------- what people do ---------- */
  message(ws: WebSocket, text: unknown) {
    const now = Date.now(), may = this.allowance(ws, now);
    if (may.messages < 1) {
      if (++may.ignored > TOO_MANY) ws.close(1008, "Too many messages");
      return;
    }
    may.messages--;
    const m = readPage(text), card = this.card(ws);
    if (!m || !card) return;

    if (m.type === "join") {
      this.send(); // so nobody hears about a move twice
      if (!card.joined) {
        this.keep(ws, { ...card, joined: true });
        this.crowd = true;
      }
      const { number, years, pos, furthest, pushes, path } = this.photon;
      this.tell(ws, {
        type: "hello", v: LIVE_VERSION, photon: number, years, pos: round4(pos), furthest, path: packPath(path), marks: this.marks,
        pushes, people: this.people, online: this.here().length, tank: boostYears(this.photon, now),
      });
      this.sendSoon();
      return;
    }
    if (!card.joined || now < this.busyUntil) return;

    if (m.type === "push") {
      const count = Math.min(m.count, Math.floor(may.pushes), this.leftToday(card.who, now));
      const points = push(this.photon, count, now, Math.random);
      if (!points.length) return;
      may.pushes -= points.length;
      this.today.pushes.set(card.who, (this.today.pushes.get(card.who) ?? 0) + points.length);
      this.meet(ws, card, m.first);
      const mine = this.waiting.by.get(ws) ?? [];
      mine.push([this.waiting.points.length, points.length]);
      this.waiting.by.set(ws, mine);
      this.waiting.points.push(...points);
      if (this.photon.out) this.escape(ws, now);
      else {
        this.sendSoon();
        this.saveSoon();
      }
    } else if (m.type === "boost") {
      const b = boost(this.photon, m.badges, now, Math.random);
      if (!b) return;
      this.meet(ws, card, m.first);
      this.busyUntil = now + b.seconds * 1000;
      this.send();
      const points = b.points.map(round4);
      for (const one of this.here()) this.tell(one, { type: "boost", photon: this.photon.number, points, mine: one === ws, years: this.photon.years, seconds: b.seconds });
      if (this.photon.out) this.escape(ws, now);
      else this.save();
    } else if (this.env.TESTING === "yes") {
      if (m.tank !== null) this.photon.tank = m.tank;
      if (m.depth !== null) {
        this.photon.pos = [m.depth, 0, 0];
        this.photon.furthest = Math.max(this.photon.furthest, m.depth);
        this.photon.path.push(this.photon.pos);
      }
      this.photon.pushedAt = now;
      this.save();
      for (const one of this.here()) this.message(one, '{"type":"join"}');
    }
  }

  /** Counts someone's first push on this photon. */
  private meet(ws: WebSocket, card: Card, first: boolean) {
    if (card.pushedOn === this.photon.number) return;
    this.keep(ws, { ...card, pushedOn: this.photon.number });
    if (first) this.people++;
  }

  private escape(by: WebSocket, now: number) {
    const { number, years, pos: [x, y, z], pushes, path, tank } = this.photon, { people } = this, exit = round4([x, y, z]);
    // save it first. Nothing we send leaves until it's written, so nobody can see an escape that is then lost
    this.ctx.storage.transactionSync(() => {
      const { sql } = this.ctx.storage;
      sql.exec("INSERT INTO escapes VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)", number, years, x, y, z, pushes, people, now, pathBytes(path));
      sql.exec("UPDATE escapes SET path = NULL WHERE number = ?", number - REPLAYS);
    });
    this.marks = [exit, ...this.marks].slice(0, MARKS);
    this.send();
    for (const ws of this.here()) this.tell(ws, { type: "escape", photon: number, years, exit, pushes, people, mine: ws === by, tank });
    this.photon = newShared(number + 1, now, tank);
    this.people = 0;
    this.save();
  }

  /* ---------- limits ---------- */
  private allowance(ws: WebSocket, now: number) {
    let a = this.allowances.get(ws);
    if (!a) this.allowances.set(ws, (a = { pushes: PUSHES_SAVED, messages: MESSAGES_SAVED, at: now, ignored: 0 }));
    const seconds = Math.max(0, now - a.at) / 1000;
    a.pushes = Math.min(PUSHES_SAVED, a.pushes + seconds * PUSHES_A_SECOND);
    a.messages = Math.min(MESSAGES_SAVED, a.messages + seconds * MESSAGES_A_SECOND);
    a.at = now;
    return a;
  }

  private leftToday(who: string, now: number) {
    const day = Math.floor(now / 86_400_000);
    if (day !== this.today.day) this.today = { day, pushes: new Map() };
    return Math.max(0, PUSHES_A_DAY - (this.today.pushes.get(who) ?? 0));
  }

  /* ---------- telling everyone ---------- */
  private tell(ws: WebSocket, m: FromServer) {
    try {
      ws.send(JSON.stringify(m));
    } catch {} // it has just closed, and leave() will hear about it
  }

  /** At once if it has been quiet, or together with whatever else happens in the next moment. */
  private sendSoon() {
    if (this.sending) return;
    const wait = this.sentAt + SEND_EVERY - Date.now();
    if (wait <= 0) this.send();
    else this.sending = setTimeout(() => this.send(), wait) as unknown as number;
  }

  private send() {
    clearTimeout(this.sending);
    this.sending = 0;
    this.sentAt = Date.now();
    const { points, by } = this.waiting, everyone = this.here();
    if (points.length) {
      this.waiting = { points: [], by: new Map() };
      const { number, years, pushes, tank } = this.photon, short = points.map(round4);
      for (const ws of everyone) this.tell(ws, { type: "moved", photon: number, points: short, mine: by.get(ws) ?? [], years, pushes, people: this.people, tank });
    }
    if (this.crowd) {
      this.crowd = false;
      for (const ws of everyone) this.tell(ws, { type: "online", count: everyone.length });
    }
  }

  /* ---------- saving ---------- */
  private saveSoon() {
    if (!this.saving) this.saving = setTimeout(() => this.save(), SAVE_EVERY) as unknown as number;
  }

  private save() {
    clearTimeout(this.saving);
    this.saving = 0;
    const { number, years, pos: [x, y, z], furthest, pushes, tank, pushedAt, path } = this.photon;
    this.ctx.storage.sql.exec(
      `INSERT INTO photon VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET
        number = excluded.number, years = excluded.years, x = excluded.x, y = excluded.y, z = excluded.z, furthest = excluded.furthest,
        pushes = excluded.pushes, people = excluded.people, tank = excluded.tank, pushed_at = excluded.pushed_at, path = excluded.path`,
      number, years, x, y, z, furthest, pushes, this.people, tank, pushedAt, pathBytes(path),
    );
  }
}
