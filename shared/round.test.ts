import { describe, expect, it } from "vitest";
import { MAX_TAPS_AT_ONCE, RATE_WINDOW_LIVE, TICKS_PER_SECOND } from "./limits";
import { MAX_STEP_YEARS, STEP, hop, wander, type Random, type Vec } from "./physics";
import { addTaps, fullSpeed, newRound, roundSeconds, tick } from "./round";

/** The same seed always gives the same "random" numbers. */
function seeded(seed: number): Random {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const far = (p: Vec) => Math.hypot(...p);

/** Plays one round to the end with the same number of taps every tick. */
function play(random: Random, tapsPerTick = 1, people = 1, rateWindow?: number) {
  const r = newRound(1);
  let ticks = 0;
  while (!r.out) {
    addTaps(r, tapsPerTick);
    tick(r, random, people, rateWindow);
    ticks++;
  }
  return { r, seconds: ticks / TICKS_PER_SECOND };
}

describe("2,000 rounds, one person, 5 taps a second", () => {
  const random = seeded(2026);
  const rounds = Array.from({ length: 2000 }, () => play(random));
  const years = rounds.map((x) => x.r.years).sort((a, b) => a - b);

  it("takes 160,000 to 184,000 years on average", () => {
    expect(mean(years)).toBeGreaterThan(160_000);
    expect(mean(years)).toBeLessThan(184_000);
  });

  it("lasts 56 to 66 seconds on average", () => {
    const s = mean(rounds.map((x) => x.seconds));
    expect(s).toBeGreaterThan(56);
    expect(s).toBeLessThan(66);
  });

  it("varies as much as the design says: 8 in 10 take about 68,000 to 310,000 years", () => {
    expect(years[200]).toBeGreaterThan(62_000);
    expect(years[200]).toBeLessThan(74_000);
    expect(years[1800]).toBeGreaterThan(285_000);
    expect(years[1800]).toBeLessThan(335_000);
  });

  it("always comes out exactly on the surface", () => {
    for (const { r } of rounds) {
      expect(far(r.pos)).toBeCloseTo(1, 12);
      expect(r.furthest).toBe(1);
    }
  });

  it("has no favourite side", () => {
    // Even exits average 0 on each axis, and the square of each averages 1/3. Limits are over 4 standard errors.
    for (const axis of [0, 1, 2]) {
      expect(Math.abs(mean(rounds.map(({ r }) => r.pos[axis])))).toBeLessThan(0.055);
      expect(Math.abs(mean(rounds.map(({ r }) => r.pos[axis] ** 2)) - 1 / 3)).toBeLessThan(0.03);
    }
  });
});

describe("time", () => {
  it("stands still when nobody taps", () => {
    const r = newRound(1);
    for (let i = 0; i < 100; i++) expect(tick(r, seeded(1))).toEqual([]);
    expect(r).toMatchObject({ years: 0, pos: [0, 0, 0], furthest: 0, taps: 0, out: false });
  });

  it("stops again within the window after the last tap", () => {
    const r = newRound(1), random = seeded(2);
    addTaps(r, 1);
    for (let i = 0; i < TICKS_PER_SECOND; i++) expect(tick(r, random).length).toBeGreaterThan(0);
    const years = r.years;
    expect(tick(r, random)).toEqual([]);
    expect(r.years).toBe(years);
    // one tap is worth a fifth of a second at full speed
    expect(years).toBeCloseTo(fullSpeed(1) / 5, 6);
  });

  it("runs at a fraction of full speed for slow tapping, whichever window is used", () => {
    for (const rateWindow of [1, RATE_WINDOW_LIVE]) {
      const r = newRound(1);
      // a tap every second: a fifth of full speed. No randomness, so it can't get out
      for (let i = 0; i < 100; i++) {
        if (i % 5 === 0) addTaps(r, 1);
        if (i === 50) r.years = 0;
        tick(r, () => 0, 1, rateWindow);
      }
      expect(r.years).toBeCloseTo((fullSpeed(1) / 5) * 10, 6);
    }
  });

  it("can't be pushed past full speed by tapping harder", () => {
    const run = (taps: number) => {
      const r = newRound(1);
      for (let i = 0; i < 50; i++) {
        for (let k = 0; k < taps; k++) addTaps(r, 10);
        tick(r, () => 0);
      }
      return r.years;
    };
    expect(run(1)).toBeCloseTo(fullSpeed(1) * 10, 6);
    expect(run(200)).toBe(run(1));
  });

  it("makes rounds longer for a crowd, from 60 up to 180 seconds", () => {
    expect(roundSeconds(1)).toBe(60);
    expect(roundSeconds(2)).toBeCloseTo(73.33, 1);
    expect(roundSeconds(10)).toBe(180);
    expect(roundSeconds(5000)).toBe(180);
    expect(roundSeconds(0)).toBe(60);
  });
});

describe("taps", () => {
  it("ignores zero, negative, fractional and nonsense counts", () => {
    const r = newRound(1);
    for (const bad of [0, -1, -1e9, 0.5, 2.7, NaN, Infinity, -Infinity, "5", null, undefined, {}])
      expect(addTaps(r, bad as number)).toBe(0);
    expect(tick(r, seeded(3))).toEqual([]);
    expect(r.taps).toBe(0);
  });

  it("caps huge counts", () => {
    const r = newRound(1);
    expect(addTaps(r, 1e15)).toBe(MAX_TAPS_AT_ONCE);
    tick(r, seeded(4));
    expect(r.years).toBeLessThanOrEqual(fullSpeed(1) / TICKS_PER_SECOND);
  });

  it("does nothing once the photon is out", () => {
    const { r } = play(seeded(5));
    const before = structuredClone(r);
    expect(addTaps(r, 5)).toBe(0);
    expect(tick(r, seeded(6))).toEqual([]);
    expect(r).toEqual(before);
  });
});

describe("the walk", () => {
  it("repeats exactly with the same random numbers", () => {
    expect(play(seeded(7))).toEqual(play(seeded(7)));
  });

  it("isn't pulled outward or inward, even near the edge", () => {
    const random = seeded(8), x: number[] = [];
    for (let i = 0; i < 40_000; i++) x.push(wander([0.9, 0, 0], MAX_STEP_YEARS, random).points[0][0] - 0.9);
    const spread = Math.sqrt(MAX_STEP_YEARS / 170_000 / 3);
    expect(Math.abs(mean(x))).toBeLessThan((4.5 * spread) / 200);
    expect(Math.sqrt(mean(x.map((v) => v * v))) / spread).toBeCloseTo(1, 1);
  });

  it("takes steps of at most 70 years that add up", () => {
    const w = wander([0, 0, 0], 567, seeded(9));
    expect(w.points).toHaveLength(9);
    expect(w.years).toBe(567);
  });

  it("counts years only up to the escape", () => {
    const w = wander([0.9999, 0, 0], 100_000, seeded(10));
    expect(w.out).toBe(true);
    expect(w.years).toBeCloseTo((w.points.length * 100_000) / Math.ceil(100_000 / MAX_STEP_YEARS), 6);
  });
});

describe("real bounces, for the opening", () => {
  it("moves one step for one bounce", () => {
    expect(far(hop(1, seeded(11)))).toBeCloseTo(STEP, 12);
  });

  it("grows with the square root of the bounces, one by one or all at once", () => {
    const random = seeded(12);
    for (const n of [10, 1000]) {
      const squares = Array.from({ length: 20_000 }, () => far(hop(n, random)) ** 2);
      expect(Math.sqrt(mean(squares)) / (STEP * Math.sqrt(n))).toBeCloseTo(1, 1);
    }
  });
});
