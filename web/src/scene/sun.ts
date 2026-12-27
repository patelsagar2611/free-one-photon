// The whole Sun, see-through, with the photon's real path glowing inside.
import * as T from "three";
import { gauss } from "@free-one-photon/shared/physics";
import { calm } from "../dom";
import { follow as watch, near, resetNear } from "../near";
import { S, roundQueue, saved, type Point } from "../state";
import { aim, type Orbit } from "./camera";
import { drawOldTrail, drawParticles, join, preparePicture, toSun } from "./beside";
import { distance, follow, gas, resetFollow, target } from "./follow";
import { NOISE, U, cam, win } from "./gl";
import { pin } from "./labels";
import { gasPicture } from "./plasma";
import { dots, halo, photon, place, raw } from "./sprites";
import { Trail } from "./trail";

/** The Sun from outside, and what is drawn over everything: the path and the photon. */
const scene = new T.Scene();
export const over = new T.Scene();

/** Stars all around, half of them gathered into a band like the Milky Way. */
export const stars = (() => {
  const n = 3600, g = new T.BufferGeometry(), p = new Float32Array(n * 3), k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let u = Math.random() * 2 - 1;
    const band = i % 2;
    if (band) u = Math.max(-1, Math.min(1, gauss() * 0.13));
    const a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), x = s * Math.cos(a), z = s * Math.sin(a);
    p.set([(x * 0.55 - u * 0.835) * 3000, (x * 0.835 + u * 0.55) * 3000, z * 3000], i * 3);
    k[i] = Math.random() * (band ? 0.8 : 1);
  }
  g.setAttribute("position", new T.BufferAttribute(p, 3));
  g.setAttribute("k", new T.BufferAttribute(k, 1));
  const m = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      vertexShader: "attribute float k;uniform vec2 uRes;varying float vK;void main(){vK=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=(1.7+4.5*pow(k,10.))*max(1.,uRes.y/900.)+.6;}",
      fragmentShader: "varying float vK;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.86,.7),vec3(.8,.86,1.),fract(vK*13.)),smoothstep(1.,.2,r)*(.3+.7*vK));}",
    }),
  );
  m.frustumCulled = false;
  return m;
})();

const surfaceVS = "varying vec3 vO,vN,vV;void main(){vO=position;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-v.xyz);gl_Position=projectionMatrix*v;}";

/** The colour of the Sun's surface at o. m is 1 where it faces you and 0 at the edge. */
const SURFACE =
  NOISE +
  `varying vec3 vO,vN,vV;uniform float uT;vec3 surface(vec3 o,float m,float t){
    float lat=abs(o.y);o+=vec3(0.,3.1,7.3); // off centre, or the pattern mirrors itself and grows a face
    float g=fbm(o*15.+vec3(0,t*.09,0));float b=fbm(o*3.2-t*.02);float f=1.-abs(2.*fbm(o*6.+b*2.+t*.03)-1.);
    float h=g*.62+b*.45+pow(f,8.)*.35;vec3 c=mix(vec3(.72,.13,.03),vec3(.98,.42,.07),smoothstep(.3,.56,h));c=mix(c,vec3(1.,.76,.3),smoothstep(.54,.86,h));
    float spot=smoothstep(.74,.8,vn(o*4.2+9.))*smoothstep(.75,.35,lat);c=mix(c,vec3(.32,.05,.03),spot*.8);
    c*=mix(.5,1.08,pow(m,.55));c+=vec3(1.,.4,.1)*pow(1.-m,4.)*.55;return c;}`;

export const ball = new T.SphereGeometry(1, 128, 96);

/** A solid Sun, for the ride. */
export const sunMat = () =>
  new T.ShaderMaterial({
    uniforms: U,
    vertexShader: surfaceVS,
    fragmentShader: SURFACE + "void main(){gl_FragColor=vec4(surface(normalize(vO),max(0.,dot(normalize(vN),normalize(vV))),uT*.12),1.);}",
  });

/**
 * 1 when the camera is inside, 0 when it's outside. The glass is almost clear where it faces you, which is right from
 * outside. From inside, looking away from the middle, that is all there is to see, and it would be black.
 */
const inside = { value: 0 };

/** 0 is see-through, 1 is solid. */
const solid = { value: 0 };

