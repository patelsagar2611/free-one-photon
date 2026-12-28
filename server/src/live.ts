// The shared photon: who is here, whose turn it is, and what is saved. The rules are in shared/together.ts.
import { offer, usual } from "@free-one-photon/shared/names";
import type { Vec } from "@free-one-photon/shared/physics";
import { LIVE_VERSION, packPath, pathBytes, pathFrom, readPage, round4, type FromServer, type Gone, type Now } from "@free-one-photon/shared/protocol";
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
/** From this many people on, half a second is often enough. */
const MANY = 400, SEND_SLOWER = 500;
/** With more points than this at once, only the end of each person's pushes is sent. Nobody can see the difference in a crowd. */
const CROWDED = 60;
/** More than this at once, and new people are told that the shared photon is resting. */
const ROOM = 800;
const SAVE_EVERY = 5000;
const MARKS = 200;
/** Whole paths are kept for this many photons, to replay their escape. */
const REPLAYS = 10;
/** The names of this many earlier ones are shown on the Sun. */
const NAMED = 3;
/** What happened is kept in slots of this long, until the photon gets out, to tell people when they come back. */
const SLOT = 600_000;
/** Time to choose the next name, once the escape is on screen. */
const CHOOSING = 30_000;

/**
 * Kept with each connection, because memory is wiped when the object sleeps and connections are not.
 * who is the address, scrambled with key. country is two letters. All of it is gone when the connection closes.
 */
type Card = { key: string; /** This visit has been counted for the news. */ visited: boolean; who: string; country: string | null; joined: boolean; pushedOn: number };
type Allowance = { pushes: number; messages: number; at: number; ignored: number };
type Row = { number: number; years: number; x: number; y: number; z: number; furthest: number; pushes: number; people: number; tank: number; pushed_at: number; path: ArrayBuffer };

export class Live {
  private photon: Shared;
  /** Browsers that have pushed this photon. */
  private people = 0;
  /** Visits that have pushed it. Someone who comes back later counts again. */
  private visits = 0;
  private marks: Vec[];
  private key: string;
  private allowances = new Map<WebSocket, Allowance>();
  /** Pushes today, for each scrambled address. */
  private today = { day: 0, pushes: new Map<string, number>() };

  /** Moves waiting to be sent, and who made them. */
  private waiting: { points: Vec[]; by: WebSocket }[] = [];
  /** Reading a card from its connection is slow, so keep them here while awake. */
  private cards = new Map<WebSocket, Card>();
  /** Everyone who has joined. Looking through all connections for each new one would be slow in a crowd. */
  private joined: Set<WebSocket>;
  private crowd = false;
  private sentAt = 0;
  private sending = 0;
  private saving = 0;
  /** A boost is being shown until then. */
  private busyUntil = 0;
  /** What has happened since the last save, for the news. */
  private fresh = { visitors: 0, furthest: 0, nearest: 1 };
  /** Someone is choosing the name of the photon that has just started. */
  private choosing: { by: WebSocket; offer: number[]; timer: number } | null = null;

