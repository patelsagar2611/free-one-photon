// Plays a round in the browser, with the same rules the server will use.
import { TICKS_PER_SECOND } from "@free-one-photon/shared/limits";
import { addTaps, newRound, tick, type Round } from "@free-one-photon/shared/round";
import { roundQueue, saved } from "./state";

export let round: Round = newRound(saved.freed + 1);
/** Years as shown on screen. Follows round.years smoothly. */
export let years = 0;
/** Time ran in the latest tick. */
export let moving = false;

let waiting = 0;

export function nextRound() {
  round = newRound(saved.freed + 1);
  years = waiting = 0;
  moving = false;
  roundQueue.length = 0;
}

export const tap = () => addTaps(round, 1);

/** Runs the rules for dt seconds of real time. */
export function run(dt: number) {
  // after a pause, such as a hidden tab, don't try to catch up
  waiting += Math.min(dt, 0.5);
  while (waiting >= 1 / TICKS_PER_SECOND) {
    waiting -= 1 / TICKS_PER_SECOND;
    const points = tick(round, Math.random);
    moving = points.length > 0;
    roundQueue.push(...points);
  }
  years += (round.years - years) * (1 - Math.exp(-dt * 9));
  if (round.years - years < 5) years = round.years;
}
