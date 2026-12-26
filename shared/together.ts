// The rules of the shared photon: one photon that everyone pushes, over days.
// A push or a boost only makes time pass. Neither one ever aims the photon.
// Times are in milliseconds, as from Date.now(), and always passed in, so tests can jump ahead.
import {
  BADGE_BONUS,
  BONUS_BADGES,
  BOOST_AN_HOUR,
  BOOST_FULL,
  BOOST_LEAST,
  BOOST_SECONDS_LEAST,
  MAX_TAPS_AT_ONCE,
  PUSH_YEARS,
  QUIET_SECONDS,
} from "./limits";
import { MAX_STEP_YEARS, wander, type Random, type Vec } from "./physics";
import { fullSpeed } from "./round";

export type Shared = {
  /** Which photon this is. */
  number: number;
  years: number;
  /** Where it is, in Sun radii. Once it's out, this is the exit point. */
  pos: Vec;
  /** The furthest from the centre it has been, 0 to 1. */
  furthest: number;
  pushes: number;
  out: boolean;
  /** Years in the boost at the last push, and when that was. What has filled since is worked out, so nothing has to run. */
  tank: number;
  pushedAt: number;
  /** Where it has been, one point for about every 70 years. The same detail as solo. */
  path: Vec[];
};

/** A new photon at the centre. What was left in the boost carries over. */
export const newShared = (number: number, now: number, tank = 0): Shared => ({
  number,
  years: 0,
  pos: [0, 0, 0],
  furthest: 0,
  pushes: 0,
  out: false,
  tank,
  pushedAt: now,
  path: [[0, 0, 0]],
});

/** Years in the boost right now, before any bonus. */
export function boostYears({ tank, pushedAt }: Pick<Shared, "tank" | "pushedAt">, now: number) {
  const quiet = (now - pushedAt) / 1000;
  return quiet < QUIET_SECONDS ? tank : Math.min(BOOST_FULL, tank + (quiet / 3600) * BOOST_AN_HOUR);
}

/** How much stronger badges make a boost: 1 without any, 1.5 at most. */
export const bonus = (badges: number) => 1 + BADGE_BONUS * (Number.isInteger(badges) ? Math.min(Math.max(badges, 0), BONUS_BADGES) : 0);

function move(s: Shared, years: number, random: Random) {
  const before = s.years, moved = wander(s.pos, years, random);
  s.years += moved.years;
  s.out = moved.out;
  for (const p of moved.points) s.furthest = Math.max(s.furthest, Math.hypot(...p));
  s.pos = moved.points[moved.points.length - 1];
  // a boost already comes in pieces of about 70 years. Pushes are far smaller, so keep only some
  if (moved.points.length > 1) s.path.push(...moved.points);
  else if (s.out || Math.floor(s.years / MAX_STEP_YEARS) > Math.floor(before / MAX_STEP_YEARS)) s.path.push(s.pos);
  if (s.out) s.furthest = 1;
  return moved;
}

/**
 * Adds pushes, one after the other. Each is its own random move, starting where the last one ended.
 * Returns the new points, one for each push that was accepted.
 */
export function push(s: Shared, count: number, now: number, random: Random): Vec[] {
  if (s.out || !Number.isInteger(count) || count < 1) return [];
  s.tank = boostYears(s, now);
  s.pushedAt = now;
  const points: Vec[] = [];
  for (let i = Math.min(count, MAX_TAPS_AT_ONCE); i > 0 && !s.out; i--) {
    move(s, PUSH_YEARS, random);
    s.pushes++;
    points.push(s.pos);
  }
  return points;
}

/** Uses the whole boost. Null means there isn't enough in it, perhaps because someone was quicker. */
export function boost(s: Shared, badges: number, now: number, random: Random) {
  const tank = boostYears(s, now);
  if (s.out || tank < BOOST_LEAST) return null;
  s.tank = 0;
  s.pushedAt = now;
  const { points, years } = move(s, tank * bonus(badges), random);
  // it runs as fast as a solo photon does
  return { points, years, seconds: Math.max(BOOST_SECONDS_LEAST, years / fullSpeed(1)) };
}
