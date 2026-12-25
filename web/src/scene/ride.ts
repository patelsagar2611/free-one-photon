// View 3: riding the light to Earth. 1000 units = Sun to Earth, with everything to scale.
// The photon stays still and the Sun and Earth move past it.
import * as T from "three";
import { calm } from "../dom";
import { S, type Point } from "../state";
import { aim, idle, type Orbit } from "./camera";
import { NOISE, U, cam } from "./gl";
import { pin } from "./labels";
import land from "./land.png?inline";
import { dots, halo, photon, place, raw } from "./sprites";
import { ball, stars, sunMat } from "./sun";
import { Trail } from "./trail";

const SUN = 4.65, EARTH = 0.0426, MERCURY = 387, VENUS = 723;

const scene = new T.Scene();
const sun = new T.Mesh(ball, sunMat(0));
const sunGlow = halo(15, "#ff8a3a");
const light = photon(120);
const world = new T.Group();
sun.scale.setScalar(SUN);

const map = new T.TextureLoader().load(land);
map.wrapS = T.RepeatWrapping;
map.minFilter = T.LinearFilter;
const earth = new T.Mesh(
  ball,
  new T.ShaderMaterial({
    uniforms: { ...U, uL: { value: map } },
    vertexShader: "varying vec3 vN;void main(){vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      NOISE +
      `varying vec3 vN;uniform sampler2D uL;uniform float uT;void main(){vec3 n=normalize(vN);float a=.35;float y=n.y*cos(a)+n.z*sin(a),z=-n.y*sin(a)+n.z*cos(a);
    float la=asin(clamp(y,-1.,1.)),lo=1.361+atan(n.x,z);vec3 e=vec3(cos(la)*cos(lo),y,cos(la)*sin(lo));
    float L=smoothstep(.35,.65,texture2D(uL,vec2(lo/6.28318+.5,la/3.14159+.5)).r);float t=fbm(e*6.);
    vec3 sea=mix(vec3(.05,.24,.5),vec3(.1,.45,.68),t);float dry=smoothstep(.62,.12,abs(abs(la)-.42)*2.2)*smoothstep(.35,.6,t+.08);
    vec3 land=mix(vec3(.16,.4,.17),vec3(.8,.63,.37),dry);land=mix(land,vec3(.95),smoothstep(1.13,1.25,abs(la)));vec3 c=mix(sea,land,L);
    float cl=smoothstep(.5,.72,fbm(e*4.2+vec3(uT*.01)+fbm(e*3.)*1.5));c=mix(c,vec3(1.),cl*.82);float d=max(0.,n.z);c*=.12+.98*pow(d,.6);c+=vec3(.3,.6,1.)*pow(1.-d,3.)*.7;gl_FragColor=vec4(c,1.);}`,
  }),
);
earth.scale.setScalar(EARTH);
const earthGlow = halo(EARTH * 1.5, "#2f6fc0");
const spark = photon(26);

const ring = (r: number) => {
  const p: T.Vector3[] = [];
  for (let i = 0; i <= 900; i++) {
    const a = (i / 900) * 6.28318;
    p.push(new T.Vector3(Math.sin(a) * r, -26, -Math.cos(a) * r));
  }
  return new T.Line(new T.BufferGeometry().setFromPoints(p), new T.LineBasicMaterial({ color: "#cdb4ff", transparent: true, opacity: 0.5 }));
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
    o.y += ((back ? Math.PI - 0.32 : 0.26) - o.y) * (1 - Math.exp(-dt * (back ? 0.5 : 0.75)));
    o.p += ((back ? 0.13 : 0.16) - o.p) * (1 - Math.exp(-dt));
  }
  const keep = o.d;
  o.d = o.d * (1 - en) + 0.17 * en;
  aim(o, ORIGIN, 1, 0.08);
  o.d = keep;

  spark.visible = en < 0.35;
  light.material.uniforms.uSize.value = 120 * (1 - en * 0.55);
  dust.material.uniforms.uFade.value = 1 - en;
  dust.material.uniforms.uO.value.z = calm ? 0 : t * 9;
  beam.set(2, (i) => (i ? [0, 0, 0] : [0, 0, 2.2 * (1 - en) + 0.05]));
  R.setClearColor("#150a26");
  R.clear();
  R.render(scene, cam);

  if (en < 0.1)
    for (const [id, r, angles] of ORBIT_LABELS)
      for (const a of angles) if (pin(id, Math.sin(a) * r, -26, s - Math.cos(a) * r)) break;
  if (en < 0.5) pin("ear", ...ahead);
  if (S.u > 0.03 && en < 0.1) pin("sun", 0, 0, s);
}
