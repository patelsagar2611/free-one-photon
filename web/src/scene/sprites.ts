// Soft round shapes that always face the camera: the photon, flashes, particles and glows.
import * as T from "three";
import type { Point } from "../state";
import { U } from "./gl";

export type Dots = T.Points<T.BufferGeometry, T.ShaderMaterial>;
type Uniforms = Record<string, T.IUniform>;

/** A cloud of round points. Each has a position and one spare number, k, for its shader to use. */
export function dots(count: number, fs: string, vs: string, extra: Uniforms = {}): Dots {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(new Float32Array(count * 3), 3));
  g.setAttribute("k", new T.BufferAttribute(new Float32Array(count), 1));
  const m = new T.Points(
    g,
    new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.NormalBlending, uniforms: { ...U, ...extra }, vertexShader: vs, fragmentShader: fs }),
  );
  m.frustumCulled = false;
  return m;
}

/** The raw numbers behind a cloud of points. */
export const raw = (m: Dots, name: "position" | "k") => (m.geometry.attributes[name] as T.BufferAttribute).array as Float32Array;

/** Moves a single point, such as the photon. */
export function place(m: Dots, p: Point) {
  raw(m, "position").set(p);
  m.geometry.attributes.position.needsUpdate = true;
}

/** Vertex shader for points that keep the same size on screen at any distance. */
export const FIXED_SIZE = "uniform float uSize;uniform vec2 uRes;attribute float k;varying float vK;void main(){vK=k;vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=uSize*uRes.y/900.;}";

const photonFS = `varying float vK;uniform float uT;void main(){vec2 q=(gl_PointCoord-.5)*2.;float r=length(q);if(r>1.)discard;float a=atan(q.y,q.x);
    float ray=pow(max(0.,cos(a*2.+uT*.6)),40.)*smoothstep(1.,.1,r)*.8+pow(max(0.,cos(a*2.+.785-uT*.4)),60.)*smoothstep(.7,.1,r)*.5;
    float halo=exp(-r*r*7.);float core=smoothstep(.2,.13,r);vec3 c=mix(vec3(.36,.14,.95),vec3(1.),max(core,ray*.9));
    float al=max(core,max(halo*.85,ray));gl_FragColor=vec4(c,al*smoothstep(1.,.8,r));}`;

export function photon(size: number) {
  const m = dots(1, photonFS, FIXED_SIZE, { uSize: { value: size } });
  m.renderOrder = 3;
  return m;
}

/** A soft glow with no upper size limit, unlike points. */
export function halo(size: number, colour: string) {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { uS: { value: size }, uC: { value: new T.Color(colour) } },
      vertexShader: "uniform float uS;varying vec2 q;void main(){q=position.xy;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);v.xy+=position.xy*uS;gl_Position=projectionMatrix*v;}",
      fragmentShader: "uniform vec3 uC;varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(uC*exp(-r*r*5.)*smoothstep(1.,.6,r),1.);}",
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}
