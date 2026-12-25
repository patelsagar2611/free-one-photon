// The renderer, and the pieces every scene shares.
import * as T from "three";
import { $ } from "../dom";

function start() {
  try {
    const r = new T.WebGLRenderer({ canvas: $("gl"), antialias: true, powerPreference: "high-performance" });
    r.autoClear = false;
    return r;
  } catch {
    return null;
  }
}

/** Null when the device can't do WebGL. The buttons and numbers still work. */
export const R: T.WebGLRenderer | null = start();

/** Random texture used by most of the shaders. */
export const NOISE = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;

/** Shared by every shader: time in seconds, and the canvas size in real pixels. */
export const U = { uT: { value: 0 }, uRes: { value: new T.Vector2(1, 1) } };

export const cam = new T.PerspectiveCamera(42, 1, 0.01, 6000);

/** Window size in CSS pixels. */
export const win = { w: 1, h: 1 };

const quadVS = "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}";

/** A scene that is one shader filling the whole screen. */
export function quad(fs: string, u: T.ShaderMaterialParameters["uniforms"]) {
  const s = new T.Scene();
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({ vertexShader: quadVS, fragmentShader: fs, uniforms: { ...U, ...u }, depthTest: false, depthWrite: false }),
  );
  m.frustumCulled = false;
  s.add(m);
  return s;
}
