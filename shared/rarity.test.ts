import { describe, expect, it } from "vitest";
import { wander, type Vec } from "./physics";
import { rarity, stillInside } from "./rarity";

/** The same numbers every time. */
function seeded(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// thousands of random walks, so give a slow computer time
describe("how rare a photon is", { timeout: 30_000 }, () => {
  it("agrees with 6,000 photons that really walked", () => {
    const random = seeded(77), all: number[] = [];
    for (let i = 0; i < 6000; i++) {
      let pos: Vec = [0, 0, 0], years = 0;
      for (;;) {
        const w = wander(pos, 3400, random);
        years += w.years;
        pos = w.points[w.points.length - 1];
        if (w.out) break;
      }
      all.push(years);
    }
    for (const y of [50_000, 68_000, 144_000, 313_000, 430_000]) {
      const share = all.filter((v) => v > y).length / all.length, p = stillInside(y);
      expect(Math.abs(share - p)).toBeLessThan(4 * Math.sqrt((p * (1 - p)) / all.length) + 0.002);
    }
  });

  it("only goes down as time passes", () => {
    let was = 1;
    for (let y = 0; y < 2e6; y += 5000) {
      const p = stillInside(y);
      expect(p).toBeLessThanOrEqual(was + 1e-9);
      was = p;
    }
  });

  it("calls ordinary photons ordinary, and unusual ones by the right name", () => {
    expect(rarity(170_000)).toBeNull();
    expect(rarity(100_000)).toBeNull();
    expect(rarity(700_000)).toEqual({ kind: "slow", oneIn: 400 });
    expect(rarity(550_000)).toMatchObject({ kind: "slow", oneIn: 95 });
    expect(rarity(41_000)).toMatchObject({ kind: "fast" });
    expect(rarity(1)).toEqual({ kind: "fast", oneIn: 1_000_000 });
    expect(rarity(5e6)).toEqual({ kind: "slow", oneIn: 1_000_000 });
  });
});
