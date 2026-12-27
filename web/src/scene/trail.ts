// A glowing line through many points. Each segment is one rounded shape, sized in screen pixels.
import * as T from "three";
import type { Point } from "../state";
import { U } from "./gl";

export class Trail {
  readonly m = new T.Group();
  private readonly a: Float32Array;
  private readonly g: T.InstancedBufferGeometry;
  private readonly b: T.InstancedInterleavedBuffer;

  private readonly fade = { value: 1 };
  private readonly mid = { value: 0 };
  private readonly thick: { value: number };

  /** 0 hides the line, 1 shows it. */
  set alpha(v: number) {
    this.fade.value = v;
  }
  /** Thickness, in pixels. */
  set px(v: number) {
    this.thick.value = v;
  }
  /** For a line with depth: how far the camera is from its middle. Nearer parts are brighter. */
  set middle(v: number) {
    this.mid.value = v;
  }

  /**
   * max: most segments. px: thickness. Then the colours: newest end, oldest end, outline.
   * deep: for a long tangle. Older and more distant parts sink into the old colour, and lose their outline.
   */
  constructor(private readonly max: number, px: number, newest: string, oldest: string, rim: string, deep = false) {
    this.a = new Float32Array(max * 7);
    this.thick = { value: px };
    const g = (this.g = new T.InstancedBufferGeometry());
    g.setAttribute("position", new T.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.b = new T.InstancedInterleavedBuffer(this.a, 7);
    this.b.setUsage(T.DynamicDrawUsage);
    g.setAttribute("A", new T.InterleavedBufferAttribute(this.b, 3, 0));
    g.setAttribute("B", new T.InterleavedBufferAttribute(this.b, 3, 3));
    g.setAttribute("G", new T.InterleavedBufferAttribute(this.b, 1, 6));
    g.instanceCount = 0;
    const layer = (edge: 0 | 1) =>
      new T.Mesh(
        g,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: {
            uEdge: { value: edge },
            uDeep: { value: deep ? 1 : 0 },
            uA: this.fade,
            uMid: this.mid,
            uRes: U.uRes,
            uPx: this.thick,
            uN: { value: new T.Color(newest) },
            uO: { value: new T.Color(oldest) },
            uE: { value: new T.Color(rim) },
          },
          vertexShader: `attribute vec3 A,B;attribute float G;uniform vec2 uRes;uniform float uPx,uDeep,uMid;varying vec2 vP;varying float vL,vG,vW,vD;
      void main(){vec4 a=projectionMatrix*modelViewMatrix*vec4(A,1.),b=projectionMatrix*modelViewMatrix*vec4(B,1.);
       if(a.w<.02||b.w<.02){gl_Position=vec4(9.,9.,9.,1.);return;}
       vec3 na=a.xyz/a.w,nb=b.xyz/b.w;vec2 pa=na.xy*uRes*.5,pb=nb.xy*uRes*.5,d=pb-pa;float L=length(d);d=L>.01?d/L:vec2(1.,0.);
       float w=uPx*mix(.62,1.,G);vD=1.;if(uDeep>.5){vD=clamp(.5-(a.w-uMid)*.5,0.,1.);w=uPx*mix(.38,1.,pow(G,3.))*mix(.7,1.15,vD);}float pad=w+1.5;float x=mix(-pad,L+pad,position.x);float y=position.y*pad;
       vec2 s=pa+d*x+vec2(-d.y,d.x)*y;vP=vec2(x,y);vL=L;vG=G;vW=w;gl_Position=vec4(s/uRes*2.,mix(na.z,nb.z,position.x),1.);}`,
          fragmentShader: `uniform float uEdge,uDeep,uA;uniform vec3 uN,uO,uE;varying vec2 vP;varying float vL,vG,vW,vD;
      void main(){float d=length(vP-vec2(clamp(vP.x,0.,vL),0.));float w=uEdge>.5?vW:vW*.6;float a=smoothstep(w+.6,w-.6,d);if(a<.01)discard;
       if(uDeep>.5){vec3 c=mix(uO,uN,smoothstep(0.,.8,vG));if(uEdge>.5)c=mix(vec3(.98,.55,.3),uE,vG*vG);gl_FragColor=vec4(c,a*uA);return;}
       gl_FragColor=vec4(uEdge>.5?uE:mix(uO,uN,smoothstep(0.,1.,vG)),a*uA);}`,
        }),
      );
    const outline = layer(1), line = layer(0);
    outline.renderOrder = 1;
    line.renderOrder = 2;
    outline.frustumCulled = line.frustumCulled = false;
    this.m.add(outline, line);
  }

  /** Draws this line over another one. */
  above(other: Trail) {
    this.m.children.forEach((c, i) => (c.renderOrder = other.m.children[1].renderOrder + 0.2 + i * 0.2));
  }

  /** Draws several separate lines, in one colour. If there are too many points, the oldest are left out. */
  pieces(all: Point[][]) {
    const a = this.a;
    let left = this.max, o = 0;
    for (let k = all.length - 1; k >= 0 && left; k--)
      for (let i = all[k].length - 1; i > 0 && left; i--, left--) {
        a.set(all[k][i - 1], o);
        a.set(all[k][i], o + 3);
        a[o + 6] = 1;
        o += 7;
      }
    this.g.instanceCount = this.max - left;
    this.b.needsUpdate = true;
  }

  /** Draws n points, asking f for each one, oldest first. */
  set(n: number, f: (i: number) => Point) {
    n = Math.min(n, this.max + 1);
    const a = this.a;
    let o = 0;
    let p = n ? f(0) : ([0, 0, 0] as Point);
    for (let i = 1; i < n; i++) {
      const q = f(i);
      a[o++] = p[0];
      a[o++] = p[1];
      a[o++] = p[2];
      a[o++] = q[0];
      a[o++] = q[1];
      a[o++] = q[2];
      a[o++] = i / n;
      p = q;
    }
    this.g.instanceCount = Math.max(0, n - 1);
    this.b.needsUpdate = true;
  }
}