/* The patch of surface nearest the photon: where it is, how hot it is and how far it bulges. Then the last miss. */
const hot = { uHot: { value: new T.Vector3(0, 1, 0) }, uHeat: { value: 0 }, uBulge: { value: 0 } };
const cold = { uCold: { value: new T.Vector3(0, 1, 0) }, uChill: { value: 0 } };

const shellVS =
  "varying vec3 vO,vN,vV;uniform vec3 uHot;uniform float uBulge,uT;void main(){vO=position;float g=exp(-(1.-dot(position,uHot))*45.);vec3 p=position*(1.+uBulge*g*(.8+.2*sin(uT*9.)));vec4 v=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-v.xyz);gl_Position=projectionMatrix*v;}";

/**
 * Two glass shells: the far side, drawn first and fainter, then the near side.
 * Their pattern barely moves. If it flowed, the Sun would seem to slide past the path inside it.
 */
const shell = (side: T.Side, strength: number) =>
  new T.Mesh(
    ball,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side,
      uniforms: { ...U, ...hot, ...cold, uSolid: solid, uIn: inside, uK: { value: strength } },
      vertexShader: shellVS,
      fragmentShader:
        SURFACE +
        `uniform float uSolid,uK,uIn,uHeat,uChill;uniform vec3 uHot,uCold;void main(){float m=abs(dot(normalize(vN),normalize(vV)));vec3 c=surface(normalize(vO),m,uT*.12);
    float bright=smoothstep(.35,1.1,c.r*.4+c.g*.9);float a=uK*(.02+.13*bright*bright+.9*pow(1.-m,3.));a=max(a,uIn*(.07+.15*bright));vec3 o=normalize(vO);float d=1.-dot(o,uHot);float g=exp(-d*45.)*uHeat;float ring=smoothstep(.05,0.,abs(fract(d*22.-uT*1.4)-.5)-.12)*exp(-d*16.)*uHeat;
    c=mix(c,vec3(1.,.93,.66),min(1.,g+ring*.5));a=max(a,min(.85,g*.8+ring*.35));
    float k=exp(-(1.-dot(o,uCold))*30.)*uChill;c=mix(c,vec3(.13,.02,.07),k);a=max(a,k*.8);
    gl_FragColor=vec4(c,mix(min(a,1.),1.,uSolid));}`,
    }),
  );
const back = shell(T.BackSide, 0.6), front = shell(T.FrontSide, 1);
front.renderOrder = 0.5;
const core = halo(0.55, "#b8601c");
core.renderOrder = -0.5;

/**
 * The gas fills exactly the shape of the Sun. It's painted on the far side of the ball, so from inside
 * it's all around you, and from outside it ends at the Sun's edge.
 */
const gasA = { value: 0 }, rim = { value: 1 };
const filling = new T.Mesh(
  ball,
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    uniforms: { ...U, ...hot, uM: gasPicture, uA: gasA, uRim: rim },
    vertexShader: shellVS,
    fragmentShader:
      "varying vec3 vO,vN,vV;uniform vec2 uRes;uniform sampler2D uM;uniform float uA,uRim;void main(){float m=abs(dot(normalize(vN),normalize(vV)));vec3 c=texture2D(uM,gl_FragCoord.xy/uRes).rgb;c=mix(c,vec3(.95,.36,.06),.75*uRim*pow(1.-m,2.5));gl_FragColor=vec4(c,uA);}",
  }),
);
filling.renderOrder = 0.7;

/** Where earlier photons came out. Marks on the far side are fainter, and hidden once the Sun is solid. */
export const marks = dots(
  200,
  "varying float vK;uniform float uSolid,uShow;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.75,r)*uShow;if(a<.01||vK<-1.)discard;float front=smoothstep(-.05,.12,vK);vec3 c=mix(vec3(.55,.36,1.),vec3(1.),smoothstep(.62,.45,r));gl_FragColor=vec4(c,a*mix(.3*(1.-uSolid),1.,front));}",
  "uniform vec2 uRes;attribute float k;varying float vK;void main(){vec4 v=modelViewMatrix*vec4(position*1.004,1.);vK=k<.5?-9.:dot(normalize(normalMatrix*position),normalize(-v.xyz));gl_Position=projectionMatrix*v;gl_PointSize=max(7.,15.*uRes.y/900.);}",
  { uSolid: solid, uShow: { value: 1 } },
);
marks.renderOrder = 1.5;

