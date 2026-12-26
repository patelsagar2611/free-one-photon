// The flag: guess where the light will come out. Optional, and it only appears after a few photons.
import { angle, type Guess } from "@free-one-photon/shared/badges";
import { FLAG_FROM, FLAG_LOCK } from "@free-one-photon/shared/limits";
import * as T from "three";
import { $, calm } from "./dom";
import { S, save, saved, type Mode, type Point } from "./state";
import { R, cam, win } from "./scene/gl";
import { dots, place } from "./scene/sprites";
import { head, over } from "./scene/sun";
import { Trail } from "./scene/trail";
import { round } from "./solo";
import { thud } from "./sound";
import { say } from "./ui";

const v = new T.Vector3(), exit = new T.Vector3();
let flag: T.Vector3 | null = null;
let locked = false;
/** The next tap on the Sun plants the flag. */
let planting = false;
/** It was planted before the photon first left the core. */
let early = false;
/** Degrees between the flag and the place the light came out. */
let miss = 0;

/* ---------- what is drawn ---------- */
const pole = new Trail(1, 5, "#ffffff", "#ffffff", "#2e0400");
const cloth = dots(
  1,
  "uniform float uT,uLock;void main(){vec2 q=gl_PointCoord;float wave=.035*sin(q.x*9.-uT*5.)*smoothstep(.5,1.,q.x);q.y+=wave;float x=(q.x-.5)*2.,h=.21*(1.-x);if(x<0.||x>1.||abs(q.y-.29)>h+.012)discard;float edge=smoothstep(h-.035,h-.015,abs(q.y-.29));if(x<.05||edge>.5){gl_FragColor=vec4(.18,.015,0.,1.);return;}gl_FragColor=vec4(mix(vec3(.13,.78,.62),vec3(1.,.8,.25),uLock),1.);}",
  "uniform vec2 uRes;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=max(64.,92.*uRes.y/900.);}",
  { uLock: { value: 0 } },
);
cloth.renderOrder = 5;
/** The line over the surface, from the flag to the exit. */
const STEPS = 48;
const line = new Trail(STEPS, 5, "#ffffff", "#22c79e", "#2e0400");
const group = new T.Group();
group.add(line.m, pole.m, cloth);
group.visible = false;
over.add(group);

/** A word pinned to a place. The shared ones in labels.ts would leave traces of the flag there. */
const tag = document.createElement("span");
tag.className = "tag";
tag.hidden = true;
$("tags").append(tag);
function pin(text: string, p: Point) {
  v.set(...p).project(cam);
  tag.hidden = !text || v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
  if (tag.textContent !== text) tag.textContent = text;
  tag.style.transform = `translate(${Math.min((v.x * 0.5 + 0.5) * win.w + 14, win.w - 90)}px,${(-v.y * 0.5 + 0.5) * win.h - 10}px)`;
}

/* ---------- the button at the side ---------- */
const button = $<HTMLButtonElement>("flag-b");
const result = document.createElement("p");
result.id = "flag-result";
$("sum").after(result);

let quiet = 0;
/** Words next to the button. They go away by themselves after a few seconds, if asked to. */
function hint(text: string, seconds = 0) {
  clearTimeout(quiet);
  say("flag-hint", text);
  $("flag-hint").hidden = !text;
  if (seconds) quiet = window.setTimeout(() => hint(""), seconds * 1000);
}
function setPlanting(on: boolean) {
  planting = on;
  button.setAttribute("aria-pressed", String(on));
}

/* ---------- planting ---------- */
function plant(at: T.Vector3) {
  if (S.mode !== "round" || locked || round.out) return;
  flag = at.clone().normalize();
  early = round.furthest < 0.25;
  setPlanting(false);
  hint("Planted. Press the flag again to move it.", 3.5);
  thud();
}

/** Where a tap on the screen meets the surface of the Sun. From inside, that is the far wall. */
function touch(x: number, y: number) {
  const ray = new T.Raycaster();
  ray.setFromCamera(new T.Vector2((x / win.w) * 2 - 1, 1 - (y / win.h) * 2), cam);
  const { origin: o, direction: d } = ray.ray, b = o.dot(d), c = o.lengthSq() - 1, h = b * b - c;
  if (h < 0) return null;
  const near = -b - Math.sqrt(h), t = near > 0 ? near : -b + Math.sqrt(h);
  return t > 0 ? o.clone().addScaledVector(d, t) : null;
}

