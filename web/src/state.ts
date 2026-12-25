// The photon, what is on screen, and what is remembered between visits.

export type Point = [x: number, y: number, z: number];
export type View = "photon" | "sun" | "earth";
export type Mode = "bounce" | "skip" | "ride" | "end";

/** Who is tapping. Removed in phase 3. */
export const CREW = [
  { n: 1, who: "you" },
  { n: 1e5, who: "100,000 people" },
  { n: 1.48e9, who: "1.48 billion people" },
  { n: 8.3e9, who: "8.3 billion people" },
];

export const S = {
  /** Bounces so far, and the photon's position in metres from the centre of the Sun. */
  n: 0,
  x: 0,
  y: 0,
  z: 0,
  crew: 0,
  view: "photon" as View,
  mode: "bounce" as Mode,
  /** How far through the "Let time run" film, 0 to 1. Removed in phase 3. */
  f: 0,
  /** The ride: share of the distance to Earth, and share of the animation, 0 to 1. */
  u: 0,
  p: 0,
  /** The ride has finished and the flash is covering the change of scene. */
  done: false,
};

const KEY = "photon-1";
const SAVED = ["n", "x", "y", "z", "crew"] as const;
type Saved = Partial<Record<(typeof SAVED)[number], number>>;
const snapshot = (): Saved => ({ n: S.n, x: S.x, y: S.y, z: S.z, crew: S.crew });

/** Takes over saved values, skipping anything that isn't a number. */
const fresh = (o: Saved | null | undefined) => {
  for (const k of SAVED) {
    const v = o?.[k];
    if (Number.isFinite(v)) S[k] = v as number;
  }
};

export const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(snapshot()));
  } catch {}
};

try {
  fresh(JSON.parse(localStorage.getItem(KEY)!));
} catch {}

// Only does something in the copy of this page that lives inside Claude.
type ClaudeHost = { hot?: { data?: Saved; snapshot?: (take: () => Saved) => void } };
const claude = (window as { claude?: ClaudeHost }).claude;
fresh(claude?.hot?.data);
claude?.hot?.snapshot?.(snapshot);

/** Distance from the centre of the Sun, in metres. */
export const dist = () => Math.hypot(S.x, S.y, S.z);

/** Where the photon has been drawn so far, and the points still waiting to be drawn. */
export const trail: Point[] = [[S.x, S.y, S.z]];
export const queue: Point[] = [];