export const showMarks = () => setMarks(saved.marks);
export function setMarks(list: Point[]) {
  const p = raw(marks, "position"), k = raw(marks, "k");
  k.fill(0);
  list.slice(0, 200).forEach((m, i) => {
    p.set(m, i * 3);
    k[i] = 1;
  });
  marks.geometry.attributes.position.needsUpdate = marks.geometry.attributes.k.needsUpdate = true;
}
showMarks();

/** Rings of light spreading from the place it broke through. */
export const burst = dots(
  1,
  "uniform float uA;void main(){float r=length(gl_PointCoord-.5)*2.;float g=exp(-r*r*9.)*(1.-uA);float a=g+smoothstep(.07,0.,abs(r-uA*.93))*(1.-uA)+smoothstep(.05,0.,abs(r-uA*.6))*(1.-uA)*.7;if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.72,.56,1.),vec3(1.),g),min(a,1.));}",
  "uniform vec2 uRes;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=min(uRes.x,uRes.y)*.85;}",
  { uA: { value: 0 } },
);
burst.renderOrder = 4;

const light = photon(130);
/** Longest path drawn. The oldest part has almost faded into the Sun by then. */
const MAX_PATH = 2600;
const route = new Trail(MAX_PATH, 4, "#4a1fe0", "#b01873", "#fff6dc", true);
export const beam = new Trail(1, 5, "#ffffff", "#8d6bff", "#e9e0ff");
const glow = halo(2.3, "#c9531c");
scene.add(stars.clone(), glow, back, core, front, filling, marks);
over.add(route.m, burst, beam.m, light);

const path: Point[] = [[0, 0, 0]];
let budget = 0;
/** Where the photon is drawn now, in Sun radii. */
export let head: Point = [0, 0, 0];

export function clearPath() {
  path.length = 0;
  path.push([0, 0, 0]);
  budget = 0;
  head = [0, 0, 0];
  resetNear();
  resetFollow();
}

