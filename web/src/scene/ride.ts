// Riding the light to Earth. 1000 units = Sun to Earth, with everything to scale.
// The photon stays still and the Sun and Earth move past it.
import * as T from "three";
import { calm } from "../dom";
import { S, type Point } from "../state";
import { aim, frame, idle, lookBack, setFrame, type Orbit } from "./camera";
import { NOISE, U, cam } from "./gl";
import { pin } from "./labels";
import land from "./land.png?inline";
import { dots, halo, photon, place, raw } from "./sprites";
import { ball, leaving, marks, stars, sunMat } from "./sun";
import { Trail } from "./trail";

const SUN = 4.65, EARTH = 0.0426, MERCURY = 387, VENUS = 723;

const scene = new T.Scene();
const sun = new T.Mesh(ball, sunMat());
const sunGlow = halo(15, "#ff8a3a");
const light = photon(120);
const world = new T.Group();
sun.scale.setScalar(SUN);

const map = new T.TextureLoader().load(land);
map.wrapS = T.RepeatWrapping;
map.minFilter = T.LinearFilter;
/** The place that faces us, where the light lands: latitude and longitude, in radians. */
const at = { value: new T.Vector2() };
/** In degrees. Without a place, it's India. */
export const landAt = (place: { lat: number; lon: number } | null) => at.value.set(place?.lat ?? 20, place?.lon ?? 78).multiplyScalar(Math.PI / 180);
landAt(null);

const earth = new T.Mesh(
  ball,
  new T.ShaderMaterial({
    uniforms: { ...U, uL: { value: map }, uAt: at },
    vertexShader: "varying vec3 vN;void main(){vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      NOISE +
      `varying vec3 vN;uniform sampler2D uL;uniform float uT;uniform vec2 uAt;void main(){vec3 n=normalize(vN);float a=uAt.x;float y=n.y*cos(a)+n.z*sin(a),z=-n.y*sin(a)+n.z*cos(a);
    float la=asin(clamp(y,-1.,1.)),lo=uAt.y+atan(n.x,z);vec3 e=vec3(cos(la)*cos(lo),y,cos(la)*sin(lo));
    float L=smoothstep(.35,.65,texture2D(uL,vec2(lo/6.28318+.5,la/3.14159+.5)).r);float t=fbm(e*6.);
    vec3 sea=mix(vec3(.05,.24,.5),vec3(.1,.45,.68),t);float dry=smoothstep(.62,.12,abs(abs(la)-.42)*2.2)*smoothstep(.35,.6,t+.08);
    vec3 land=mix(vec3(.16,.4,.17),vec3(.8,.63,.37),dry);land=mix(land,vec3(.95),smoothstep(1.13,1.25,abs(la)));vec3 c=mix(sea,land,L);
    float cl=smoothstep(.5,.72,fbm(e*4.2+vec3(uT*.01)+fbm(e*3.)*1.5));c=mix(c,vec3(1.),cl*.82);float d=max(0.,n.z);c*=.12+.98*pow(d,.6);c+=vec3(.3,.6,1.)*pow(1.-d,3.)*.7;gl_FragColor=vec4(c,1.);}`,
  }),
);
earth.scale.setScalar(EARTH);
const earthGlow = halo(EARTH * 1.5, "#2f6fc0");
const spark = photon(26);

const lines: T.LineBasicMaterial[] = [];
const ring = (r: number) => {
  const p: T.Vector3[] = [];
  for (let i = 0; i <= 900; i++) {
    const a = (i / 900) * 6.28318;
    p.push(new T.Vector3(Math.sin(a) * r, -26, -Math.cos(a) * r));
  }
  const m = new T.Line(new T.BufferGeometry().setFromPoints(p), new T.LineBasicMaterial({ color: "#cdb4ff", transparent: true, opacity: 0.5 }));
  lines.push(m.material);
  return m;
};
world.add(sunGlow, sun, ring(MERCURY), ring(VENUS));
scene.add(stars, world, earthGlow, earth, spark, light);

const beam = new Trail(2, 3, "#8d6bff", "#8d6bff", "#e9e0ff");
scene.add(beam.m);

const dust = dots(
  240,
  "varying float vK;varying float vF;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.93,.82,smoothstep(1.,0.,r)*vF);}",
  "uniform vec3 uO;uniform vec2 uRes;uniform float uFade;attribute float k;varying float vK,vF;void main(){vK=k;vec3 p=mod(position-uO+20.,40.)-20.;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=.075*uRes.y/max(.6,-v.z)+1.;vF=smoothstep(20.,8.,length(p))*smoothstep(.5,3.,-v.z)*.85*uFade;}",
  { uO: { value: new T.Vector3() }, uFade: { value: 1 } },
);
{
  const p = raw(dust, "position");
  for (let i = 0; i < p.length; i++) p[i] = Math.random() * 40 - 20;
}
scene.add(dust);

/* ---------- taking over from the escape, without a cut ---------- */
/** The same line the photon drew as it left, and the same exit marks. */
const wake = new Trail(1, 5, "#ffffff", "#8d6bff", "#e9e0ff");
const dotsLeft = marks.clone();
dotsLeft.scale.setScalar(SUN);
world.add(dotsLeft);
scene.add(wake.m);

const SWING = 3; // seconds for the camera to move to its usual place
const start = { on: false, t: 0, p: new T.Vector3(), q: new T.Quaternion(), shift: 0, side: 0, far: 0 };
const spin = new T.Quaternion(), roll = new T.Quaternion(), skyShift = new T.Vector3();
const v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion();
const AWAY = new T.Vector3(0, 0, -1);
const usualGlow = sunGlow.material.uniforms, WIDE = 15, TIGHT = 2.3 * SUN;
const wideColour = new T.Color("#ff8a3a"), tightColour = new T.Color("#c9531c");
const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/**
 * Call when the ride begins, while the camera is still where the escape left it. The escape has the Sun
 * in the middle and measures in Sun radii. The ride has the photon in the middle, flying along -z, and
 * uses its own scale. This turns one into the other, so the first picture is the same as the last.
 */
