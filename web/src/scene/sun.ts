// View 2: the whole Sun, cut open, with one invented way out inside the cut.
import * as T from "three";
import { gauss } from "@free-one-photon/shared/physics";
import { S, type Point } from "../state";
import { aim, type Orbit } from "./camera";
import { NOISE, U, cam, win } from "./gl";
import { pin } from "./labels";
import { halo, photon, place } from "./sprites";
import { Trail } from "./trail";

const scene = new T.Scene();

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

/** The Sun's surface. cut = 1 removes one eighth of it, so you can see inside. */
export const sunMat = (cut: 0 | 1) =>
  new T.ShaderMaterial({
    uniforms: { ...U, uCut: { value: cut } },
    vertexShader: "varying vec3 vO,vN,vV;void main(){vO=position;vec4 v=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-v.xyz);gl_Position=projectionMatrix*v;}",
    fragmentShader:
      NOISE +
      `varying vec3 vO,vN,vV;uniform float uT,uCut;void main(){vec3 o=normalize(vO);if(uCut>.5&&o.x>0.&&o.y>0.&&o.z>0.)discard;
    float g=fbm(o*15.+vec3(0,uT*.09,0));float b=fbm(o*3.2-uT*.02);float f=1.-abs(2.*fbm(o*6.+b*2.+uT*.03)-1.);float m=max(0.,dot(normalize(vN),normalize(vV)));
    float h=g*.62+b*.45+pow(f,8.)*.35;vec3 c=mix(vec3(.72,.13,.03),vec3(.98,.42,.07),smoothstep(.3,.56,h));c=mix(c,vec3(1.,.76,.3),smoothstep(.54,.86,h));
    float spot=smoothstep(.74,.8,vn(o*4.2+9.))*smoothstep(.75,.35,abs(o.y));c=mix(c,vec3(.32,.05,.03),spot*.8);
    c*=mix(.5,1.08,pow(m,.55));c+=vec3(1.,.4,.1)*pow(1.-m,4.)*.55;gl_FragColor=vec4(c,1.);}`,
  });

export const ball = new T.SphereGeometry(1, 128, 96);
const sun = new T.Group();
sun.add(new T.Mesh(ball, sunMat(1)));

/** The three flat faces of the cut: core, radiative zone and convective zone. */
const face = new T.ShaderMaterial({
  uniforms: U,
  side: T.DoubleSide,
  vertexShader: "varying vec3 vO;void main(){vO=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    NOISE +
    `varying vec3 vO;uniform float uT;void main(){float r=length(vO);vec3 n=vO/max(r,.001);
    vec3 core=mix(vec3(1.,.99,.9),vec3(1.,.88,.45),smoothstep(0.,.25,r+(vn(vO*26.+uT*.4)-.5)*.05));
    float gr=vn(vO*70.+uT*.3)*.5+vn(vO*34.-uT*.2)*.5;vec3 rad=mix(vec3(1.,.74,.22),vec3(.98,.44,.08),smoothstep(.25,.7,r));rad*=.9+.2*gr;
    vec3 q=vO*7.;float w=fbm(q+vec3(uT*.12));float cell=fbm(q*1.5+w*3.+n*uT*.12);vec3 con=mix(vec3(.62,.1,.03),vec3(1.,.47,.1),smoothstep(.34,.66,cell));
    vec3 c=mix(core,rad,smoothstep(.235,.262,r));c=mix(c,con,smoothstep(.69,.712,r));
    c=mix(c,vec3(.45,.05,.02),(smoothstep(.006,0.,abs(r-.25))+smoothstep(.006,0.,abs(r-.7)))*.4);c=mix(c,vec3(1.,.8,.4),smoothstep(.975,1.,r));gl_FragColor=vec4(c,1.);}`,
});
for (const [x, y, z] of [[0, 0, 0], [0, -Math.PI / 2, 0], [Math.PI / 2, 0, 0]]) {
  const m = new T.Mesh(new T.CircleGeometry(1, 64, 0, Math.PI / 2), face);
  m.rotation.set(x, y, z);
  sun.add(m);
}

const light = photon(130);
const route = new Trail(2600, 3.1, "#5a2bff", "#b01873", "#fff6dc");
scene.add(stars.clone(), halo(2.3, "#ff7a2a"), sun, route.m, light);

/** The invented way out used by "Let time run". Removed in phase 3. */
let path: Point[] = [];
export function newPath() {
  for (;;) {
    const p: Point[] = [[0, 0, 0]];
    let x = 0, y = 0, z = 0;
    const s = 1 / Math.sqrt(3 * 1700);
    while (p.length < 2500) {
      x = Math.abs(x + gauss() * s);
      y = Math.abs(y + gauss() * s);
      z = Math.abs(z + gauss() * s);
      p.push([x, y, z]);
      if (Math.hypot(x, y, z) >= 1) break;
    }
    if (p.length < 2500 && p.length > 1100 && Math.min(x, y, z) > 0.25) {
      path = p;
      return;
    }
  }
}
newPath();

const ORIGIN = new T.Vector3();

export function drawSun(R: T.WebGLRenderer, o: Orbit, t: number) {
  const W = win.w, film = S.mode === "skip";
  const f = film ? S.f : 0;
  const i = Math.min(path.length - 1, f * (path.length - 1)), at = i | 0;
  const a = path[at], b = path[Math.min(path.length - 1, at + 1)], u = i % 1;
  const h = a.map((v, j) => v + (b[j] - v) * u + 0.004) as Point;
  route.m.visible = film;
  route.set(at + 2, (j) => (j <= at ? path[j] : h));
  place(light, h);
  light.material.uniforms.uSize.value = 95 + 8 * Math.sin(t * 3);

  const keep = o.d;
  if (film) {
    const q = Math.min(1, f / 0.45);
    o.d *= 1.14 * (0.5 + 0.5 * q * q * (3 - 2 * q));
  }
  aim(
    o,
    ORIGIN,
    film ? 0.98 : W < 640 ? 1.16 : W < 900 ? 1.3 : 0.98,
    W < 640 ? (film ? 0.12 : -0.075) : film ? 0.13 : W < 900 ? -0.05 : 0.08,
    film ? 0 : 0.12,
  );
  o.d = keep;
  R.setClearColor("#150a26");
  R.clear();
  R.render(scene, cam);
  if (S.mode === "bounce") pin("me", 0.02, 0.02, 0.02);
  if (S.mode === "bounce" || f < 0.3) {
    pin("rad", 0.33, 0, 0.33);
    pin("con", 0.6, 0, 0.6);
  }
}
