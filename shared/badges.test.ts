import { describe, expect, it } from "vitest";
import { BADGES, earned, earnedByHistory, earnedSoFar, follow, newStory, sides, type History } from "./badges";
import { wander, type Vec } from "./physics";

const walk = (...depths: number[]) => {
  const s = newStory();
  for (const d of depths) follow(s, [0, d, 0]);
  return s;
};
const none: History = { freed: 1, fastest: 0, slowest: 0, total: 0, marks: [] };
const seeded = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

describe("badges during a round", () => {
  it("gives nothing for an ordinary path", () => expect(earnedSoFar(walk(0.2, 0.5, 0.8, 0.6))).toEqual([]));

  it("tells near misses apart by distance", () => {
    expect(earnedSoFar(walk(0.95, 0.8))).toEqual([]); // 35,000 km
    expect(earnedSoFar(walk(0.975, 0.8))).toEqual(["close"]); // 17,000 km
    expect(earnedSoFar(walk(0.99, 0.8))).toEqual(["close", "whisker"]); // 7,000 km
    expect(earnedSoFar(walk(0.997, 0.8))).toEqual(["close", "whisker", "paper"]); // 2,000 km
  });

  it("waits until it has really fallen back", () => {
    expect(earnedSoFar(walk(0.997))).toEqual([]);
    expect(earnedSoFar(walk(0.997, 0.95))).toEqual([]);
  });

  it("counts separate near misses and long falls", () => {
    expect(earnedSoFar(walk(0.92, 0.7, 0.93, 0.7))).toEqual([]);
    expect(earnedSoFar(walk(0.92, 0.7, 0.93, 0.7, 0.91, 0.7))).toEqual(["knock"]);
    expect(earnedSoFar(walk(0.8, 0.35, 0.8, 0.35))).toEqual(["down"]);
  });
});

describe("badges at the end", () => {
  it("gives the first one to everyone", () => expect(earned(newStory(), 120_000, none, null)).toEqual(["first"]));

  it("knows fast, slow and average", () => {
    const by = (y: number) => earned(newStory(), y, none, null).slice(1);
    expect(by(60_000)).toEqual(["express"]);
    expect(by(35_000)).toEqual(["express", "lightning"]);
    expect(by(350_000)).toEqual(["old"]);
    expect(by(700_000)).toEqual(["old", "ancient"]);
    expect(by(174_000)).toEqual(["textbook"]);
  });

  it("wants a comeback to reach the core and then get out", () => {
    expect(earned(walk(0.92, 0.5, 0.8), 1e5, none, null)).not.toContain("comeback");
    expect(earned(walk(0.92, 0.5, 0.2, 0.8), 1e5, none, null)).toContain("comeback");
  });

  it("judges the flag", () => {
    const by = (off: number, early = false) => earned(newStory(), 1e5, none, { off, early }).slice(1);
    expect(by(45)).toEqual([]);
    expect(by(25)).toEqual(["guess"]);
    expect(by(25, true)).toEqual(["guess", "prophet"]);
    expect(by(8)).toEqual(["guess", "sharp"]);
    expect(by(4)).toEqual(["guess", "sharp", "bullseye"]);
  });

  it("adds up a lifetime", () => {
    expect(earnedByHistory({ ...none, total: 1_200_000 })).toContain("million");
    expect(earnedByHistory({ ...none, total: 5_100_000 })).toContain("five");
    const all: Vec[] = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) all.push([x, y, z]);
    expect(sides(all.slice(1))).toBe(7);
    expect(earnedByHistory({ ...none, marks: all.slice(1) })).not.toContain("sides");
    expect(earnedByHistory({ ...none, marks: all })).toContain("sides");
    expect(earnedByHistory({ ...none, marks: [[1, 0, 0], [0.999, 0.03, 0]] })).toContain("twice");
    expect(earnedByHistory({ ...none, marks: [[1, 0, 0], [0.9, 0.4, 0]] })).not.toContain("twice");
  });

  it("credits someone who played before badges existed", () => {
    expect(earnedByHistory({ freed: 9, fastest: 40_000, slowest: 710_000, total: 750_000, marks: [] })).toEqual(expect.arrayContaining(["first", "express", "lightning", "old", "ancient"]));
  });

  it("gives nothing before the first photon", () => expect(earnedByHistory({ freed: 0, fastest: 0, slowest: 0, total: 0, marks: [] })).toEqual([]));
});

it("can all be collected, most of them in about 50 rounds", () => {
  const random = seeded(31), have = new Map<string, number>();
  const h: History = { freed: 0, fastest: Infinity, slowest: 0, total: 0, marks: [] };
  for (let n = 1; n <= 2500 && have.size < BADGES.length; n++) {
    const s = newStory();
    let pos: Vec = [0, 0, 0], years = 0, flag: Vec | null = null;
    // half the time plant early, half the time as late as allowed
    if (n % 2) flag = [random() - 0.5, random() - 0.5, random() - 0.5];
    for (;;) {
      const w = wander(pos, 567, random);
      years += w.years;
      for (const p of w.points) {
        follow(s, p);
        if (!flag && Math.hypot(...p) >= 0.7) flag = p;
      }
      pos = w.points[w.points.length - 1];
      if (w.out) break;
    }
    h.freed++;
    h.fastest = Math.min(h.fastest, years);
    h.slowest = Math.max(h.slowest, years);
    h.total += years;
    h.marks = [...h.marks, pos].slice(-200);
    const f = flag ?? pos, dot = (f[0] * pos[0] + f[1] * pos[1] + f[2] * pos[2]) / Math.hypot(...f);
    for (const id of earned(s, years, h, { off: (Math.acos(Math.min(1, dot)) * 180) / Math.PI, early: n % 2 === 1 })) if (!have.has(id)) have.set(id, n);
  }
  expect([...have.keys()].sort()).toEqual([...BADGES].sort());
  expect([...have.values()].filter((n) => n <= 60).length).toBeGreaterThanOrEqual(13);
});
