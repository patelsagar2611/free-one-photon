// The opening: beside the photon, at its real scale and pace.
import * as T from "three";
import { calm } from "../dom";
import { S, queue, trail, type Point } from "../state";
import { aim, type Orbit } from "./camera";
import { cam, win } from "./gl";
import { pin } from "./labels";
import { drawGas, paintGas, plasmaU } from "./plasma";
import { FIXED_SIZE, dots, photon, place, raw } from "./sprites";
import { Trail } from "./trail";

const scene = new T.Scene();
const light = photon(190);
const walk = new Trail(1500, 5.2, "#4a1fe0", "#c2186b", "#fff6dc");
const rings = dots(10, "varying float vK;void main(){float r=length(gl_PointCoord-.5)*2.;float R=vK;float a=smoothstep(.09,.0,abs(r-R*.88))*(1.-R);if(a<.01)discard;gl_FragColor=vec4(1.,1.,.96,a);}", FIXED_SIZE, { uSize: { value: 260 } });

const PARTICLES = 420;
/** Particles that wrap around, so there are always some nearby. offset: how far we have moved past them. */
const cloud = (offset: { value: T.Vector3 }) => {
  const m = dots(
  PARTICLES,
  `varying float vK;varying float vF;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=length(q);if(r>1.)discard;
     vec3 c;float a=smoothstep(1.,.93,r);if(vK<.42){float l=clamp(dot(normalize(vec3(q.x,-q.y,sqrt(max(0.,1.-r*r)))),normalize(vec3(-.5,.7,.6))),0.,1.);c=mix(vec3(.78,.13,.06),vec3(1.,.5,.2),l);c=mix(c,vec3(1.,.86,.55),pow(l,14.));}
     else{c=vec3(1.,.97,.8);a=exp(-r*r*3.)*.9;}gl_FragColor=vec4(c,a*vF);}`,
  `uniform vec3 uO;uniform vec4 uBall;uniform float uT,uFade;uniform vec2 uRes;attribute float k;varying float vK,vF;void main(){vK=k;vec3 p=position+.18*vec3(sin(uT*.7+k*90.),cos(uT*.6+k*70.),sin(uT*.5+k*50.));
     p=mod(p-uO+7.,14.)-7.;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float s=k<.42?.12+.1*fract(k*37.):.09;gl_PointSize=s*uRes.y*1.3/max(.4,-v.z);
     vF=smoothstep(7.,4.6,length(p))*smoothstep(.6,2.4,-v.z)*smoothstep(.35,1.1,length(p))*uFade*(uBall.w>0.?smoothstep(uBall.w,uBall.w*.94,length(p+uBall.xyz)):1.);}`,
  { uO: offset, uFade: { value: 1 }, uBall: { value: new T.Vector4(0, 0, 0, 0) } },
  );
  const p = raw(m, "position"), k = raw(m, "k");
  for (let i = 0; i < PARTICLES; i++) {
    for (let j = 0; j < 3; j++) p[i * 3 + j] = Math.random() * 14 - 7;
    k[i] = Math.random();
  }
  return m;
};
const offset = { value: new T.Vector3() };
const motes = cloud(offset);
scene.add(motes, walk.m, rings, light);

/* The same particles for the round. They stay where they are in the Sun while the camera moves past them. */
const passed = { value: new T.Vector3() };
const around = cloud(passed);
around.geometry.dispose();
around.geometry = motes.geometry;
const aroundScene = new T.Scene().add(around);
const eye = new T.PerspectiveCamera(42, 1, 0.01, 60);
/** From Sun radii to the particles' own units. */
const SCALE = 7;

/**
 * The opening turns into the round without a cut: the same gas, the same particles and the same photon.
 * Only the trail changes. It shrinks into the photon, because ten bounces are nothing on the scale of the Sun.
 */
export const join = {
  /** 1 is still the opening, 0 is the round. */
  k: 0,
  /** Where the photon was in the picture, in the particles' units. */
  from: [0, 0, 0] as Point,
  /** How far the opening had moved past the particles. */
  shift: new T.Vector3(),
};
const old = new T.Scene();

export function startJoin() {
  join.k = 1;
  join.from = head.map((v, i) => (v - centre.getComponent(i)) * zoom) as Point;
  join.shift.copy(offset.value);
}

/** The trail of the opening, on its way to nothing. k: 1 to 0, eased. */
export function drawOldTrail(R: T.WebGLRenderer, at: T.Vector3, k: number) {
  const f = join.from, s = k * k * zoom;
  old.add(walk.m);
  walk.m.position.copy(at).multiplyScalar(-SCALE);
  walk.alpha = Math.min(1, k * 4);
  walk.set(trail.length + 1, (i) => (trail[i] ?? head).map((v, j) => f[j] * k + (v - head[j]) * s) as Point);
  R.render(old, eye);
  // give it back, for the next time the opening plays
  walk.alpha = 1;
  walk.m.position.set(0, 0, 0);
  scene.add(walk.m);
}

/** From the particles' units to Sun radii. */
export const toSun = (v: number) => v / SCALE;

