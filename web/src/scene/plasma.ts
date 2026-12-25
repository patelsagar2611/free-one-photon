// The hot gas behind the photon. Drawn small, then stretched to fill the screen.
import * as T from "three";
import { NOISE, cam, quad } from "./gl";

export const small = new T.WebGLRenderTarget(4, 4);

export const plasmaU = {
  uR: { value: new T.Matrix3() },
  uAsp: { value: 1 },
  uOff: { value: new T.Vector3() },
  uKick: { value: 0 },
};

const plasma = quad(
  NOISE +
    `varying vec2 vUv;uniform float uT,uAsp,uKick;uniform mat3 uR;uniform vec3 uOff;
  void main(){vec2 q=(vUv-.5)*2.;vec3 d=uR*normalize(vec3(q.x*uAsp*.42,q.y*.42,-1.));
   vec3 p=d*2.6+uOff*.06;float w=fbm(p*1.3+vec3(0,uT*.05,0));
   float a=fbm(p*1.7+vec3(w*2.6,w*1.4,-uT*.07));float v=1.-abs(2.*fbm(p*2.6+a*2.2+uT*.03)-1.);
   float r=length(q*vec2(.8,.95));float heat=a*.75+pow(v,5.)*.42-r*.24+.27+uKick*.12;
   vec3 c=mix(vec3(.93,.27,.07),vec3(1.,.5,.12),smoothstep(.12,.42,heat));c=mix(c,vec3(1.,.74,.24),smoothstep(.36,.66,heat));c=mix(c,vec3(1.,.95,.72),smoothstep(.62,.98,heat));
   gl_FragColor=vec4(c,1.);}`,
  plasmaU,
);

/** The gas as a picture, to be painted onto something. */
export const gasPicture = { value: small.texture };
const stretch = quad("varying vec2 vUv;uniform sampler2D uM;void main(){gl_FragColor=texture2D(uM,vUv);}", { uM: gasPicture });

/** Makes the picture of the gas, seen the way the camera is looking. */
export function paintGas(R: T.WebGLRenderer) {
  plasmaU.uR.value.setFromMatrix4(cam.matrixWorld);
  R.setRenderTarget(small);
  R.clear();
  R.render(plasma, cam);
  R.setRenderTarget(null);
}

/** Fills the whole screen with gas. */
export function drawGas(R: T.WebGLRenderer) {
  paintGas(R);
  R.render(stretch, cam);
}
