import { describe, expect, it } from "vitest";
import { BADGES } from "./badges";
import { MAX_LENGTH, add, group, pack, sum, unpack, type Report, type Totals } from "./report";

const good: Report[] = [
  { type: "visit", first: true, phone: true, back: null },
  { type: "visit", first: false, phone: false, back: "next" },
  { type: "before", freed: 4, years: 690_000.5, badges: ["first", "close"] },
  { type: "opening" },
  { type: "start", nth: 2 },
  { type: "round", nth: 1, years: 212_400.4, taps: 310, badges: ["first", "old"], flagOff: null },
  { type: "round", nth: 4, years: 90_000, taps: 160, badges: [], flagOff: 28 },
  { type: "ride", nth: 1, how: "skipped" },
  { type: "share", what: "badge" },
  { type: "shared", from: "link" },
];

describe("reading reports", () => {
  it("reads back everything the page can send", () => {
    for (const r of good) expect(unpack(pack(r))).toEqual(r);
  });

  it("has room for the longest real report", () => {
    const longest: Report = { type: "round", nth: 100_000, years: 2_999_999.123456789, taps: 1_000_000, badges: [...BADGES], flagOff: 179.123456789 };
    expect(unpack(pack(longest))).toEqual(longest);
  });

  it("drops what it wasn't asked for", () => {
    expect(unpack('{"v":1,"type":"opening","name":"someone"}')).toEqual({ type: "opening" });
  });

  it("ignores anything unknown or impossible", () => {
    const round = { v: 1, type: "round", nth: 1, years: 100_000, taps: 200, badges: [], flagOff: null };
    const bad: unknown[] = [
      null, 5, "hi", [], {}, { type: "opening" }, { v: 2, type: "opening" }, { v: 1, type: "nonsense" }, { v: 1, type: "__proto__" },
      { v: 1, type: "visit", first: 1, phone: true, back: null },
      { v: 1, type: "visit", first: true, phone: true, back: "never" },
      { v: 1, type: "before", freed: 0, years: 0, badges: [] },
      { v: 1, type: "before", freed: 1, years: 9e9, badges: [] },
      { v: 1, type: "start", nth: 1 },
      { v: 1, type: "start", nth: 2.5 },
      { ...round, years: -1 }, { ...round, years: "100" }, { ...round, years: 1e300 }, { ...round, taps: 0 }, { ...round, nth: 0 },
      { ...round, badges: ["made-up"] }, { ...round, badges: ["old", "old"] }, { ...round, badges: "old" }, { ...round, flagOff: 181 }, { ...round, flagOff: undefined },
      { v: 1, type: "ride", nth: 1, how: "flew" },
      { v: 1, type: "share", what: "secrets" },
    ];
    for (const b of bad) expect(unpack(JSON.stringify(b)), JSON.stringify(b)).toBeNull();
    for (const text of ["", "{", "undefined", "x".repeat(MAX_LENGTH + 1), `{"v":1,"type":"opening"}${" ".repeat(MAX_LENGTH)}`]) expect(unpack(text)).toBeNull();
  });
});

describe("totals", () => {
  it("adds up", () => {
    const t = good.reduce<Totals>(add, {});
    expect(t).toEqual({
      visit: 2, "visit.first": 1, "visit.phone": 1, "visit.computer": 1, "back.next": 1,
      before: 1, "before.freed.3-5": 1, "before.photons": 4, "before.years": 690_001, "before.badge.first": 1, "before.badge.close": 1,
      opening: 1, "start.2": 1,
      round: 2, "round.1": 1, "round.3-5": 1, years: 302_400, taps: 470, "badge.first": 1, "badge.old": 1, "flag.30": 1,
      "ride.skipped.1": 1, "share.badge": 1, shared: 1, "shared.link": 1,
    });
    expect(sum([t, t]).years).toBe(604_800);
  });

  it("groups photons", () => {
    expect([1, 2, 3, 5, 6, 10, 11, 500].map(group)).toEqual(["1", "2", "3-5", "3-5", "6-10", "6-10", "11+", "11+"]);
  });

  it("puts a flag in one group only", () => {
    const flag = (flagOff: number) => Object.keys(add({}, { type: "round", nth: 4, years: 1000, taps: 1, badges: [], flagOff })).filter((k) => k.startsWith("flag"));
    expect([10, 10.1, 30, 90, 90.1].map(flag)).toEqual([["flag.10"], ["flag.30"], ["flag.30"], ["flag.90"], ["flag.far"]]);
  });
});
