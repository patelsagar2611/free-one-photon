// The shared photon: everyone's path in a soft colour, and yours in gold on top.
// A push moves it 30 times less than in solo, so the camera goes much closer while it moves, and
// pulls back to the whole Sun when nothing happens.
import * as T from "three";
import { nameOf } from "@free-one-photon/shared/names";
import { calm } from "../dom";
import type { Point } from "../state";
import { head, shared } from "../together";
import { aim, type Orbit } from "./camera";
import { cam, win } from "./gl";
import { pin, rename } from "./labels";
import { photon, place } from "./sprites";
import { drawGlass, setMarks } from "./sun";
import { Trail } from "./trail";

const MAX_PATH = 9000, MAX_OWN = 12_000;
const over = new T.Scene();
const everyone = new Trail(MAX_PATH, 3, "#c3b0ff", "#7f4fae", "#2a1040", true);
const mine = new Trail(MAX_OWN, 3.6, "#ffd84a", "#ffc02e", "#4a2200");
/** From the last point to the photon, while it's moving. */
const tipSoft = new Trail(1, 3, "#c3b0ff", "#c3b0ff", "#2a1040"), tipGold = new Trail(1, 3.6, "#ffd84a", "#ffd84a", "#4a2200");
const light = photon(120);
mine.above(everyone);
tipGold.above(everyone);
over.add(everyone.m, mine.m, tipSoft.m, tipGold.m, light);

/** How far the camera is, in Sun radii: the whole Sun, a boost, and a push. */
const WHOLE = 3.9, RACING = 1.7, CLOSE = 0.42;
/** It stays close for this many seconds after the last move. */
const LINGER = 7;
let far = WHOLE;
const at = new T.Vector3(), target = new T.Vector3();
let drawn = -1, named = 0;

export function drawShared(R: T.WebGLRenderer, o: Orbit, t: number, dt: number) {
  if (drawn !== shared.version) {
    if (drawn < 0) at.set(...head());
    drawn = shared.version;
    const path = shared.path.slice(-MAX_PATH - 1);
    everyone.set(path.length, (i) => path[i]);
    mine.pieces(shared.pieces);
    setMarks(shared.marks);
  }
  if (shared.photon && named !== shared.photon) rename("shared", nameOf((named = shared.photon)).name);

  const p = head() as Point, last = shared.path[shared.path.length - 1], next = shared.queue[0];
  tipSoft.m.visible = !!next && !next.mine;
  tipGold.m.visible = !!next?.mine;
  (next?.mine ? tipGold : tipSoft).set(2, (i) => (i ? p : last));

  const want = shared.out ? WHOLE * 0.8 : shared.boosting ? RACING : shared.still < LINGER ? CLOSE : WHOLE;
  // in steps of the same size to the eye, so near and far feel alike. No gliding with reduced motion
  const glide = calm ? 1 : 1 - Math.exp(-dt * (want < far ? 2 : 1.1));
  far *= (want / far) ** glide;
  at.lerp(target.set(...p), calm ? 1 : 1 - Math.exp(-dt * 5));
  // from far away, keep the Sun in the middle. Close up, the photon
  const near = 1 - Math.min(1, Math.max(0, (far - CLOSE) / (WHOLE - CLOSE)));
  target.copy(at).multiplyScalar(0.25 + 0.75 * Math.min(1, near * 1.25));

  place(light, p);
  light.material.uniforms.uSize.value = 105 + 6 * Math.sin(t * 3);

  const W = win.w, keep = o.d;
  o.d *= far;
  aim(o, target, W < 640 ? 0.94 : W < 900 ? 1.2 : 0.98, W < 640 ? -0.05 : W < 900 ? -0.03 : 0.05, W < 900 ? 0 : 0.08);
  o.d = keep;
  everyone.middle = cam.position.distanceTo(target);
  // thin lines from far away, or the path becomes one blob
  everyone.px = tipSoft.px = 1.6 + 1.6 * near;
  mine.px = tipGold.px = 1.8 + 2 * near;
  drawGlass(R, 1 - 0.62 * near);
  R.render(over, cam);
  if (shared.photon && far > 1.2) pin("shared", ...p);
  if (far < 1.2 || Math.hypot(...p) > 0.4) pin("start", 0, 0, 0);
}