  constructor(private ctx: DurableObjectState, private env: Env) {
    const { sql } = ctx.storage;
    sql.exec(`CREATE TABLE IF NOT EXISTS photon (
      id INTEGER PRIMARY KEY CHECK (id = 1), number INTEGER NOT NULL, years REAL NOT NULL,
      x REAL NOT NULL, y REAL NOT NULL, z REAL NOT NULL, furthest REAL NOT NULL,
      pushes INTEGER NOT NULL, people INTEGER NOT NULL, tank REAL NOT NULL, pushed_at INTEGER NOT NULL, path BLOB NOT NULL)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS escapes (
      number INTEGER PRIMARY KEY, years REAL NOT NULL, x REAL NOT NULL, y REAL NOT NULL, z REAL NOT NULL,
      pushes INTEGER NOT NULL, people INTEGER NOT NULL, closest_flag REAL, ended_at INTEGER NOT NULL, path BLOB)`);

    // separate, because a photon has a name before it has got out
    sql.exec("CREATE TABLE IF NOT EXISTS about (number INTEGER PRIMARY KEY, name INTEGER NOT NULL, country TEXT)");

    sql.exec("CREATE TABLE IF NOT EXISTS news (photon INTEGER NOT NULL, slot INTEGER NOT NULL, visitors INTEGER NOT NULL, furthest REAL NOT NULL, nearest REAL NOT NULL, PRIMARY KEY (photon, slot)) WITHOUT ROWID");

    const [row] = sql.exec<Row>("SELECT * FROM photon").toArray();
    if (row) {
      const { number, years, x, y, z, furthest, pushes, tank } = row;
      this.photon = { number, years, pos: [x, y, z], furthest, pushes, out: false, tank, pushedAt: row.pushed_at, path: pathFrom(row.path) };
      this.people = row.people;
    } else {
      this.photon = newShared(1, Date.now());
      this.save(); // the boost fills from now on, even if nobody comes for days
    }
    this.visits = sql.exec<{ n: number | null }>("SELECT SUM(visitors) AS n FROM news WHERE photon = ?", this.photon.number).one().n ?? 0;
    this.marks = sql.exec<{ x: number; y: number; z: number }>("SELECT x, y, z FROM escapes ORDER BY number DESC LIMIT ?", MARKS).toArray().map(({ x, y, z }) => round4([x, y, z]));
    this.joined = new Set(ctx.getWebSockets().filter((ws) => this.card(ws)?.joined));
    // after a sleep, people may still be connected: scramble new addresses the same way as theirs
    this.key = this.card(ctx.getWebSockets()[0])?.key ?? crypto.randomUUID();
  }

