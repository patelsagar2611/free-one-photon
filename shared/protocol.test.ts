import { describe, expect, it } from "vitest";
import type { Vec } from "./physics";
import { packPath, readPage, round4, unpackPath } from "./protocol";

describe("messages from a page", () => {
  it("reads the real ones", () => {
    expect(readPage('{"type":"join"}')).toEqual({ type: "join" });
    expect(readPage('{"type":"push","count":5}')).toEqual({ type: "push", count: 5, first: false });
    expect(readPage('{"type":"name","pick":2}')).toEqual({ type: "name", pick: 2 });
    expect(readPage('{"type":"replay","photon":7}')).toEqual({ type: "replay", photon: 7 });
    expect(readPage('{"type":"boost","badges":3,"first":true}')).toEqual({ type: "boost", badges: 3, first: true });
  });

  it("ignores everything else", () => {
    const bad = ["", "{", "null", "5", "[]", "{}", '{"type":"nope"}', '{"type":"push"}', '{"type":"push","count":0}', '{"type":"push","count":11}', '{"type":"push","count":1.5}', '{"type":"push","count":"5"}',
      '{"type":"boost","badges":-1}', '{"type":"boost","badges":1e9}', '{"type":"test","depth":2}', '{"type":"name","pick":3}', '{"type":"replay","photon":0}', `{"type":"join"}${" ".repeat(200)}`, new ArrayBuffer(8), undefined];
    for (const b of bad) expect(readPage(b), String(b)).toBeNull();
  });
});

describe("paths", () => {
  it("come back almost exactly the same, and small", () => {
    const path: Vec[] = Array.from({ length: 2400 }, (_, i) => [Math.sin(i), Math.cos(i * 1.7), -(i / 2400)]);
    const text = packPath(path), back = unpackPath(text);
    expect(back).toHaveLength(2400);
    back.forEach((p, i) => p.forEach((v, k) => expect(Math.abs(v - path[i][k])).toBeLessThan(2e-5)));
    expect(text.length).toBeLessThan(20_000);
    expect(unpackPath(packPath([]))).toEqual([]);
  });
  it("rounds what is sent live", () => expect(round4([0.123456, -0.99999, 0])).toEqual([0.1235, -1, 0]));
});
