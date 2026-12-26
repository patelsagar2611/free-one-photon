// Starts everything and runs the frame loop.
import { FLAG_ENABLED } from "@free-one-photon/shared/limits";
import { draw, pace } from "./scene/draw";
import * as solo from "./solo";
import { listen } from "./score";
import { S, saved } from "./state";
import { tick } from "./story";
import { bounce, look } from "./ui";

let last = performance.now();
let clock = 0;

/** The flag experiment. Its code is only loaded when it is switched on. */
let flag: typeof import("./flag") | null = null;
const wanted = new URLSearchParams(location.search).get("flag");
if (wanted === "1" || (wanted !== "0" && FLAG_ENABLED)) import("./flag").then((m) => (flag = m));

function step(dt: number, elapsed = dt) {
  clock += dt;
  tick(dt, elapsed);
  listen(dt);
  draw(clock, dt);
  flag?.frame();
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
