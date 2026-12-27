// Draws one frame of whichever view is showing.
import { S } from "../state";
import { R, U, cam, win } from "./gl";
import { plasmaU, small } from "./plasma";
import { drawSky, skyU } from "./sky";
import { drawBeside } from "./beside";
import { drawSun } from "./sun";
import { drawRide } from "./ride";
import { drawShared } from "./shared";
import { drift, orbit } from "./camera";
import { clearPins, hideUnpinned } from "./labels";

/** Drawing detail. Drops on slow devices. */
let sharp = 1;

function resize() {
  if (!R) return;
  const W = (win.w = innerWidth), H = (win.h = innerHeight);
  const r = Math.min(devicePixelRatio || 1, W < 700 ? 1.75 : 2) * sharp;
  R.setPixelRatio(r);
  R.setSize(W, H, false);
  U.uRes.value.set(W * r, H * r);
  small.setSize(Math.max(80, ((W * r) / 3.2) | 0), Math.max(80, ((H * r) / 3.2) | 0));
  cam.aspect = W / H;
  plasmaU.uAsp.value = skyU.uAsp.value = W / H;
}
resize();
addEventListener("resize", resize);

let slow = 0, seen = 0;
/** Told how long each frame took. Lowers the detail if they are too slow. */
export function pace(ms: number) {
  if (!R || ms > 200) return;
  seen++;
  slow += ms;
  if (seen < 45) return;
  if (slow / seen > 27 && sharp > 0.45) {
    sharp *= 0.78;
    resize();
  }
  seen = slow = 0;
}

export function draw(t: number, dt: number) {
  if (!R) return;
  U.uT.value = t;
  clearPins();
  const o = orbit();
  drift(o, dt);
  R.clear();
  if (S.mode === "intro") drawBeside(R, o, t, dt);
  else if (S.mode === "round" || S.mode === "escape") drawSun(R, o, t, dt);
  else if (S.mode === "ride") drawRide(R, o, t, dt);
  else if (S.mode === "shared") drawShared(R, o, t, dt);
  else drawSky(R, dt);
  hideUnpinned();
}