  /* ---------- coming and going ---------- */
  async connect(address: string, country: string) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${this.key} ${address}`));
    const who = String(new Uint32Array(bytes));
    const all = this.ctx.getWebSockets();
    if (all.length >= ROOM) return new Response(null, { status: 503 });
    if (all.filter((ws) => this.card(ws)?.who === who).length >= CONNECTIONS) return new Response(null, { status: 429 });
    const { 0: page, 1: ws } = new WebSocketPair();
    this.ctx.acceptWebSocket(ws); // lets the object sleep while people only watch
    this.keep(ws, { key: this.key, visited: false, who, country: /^[A-Z]{2}$/.test(country) && country !== "XX" ? country : null, joined: false, pushedOn: 0 });
    return new Response(null, { status: 101, webSocket: page });
  }

  leave(ws: WebSocket) {
    const card = this.card(ws);
    this.allowances.delete(ws);
    if (this.choosing?.by === ws) this.settle();
    if (this.joined.delete(ws)) {
      if (card) this.keep(ws, { ...card, joined: false });
      this.crowd = true;
      this.sendSoon();
    }
    this.cards.delete(ws);
    try {
      ws.close();
    } catch {}
  }

  private card(ws?: WebSocket) {
    if (!ws) return null;
    let card = this.cards.get(ws) ?? null;
    if (!card && (card = ws.deserializeAttachment() as Card | null)) this.cards.set(ws, card);
    return card;
  }
  private keep(ws: WebSocket, card: Card) {
    this.cards.set(ws, card);
    ws.serializeAttachment(card);
  }
  private here = () => [...this.joined];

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
      this.sendMoves(); // so nobody hears about a move twice
      if (!card.joined) {
        this.keep(ws, { ...card, joined: true });
        this.joined.add(ws);
        this.crowd = true;
      }
      const { number, years, pos, furthest, pushes, path } = this.photon;
      this.tell(ws, {
        type: "hello", v: LIVE_VERSION, photon: number, name: this.choosing ? null : this.name(number), years, pos: round4(pos), furthest, path: packPath(path), marks: this.marks, gone: this.gone(),
        pushes, people: this.people, online: this.joined.size, tank: boostYears(this.photon, now), visits: this.visits,
      });
      this.sendSoon();
      return;
    }
    if (m.type === "replay") {
      type Escape = { years: number; x: number; y: number; z: number; pushes: number; people: number; ended_at: number; path: ArrayBuffer | null };
      const [e] = this.ctx.storage.sql.exec<Escape>("SELECT * FROM escapes WHERE number = ?", m.photon).toArray();
      if (!e) return this.tell(ws, { type: "replay", photon: null });
      const { years, pushes, people, path } = e;
      return this.tell(ws, { type: "replay", ...this.about(m.photon), years, exit: round4([e.x, e.y, e.z]), pushes, people, at: e.ended_at, path: path && packPath(pathFrom(path)) });
    }
    if (m.type === "name") {
      if (this.choosing?.by === ws) this.settle(m.pick);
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
      this.waiting.push({ points, by: ws });
      this.saw(points);
      if (this.photon.out) this.escape(ws, now);
      else {
        this.sendSoon();
        this.saveSoon();
      }
    } else if (m.type === "boost") {
      const b = boost(this.photon, m.badges, now, Math.random);
      if (!b) return;
      this.meet(ws, card, m.first);
      this.saw(b.points);
      this.busyUntil = now + b.seconds * 1000;
      this.send();
      const text = (mine: boolean) => JSON.stringify({ type: "boost", photon: this.photon.number, points: b.points.map(round4), mine, years: this.photon.years, seconds: b.seconds } satisfies FromServer);
      const theirs = text(false);
      for (const one of this.here()) this.post(one, one === ws ? text(true) : theirs);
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
      this.saw([this.photon.pos]);
      for (const one of this.here()) this.message(one, '{"type":"join"}');
    }
  }

  /* ---------- news ---------- */
  private saw(points: Vec[]) {
    for (const p of points) {
      const r = Math.min(1, Math.hypot(...p));
      this.fresh.furthest = Math.max(this.fresh.furthest, r);
      this.fresh.nearest = Math.min(this.fresh.nearest, r);
    }
  }

  /** since is a time, or 0. */
  now(since: number): Now {
    const { number, pos, furthest } = this.photon;
    const [n] = this.ctx.storage.sql
      .exec<{ furthest: number | null; nearest: number | null }>("SELECT MAX(furthest) AS furthest, MIN(nearest) AS nearest FROM news WHERE photon = ? AND slot >= ?", number, Math.floor(since / SLOT))
      .toArray();
    return {
      photon: number,
      name: this.choosing ? null : this.name(number),
      depth: Math.hypot(...pos),
      tank: boostYears(this.photon, Date.now()),
      visits: this.visits,
      // what isn't saved yet counts too
      furthest: Math.min(furthest, Math.max(n.furthest ?? 0, this.fresh.furthest)),
      nearest: Math.min(n.nearest ?? 1, this.fresh.nearest),
    };
  }

  /** Counts someone's first push on this photon. */
  private meet(ws: WebSocket, card: Card, first: boolean) {
    if (card.pushedOn === this.photon.number) return;
    if (!card.visited) {
      this.fresh.visitors++;
      this.visits++;
    }
    this.keep(ws, { ...card, visited: true, pushedOn: this.photon.number });
    if (first) this.people++;
  }

  /* ---------- names ---------- */
  private about(number: number): Gone {
    const [row] = this.ctx.storage.sql.exec<{ name: number; country: string | null }>("SELECT name, country FROM about WHERE number = ?", number).toArray();
    return { photon: number, name: row?.name ?? usual(number), country: row?.country ?? null };
  }
  private name = (number: number) => this.about(number).name;
  private gone = () => Array.from({ length: Math.min(NAMED, this.photon.number - 1) }, (_, i) => this.about(this.photon.number - 1 - i));

  private write({ photon, name, country }: Gone) {
    this.ctx.storage.sql.exec("INSERT INTO about VALUES (?, ?, ?) ON CONFLICT (number) DO UPDATE SET name = excluded.name, country = excluded.country", photon, name, country);
  }

  /** The name is chosen, or time is up. The first one was saved already, so a restart in between does no harm. */
  private settle(pick = 0) {
    if (!this.choosing) return;
    const { number } = this.photon, name = this.choosing.offer[pick];
    clearTimeout(this.choosing.timer);
    this.choosing = null;
    if (pick) this.write({ photon: number, name, country: null });
    for (const ws of this.here()) this.tell(ws, { type: "named", photon: number, name });
  }

  private escape(by: WebSocket, now: number) {
    this.settle(); // it can only still be open if this photon was very quick
    const { number, years, pos: [x, y, z], pushes, path, tank } = this.photon, { people } = this, exit = round4([x, y, z]);
    const it = { ...this.about(number), country: this.card(by)?.country ?? null };
    let names: number[] = [];
    // save it first. Nothing we send leaves until it's written, so nobody can see an escape that is then lost
    this.ctx.storage.transactionSync(() => {
      const { sql } = this.ctx.storage;
      sql.exec("INSERT INTO escapes VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)", number, years, x, y, z, pushes, people, now, pathBytes(path));
      sql.exec("UPDATE escapes SET path = NULL WHERE number = ?", number - REPLAYS);
      sql.exec("DELETE FROM news WHERE photon <= ?", number);
      this.write(it);
      const last = new Map(sql.exec<{ name: number; last: number }>("SELECT name, MAX(number) AS last FROM about GROUP BY name").toArray().map((r) => [r.name, r.last]));
      names = offer(last);
      this.write({ photon: number + 1, name: names[0], country: null });
    });
    this.marks = [exit, ...this.marks].slice(0, MARKS);
    this.send();
    for (const ws of this.here()) this.tell(ws, { type: "escape", ...it, years, exit, pushes, people, mine: ws === by, tank, offer: ws === by ? names : null });
    this.photon = newShared(number + 1, now, tank);
    this.fresh = { visitors: 0, furthest: 0, nearest: 1 }; // nobody needs news of a photon that is gone
    this.people = 0;
    this.visits = 0;
    this.save();
    const wait = Math.max(0, this.busyUntil - now) + CHOOSING;
    this.choosing = { by, offer: names, timer: setTimeout(() => this.settle(), wait) as unknown as number };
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
  private tell = (ws: WebSocket, m: FromServer) => this.post(ws, JSON.stringify(m));
  private post(ws: WebSocket, text: string) {
    try {
      ws.send(text);
    } catch {} // it has just closed, and leave() will hear about it
  }

  /** At once if it has been quiet, or together with whatever else happens in the next moment. */
  private sendSoon() {
    if (this.sending) return;
    const wait = this.sentAt + (this.joined.size < MANY ? SEND_EVERY : SEND_SLOWER) - Date.now();
    if (wait <= 0) this.send();
    else this.sending = setTimeout(() => this.send(), wait) as unknown as number;
  }

  private send() {
    clearTimeout(this.sending);
    this.sending = 0;
    this.sentAt = Date.now();
    this.sendMoves();
    if (!this.crowd) return;
    // apart from the moves: when hundreds join at once, telling everyone about each of them is too much
    this.crowd = false;
    const text = JSON.stringify({ type: "online", count: this.joined.size } satisfies FromServer);
    for (const ws of this.here()) this.post(ws, text);
  }

  private sendMoves() {
    const { waiting } = this, everyone = this.here();
    if (waiting.length) {
      this.waiting = [];
      const crowded = waiting.reduce((n, w) => n + w.points.length, 0) > CROWDED;
      const points: Vec[] = [], by = new Map<WebSocket, { mine: [number, number][]; yours: number }>();
      for (const w of waiting) {
        const some = crowded ? w.points.slice(-1) : w.points, their = by.get(w.by) ?? { mine: [], yours: 0 };
        their.mine.push([points.length, some.length]);
        their.yours += w.points.length;
        by.set(w.by, their);
        points.push(...some.map(round4));
      }
      const { number, years, pushes, tank } = this.photon, nobody = { mine: [], yours: 0 };
      const m: Omit<FromServer & { type: "moved" }, "mine" | "yours"> = { type: "moved", photon: number, points, years, pushes, people: this.people, tank, visits: this.visits };
      // almost all of it is the same for everyone, so write that only once
      const same = JSON.stringify(m).slice(0, -1);
      for (const ws of everyone) this.post(ws, `${same},${JSON.stringify(by.get(ws) ?? nobody).slice(1)}`);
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
    const n = this.fresh;
    if (!n.furthest) return;
    const slot = Math.floor(Date.now() / SLOT);
    this.ctx.storage.sql.exec(
      `INSERT INTO news VALUES (?, ?, ?, ?, ?) ON CONFLICT (photon, slot) DO UPDATE SET visitors = visitors + excluded.visitors,
        furthest = MAX(furthest, excluded.furthest), nearest = MIN(nearest, excluded.nearest)`,
      number, slot, n.visitors, n.furthest, n.nearest,
    );
    this.fresh = { visitors: 0, furthest: 0, nearest: 1 };
  }
}
