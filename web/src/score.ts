// Decides what you hear, by watching the game. Nothing in the game depends on this file.
import { near } from "./near";
import { S, type Mode } from "./state";
import { gas } from "./scene/follow";
import { R } from "./scene/gl";
import { moving, round } from "./solo";
import { shared } from "./together";
import { beat, chime, chord, climb, fall, furnace, home, ignite, layer, miss, settle, sounding, throat } from "./sound";

/** The shared photon gets out in its own view, but it should sound the same. */
const mode = (): Mode => (S.mode === "shared" && shared.out ? "escape" : S.mode);

/** The rumble stops dead for this long, and then the chord comes. */
const SILENCE = 0.45;
/** Places on the way to Earth, as a share of the trip. */
const ORBITS: [u: number, note: number][] = [[0.384, 13], [0.722, 15]];

let was: Mode | null = null;
let misses = 0, fallen = Infinity, u = 0;
/*
 * The sound follows the photon the way the camera does: smoothly, and a little behind. Reacting to
 * every jitter would sound nervous, not tense.
 */
/** Depth, smoothed. 0 is the centre, 1 the surface. */
let depth = 0;
/** Which way it has been heading lately, in Sun radii a second. */
let heading = 0;
/** 1 while the melody climbs, -1 while it sinks. It only turns when the photon really has. */
let way = 1;
let step = 0, until = 0, push = 0;
const TURN = 0.012;
const toward = (from: number, to: number, seconds: number, dt: number) => from + (to - from) * (1 - Math.exp(-dt / seconds));
let rung = false;
/** A boost was running in the last frame. */
let raced = false;
let current = round;

/** Call every frame, after the game has moved. */
export function listen(dt: number) {
  const changed = mode() !== was;
  if (changed && mode() === "escape") rung = false;
  // keep up with what happened while the sound was off, so it doesn't all play at once later
  const missed = near.misses.length > misses, fell = near.fallAge < fallen, passed = ORBITS.find(([at]) => u < at && S.u >= at);
  misses = near.misses.length;
  fallen = near.fallAge;
  const arrived = changed && mode() === "end" && was !== null;
  was = mode();
  u = S.u;
  if (!sounding()) return;

  if (mode() === "intro") {
    layer("rumble", 0.9, 1.5);
    furnace(420);
    layer("hum", 0, 0.5);
  } else if (mode() === "round") {
    const r = R ? near.r : Math.hypot(...round.pos), inside = R ? gas : 1 - r;
    // thick and close in the gas, thin and far away once you can see the Sun from outside
    layer("rumble", 0.15 + 0.4 * inside, 0.8);
    furnace(170 + 250 * inside);
    layer("hum", moving ? 0.3 : 0, moving ? 0.5 : 0.9);

    if (current !== round) {
      current = round;
      depth = heading = step = 0;
      way = 1;
    }
    const old = depth;
    depth = toward(depth, r, 0.9, dt);
    if (moving && dt > 0) heading = toward(heading, (depth - old) / dt, 1.3, dt);
    if (heading > TURN) way = 1;
    else if (heading < -TURN) way = -1;
    push = toward(push, moving ? 1 : 0, moving ? 0.5 : 0.35, dt);
    throat(650 + 1500 * depth * depth);

    // tension: hardly there near the centre, and all around you at the edge
    const tense = Math.min(1, Math.max(0, (depth - 0.15) / 0.75));
    climb((heading * 2 + way * (0.015 + 0.05 * tense)) * push, push * (0.25 + 0.75 * tense), dt);

    // the beat climbs or sinks one step at a time, and quickens towards the edge
    until -= dt;
    if (moving && until <= 0) {
      step += way;
      beat(step, tense);
      until = 0.62 - 0.4 * tense;
    }
    if (fell) fall();
    else if (missed) miss();
  } else if (mode() === "escape") {
    layer("rumble", 0, 0.05);
    layer("hum", 0, 0.05);
    if (S.e >= SILENCE && !rung) {
      rung = true;
      chord();
    }
    if (S.e > 1.4) layer("space", 0.8, 3);
  } else if (mode() === "shared") {
    const racing = shared.boosting, done = shared.boostDone;
    layer("rumble", racing ? 0.55 : 0.2, racing ? 0.4 : 1);
    furnace(racing ? 420 : 190);
    throat(racing ? 900 + 1500 * done : 700);
    layer("hum", racing ? 0.5 : shared.still < 0.3 ? 0.3 : 0, racing ? 0.2 : 0.6);
    if (racing && !raced) ignite(shared.boostMine);
    if (!racing && raced) settle();
    // an endless climb, however short or long it is, with a beat that quickens
    climb(racing ? 0.3 + 0.35 * done : 0, racing ? 0.9 : 0, dt);
    until -= dt;
    if (racing && until <= 0) {
      beat(++step, 0.6 + 0.4 * done);
      until = 0.24 - 0.1 * done;
    }
    raced = racing;
  } else if (mode() === "ride") {
    layer("rumble", 0, 0.3);
    layer("hum", 0, 0.3);
    layer("space", 1, 2);
    if (passed) chime(passed[1]);
  }
  if (mode() !== "round" && mode() !== "shared") {
    push = 0;
    climb(0, 0, dt);
  }
  if (mode() === "end") {
    layer("space", 0, 2);
    layer("wind", 0.8, 3);
    if (arrived) home();
  } else layer("wind", 0, 1.2);
  if (mode() === "intro" || mode() === "round" || mode() === "shared") layer("space", 0, 1);
}
