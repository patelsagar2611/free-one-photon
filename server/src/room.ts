// The one object that remembers things. There is only ever one, so it never has to agree with another.
import { DurableObject } from "cloudflare:workers";
import { add, type Report, type Totals } from "@free-one-photon/shared/report";
import type { Env } from "./index";
import { Live } from "./live";

const MINUTE = 60_000;
/** A whole class can share one address, so this is generous. */
const REPORTS_A_MINUTE = 60;
const PASSWORDS_A_MINUTE = 10;

export type Day = { day: string; totals: Totals };

export class PhotonRoom extends DurableObject<Env> {
  private sql = this.ctx.storage.sql;
  /** Addresses are only ever kept scrambled, in memory, and for a minute. A new key each time the object wakes. */
  private key = crypto.randomUUID();
  private seen = new Map<string, number>();
  private minute = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql.exec("CREATE TABLE IF NOT EXISTS counts (day TEXT PRIMARY KEY, data TEXT NOT NULL)");
  }

  /* ---------- the shared photon ---------- */
  private live = new Live(this.ctx, this.env);
  fetch(request: Request) {
    return this.live.connect(request.headers.get("cf-connecting-ip") ?? "", request.headers.get("x-country") ?? "");
  }
  now(since: number) {
    return this.live.now(since);
  }
  webSocketMessage(ws: WebSocket, text: string | ArrayBuffer) {
    this.live.message(ws, text);
  }
  webSocketClose(ws: WebSocket) {
    this.live.leave(ws);
  }
  webSocketError(ws: WebSocket) {
    this.live.leave(ws);
  }

  /* ---------- counting ---------- */

  /** Adds a report to today and to all time. False means this address has sent too many. */
  async count(report: Report, address: string) {
    if (!(await this.allow("count", address, REPORTS_A_MINUTE))) return false;
    // one row for each, whatever it holds: the free plan counts rows, not size
    this.ctx.storage.transactionSync(() => {
      for (const day of [new Date().toISOString().slice(0, 10), "all"])
        this.sql.exec("INSERT INTO counts VALUES (?, ?) ON CONFLICT (day) DO UPDATE SET data = excluded.data", day, JSON.stringify(add(this.read(day), report)));
    });
    return true;
  }

  /** All time, and the latest 30 days that have anything, newest first. Null means too many tries. */
  async stats(address: string): Promise<{ all: Totals; days: Day[] } | null> {
    if (!(await this.allow("stats", address, PASSWORDS_A_MINUTE))) return null;
    const from = new Date(Date.now() - 29 * 24 * 60 * MINUTE).toISOString().slice(0, 10);
    const rows = this.sql.exec<{ day: string; data: string }>("SELECT day, data FROM counts WHERE day >= ? AND day != 'all' ORDER BY day DESC", from).toArray();
    return { all: this.read("all"), days: rows.map((r) => ({ day: r.day, totals: JSON.parse(r.data) })) };
  }

  private read(day: string): Totals {
    const [row] = this.sql.exec<{ data: string }>("SELECT data FROM counts WHERE day = ?", day).toArray();
    return row ? JSON.parse(row.data) : {};
  }

  private async allow(what: string, address: string, most: number) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${this.key} ${what} ${address}`));
    const now = Math.floor(Date.now() / MINUTE), who = String(new Uint32Array(bytes));
    if (now !== this.minute) {
      this.minute = now;
      this.seen.clear();
    }
    const n = (this.seen.get(who) ?? 0) + 1;
    this.seen.set(who, n);
    return n <= most;
  }
}
