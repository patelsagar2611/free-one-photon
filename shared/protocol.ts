// What the page and the server say to each other about the shared photon. JSON, over one WebSocket.
// Positions are in Sun radii. The page only ever sends counts and choices: the server makes every random move.
import type { Vec } from "./physics";

export const LIVE_VERSION = 1;
/** Longer than any real message from a page. */
export const MAX_MESSAGE = 200;

export type FromPage =
  | { type: "join" }
  /** first: this browser hasn't pushed this photon before. */
  | { type: "push"; count: number; first: boolean }
  | { type: "boost"; badges: number; first: boolean }
  /** Which of the three names on offer the next photon gets. Only from the person who freed the last one. */
  | { type: "name"; pick: number }
  /** Asks how an earlier photon got out. */
  | { type: "replay"; photon: number }
  /** For trying things out. A server that isn't on someone's own computer ignores it. */
  | { type: "test"; tank: number | null; depth: number | null };

/**
 * GET /now?since=: for a page that isn't connected. furthest and nearest are where it has been since about then,
 * as distances from the centre.
 */
export type Now = { photon: number; name: number | null; depth: number; tank: number; visits: number; furthest: number; nearest: number };

/** What is known about a photon that got out. name is its place in the list, in names.ts. */
export type Gone = { photon: number; name: number; country: string | null };

export type FromServer =
  /** Everything there is to know. Sent after joining, and it replaces whatever the page had. */
  | {
      type: "hello";
      v: number;
      photon: number;
      /** null while someone is choosing it. */
      name: number | null;
      years: number;
      pos: Vec;
      furthest: number;
      /** See packPath. */
      path: string;
      /** Where the latest ones came out, newest first. */
      marks: Vec[];
      /** The latest few of those. */
      gone: Gone[];
      pushes: number;
      people: number;
      online: number;
      /** Years in the boost now, without any bonus. */
      tank: number;
      /** Visits that have pushed this photon, ever. A browser compares it with what it was last time. */
      visits: number;
    }
  /**
   * mine: which of these points this page pushed, as [first, how many]. yours: how many of its pushes that was.
   * With a crowd there are fewer points than pushes.
   */
  | { type: "moved"; photon: number; points: Vec[]; mine: [from: number, count: number][]; yours: number; years: number; pushes: number; people: number; tank: number; visits: number }
  /** Show it over this many seconds. Pushing waits until then. */
  | { type: "boost"; photon: number; points: Vec[]; mine: boolean; years: number; seconds: number }
  /**
   * Follows the last move or boost. The next photon has already started, with this much in its boost.
   * country: where the person who freed it was, as two letters. offer: only for that person, three names for the next one.
   */
  | ({ type: "escape"; years: number; exit: Vec; pushes: number; people: number; mine: boolean; tank: number; offer: number[] | null } & Gone)
  | { type: "named"; photon: number; name: number }
  /** path is null if it's too long ago. All of it is null if there is no such photon. */
  | ({ type: "replay"; years: number; exit: Vec; pushes: number; people: number; at: number; path: string | null } & Gone)
  | { type: "replay"; photon: null }
  | { type: "online"; count: number };

/** Reads a message from the server. It's ours, so this only guards against a broken one, or a newer kind. */
export function readServer(text: unknown): FromServer | null {
  try {
    const m = JSON.parse(text as string);
    return ["hello", "moved", "boost", "escape", "named", "replay", "online"].includes(m?.type) ? m : null;
  } catch {
    return null;
  }
}

/** Reads a message from a page, or gives null for anything unknown or impossible. Never throws. */
export function readPage(text: unknown): FromPage | null {
  if (typeof text !== "string" || text.length > MAX_MESSAGE) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object") return null;
  const { type, count, badges, tank = null, depth = null, pick, photon } = o, first = o.first === true;
  const whole = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
  const upTo = (x: unknown, max: number): x is number | null => x === null || (typeof x === "number" && x >= 0 && x <= max);
  if (type === "join") return { type };
  if (type === "push" && whole(count, 1, 10)) return { type, count, first };
  if (type === "boost" && whole(badges, 0, 100)) return { type, badges, first };
  if (type === "name" && whole(pick, 0, 2)) return { type, pick };
  if (type === "replay" && whole(photon, 1, 1e9)) return { type, photon };
  if (type === "test" && upTo(tank, 24_000) && upTo(depth, 0.9999)) return { type, tank, depth };
  return null;
}

/** Short enough to send, and exact to about 70 km. */
export const round4 = (p: Vec) => p.map((v) => Math.round(v * 1e4) / 1e4) as Vec;

/* A path is thousands of points, so it travels and is saved as 2 bytes a number: about 6 bytes a point, exact to about 20 km. */
const FULL = 32_767;

export function pathBytes(path: Vec[]) {
  const view = new DataView(new ArrayBuffer(path.length * 6));
  path.forEach((p, i) => p.forEach((v, k) => view.setInt16(i * 6 + k * 2, Math.round(Math.max(-1, Math.min(1, v)) * FULL), true)));
  return view.buffer as ArrayBuffer;
}

export function pathFrom(bytes: ArrayBuffer): Vec[] {
  const view = new DataView(bytes), at = (i: number) => view.getInt16(i, true) / FULL;
  return Array.from({ length: Math.floor(bytes.byteLength / 6) }, (_, i) => [at(i * 6), at(i * 6 + 2), at(i * 6 + 4)]);
}

export function packPath(path: Vec[]) {
  let s = "";
  for (const b of new Uint8Array(pathBytes(path))) s += String.fromCharCode(b);
  return btoa(s);
}
export const unpackPath = (text: string) => pathFrom(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer as ArrayBuffer);
