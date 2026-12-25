// The random walk. Nothing here may use the browser or Cloudflare.
//
// There are two distance scales, and they must never share a variable:
//   hop()    real bounces, in metres. Used by the opening.
//   wander() sped-up time, in Sun radii: 0 is the centre, 1 is the surface. Used by the round.

export type Vec = [x: number, y: number, z: number];

/** Gives a number from 0 up to, but not including, 1. Tests pass their own, so they can repeat exactly. */
export type Random = () => number;

/** Average distance light travels between two bounces inside the Sun, in metres. */
export const STEP = 0.0009;

/** Average years light takes to get out. About, from Mitalas and Sills, 1992. */
export const AVERAGE_YEARS = 170_000;

/** Longest stretch of time taken in one step. Shorter is more exact, but slower. */
export const MAX_STEP_YEARS = 70;

/** A random number from a normal distribution: mean 0, standard deviation 1. */
export const gauss = (random: Random = Math.random) =>
  Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(6.283185 * random());

/** How far the photon ends up after n real bounces, as x, y, z in metres. */
export function hop(n: number, random: Random = Math.random): Vec {
  if (n < 24) {
    // few enough to do one by one
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const u = 2 * random() - 1, a = 6.283185 * random(), s = Math.sqrt(1 - u * u);
      x += s * Math.cos(a);
      y += s * Math.sin(a);
      z += u;
    }
    return [x * STEP, y * STEP, z * STEP];
  }
  const s = STEP * Math.sqrt(n / 3);
  return [gauss(random) * s, gauss(random) * s, gauss(random) * s];
}

/**
 * Lets the photon wander for some years, starting at `from`, in Sun radii.
 * Every direction is equally likely. It is never steered, helped or held back.
 */
export function wander(from: Vec, years: number, random: Random) {
  const points: Vec[] = [];
  if (!(years > 0)) return { points, years: 0, out: false };
  const pieces = Math.ceil(years / MAX_STEP_YEARS), piece = years / pieces;
  const spread = Math.sqrt(piece / AVERAGE_YEARS / 3);
  let [x, y, z] = from;
  for (let i = 1; i <= pieces; i++) {
    x += gauss(random) * spread;
    y += gauss(random) * spread;
    z += gauss(random) * spread;
    const d = Math.hypot(x, y, z);
    if (d >= 1) {
      // it overshoots by a hair, so bring it back to the surface
      points.push([x / d, y / d, z / d]);
      return { points, years: i * piece, out: true };
    }
    points.push([x, y, z]);
  }
  return { points, years, out: false };
}
