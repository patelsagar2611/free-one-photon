// How unusual a photon's time is. This only describes a round. It never changes one.

/** The average in our model. Slightly over 170,000, because each step can overshoot the surface a little. */
const MODEL_AVERAGE = 171_600;

/** The share of photons still inside after this many years, from 1 down to 0. This is the exact answer for a random walk in a ball. */
export function stillInside(years: number) {
  // nothing gets out this soon, and the sum below needs far more terms for tiny times
  if (!(years > 5000)) return 1;
  let s = 0;
  for (let n = 1; n <= 80; n++) s += (n % 2 ? 2 : -2) * Math.exp((-n * n * Math.PI ** 2 * years) / (6 * MODEL_AVERAGE));
  return Math.min(1, Math.max(0, s));
}

export type Rarity = {
  kind: "fast" | "slow";
  /** "1 in this many" photons are at least this fast, or this slow. Rounded, so it doesn't look too exact. */
  oneIn: number;
};

/** Rounds down to a friendly number, so it never claims more than is true. */
const friendly = (n: number) => {
  const unit = n < 20 ? 1 : n < 100 ? 5 : 10 ** (Math.floor(Math.log10(n)) - 1) * 5;
  return Math.floor(n / unit) * unit;
};

/** Null for an ordinary photon. About 1 in 5 is unusual: the fastest tenth and the slowest tenth. */
export function rarity(years: number): Rarity | null {
  const slow = stillInside(years), fast = 1 - slow, p = Math.min(slow, fast);
  if (p > 0.1) return null;
  return { kind: slow < fast ? "slow" : "fast", oneIn: Math.min(1_000_000, friendly(1 / Math.max(p, 1e-6))) };
}
