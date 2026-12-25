// Starts everything and runs the frame loop.
import { draw, pace } from "./scene/draw";
import { S } from "./state";
import { skipShow, startSkip, tick } from "./story";
import { bounce, look } from "./ui";

let last = performance.now();
let clock = 0;

function step(dt: number) {
  clock += dt;
  tick(dt);
  draw(clock, dt);
}

function loop(now: number) {
  pace(now - last);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  requestAnimationFrame(loop);
}

// For trying things out from the browser console.
Object.assign(window, { game: { S, step, bounce, startSkip, look, skipShow } });

look();
requestAnimationFrame(loop);
