// The shared photon: everyone's path in a soft colour, and yours in gold on top.
// A push moves it 30 times less than in solo, so the camera goes much closer while it moves, and
// pulls back to the whole Sun when nothing happens.
import * as T from "three";
import { nameAt } from "@free-one-photon/shared/names";
import { calm } from "../dom";
import { S, type Point } from "../state";
import { head, shared } from "../together";
import { aim, type Orbit } from "./camera";
import { cam, quad, win } from "./gl";
import { pin, rename } from "./labels";
import { photon, place } from "./sprites";
import { beam, burst, drawGlass, leaveShared, setMarks } from "./sun";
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
// solo draws these too, so share them instead of making new ones
const flash = burst.clone(), ray = beam.m.clone();
over.add(everyone.m, mine.m, tipSoft.m, tipGold.m, flash, ray, light);

/** How far the camera is, in Sun radii: the whole Sun, a boost, and a push. */
const WHOLE = 3.9, GONE = 5.4, RACING = 1.7, CLOSE = 0.42;
/** It stays close for this many seconds after the last move. */
const LINGER = 7;
let far = WHOLE;
/** During a boost the view widens and light streaks past, from the photon outwards. */
const FOV = cam.fov, WIDER = 20;
let rush = 0;
const streakU = { uMid: { value: new T.Vector2() }, uA: { value: 0 }, uC: { value: new T.Color() }, uAsp: { value: 1 }, uGo: { value: 0 } };
const streaks = quad(
  `varying vec2 vUv;uniform vec2 uMid;uniform float uA,uAsp,uGo;uniform vec3 uC;
  float h(float n){return fract(sin(n*127.1)*43758.5453);}
  void main(){vec2 q=(vUv-uMid)*vec2(uAsp,1.);float r=length(q),a=(atan(q.y,q.x)/6.28318+.5)*110.,k=floor(a),l=0.;
    float s=h(k),x=fract(s*7.+uGo*(.7+s))*1.5;float w=abs(fract(a)-.5)*r;
    l=smoothstep(.012,.0,abs(w-.0)*.35)*smoothstep(.0,.1,r-x)*smoothstep(.42,.12,r-x)*step(.2,h(k+9.));
    gl_FragColor=vec4(mix(uC,vec3(1.),.35*l),l*uA*smoothstep(.1,.45,r));}`,
  streakU,
);
((streaks.children[0] as T.Mesh).material as T.ShaderMaterial).transparent = true;

/** Where the latest few came out, by name. */
const NAMED = 3;
const at = new T.Vector3(), target = new T.Vector3();
let drawn = -1, named = "";

export function drawShared(R: T.WebGLRenderer, o: Orbit, t: number, dt: number) {
  if (drawn !== shared.version) {
    if (drawn < 0) at.set(...head());
    drawn = shared.version;
    const path = shared.path.slice(-MAX_PATH - 1);
    everyone.set(path.length, (i) => path[i]);
    mine.pieces(shared.pieces);
    setMarks(shared.marks);
  }
  const names = `${shared.name} ${shared.gone.map((g) => g.name)}`;
  if (named !== names) {
    named = names;
    rename("shared", shared.name === null ? "The next photon" : nameAt(shared.name).name);
    shared.gone.slice(0, NAMED).forEach((g, i) => rename(`gone${i}`, `${nameAt(g.name).name} got out here`));
  }

  const e = shared.out ? S.e : 0, exit = shared.path[shared.path.length - 1];
  const p = e ? leaveShared(exit, e) : (head() as Point), last = shared.path[shared.path.length - 1], next = shared.queue[0];
  tipSoft.m.visible = !!next && !next.mine;
  tipGold.m.visible = !!next?.mine;
  (next?.mine ? tipGold : tipSoft).set(2, (i) => (i ? p : last));

  const want = shared.out ? GONE : shared.news ? WHOLE : shared.boosting ? RACING : shared.still < LINGER ? CLOSE : WHOLE;
  // in steps of the same size to the eye, so near and far feel alike. No gliding with reduced motion
  const glide = calm ? 1 : 1 - Math.exp(-dt * (shared.out ? 2.4 : want < far ? 2 : 1.1));
  far *= (want / far) ** glide;
  at.lerp(target.set(...p), calm ? 1 : 1 - Math.exp(-dt * 5));
  // from far away, keep the Sun in the middle. Close up, the photon
  const near = 1 - Math.min(1, Math.max(0, (far - CLOSE) / (WHOLE - CLOSE)));
  target.copy(at).multiplyScalar(e ? 0.25 + 0.53 * Math.min(1, e / 1.8) : 0.25 + 0.75 * Math.min(1, near * 1.25));

  place(light, p);
  light.material.uniforms.uSize.value = 105 + 6 * Math.sin(t * 3) + 55 * rush;

  // quick to start, and slow to let go
  const boosting = shared.boosting && shared.boostDone < 0.94;
  rush += ((boosting && !calm ? 1 : 0) - rush) * (1 - Math.exp(-dt * (boosting ? 5 : 2.5)));
  cam.fov = FOV + WIDER * rush;

  const W = win.w, keep = o.d;
  o.d *= far;
  aim(o, target, W < 640 ? 0.94 : W < 900 ? 1.2 : 0.98, W < 640 ? -0.05 : W < 900 ? -0.03 : 0.05, W < 900 ? 0 : 0.08);
  o.d = keep;
  everyone.middle = cam.position.distanceTo(target);
  // thin lines from far away, or the path becomes one blob
  everyone.px = tipSoft.px = 1.6 + 1.6 * near;
  mine.px = tipGold.px = 1.8 + 2 * near;
  flash.visible = !!e && burst.visible;
  ray.visible = !!e && beam.m.visible;
  everyone.alpha = mine.alpha = 1 - Math.min(1, Math.max(0, (e - 0.2) / 1.1));
  drawGlass(R, 1 - 0.62 * near, exit, e);
  if (rush > 0.01) {
    target.set(...p).project(cam);
    streakU.uMid.value.set(target.x / 2 + 0.5, target.y / 2 + 0.5);
    streakU.uAsp.value = cam.aspect;
    streakU.uA.value = 0.75 * rush;
    streakU.uGo.value += dt * 2.6;
    streakU.uC.value.set(shared.boostMine ? "#ffd84a" : "#c3b0ff");
    R.render(streaks, cam);
  }
  R.render(over, cam);
  if (shared.photon && far > 1.2 && e < 2.8) pin("shared", ...p);
  if (!e && (far < 1.2 || Math.hypot(...p) > 0.4)) pin("start", 0, 0, 0);
  // only on the side that faces us, and only when the whole Sun is in view
  if (far > 2.6 && !e)
    shared.marks.slice(0, Math.min(NAMED, shared.gone.length)).forEach((m, i, all) => {
      // two names in one place can't be read, so the newer one wins
      if (all.some((n, k) => k < i && Math.hypot(n[0] - m[0], n[1] - m[1], n[2] - m[2]) < 0.25)) return;
      if (target.set(...m).dot(cam.position) > 0.35 * cam.position.length()) pin(`gone${i}`, ...m);
    });
  // the other views use the usual one
  cam.fov = FOV;
  cam.updateProjectionMatrix();
}