/** Moves the photon along the points that are waiting, about a tick behind the rules. */
function advance(dt: number) {
  if (roundQueue.length) {
    budget += dt * Math.max(roundQueue.length / 0.2, 25);
    while (budget >= 1 && roundQueue.length) {
      path.push(roundQueue.shift()!);
      watch(path[path.length - 1]);
      budget--;
    }
    if (path.length > MAX_PATH) path.splice(0, path.length - MAX_PATH);
  }
  if (!roundQueue.length) budget = 0;
  const a = path[path.length - 1], b = roundQueue[0];
  head = b ? (a.map((v, i) => v + (b[i] - v) * budget) as Point) : a;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How long the opening takes to turn into the round. */
const JOIN_SECONDS = 1.8;

/** 0 deep inside, 1 at the surface. Smoothed, so it doesn't flicker with every step. */
let close = 0;

/** The surface reacts: heat where the photon is close, and a dark patch after a miss. */
function react(at: Point, e: number, dt: number) {
  const r = Math.min(1, Math.hypot(...at)), soft = 1 - Math.exp(-dt * 4);
  close = mix(close, r, soft);
  near.age += dt;
  near.fallAge += dt;

  const heat = !e ? ease((close - 0.68) / 0.27) : 0;
  hot.uHeat.value = mix(hot.uHeat.value, heat, soft);
  hot.uBulge.value = calm ? 0 : 0.05 * hot.uHeat.value;
  if (r > 0.3) hot.uHot.value.lerp(v3.set(...at).normalize(), 1 - Math.exp(-dt * 6)).normalize();
  const last = near.misses[near.misses.length - 1];
  if (last) cold.uCold.value.set(...last.at).normalize();
  cold.uChill.value = last && !e ? ease(near.age / 0.5) * (1 - ease((near.age - 2.5) / 2.5)) : 0;
}
const v3 = new T.Vector3();
const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** The photon after it got out, for the ride to take over from. */
export const leaving = { exit: [0, 0, 1] as Point, at: 1, speed: 0 };

/** Everything about the escape but the camera. Returns where the photon is. */
function leave(exit: Point, e: number) {
  leaving.exit = exit;
  leaving.at = calm ? 1.02 + 0.35 * ease(e - 0.4) : flown(e);
  leaving.speed = 0.25 + 0.24 * e;
  const at = exit.map((v) => v * leaving.at) as Point;
  place(burst, exit);
  beam.set(2, (i) => (i ? at : exit));
  return at;
}
/** The same, for the shared photon. */
export function leaveShared(exit: Point, e: number) {
  burst.visible = e > 0 && e < 1.6 && !calm;
  burst.material.uniforms.uA.value = Math.min(1, e / 1.6);
  beam.m.visible = e > 0.1;
  return leave(exit, e);
}

/** Steady at first and then faster, and never standing still. In Sun radii, from the centre. */
const flown = (e: number) => 1 + 0.25 * e + 0.12 * e * e;

/**
 * Only the see-through Sun, with its marks, for a path that someone else draws.
 * light: 1 is the usual. Close to the middle everything glows, so less makes the path easier to see.
 */
export function drawGlass(R: T.WebGLRenderer, light: number, exit?: Point, e = 0) {
  const lamps = [core, glow].map((m) => [m.material.uniforms.uC, m.material.uniforms.uC.value.clone()] as const);
  for (const [u] of lamps) u.value.multiplyScalar(light);
  back.material.uniforms.uK.value = 0.6 * light;
  inside.value = 1 - ease((cam.position.length() - 0.8) / 0.3);
  solid.value = exit ? ease((e - 0.2) / 1.1) : 0;
  gasA.value = hot.uHeat.value = hot.uBulge.value = cold.uChill.value = 0;
  marks.material.uniforms.uShow.value = 1;
  R.setClearColor("#150a26");
  R.clear();
  R.render(scene, cam);
  // solo uses the same Sun, so put everything back
  for (const [u, usual] of lamps) u.value.copy(usual);
  back.material.uniforms.uK.value = 0.6;
  inside.value = 0;
}

export function drawSun(R: T.WebGLRenderer, o: Orbit, t: number, dt: number) {
  const W = win.w, e = S.mode === "escape" ? S.e : 0;
  advance(dt);

  // the escape: make the Sun solid, and let the photon fly
  solid.value = ease((e - 0.2) / 1.1);
  react(head, e, dt);
  let at = head;

  if (e) at = leave(path[path.length - 1], e);
  follow(o, at, dt);
  // the opening is still turning into the round
  join.k = Math.max(0, join.k - dt / JOIN_SECONDS);
  const k = ease(join.k);
  if (k) at = at.map((v, i) => v + toSun(join.from[i]) * k) as Point;
  rim.value = 1 - k;
  burst.visible = e > 0 && e < 1.6 && !calm;
  burst.material.uniforms.uA.value = Math.min(1, e / 1.6);
  beam.m.visible = e > 0.1;
  marks.material.uniforms.uShow.value = 1 - gas;
  gasA.value = gas;
  route.m.visible = solid.value < 0.98;
  route.alpha = 1 - solid.value;

  route.set(path.length + 1, (i) => path[i] ?? head);
  place(light, at);
  light.material.uniforms.uSize.value = 120 + 30 * k + 8 * Math.sin(t * 3);

  const keep = o.d;
  o.d *= (distance() / 3.9) * mix(1, 6.4 / 6.3, k);
  // with k at 1, exactly the opening's picture
  aim(
    o,
    target,
    mix(W < 640 ? 0.94 : W < 900 ? 1.2 : 0.98, W > 640 && W < 900 ? 1.15 : 1, k),
    mix(W < 640 ? -0.05 : W < 900 ? -0.03 : 0.05, W < 640 ? -0.06 : W < 900 ? -0.04 : 0.11, k),
    mix(W < 900 ? 0 : 0.08, W < 900 ? 0.1 : 0.05, k),
  );
  o.d = keep;
  route.middle = cam.position.length();
  R.setClearColor("#150a26");
  R.clear();
  if (gas) preparePicture(R, target);
  R.render(scene, cam);
  if (gas) drawParticles(R, target, gas);
  if (gas && k) drawOldTrail(R, target, k);
  R.render(over, cam);
  if (S.mode === "round") {
    if (path.length < 2) pin("me", ...at);
    else pin("start", 0, 0, 0);
  }
}
