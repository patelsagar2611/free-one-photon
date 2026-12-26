// The photon, what is on screen, and what is remembered between visits.
import type { Vec } from "@free-one-photon/shared/physics";

export type Point = Vec;
/**
 * intro: beside the photon, at its real pace. round: the see-through Sun, with time sped up.
 * escape: the moment it gets out. ride: Sun to Earth. end: the result.
 */
export type Mode = "intro" | "round" | "escape" | "ride" | "end";

export const S = {
  mode: "intro" as Mode,
  /** The opening: real bounces, and the photon's position in metres from the centre of the Sun. */
  n: 0,
  x: 0,
  y: 0,
  z: 0,
  /** Seconds since the photon got out. */
  e: 0,
  /** The ride: share of the distance to Earth, and share of the animation, 0 to 1. */
  u: 0,
  p: 0,
  /** The ride has finished and the flash is covering the change of scene. */
  done: false,
};

/** Distance from the centre in the opening, in metres. */
export const dist = () => Math.hypot(S.x, S.y, S.z);

/* The opening, in metres: where the photon has been drawn, and the points still waiting to be drawn. */
export const trail: Point[] = [[0, 0, 0]];
export const queue: Point[] = [];

/* The round, in Sun radii: points waiting to be drawn. The drawing code doesn't know who put them there. */
export const roundQueue: Point[] = [];

/* ---------- remembered between visits ---------- */
export type Escape = { years: number; taps: number; exit: Point };

const KEY = "photon-2";
/** The Sun shows at most this many exit marks. */
export const MAX_MARKS = 200;

export const saved = {
  /** The visitor has been through the opening. */
  seen: false,
  /** The visitor wants sound. */
  sound: false,
  /** Photons freed on this device, ever. */
  freed: 0,
  fastest: 0,
  slowest: 0,
  /** Where the latest ones came out. */
  marks: [] as Point[],
};

const isPoint = (p: unknown): p is Point => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);

try {
  const o = JSON.parse(localStorage.getItem(KEY)!);
  saved.seen = o.seen === true;
  saved.sound = o.sound === true;
  for (const k of ["freed", "fastest", "slowest"] as const) if (Number.isFinite(o[k]) && o[k] > 0) saved[k] = o[k];
  if (Array.isArray(o.marks)) saved.marks = o.marks.filter(isPoint).slice(-MAX_MARKS);
} catch {}

export const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {}
};

export function remember({ years, exit }: Escape) {
  saved.freed++;
  saved.fastest = saved.fastest ? Math.min(saved.fastest, years) : years;
  saved.slowest = Math.max(saved.slowest, years);
  saved.marks.push(exit.map((v) => +v.toFixed(4)) as Point);
  if (saved.marks.length > MAX_MARKS) saved.marks.shift();
  save();
}