export function board(smooth: boolean) {
  start.on = smooth;
  start.t = 0;
  spin.setFromUnitVectors(v.set(...leaving.exit).normalize(), AWAY);
  // any roll around the line of flight would do, so pick the one with the least camera movement
  v.set(...leaving.exit).multiplyScalar(leaving.at);
  w.copy(cam.position).sub(v).applyQuaternion(spin);
  roll.setFromAxisAngle(AWAY, Math.atan2(w.y, w.x) - 0.4);
  spin.premultiply(roll);
  start.p.copy(cam.position).sub(v).multiplyScalar(SUN).applyQuaternion(spin);
  start.q.copy(cam.quaternion).premultiply(spin);
  start.shift = frame.shift;
  start.side = frame.side;
  start.far = SUN * leaving.at;
  sun.quaternion.copy(spin);
  dotsLeft.quaternion.copy(spin);
  stars.quaternion.copy(spin);
  skyShift.copy(start.p).sub(w.copy(cam.position).applyQuaternion(spin));
  stars.position.copy(skyShift);
  if (!smooth) stars.position.set(0, 0, 0);
}
/** Where the ride begins, as a share of the way to Earth, and how fast, compared with its usual speed. */
export const boarding = () => ({ u: (SUN * (leaving.at - 1)) / (1000 - SUN - EARTH), speed: (SUN * leaving.speed) / ((0.995 * 1000) / 0.85 / 34) });

const ORIGIN = new T.Vector3();
/** Places along each orbit where its label can sit. The first one on screen is used. */
const ORBIT_LABELS: [id: string, r: number, angles: number[]][] = [
  ["mer", MERCURY, [0.16, -0.16, 2.6, -2.6]],
  ["ven", VENUS, [-0.12, -2.5, 2.5, 0.12]],
];

export function drawRide(R: T.WebGLRenderer, o: Orbit, t: number, dt: number) {
  const s = SUN + S.u * (1000 - SUN - EARTH);
  const ahead: Point = [0, 0, -(1000 - s)];
  world.position.set(0, 0, s);
  earth.position.set(...ahead);
  earthGlow.position.copy(earth.position);
  place(spark, ahead);

  // near the end, move in close behind the photon
  const near = Math.max(0, Math.min(1, (S.p - 0.86) / 0.12)), en = near * near * (3 - 2 * near);
  if (idle(4000)) {
    // look back at the Sun first, then ahead to Earth
    const back = S.p < 0.42;
    o.y += ((back ? Math.PI - lookBack() : 0.26) - o.y) * (1 - Math.exp(-dt * (back ? 0.5 : 0.75)));
    o.p += ((back ? 0.13 : 0.16) - o.p) * (1 - Math.exp(-dt));
  }
  const keep = o.d;
  o.d = o.d * (1 - en) + 0.17 * en;
  aim(o, ORIGIN, 1, 0.08);
  o.d = keep;

  // the first seconds: from the picture the escape ended with, to this one
  const k = start.on ? ease(start.t / SWING) : 1;
  start.t += dt;
  if (k < 1) {
    // swing around the photon instead of cutting through it
    const near = start.p.length(), far = cam.position.length();
    v.copy(start.p).divideScalar(near).lerp(w.copy(cam.position).divideScalar(far), k).normalize();
    const p1 = v.multiplyScalar(near + (far - near) * k), side = frame.side, shift = frame.shift;
    q.copy(start.q).slerp(cam.quaternion, k);
    cam.position.copy(p1);
    cam.quaternion.copy(q);
    setFrame(start.shift + (shift - start.shift) * k, start.side + (side - start.side) * k);
    cam.updateMatrixWorld();
  }
  usualGlow.uS.value = TIGHT + (WIDE - TIGHT) * k;
  usualGlow.uC.value.copy(tightColour).lerp(wideColour, k);
  for (const l of lines) l.opacity = 0.5 * k;
  dotsLeft.visible = k < 0.9;
  marks.material.uniforms.uShow.value = 1 - ease(k * 1.3);
  wake.m.visible = k < 0.6;
  wake.alpha = 1 - ease(k / 0.6);
  wake.set(2, (i) => (i ? [0, 0, 0] : [0, 0, s - SUN]));
  beam.alpha = ease(k / 0.6);
  earthGlow.visible = earth.visible = k > 0.2;

  spark.visible = en < 0.35 && k > 0.2;
  spark.material.uniforms.uSize.value = 26 * k;
  light.material.uniforms.uSize.value = 120 * (1 - en * 0.55);
  dust.material.uniforms.uFade.value = (1 - en) * k;
  dust.material.uniforms.uO.value.z = calm ? 0 : t * 9;
  beam.set(2, (i) => (i ? [0, 0, 0] : [0, 0, 2.2 * (1 - en) + 0.05]));
  R.setClearColor("#150a26");
  R.clear();
  R.render(scene, cam);

  if (k < 0.95) return;
  if (en < 0.1)
    for (const [id, r, angles] of ORBIT_LABELS)
      for (const a of angles) if (pin(id, Math.sin(a) * r, -26, s - Math.cos(a) * r)) break;
  if (en < 0.5) pin("ear", ...ahead);
  if (S.u > 0.03 && en < 0.1) pin("sun", 0, 0, s);
}
