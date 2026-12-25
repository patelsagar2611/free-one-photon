// Starts everything and runs the frame loop.
import { draw, pace } from "./scene/draw";
import * as solo from "./solo";
import { S, saved } from "./state";
import { tick } from "./story";
import { bounce, look } from "./ui";

let last = performance.now();
let clock = 0;

function step(dt: number, elapsed = dt) {
  clock += dt;
  tick(dt, elapsed);
  draw(clock, dt);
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
requestAnimationFrame(loop);
