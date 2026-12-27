// The order of things: opening, round, escape, ride, result, next photon.
import { AVERAGE_YEARS } from "@free-one-photon/shared/physics";
import { earned, earnedSoFar } from "@free-one-photon/shared/badges";
import { rarity } from "@free-one-photon/shared/rarity";
import { count } from "./count";
import { $, calm } from "./dom";
import { award, awardNow, icon, newRoundBadges, roundBadges, showEarned } from "./badges";
import { guess } from "./flag";
import { S, history, remember, roundQueue, save, saved } from "./state";
import { resetHead, startJoin } from "./scene/beside";
import { keepView } from "./scene/camera";
import { R } from "./scene/gl";
import { board, boarding, landAt } from "./scene/ride";
import { resetSky } from "./scene/sky";
import { clearPath, showMarks } from "./scene/sun";
import { called, home, placeOf } from "./places";
import { nextRound, round, run, story } from "./solo";
import * as together from "./together";
import { canShare, flash, look, nf, readout, roughly, say, share, up } from "./ui";

/* ---------- opening ---------- */
$("speed").onclick = () => {
  if (!saved.seen) count({ type: "opening" });
  saved.seen = true;
  save();
  const start = () => {
    const focused = document.activeElement === $("speed");
    S.mode = "round";
    look();
    icon();
    if (focused) $("bounce").focus({ preventScroll: true });
  };
  S.joined = !round.years;
  // Back from a replay, the photon is somewhere else, so cover the jump
  if (!S.joined) return flash(start);
  start();
  if (!R || calm) return;
  keepView();
  startJoin();
};

/** Plays the opening again. The round waits, exactly as it was. */
$("help").addEventListener("close", () => {
  if ($<HTMLDialogElement>("help").returnValue !== "replay" || S.mode !== "round") return;
  S.n = S.x = S.y = S.z = 0;
  resetHead();
  S.mode = "intro";
  look();
});

/* ---------- round and escape ---------- */
const ESCAPE_SECONDS = 3.4;

function escape() {
  up();
  S.mode = "escape";
  S.e = 0;
  sum = summary();
  remember({ years: round.years, taps: round.taps, exit: round.pos });
  const flag = guess(round.pos);
  award(earned(story, round.years, history(), flag));
  // now, and not after the ride, or anyone who leaves during it would be missed
  count({ type: "round", nth: saved.freed, years: round.years, taps: round.taps, badges: roundBadges(), flagOff: flag && flag.off });
  showMarks();
  say("esc", "It's out!");
  say("esc2", `After ${roughly(round.years)} years. ${rareWords() || "Next stop, Earth."}`);
  $("p-escape").style.opacity = "1";
  look();
}

/* ---------- the ride to Earth ---------- */
const TRIP = 499; // seconds light takes from the Sun to Earth
let real = false;
const setReal = (v: boolean) => {
  real = v;
  $("real").setAttribute("aria-pressed", String(v));
  say("real", v ? "Speed it up" : "Ride in real time");
};

/** The photon speeds up to its usual pace over the first seconds. */
let speed = 1;
let riding = 0;
const SPEED_UP = 5;

/** Where this one lands: with the shared photon, the country of whoever freed it. Otherwise, your own. */
let place = home();
const sharedTrip = () => together.trip.now;
together.trip.ride = startRide;
together.trip.solo = () => {
  if (round.out) fresh();
};

/** Goes straight on from the escape. The first picture of the ride is the last one of the escape. */
function startRide() {
  const smooth = !calm && !!R;
  board(smooth);
  const from = smooth ? boarding() : { u: 0, speed: 1 };
  place = sharedTrip() ? placeOf(sharedTrip()!.country) : home();
  landAt(place);
  document.body.dataset.trip = sharedTrip() ? "shared" : "";
  S.mode = "ride";
  S.u = from.u;
  S.p = (S.u / 0.995) * 0.85;
  speed = from.speed;
  riding = 0;
  setReal(false);
  rideWords();
  look();
}

function rideWords() {
  const s = Math.min(TRIP, S.u * TRIP);
  say("clock", `${(s / 60) | 0} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`);
  say(
    "rcap",
    s < 4 ? "Free at last. Nothing left to bounce off."
    : s < 193 ? "The Sun is already shrinking behind you."
    : s < 361 ? "Mercury's orbit is behind you. Venus's is next."
    : s < 485 ? "Venus's orbit is behind you. That dot ahead is Earth."
    : "Everyone you know is on that ball.",
  );
}

function rideTick(dt: number) {
  if (real) {
    S.u = Math.min(1, S.u + dt / TRIP);
    S.p = S.u < 0.995 ? S.u * 0.854 : 0.85 + ((S.u - 0.995) / 0.005) * 0.15;
  } else {
    // 34 seconds, slowing down for the arrival
    riding += dt;
    const k = Math.min(1, riding / SPEED_UP);
    S.p = Math.min(1, S.p + ((speed + (1 - speed) * k * k * k) * dt) / 34);
    S.u = S.p < 0.85 ? (S.p / 0.85) * 0.995 : 0.995 + 0.005 * (1 - Math.pow(1 - (S.p - 0.85) / 0.15, 3));
  }
  rideWords();
  if (S.p >= 1) arrive();
}

