// Which badges a round has earned. Only watches: nothing here changes a round.
// The words and pictures are in web/src/badges.ts.
import type { Vec } from "./physics";
import { stillInside } from "./rarity";

export const BADGES = [
  "first", "close", "down", "knock", "million",
  "express", "old", "whisker", "comeback", "textbook", "sides", "twice", "five",
  "guess", "sharp", "prophet",
  "lightning", "ancient", "paper", "bullseye",
] as const;
export type BadgeId = (typeof BADGES)[number];

const SUN_KM = 695_700;
/** Near enough to the surface to count, how far it has to fall for the try to be over, and a long fall. */
const CLOSE = 0.9, OVER = 0.1, LONG_FALL = 0.4;
const CORE = 0.25;

/** What has happened in this round so far. */
export type Story = {
  peak: number;
  high: number;
  /** Kilometres short, for the closest near miss. */
  closest: number;
  nearMisses: number;
  longFalls: number;
  wasClose: boolean;
  /** It was close to the surface, and then fell all the way back to the core. */
  sankBack: boolean;
};
export const newStory = (): Story => ({ peak: 0, high: 0, closest: Infinity, nearMisses: 0, longFalls: 0, wasClose: false, sankBack: false });

/** Call for every point on the path, in order. */
export function follow(s: Story, p: Vec) {
  const r = Math.hypot(...p);
  if (r >= 1) return;
  if (r >= CLOSE) s.wasClose = true;
  else if (r < CORE && s.wasClose) s.sankBack = true;
  s.high = Math.max(s.high, r);
  if (s.high - r > LONG_FALL) {
    s.longFalls++;
    s.high = r;
  }
  if (r >= s.peak) s.peak = r;
  else if (r < s.peak - OVER) {
    if (s.peak >= CLOSE) {
      s.nearMisses++;
      s.closest = Math.min(s.closest, (1 - s.peak) * SUN_KM);
    }
    s.peak = r;
  }
}

/** Badges that can be earned before the photon is out. */
export function earnedSoFar(s: Story): BadgeId[] {
  const b: BadgeId[] = [];
  if (s.closest < 20_000) b.push("close");
  if (s.closest < 10_000) b.push("whisker");
  if (s.closest < 3_000) b.push("paper");
  if (s.nearMisses >= 3) b.push("knock");
  if (s.longFalls >= 2) b.push("down");
  return b;
}

/** Everything this person has done, this photon included. */
export type History = { freed: number; fastest: number; slowest: number; total: number; marks: Vec[] };

export const angle = (a: Vec, b: Vec) => {
  const dot = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
};

/** How many of the Sun's eight parts have had an exit. */
export const sides = (marks: Vec[]) => new Set(marks.map(([x, y, z]) => (x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0))).size;

const timeBadges = (years: number): BadgeId[] => {
  if (!(years > 0)) return [];
  const slow = stillInside(years), b: BadgeId[] = [];
  if (1 - slow <= 0.1) b.push("express");
  if (1 - slow <= 0.01) b.push("lightning");
  if (slow <= 0.1) b.push("old");
  if (slow <= 0.01) b.push("ancient");
  if (Math.abs(years - 170_000) <= 5_000) b.push("textbook");
  return b;
};

/** Badges that what's remembered already proves. Also credits people who played before badges existed. */
export function earnedByHistory(h: History): BadgeId[] {
  const b = [...timeBadges(h.fastest), ...timeBadges(h.slowest)];
  if (h.freed >= 1) b.push("first");
  if (h.total >= 1e6) b.push("million");
  if (h.total >= 5e6) b.push("five");
  if (sides(h.marks) === 8) b.push("sides");
  if (h.marks.some((m, i) => h.marks.some((n, j) => j < i && angle(m, n) <= 5))) b.push("twice");
  return b;
}

/** A guess with the flag. off: degrees from the exit. early: planted before the photon ever left the core. */
export type Guess = { off: number; early: boolean };

/** Everything a finished round has earned. */
export function earned(s: Story, years: number, h: History, guess: Guess | null): BadgeId[] {
  const b = [...earnedSoFar(s), ...timeBadges(years), ...earnedByHistory(h)];
  if (s.sankBack) b.push("comeback");
  if (guess) {
    if (guess.off <= 30) b.push("guess");
    if (guess.off <= 10) b.push("sharp");
    if (guess.off <= 5) b.push("bullseye");
    if (guess.off <= 30 && guess.early) b.push("prophet");
  }
  return BADGES.filter((id) => b.includes(id));
}