/** Gets the gas and its particles ready. at: what the camera looks at. */
export function preparePicture(R: T.WebGLRenderer, at: T.Vector3) {
  passed.value.copy(at).multiplyScalar(SCALE).add(join.shift);
  plasmaU.uOff.value.copy(passed.value);
  plasmaU.uKick.value = 0;
  paintGas(R);
}

/** Draws the particles, but only those within the Sun. strength: 0 to 1. */
export function drawParticles(R: T.WebGLRenderer, at: T.Vector3, strength: number) {
  const u = around.material.uniforms;
  u.uFade.value = strength;
  u.uBall.value.set(at.x * SCALE, at.y * SCALE, at.z * SCALE, SCALE);
  eye.copy(cam);
  eye.position.sub(at).multiplyScalar(SCALE);
  eye.updateMatrixWorld();
  R.render(aroundScene, eye);
}

const ORIGIN = new T.Vector3();
const centre = new T.Vector3();
let zoom = 900;
let head = trail[0].slice() as Point;
let last = [...head] as Point;
let kick = 0;
let next = 0;
const flashes = Array.from({ length: 10 }, () => ({ p: [0, 0, 0] as Point, a: 1 }));

/** Moves the photon along the waiting bounces. */
function advance(dt: number) {
  let go = (dt * Math.max(queue.length, 1)) / 0.13;
  while (queue.length && go > 0) {
    const q = queue[0];
    if (go >= 1) {
      head = q.slice() as Point;
      trail.push(queue.shift()!);
      go--;
      kick = 1;
      const f = flashes[next++ % 10];
      f.p = head.slice() as Point;
      f.a = 0;
    } else {
      const f = 1 - Math.pow(1 - go, 1);
      head = head.map((v, i) => v + (q[i] - v) * Math.min(1, f + 0.25)) as Point;
      go = 0;
    }
  }
  if (trail.length > 1400) {
    const k = trail.filter((_, i) => i % 2 === 0 || i === trail.length - 1);
    trail.length = 0;
    trail.push(...k);
  }
  kick *= Math.exp(-dt * 6);
}

/** Back to the centre, to play the opening again. */
export function resetHead() {
  trail.length = queue.length = 0;
  trail.push([0, 0, 0]);
  head = [0, 0, 0];
  last = [0, 0, 0];
  zoom = 900;
  centre.set(0, 0, 0);
}

export function drawBeside(R: T.WebGLRenderer, o: Orbit, t: number, dt: number) {
  const W = win.w;
  advance(dt);

  // zoom out as the trail grows, so all of it stays in view
  let mx = 0, ax = 0, ay = 0, az = 0;
  for (const q of trail) {
    ax += q[0];
    ay += q[1];
    az += q[2];
  }
  const n = trail.length;
  ax /= n;
  ay /= n;
  az /= n;
  for (const q of trail) mx = Math.max(mx, Math.hypot(q[0] - ax, q[1] - ay, q[2] - az));
  const want = Math.min(900, 1.5 / Math.max(mx, 1e-9)), e = 1 - Math.exp(-dt * 4.5);
  zoom *= Math.pow(want / zoom, e);
  const m = 0.2;
  centre.x += (ax + (head[0] - ax) * m - centre.x) * e;
  centre.y += (ay + (head[1] - ay) * m - centre.y) * e;
  centre.z += (az + (head[2] - az) * m - centre.z) * e;

  /** From metres to this scene's units. */
  const L = (q: Point): Point => [(q[0] - centre.x) * zoom, (q[1] - centre.y) * zoom, (q[2] - centre.z) * zoom];
  const h = L(head);
  walk.set(n + 1, (i) => (i < n ? L(trail[i]) : h));
  walk.m.visible = S.n > 0;
  place(light, h);
  light.material.uniforms.uSize.value = (S.n ? 150 : 230) * (1 + kick * 0.35 + 0.05 * Math.sin(t * 3));

  const rp = raw(rings, "position"), rk = raw(rings, "k");
  flashes.forEach((f, i) => {
    f.a = Math.min(1, f.a + dt * 2.2);
    rp.set(L(f.p), i * 3);
    rk[i] = f.a;
  });
  rings.geometry.attributes.position.needsUpdate = rings.geometry.attributes.k.needsUpdate = true;

  offset.value.x += (head[0] - last[0]) * zoom * 0.5;
  offset.value.y += (head[1] - last[1]) * zoom * 0.5;
  offset.value.z += (head[2] - last[2]) * zoom * 0.5;
  last = head.slice() as Point;

  aim(o, ORIGIN, W > 640 && W < 900 ? 1.15 : 1, W < 640 ? -0.06 : W < 900 ? -0.04 : 0.11, W < 900 ? 0.1 : 0.05);
  plasmaU.uOff.value.copy(offset.value);
  plasmaU.uKick.value = calm ? 0 : kick;
  drawGas(R);
  R.render(scene, cam);
  if (S.n) {
    const s = L([0, 0, 0]);
    if (Math.hypot(...s) < 4) pin("start", ...s);
  }
}
