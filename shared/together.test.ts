import { describe, expect, it } from "vitest";
import { BOOST_FULL, PUSH_YEARS } from "./limits";
import type { Vec } from "./physics";
import { bonus, boost, boostYears, newShared, push, type Shared } from "./together";

const seeded = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const HOUR = 3_600_000, DAY = 24 * HOUR, T0 = 1_798_000_000_000;
const from = (pos: Vec, tank = 0): Shared => ({ ...newShared(1, T0, tank), pos });

describe("the boost", { timeout: 30_000 }, () => {
  it("fills by 1,000 years an hour, and is full after a day", () => {
    const s = newShared(1, T0);
    expect(boostYears(s, T0)).toBe(0);
    expect(boostYears(s, T0 + HOUR / 2)).toBeCloseTo(500);
    expect(boostYears(s, T0 + 12 * HOUR)).toBeCloseTo(12_000);
    expect(boostYears(s, T0 + DAY)).toBe(BOOST_FULL);
    expect(boostYears(s, T0 + 60 * DAY)).toBe(BOOST_FULL);
  });

  it("is not emptied by pushing, only stopped", () => {
    const s = newShared(1, T0), random = seeded(1);
    let now = T0 + 5 * HOUR;
    push(s, 1, now, random);
    for (let i = 0; i < 600; i++) push(s, 5, (now += 1000), random);
    expect(boostYears(s, now)).toBeCloseTo(5000);
    expect(boostYears(s, now + HOUR)).toBeCloseTo(6000);
  });

  it("copes with a clock that goes back", () => expect(boostYears(newShared(1, T0, 300), T0 - HOUR)).toBe(300));

  it("goes to the first person only, and takes everything", () => {
    const s = newShared(1, T0), now = T0 + 6 * HOUR;
    const first = boost(s, 0, now, seeded(2))!;
    expect(first.years).toBeCloseTo(6000);
    expect(s.years).toBeCloseTo(6000);
    expect(first.points.at(-1)).toEqual(s.pos);
    expect(boost(s, 0, now, seeded(3))).toBeNull();
    expect(boostYears(s, now + HOUR)).toBeCloseTo(1000);
  });

  it("waits until it's worth using", () => {
    expect(boost(newShared(1, T0), 0, T0 + 10 * 60_000, seeded(4))).toBeNull();
    expect(boost(newShared(1, T0), 0, T0 + 11 * 60_000, seeded(4))!.seconds).toBe(3);
  });

  it("is stronger with badges, up to half as much again", () => {
    expect([0, 1, 5, 10, 16, 1e9, -3, 2.5, NaN].map(bonus)).toEqual([1, 1.05, 1.25, 1.5, 1.5, 1.5, 1, 1, 1]);
    const full = (badges: number) => boost(newShared(1, T0), badges, T0 + DAY, seeded(5))!;
    expect(full(0).seconds).toBeCloseTo(8.5, 1);
    expect(full(10).years).toBeCloseTo(36_000);
    expect(full(10).seconds).toBeCloseTo(12.7, 1);
  });

  it("frees it about as often as we said", () => {
    const random = seeded(6);
    const odds = (r: number, n = 3000) => {
      let out = 0;
      for (let i = 0; i < n; i++) if (boost(from([0, r, 0], BOOST_FULL), 0, T0, random)!.points.some((p) => Math.hypot(...p) >= 1 - 1e-9)) out++;
      return out / n;
    };
    expect(odds(0)).toBeLessThan(0.002);
    expect(odds(0.5)).toBeCloseTo(0.04, 1);
    expect(Math.abs(odds(0.7) - 0.23)).toBeLessThan(0.035);
    expect(Math.abs(odds(0.9) - 0.7)).toBeLessThan(0.035);
  });
});

