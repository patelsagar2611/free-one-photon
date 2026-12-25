// The game rules: taps run time, and time lets the photon wander until it gets out.
// The solo version and the server both run this file, so neither may have rules of its own.
import {
  CROWD_PEOPLE,
  FULL_SPEED_TAPS,
  MAX_TAPS_AT_ONCE,
  RATE_WINDOW_SOLO,
  ROUND_SECONDS_CROWD,
  ROUND_SECONDS_SOLO,
  TICKS_PER_SECOND,
} from "./limits";
import { AVERAGE_YEARS, wander, type Random, type Vec } from "./physics";

export type Round = {
  /** Which photon this is. */
  photon: number;
  /** Years passed inside the Sun. */
  years: number;
  /** Where it is, in Sun radii. Once it's out, this is the exit point. */
  pos: Vec;
  /** The furthest from the centre it has been, 0 to 1. */
  furthest: number;
  /** Taps accepted this round. */
  taps: number;
  out: boolean;
  /** Taps in each recent tick, oldest first. The last one is still filling up. */
  recent: number[];
};

export const newRound = (photon: number): Round => ({
  photon,
  years: 0,
  pos: [0, 0, 0],
  furthest: 0,
  taps: 0,
  out: false,
  recent: [0],
});

/** Adds taps and returns how many were accepted. Anything that isn't a whole number above 0 is ignored. */
export function addTaps(r: Round, count: number) {
  if (r.out || !Number.isInteger(count) || count < 1) return 0;
  const n = Math.min(count, MAX_TAPS_AT_ONCE);
  r.taps += n;
  r.recent[r.recent.length - 1] += n;
  return n;
}

/** How long an average round lasts at full speed. More people means a longer round. */
export function roundSeconds(people: number) {
  const extra = Math.min(Math.max(people, 1), CROWD_PEOPLE) - 1;
  return ROUND_SECONDS_SOLO + (extra * (ROUND_SECONDS_CROWD - ROUND_SECONDS_SOLO)) / (CROWD_PEOPLE - 1);
}

/** Years a second when time runs at full speed. */
export const fullSpeed = (people: number) => AVERAGE_YEARS / roundSeconds(people);

/**
 * Runs the rules once. Call it TICKS_PER_SECOND times a second.
 * people: how many have tapped in the last ACTIVE_SECONDS.
 * Returns the new points on the photon's path. None means time stood still.
 */
export function tick(r: Round, random: Random, people = 1, rateWindow = RATE_WINDOW_SOLO): Vec[] {
  if (r.out) return [];

  const ticks = Math.max(1, Math.round(rateWindow * TICKS_PER_SECOND));
  while (r.recent.length > ticks) r.recent.shift();
  const rate = r.recent.reduce((a, b) => a + b, 0) / (ticks / TICKS_PER_SECOND);
  r.recent.push(0);

  const years = (fullSpeed(people) * Math.min(1, rate / FULL_SPEED_TAPS)) / TICKS_PER_SECOND;
  const moved = wander(r.pos, years, random);
  r.years += moved.years;
  r.out = moved.out;
  for (const p of moved.points) r.furthest = Math.max(r.furthest, Math.hypot(...p));
  if (moved.points.length) r.pos = moved.points[moved.points.length - 1];
  if (r.out) r.furthest = 1;
  return moved.points;
}
