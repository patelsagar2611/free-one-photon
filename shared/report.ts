// What the page reports, and how reports become totals. The page and the server both use this file.
// Only totals are ever kept, so nothing here may say who someone is.
import { BADGES, type BadgeId } from "./badges";

/** How long since this browser's last visit. null: it's the first, or we can't tell. */
export type Back = "same" | "next" | "week" | "later" | null;
export type Report =
  | { type: "visit"; first: boolean; phone: boolean; back: Back }
  /** Once, from a browser that played before counting existed. */
  | { type: "before"; freed: number; years: number; badges: BadgeId[] }
  | { type: "opening" }
  /** The first push on a photon after the first one. */
  | { type: "start"; nth: number }
  | { type: "round"; nth: number; years: number; taps: number; badges: BadgeId[]; flagOff: number | null }
  | { type: "ride"; nth: number; how: "watched" | "skipped" | "real" }
  | { type: "share"; what: "result" | "badge" | "help" }
  /** Someone opened the shared photon: from the end of a ride, the button at the side, or a link. */
  | { type: "shared"; from: "end" | "side" | "link" };

export const VERSION = 1;
/** Longer than any real report. */
export const MAX_LENGTH = 1000;
/** Far beyond anything a real round or a keen visitor reaches. */
const MAX_YEARS = 3_000_000, MAX_TAPS = 1_000_000, MAX_PHOTONS = 100_000;

export const pack = (r: Report) => JSON.stringify({ v: VERSION, ...r });

const oneOf = <T>(list: readonly T[], x: unknown): x is T => list.includes(x as T);
const whole = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
const between = (x: unknown, min: number, max: number): x is number => typeof x === "number" && x >= min && x <= max;
const isBadges = (x: unknown): x is BadgeId[] => Array.isArray(x) && x.every((b) => oneOf(BADGES, b)) && new Set(x).size === x.length;

/** Reads a report, or gives null for anything unknown or impossible. Never throws. */
export function unpack(text: string): Report | null {
  if (text.length > MAX_LENGTH) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text);
  } catch {
    return null;
  }
  if (!o || typeof o !== "object" || o.v !== VERSION) return null;
  const { type, first, phone, back, freed, years, badges, nth, taps, flagOff, how, what, from } = o;
  switch (type) {
    case "visit":
      return typeof first === "boolean" && typeof phone === "boolean" && oneOf(["same", "next", "week", "later", null] as const, back) ? { type, first, phone, back } : null;
    case "before":
      return whole(freed, 1, MAX_PHOTONS) && between(years, 0, freed * MAX_YEARS) && isBadges(badges) ? { type, freed, years, badges } : null;
    case "opening":
      return { type };
    case "start":
      return whole(nth, 2, MAX_PHOTONS) ? { type, nth } : null;
    case "round":
      return whole(nth, 1, MAX_PHOTONS) && between(years, 1, MAX_YEARS) && whole(taps, 1, MAX_TAPS) && isBadges(badges) && (flagOff === null || between(flagOff, 0, 180))
        ? { type, nth, years, taps, badges, flagOff }
        : null;
    case "ride":
      return whole(nth, 1, MAX_PHOTONS) && oneOf(["watched", "skipped", "real"] as const, how) ? { type, nth, how } : null;
    case "share":
      return oneOf(["result", "badge", "help"] as const, what) ? { type, what } : null;
    case "shared":
      return oneOf(["end", "side", "link"] as const, from) ? { type, from } : null;
    default:
      return null;
  }
}

/** Which photon it was for the visitor, in groups. */
export const GROUPS = ["1", "2", "3-5", "6-10", "11+"] as const;
export const group = (nth: number) => (nth <= 2 ? String(nth) : nth <= 5 ? "3-5" : nth <= 10 ? "6-10" : "11+") as (typeof GROUPS)[number];

/** Names and numbers. A new count is just a new name. */
export type Totals = Record<string, number>;

/** Adds one report to some totals. */
export function add(t: Totals, r: Report) {
  const plus = (name: string, n = 1) => (t[name] = (t[name] ?? 0) + n);
  switch (r.type) {
    case "visit":
      plus("visit");
      plus(r.phone ? "visit.phone" : "visit.computer");
      if (r.first) plus("visit.first");
      if (r.back) plus(`back.${r.back}`);
      break;
    case "before":
      plus("before");
      plus(`before.freed.${group(r.freed)}`);
      plus("before.photons", r.freed);
      plus("before.years", Math.round(r.years));
      for (const b of r.badges) plus(`before.badge.${b}`);
      break;
    case "opening":
      plus("opening");
      break;
    case "start":
      plus(`start.${group(r.nth)}`);
      break;
    case "round":
      plus("round");
      plus(`round.${group(r.nth)}`);
      plus("years", Math.round(r.years));
      plus("taps", r.taps);
      for (const b of r.badges) plus(`badge.${b}`);
      if (r.flagOff !== null) plus(`flag.${r.flagOff <= 10 ? "10" : r.flagOff <= 30 ? "30" : r.flagOff <= 90 ? "90" : "far"}`);
      break;
    case "ride":
      plus(`ride.${r.how}.${group(r.nth)}`);
      break;
    case "share":
      plus(`share.${r.what}`);
      break;
    case "shared":
      plus("shared");
      plus(`shared.${r.from}`);
  }
  return t;
}

/** Adds several sets of totals together. */
export function sum(all: Totals[]) {
  const t: Totals = {};
  for (const one of all) for (const [name, n] of Object.entries(one)) t[name] = (t[name] ?? 0) + n;
  return t;
}
