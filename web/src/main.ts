// Starts everything and runs the frame loop.
import { icon } from "./badges";
import { countVisit } from "./count";
import { frame as drawFlag } from "./flag";
import { draw, pace } from "./scene/draw";
import * as solo from "./solo";
import { listen } from "./score";
import { S, saved } from "./state";
import { tick } from "./story";
import { enter, invite } from "./together";
import { bounce, look } from "./ui";

let last = performance.now();
let clock = 0;

/** An open popup holds the escape and the ride still. A round needs no help: it stops when nobody pushes. */
const held = () => (S.mode === "escape" || S.mode === "ride") && !!document.querySelector("dialog[open]");

function step(dt: number, elapsed = dt) {
  if (held()) return;
  clock += dt;
  tick(dt, elapsed);
  listen(dt);
  draw(clock, dt);
  drawFlag();
}

function loop(now: number) {
  const ms = Math.max(0, now - last);
  last = now;
  pace(ms);
  step(Math.min(0.05, ms / 1000), ms / 1000);
  requestAnimationFrame(loop);
}

// For trying things out from the browser console.
Object.assign(window, { game: { S, saved, solo, step, bounce, look } });

// The opening is only for a first visit
if (saved.seen) S.mode = "round";
look();
if (new URLSearchParams(location.search).has("shared")) enter("link");
else invite();
icon();
countVisit();
requestAnimationFrame(loop);
