// Watches the photon as it is drawn and notices near misses. It only watches: it never changes the path.
import type { Point } from "./state";

/** A near miss: where the photon turned back, and how far it still had to go, in Sun radii. */
export type Miss = { at: Point; gap: number };

/** It has to get this far out to count, and then fall back this much. */
const CLOSE = 0.9, FELL = 0.1;
/**
 * A near miss is remembered for this many seconds. Until then only a closer one replaces it, so a
 * great miss isn't wiped out by an ordinary one. After that, anything counts again.
 */
export const REMEMBER = 18;

export const near = {
  /** Distance from the centre, 0 to 1. */
  r: 0,
  misses: [] as Miss[],
  /** Seconds since the miss that is remembered. */
  age: Infinity,
  /** The latest long fall: how far, and seconds since. */
  lost: 0,
  fallAge: Infinity,
};
let peak = 0;
/** Highest point since the last long fall. */
let high = 0;
const LONG_FALL = 0.4;
let peakAt: Point = [0, 0, 0];

export function resetNear() {
  near.r = peak = high = 0;
  near.fallAge = Infinity;
  near.misses.length = 0;
  near.age = Infinity;
}

export function follow(p: Point) {
  const r = (near.r = Math.hypot(...p));
  high = Math.max(high, r);
  if (high - r > LONG_FALL) {
    near.lost = high - r;
    near.fallAge = 0;
    high = r;
  }
  if (r >= peak) {
    peak = r;
    peakAt = p;
  } else if (r < peak - FELL) {
    const last = near.misses[near.misses.length - 1];
    if (peak >= CLOSE && (!last || near.age > REMEMBER || 1 - peak < last.gap)) {
      near.misses.push({ at: peakAt, gap: 1 - peak });
      near.age = 0;
    }
    peak = r;
    peakAt = p;
  }
}