$("real").onclick = () => setReal(!real);
$("land").onclick = () => arrive(true);

/* ---------- the result ---------- */
let sum = "";

/** "Only 1 photon in 400 takes this long.", or nothing for an ordinary one. */
function rareWords() {
  const r = rarity(round.years);
  if (!r) return "";
  return `Only 1 photon in ${nf(r.oneIn)} ${r.kind === "slow" ? "takes this long" : "gets out this fast"}.`;
}

/** Shows the badge above the result, if this photon earned one. */
function badge() {
  const r = rarity(round.years);
  $("rare").hidden = !r;
  if (!r) return;
  const how = r.oneIn >= 100 ? "Extremely rare" : r.oneIn >= 20 ? "Rare" : "Unusual";
  say("rare-name", `${how} ${r.kind} photon`);
  say("rare-odds", rareWords());
}

/** Compares this photon with the ones before it, so call it before remembering this one. */
function summary() {
  const y = round.years, taps = `${nf(round.taps)} ${round.taps === 1 ? "tap" : "taps"}`;
  const first = `This one took ${roughly(y)} years, and ${taps} from you.`;
  if (!saved.freed) {
    const ratio = y / AVERAGE_YEARS;
    const how = ratio < 0.8 ? "This one was quick" : ratio > 1.25 ? "This one was slow" : "This one was close to that";
    return `${first} The average is about ${nf(AVERAGE_YEARS)}. ${how}.`;
  }
  const n = saved.freed + 1;
  if (y < saved.fastest) return `${first} That's the fastest of your ${n} photons.`;
  if (y > saved.slowest) return `${first} That's the slowest of your ${n} photons.`;
  return `${first} Your ${n} photons have taken from ${roughly(saved.fastest)} to ${roughly(saved.slowest)} years.`;
}

function whereWords() {
  if (!place) return "";
  return `It landed in ${called(place)}${sharedTrip() ? ", where it was freed" : ""}.`;
}

function sharedSum(t: together.Trip) {
  const all = `${roughly(t.years)} years and ${nf(t.pushes)} ${t.pushes === 1 ? "push" : "pushes"} from ${nf(t.people)} ${t.people === 1 ? "person" : "people"}`;
  const you = !t.yours ? "" : t.yours === t.pushes ? " Every push was yours." : ` You gave ${nf(t.yours)} of the pushes.`;
  return `${t.mine ? `You freed ${t.name}, after` : `${t.name} got out after`} ${all}.${you}`;
}

function arrive(skipped = false) {
  if (S.mode !== "ride" || S.done) return;
  S.done = true;
  // the counts are about solo photons
  if (!sharedTrip()) count({ type: "ride", nth: saved.freed, how: skipped ? "skipped" : real ? "real" : "watched" });
  flash(() => {
    S.mode = "end";
    S.done = false;
    say("where", whereWords());
    const t = sharedTrip();
    if (t) {
      say("end-big", `${t.name} reached Earth.`);
      say("sum", sharedSum(t));
    } else {
      say("end-big", "It reached you.");
      say("again", "Free the next photon");
      say("sum", sum);
      badge();
      showEarned();
      together.invite();
    }
    resetSky();
    look();
    icon();
  });
}

/** Puts the next solo photon ready. */
function fresh() {
  nextRound();
  S.joined = false;
  clearPath();
  newRoundBadges();
}

$("again").onclick = () => {
  if (sharedTrip()) return together.goOn();
  fresh();
  S.mode = "round";
  look();
  icon();
};

$("copy").onclick = () => {
  const t = sharedTrip();
  if (t) {
    share($("copy"), `${t.mine ? "I freed" : t.yours ? "I helped free" : "I watched the escape of"} ${t.name}, a photon that everyone pushes out of the Sun together. It took ${roughly(t.years)} years.`, true);
    return;
  }
  count({ type: "share", what: "result" });
  share($("copy"), `I freed a photon from the Sun. It took ${roughly(round.years)} years. ${rareWords() || `The average is about ${nf(AVERAGE_YEARS)}.`}`);
};
if (canShare) say("copy", "Share my result");

/** Moves the story on. dt is for the animations, and never jumps. elapsed is the real time that passed. */
export function tick(dt: number, elapsed: number) {
  if (S.mode === "round") {
    run(elapsed);
    awardNow(earnedSoFar(story));
    readout();
    // without 3D nothing takes the points away, so don't wait for it
    if (round.out && (!R || !roundQueue.length)) escape();
  } else if (S.mode === "escape") {
    S.e += dt;
    if (!calm) $("p-escape").style.opacity = String(Math.min(1, Math.max(0, (ESCAPE_SECONDS - S.e) / 0.6)));
    if (S.e >= (calm ? 2.5 : ESCAPE_SECONDS)) startRide();
  } else if (S.mode === "ride" && !S.done) rideTick(dt);
  else if (S.mode === "shared") {
    together.run(elapsed);
    readout();
  }
}