describe("pushing", () => {
  it("moves it once for each push, each from where the last one ended", () => {
    const together = newShared(1, T0), apart = newShared(1, T0), a = seeded(7), b = seeded(7);
    const points = push(together, 2, T0, a);
    expect(points).toHaveLength(2);
    expect([...push(apart, 1, T0, b), ...push(apart, 1, T0, b)]).toEqual(points);
    expect(together.years).toBeCloseTo(2 * PUSH_YEARS);
    expect(together.pushes).toBe(2);
  });

  it("ignores silly counts, and never takes more than 10 at once", () => {
    const s = newShared(1, T0), random = seeded(8);
    for (const n of [0, -1, 1.5, NaN, Infinity]) expect(push(s, n, T0, random)).toEqual([]);
    expect(s.pushes).toBe(0);
    expect(push(s, 1e9, T0, random)).toHaveLength(10);
  });

  it("has no favourite direction", () => {
    const random = seeded(9), sum = [0, 0, 0];
    const n = 20_000;
    for (let i = 0; i < n; i++) push(from([0, 0, 0]), 1, T0, random)[0].forEach((v, k) => (sum[k] += Math.sign(v)));
    for (const v of sum) expect(Math.abs(v) / n).toBeLessThan(0.03);
  });

  it("moves it about 20,000 km in a minute", () => {
    const random = seeded(10), far: number[] = [];
    for (let i = 0; i < 400; i++) {
      const s = newShared(1, T0);
      for (let k = 0; k < 60; k++) push(s, 5, T0, random);
      far.push(Math.hypot(...s.pos) * 695_700);
    }
    const middle = far.sort((x, y) => x - y)[200];
    expect(middle).toBeGreaterThan(17_500);
    expect(middle).toBeLessThan(22_500);
  });
});

describe("getting out", () => {
  it("ends exactly on the surface, and then nothing moves it", () => {
    const s = from([0, 0.9999, 0], 5000), random = seeded(11);
    let now = T0;
    while (!s.out) push(s, 10, now, random);
    expect(Math.hypot(...s.pos)).toBeCloseTo(1, 12);
    expect(s.furthest).toBe(1);
    expect(s.path.at(-1)).toEqual(s.pos);
    const before = JSON.stringify(s);
    expect(push(s, 5, (now += DAY), random)).toEqual([]);
    expect(boost(s, 10, now, random)).toBeNull();
    expect(JSON.stringify(s)).toBe(before);
    // a push freed it, so the boost carries over
    expect(boostYears(newShared(2, now, s.tank), now)).toBe(5000);
  });
});

/** Visitors arrive at random, use the boost, then hold for a minute. */
function life(visitorsADay: number, random: () => number) {
  const s = newShared(1, T0);
  let now = T0;
  while (!s.out) {
    now += (-Math.log(1 - random()) / visitorsADay) * DAY;
    boost(s, 0, now, random);
    for (let i = 0; i < 60; i++) push(s, 5, now + i * 1000, random);
  }
  return { days: (now - T0) / DAY, s };
}

// thousands of random moves, so give a slow computer time
describe("whole photons", { timeout: 30_000 }, () => {
  const some = (visitors: number, n: number, seed: number) => {
    const random = seeded(seed), all = Array.from({ length: n }, () => life(visitors, random));
    return { days: all.reduce((a, l) => a + l.days, 0) / n, years: all.reduce((a, l) => a + l.s.years, 0) / n, all };
  };

  it("last about 12 days with one visitor a day", () => {
    const { days } = some(1, 1000, 12);
    expect(days).toBeGreaterThan(11);
    expect(days).toBeLessThan(13);
  });

  it("last about a week with ten, and take about 170,000 years", () => {
    const { days, years, all } = some(10, 300, 13);
    expect(days).toBeGreaterThan(6);
    expect(days).toBeLessThan(7.7);
    expect(years).toBeGreaterThan(155_000);
    expect(years).toBeLessThan(188_000);
    // the saved path stays small, and never misses a stretch
    for (const { s } of all) {
      expect(s.path.length).toBeGreaterThan(s.years / 70 - 2);
      expect(s.path.length).toBeLessThan(s.years / 70 + 150);
    }
  });
});