if (R) {
  // a tap plants. A drag looks around, as always
  const cv = $("gl");
  let from: [x: number, y: number, t: number] | null = null, fingers = 0;
  cv.addEventListener("pointerdown", (e) => {
    fingers++;
    from = fingers === 1 && !e.button ? [e.clientX, e.clientY, performance.now()] : null;
  });
  cv.addEventListener("pointercancel", () => ((fingers = 0), (from = null)));
  cv.addEventListener("pointerup", (e) => {
    fingers = Math.max(0, fingers - 1);
    if (planting && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 9 && performance.now() - from[2] < 500) {
      const p = touch(e.clientX, e.clientY);
      if (p) plant(p);
    }
    from = null;
  });
}
button.onclick = (e) => {
  if (locked) return;
  if (!e.detail) {
    // from the keyboard, where you can't point at the Sun: plant it above the photon
    const p = new T.Vector3(...(R ? head : round.pos));
    plant(p.length() > 0.02 ? p : new T.Vector3(0.6, 0.35, 0.7));
    return;
  }
  setPlanting(!planting);
  hint(planting ? "Tap the Sun where you think the light will come out." : "");
};

/** How good the guess was, or null without a flag. */
export function guess(exit: Point): Guess | null {
  return flag ? { off: angle([flag.x, flag.y, flag.z], exit), early } : null;
}

/* ---------- every frame ---------- */
let was: Mode | null = null;
let current = round;

/** Call after drawing. */
export function frame() {
  if (round !== current) {
    current = round;
    flag = null;
    locked = early = false;
    setPlanting(false);
    hint("");
  }
  if (S.mode === "escape" && was !== "escape" && flag) {
    exit.set(...round.pos);
    miss = Math.round((flag.angleTo(exit) * 180) / Math.PI);
  }
  was = S.mode;
  if (!locked && round.furthest >= FLAG_LOCK) {
    locked = true;
    setPlanting(false);
    hint(flag ? "Your flag is locked in." : "", 3);
  }

  // the button. Once it's too late, it stays only if there is a flag
  const open = !!R && S.mode === "round" && saved.freed + 1 >= FLAG_FROM && (!locked || !!flag);
  if (button.hidden === open) {
    button.hidden = !open;
    if (!open) hint("");
    else if (!saved.flagTold && !flag) {
      saved.flagTold = true;
      save();
      hint("New: guess where the light will come out.", 7);
    }
  }
  const state = locked ? "locked" : flag ? "planted" : "";
  if (button.dataset.state !== state) {
    button.dataset.state = state;
    button.setAttribute("aria-label", locked ? "Your flag is locked in" : flag ? "Move your flag" : "Plant a flag");
  }
  if (S.mode === "end") say("flag-result", flag ? `Your flag was ${miss} degrees off. ${verdict(miss)}` : "");

  // the flag itself, which leaves with the last moment of the escape
  const e = S.mode === "escape" ? S.e : 0, fade = calm ? 1 : Math.min(1, Math.max(0, (3.3 - e) / 0.5));
  group.visible = !!flag && (S.mode === "round" || S.mode === "escape") && fade > 0;
  tag.hidden = true;
  if (!flag || !group.visible) return;
  const foot: Point = [flag.x, flag.y, flag.z], top: Point = [flag.x * 1.13, flag.y * 1.13, flag.z * 1.13];
  pole.set(2, (i) => (i ? top : foot));
  pole.alpha = fade;
  place(cloth, top);
  cloth.visible = fade > 0.5;
  cloth.material.uniforms.uLock.value = locked ? 1 : 0;

  // draw the line across the surface to the exit
  const grown = calm ? 1 : Math.min(1, Math.max(0, (e - 0.5) / 1));
  line.m.visible = e > 0 && grown > 0;
  line.alpha = fade;
  if (line.m.visible) {
    const angle = flag.angleTo(exit), s = Math.sin(angle), n = 2 + Math.floor(grown * (STEPS - 1));
    const at = (k: number): Point => {
      if (s < 1e-3) return [exit.x, exit.y, exit.z];
      v.copy(flag!).multiplyScalar(Math.sin((1 - k) * angle) / s).addScaledVector(exit, Math.sin(k * angle) / s);
      return [v.x * 1.01, v.y * 1.01, v.z * 1.01];
    };
    line.set(n, (i) => at((i / (n - 1)) * grown));
    if (fade > 0.9) pin(`${miss}° off`, at(0.5 * grown));
  }
}

/** A blind guess is 90 degrees off on average, and a late one about 28. */
const verdict = (d: number) => (d <= 10 ? "Astonishing." : d <= 30 ? "Very close." : d <= 60 ? "Not bad. A blind guess is usually about 90 off." : "The light had other plans.");
