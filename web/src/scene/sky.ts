// The view from Earth: Sun, clouds, hills and water.
import { NOISE, cam, quad } from "./gl";
import type { WebGLRenderer } from "three";

export const skyU = { uAsp: { value: 1 }, uBeam: { value: 0 } };

const sky = quad(
  NOISE +
    `varying vec2 vUv;uniform float uT,uAsp,uBeam;
  float hill(float x,float s,float h){return h+.055*sin(x*2.3*s+s)+.03*sin(x*5.1*s+s*3.);}
  void main(){vec2 p=vec2((vUv.x-.5)*uAsp,vUv.y);vec2 s=vec2(min(.42,uAsp*.28),uAsp<.8?.56:.73);float d=length(p-s);
   vec3 c=mix(vec3(1.,.9,.66),vec3(.44,.8,.87),smoothstep(.25,.95,vUv.y));
   c=mix(c,vec3(1.,.95,.75),exp(-d*4.2)*.85);
   float cl=smoothstep(.52,.75,fbm(vec3(p.x*2.2+uT*.012,p.y*7.,3.)))*smoothstep(.35,.6,vUv.y);c=mix(c,vec3(1.,.98,.92),cl*.55);
   float a=atan(p.y-s.y,p.x-s.x);c+=vec3(1.,.8,.4)*.05*(.5+.5*sin(a*14.+uT*.15))*exp(-d*2.4);
   c=mix(c,vec3(1.,.99,.9),smoothstep(.074,.07,d));
   float sea=.31;
   float h1=hill(p.x+1.3,1.,.385);c=mix(c,vec3(.36,.66,.7),smoothstep(h1+.002,h1,p.y));
   float h2=hill(p.x+4.1,1.6,.335);c=mix(c,vec3(.16,.5,.55),smoothstep(h2+.002,h2,p.y));
   if(p.y<sea){float z=(sea-p.y);vec3 w=mix(vec3(.5,.82,.84),vec3(.24,.66,.72),smoothstep(0.,.32,z));
    float g=vn(vec3(p.x*18./(z*4.+.3),z*120./(z*5.+.4),uT*.9));float band=exp(-pow((p.x-s.x)/(.05+z*.75),2.));
    w=mix(w,vec3(1.,.96,.8),smoothstep(.55,.72,g)*band*.95);w=mix(w,vec3(.7,.92,.92),smoothstep(.74,.8,g)*.25);c=w;}
   vec2 dir=normalize(vec2(-.02,.1)-s);float al=dot(p-s,dir),of=abs(dot(p-s,vec2(-dir.y,dir.x)));
   c=mix(c,vec3(1.,.98,.86),uBeam*smoothstep(.05,0.,of-al*.05)*step(0.,al)*.6*exp(-al*.6));
   gl_FragColor=vec4(c,1.);}`,
  skyU,
);

/** Starts the arrival again, without the beam. */
export const resetSky = () => (skyU.uBeam.value = 0);

export function drawSky(R: WebGLRenderer, dt: number) {
  skyU.uBeam.value += (1 - skyU.uBeam.value) * (1 - Math.exp(-dt * 1.5));
  R.render(sky, cam);
}
