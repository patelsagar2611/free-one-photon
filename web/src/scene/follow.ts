// Moves the camera with the photon. The Sun and the path never move: only the camera does.
import { Vector3 } from "three";
import { calm } from "../dom";
import { S, type Point } from "../state";
import { easeZoom, idle, ownZoom, type Orbit } from "./camera";
import { moving } from "../solo";
import { join } from "./beside";

/** A value that eases towards a target, speeding up and slowing down gently, so it never jerks. */
class Glide {
  private speed = 0;
  constructor(public value: number) {}
  /** seconds: roughly how long it takes to get there. */
  to(target: number, seconds: number, dt: number) {
    const w = 2 / seconds, x = w * dt, decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const gap = this.value - target, t = (this.speed + w * gap) * dt;
    this.speed = (this.speed - w * t) * decay;
    this.value = target + (gap + t) * decay;
    return this.value;
  }
  set(v: number) {
    this.value = v;
    this.speed = 0;
  }
}

const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The photon's place, without the jitter. */
const px = new Glide(0), py = new Glide(0), pz = new Glide(0);
const turn = new Glide(0), tilt = new Glide(0);
/** How far out the photon is, eased. This sets the zoom. */
const out = new Glide(0);
const smooth = new Vector3(), from = new Vector3(), dir = new Vector3(), want = new Vector3();

/** What the camera looks at: the centre of the Sun, leaning a little towards the photon. */
export const target = new Vector3();
/** 1 is full of glowing gas, 0 is see-through. */
export let gas = 1;
let full = true;
/**
 * The gas clears here on the way out, when the edge of the Sun is in view, and fills again only
 * much deeper. It runs on a timer, so it never stops halfway, wherever the photon wanders.
 */
const CLEARS = 0.55, FILLS = 0.4, GAS_SECONDS = 0.55;

/** With reduced motion, the camera stays put and shows the whole Sun. */
const following = !calm;

/** The Sun fills the screen with gas, so words on it should be dark. Zoomed out by hand, there is dark space behind them. */
export const bright = () => gas > 0.5 && ownZoom() < 1.25;

export function resetFollow() {
  for (const g of [px, py, pz, out, turn, tilt]) g.set(0);
  target.set(0, 0, 0);
  full = following;
  gas = full ? 1 : 0;
}

/**
 * The camera looks at the photon from the side, so its distance from the centre is never hidden.
 * It only turns when the photon is more than this far from side-on.
 */
const SLACK = 0.2;
/** Radians a second. */
const FASTEST = 0.9;

export function follow(o: Orbit, at: Point, dt: number) {
  const e = S.mode === "escape" ? S.e : 0, on = following;
  smooth.set(px.to(at[0], 0.45, dt), py.to(at[1], 0.45, dt), pz.to(at[2], 0.45, dt));
  const r = smooth.length();
  out.to(e ? 1.25 : on ? Math.hypot(...at) : 1, e ? 1.4 : 0.8, dt);
  if (!on || e || out.value > CLEARS) full = false;
  else if (out.value < FILLS) full = true;
  gas = Math.max(0, Math.min(1, gas + ((full ? 1 : -1) * dt) / GAS_SECONDS));
  // Beside the photon at first, then the whole Sun with the photon a little off centre.
  // Once it's out, go with it
  const beside = 1 - ease((out.value - 0.38) / 0.37);
  target.copy(smooth).multiplyScalar(0.3 + 0.7 * beside + (0.48 - 0.7 * beside) * ease(e / 1.8));
  if (!on && !e) target.set(0, 0, 0);

  // Look around as you like while time stands still. Once it runs, the zoom is ours again
  if (moving || e || join.k) easeZoom(dt);

  // Never turn against someone who is dragging.
  if (!idle(2000)) {
    turn.set(0);
    tilt.set(0);
    return;
  }
  dir.copy(smooth).normalize();
  /** Close to the centre the direction means nothing, so ignore it there. */
  const sure = r > 1e-3 ? ease((r - 0.18) / 0.27) : 0;
  from.set(Math.cos(o.p) * Math.sin(o.y), Math.sin(o.p), Math.cos(o.p) * Math.cos(o.y));
  let yaw = 0, pitch = 0;
  if (on && sure) {
    const angle = from.angleTo(dir), a = Math.max(Math.PI / 2 - SLACK, Math.min(Math.PI / 2 + SLACK, angle));
    if (a !== angle) {
      // the nearest direction that is close enough to side-on
      want.copy(from).addScaledVector(dir, -from.dot(dir));
      if (want.lengthSq() < 1e-6) want.set(dir.z, 0, -dir.x);
      want.normalize().multiplyScalar(Math.sin(a)).addScaledVector(dir, Math.cos(a));
      const y = Math.atan2(want.x, want.z) - o.y;
      yaw = Math.atan2(Math.sin(y), Math.cos(y));
      pitch = Math.max(-1, Math.min(1, Math.asin(Math.max(-1, Math.min(1, want.y))))) - o.p;
    }
  }
  // turn and tilt are speeds, eased, so the camera starts and stops softly
  const speed = (gap: number) => Math.max(-FASTEST, Math.min(FASTEST, gap * 4 * sure));
  o.y += turn.to(speed(yaw), 0.3, dt) * dt;
  o.p = Math.max(-1.35, Math.min(1.35, o.p + tilt.to(speed(pitch), 0.3, dt) * dt));
}

/** The distance to look from: close at first, and pulling back as less and less distance is left. */
export const distance = () => (following || out.value > 1 ? 0.9 + 3 * Math.max(0, out.value) ** 2 : 3.9);
