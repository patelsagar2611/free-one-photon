// Looking around: drag to turn, scroll or pinch to zoom.
import type { Vector3 } from "three";
import { $, calm } from "../dom";
import { S } from "../state";
import { R, cam, win } from "./gl";

/** y and p: angles around and up. d: distance, kept between min and max. k: idle turning speed. */
export type Orbit = { y: number; p: number; d: number; min: number; max: number; k: number };

export const orbits: Record<"photon" | "sun" | "ride" | "earth" | "shared", Orbit> = {
  photon: { y: 0.5, p: 0.28, d: 6.4, min: 3.6, max: 10, k: 0.05 },
  sun: { y: 0.785, p: 0.35, d: 3.9, min: 1.6, max: 9, k: 0 },
  ride: { y: Math.PI, p: 0.1, d: 6, min: 1.5, max: 14, k: 0 },
  earth: { y: 0, p: 0, d: 1, min: 1, max: 1, k: 0 },
  // here d only multiplies: the shared view decides how close to be
  shared: { y: 0.785, p: 0.3, d: 1, min: 0.4, max: 3, k: 0.035 },
};

const LOOK = { intro: "photon", round: "sun", escape: "sun", ride: "ride", end: "earth", shared: "shared" } as const;
export const orbit = () => orbits[LOOK[S.mode]];

let touched = 0;
let pinch = 0;
const fingers = new Map<number, [x: number, y: number]>();

/** The usual distances. A visitor's own zoom is only borrowed: see easeZoom. */
const USUAL = { photon: orbits.photon.d, sun: orbits.sun.d, ride: orbits.ride.d, earth: orbits.earth.d, shared: orbits.shared.d };
let zoomed = -1e9;

/** True when nobody has turned the view for this many milliseconds. */
export const idle = (ms: number) => !fingers.size && performance.now() - touched > ms;

const zoomTo = (c: Orbit, d: number) => {
  c.d = Math.min(c.max, Math.max(c.min, d));
  zoomed = performance.now();
};

/** How much further out the visitor has zoomed the Sun than usual. 1 is not at all. */
export const ownZoom = () => orbits.sun.d / USUAL.sun;

/**
 * Glides back to the usual distance, so that the zoom always tells how deep the photon is. Without this,
 * one turn of the mouse wheel would throw it off for every round after.
 */
export function easeZoom(dt: number) {
  if (fingers.size || performance.now() - zoomed < 900) return;
  const o = orbits.sun;
  o.d *= (USUAL.sun / o.d) ** (1 - Math.exp(-dt * 2.2));
}

if (R) {
  const cv = $("gl");
  cv.addEventListener("pointerdown", (e) => {
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
    pinch = 0;
  });
  cv.addEventListener("pointermove", (e) => {
    const o = fingers.get(e.pointerId);
    if (!o) return;
    const c = orbit();
    if (fingers.size === 2) {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) zoomTo(c, (c.d * pinch) / d);
      pinch = d;
      return;
    }
    c.y -= (e.clientX - o[0]) * 0.006;
    c.p = Math.max(-1.35, Math.min(1.35, c.p + (e.clientY - o[1]) * 0.006));
    o[0] = e.clientX;
    o[1] = e.clientY;
    touched = performance.now();
  });
  for (const t of ["pointerup", "pointercancel"] as const)
    cv.addEventListener(t, (e) => {
      fingers.delete(e.pointerId);
      pinch = 0;
    });
  cv.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const c = orbit();
      zoomTo(c, c.d * Math.exp(e.deltaY * 0.001));
    },
    { passive: false },
  );
}

/** Turns slowly by itself when left alone. */
export function drift(o: Orbit, dt: number) {
  if (o.k && !calm && idle(2500)) o.y += o.k * dt;
}

/** How far the picture is moved now, as a share of the window. */
export const frame = { shift: 0, side: 0 };
export function setFrame(shift: number, side: number) {
  frame.shift = shift;
  frame.side = side;
  cam.setViewOffset(win.w, win.h, -win.w * side, win.h * shift, win.w, win.h);
}

/** Points the camera at a target. shift and side move the picture to leave room for the words. */
export function aim(o: Orbit, target: Vector3, fit: number, shift: number, side = 0) {
  const d = o.d * Math.max(1, fit / cam.aspect);
  cam.position.set(
    target.x + d * Math.cos(o.p) * Math.sin(o.y),
    target.y + d * Math.sin(o.p),
    target.z + d * Math.cos(o.p) * Math.cos(o.y),
  );
  cam.lookAt(target);
  setFrame(shift, win.w > 640 ? side : 0);
  cam.updateMatrixWorld();
}

/** How far to the side of the photon we look back at the Sun. Less on narrow screens, or the Sun is out of view. */
export const lookBack = () => (win.w < 640 ? 0.17 : 0.32);

/** Keeps looking from the same side when the opening turns into the round. Zoomed out further, the edge of the Sun would show. */
export function keepView() {
  const { photon, sun } = orbits;
  sun.y = photon.y;
  sun.p = photon.p;
  sun.d = USUAL.sun * Math.min(1.2, photon.d / USUAL.photon);
}

/** Puts the camera at its starting angle and distance when a scene begins. */
export function resetView() {
  const name = LOOK[S.mode];
  orbits[name].d = USUAL[name];
  if (S.mode === "ride") {
    orbits.ride.y = Math.PI - lookBack();
    orbits.ride.p = 0.13;
  }
  if (S.mode === "round") orbits.sun.p = 0.35;
  touched = -1e9;
}
