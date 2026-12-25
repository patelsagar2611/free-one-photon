// What happens after "Let time run": the film, the ride to Earth and the end screen.
import { $, calm } from "./dom";
import { S, dist, queue, save, trail } from "./state";
import { resetHead } from "./scene/beside";
import { newPath } from "./scene/sun";
import { ping } from "./sound";
import { flash, len, look, nf, words } from "./ui";

/* ---------- the "Let time run" film. Removed in phase 3 ---------- */
const WAY_OUT = 170000; // years
const EV: [yearsAgo: number, caption: string][] = [
  [170000, "A fusion reaction in the core lets go of some energy. On Earth, people may just be starting to wear clothes."],
  [125000, "The world is warm. Hippos are swimming in the Thames, where London will be."],
  [74000, "The Toba volcano erupts in Sumatra and ash falls across India."],
  [51200, "Someone in Sulawesi paints people and a pig on a cave wall. It's the oldest known picture that tells a story."],
  [40000, "The last Neanderthals disappear. The light still has a long way to go."],
  [30000, "Older estimates start the whole journey about here."],
  [20000, "The ice age is near its coldest. Ice sheets cover much of the north."],
  [11700, "The ice age ends. Farming begins soon after."],
  [4400, "Lothal is a busy town in Gujarat, and Egypt's pyramids are new."],
  [57, "People walk on the Moon. The light is almost at the surface."],
  [0, "It's out. After 170,000 years, Earth is 8 minutes 19 seconds away."],
];
const SEG = 3.1; // seconds per caption
$("line").insertAdjacentHTML(
  "afterbegin",
  EV.map((e) => `<i style="left:calc(13px + (100% - 26px)*${1 - e[0] / WAY_OUT} - 1px)"></i>`).join(""),
);

let seg = 0; // which caption we are on
let part = 0; // how far through it, 0 to 1
let paused = false;
let left = false; // the ride has started

const setPaused = (v: boolean) => {
  paused = v;
  $("pause").textContent = v ? "Play" : "Pause";
};

/** Shows the film at y years ago. */
export function skipShow(y: number) {
  S.f = 1 - y / WAY_OUT;
  $<HTMLInputElement>("scrub").value = String(WAY_OUT - y);
  $("yr").textContent =
    y < 1 ? "Today" : y < 1000 ? nf(Math.round(y)) + " years ago" : nf(Math.round(y / 100) * 100) + " years ago";
  const e = EV.filter((q) => q[0] >= y - 0.5).pop()!;
  if ($("cap").textContent !== e[1]) {
    $("cap").textContent = e[1];
    ping(196 + S.f * 300);
  }
}

export function startSkip() {
  newPath();
  S.mode = "skip";
  seg = 0;
  part = 0;
  setPaused(false);
  left = false;
  skipShow(WAY_OUT);
  look();
}

function skipTick(dt: number) {
  part += dt / SEG;
  if (part >= 1) {
    part = 0;
    seg++;
  }
  if (seg >= EV.length - 1) {
    skipShow(0);
    seg = EV.length - 1;
    part += dt;
    setTimeout(startRide, calm ? 0 : 1800);
    paused = true; // on purpose not setPaused: the button keeps saying "Pause" while the ride gets ready
  } else {
    // hold on each caption for half its time, then move to the next
    const k = part < 0.5 ? 0 : (part - 0.5) / 0.5, a = EV[seg][0], b = EV[seg + 1][0];
    skipShow(a + (b - a) * k * k * (3 - 2 * k));
  }
}

$("run").onclick = startSkip;
$("scrub").oninput = (e) => {
  const y = WAY_OUT - +(e.target as HTMLInputElement).value;
  setPaused(true);
  skipShow(y);
  seg = Math.max(0, EV.findIndex((q) => q[0] <= y) - 1);
  if (EV[seg] && EV[seg + 1]) part = (EV[seg][0] - y) / (EV[seg][0] - EV[seg + 1][0]);
};
$("pause").onclick = () => setPaused(!paused);
$("jump").onclick = () => {
  skipShow(0);
  startRide();
};

/* ---------- the ride to Earth ---------- */
const TRIP = 499; // seconds light takes from the Sun to Earth
let real = false;
const setReal = (v: boolean) => {
  real = v;
  $("real").setAttribute("aria-pressed", String(v));
  $("real").textContent = v ? "Speed it up" : "Ride in real time";
};

function startRide() {
  if (left) return;
  left = true;
  flash(() => {
    S.mode = "ride";
    S.p = 0;
    S.u = 0;
    setReal(false);
    look();
  });
}

function rideShow() {
  const s = Math.min(TRIP, S.u * TRIP);
  $("clock").textContent = `${(s / 60) | 0} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`;
  $("rcap").textContent =
    s < 4 ? "Free at last. Nothing left to bounce off."
    : s < 193 ? "The Sun is already shrinking behind you."
    : s < 361 ? "Mercury's orbit is behind you. Venus's is next."
    : s < 485 ? "Venus's orbit is behind you. That dot ahead is Earth."
    : "Everyone you know is on that ball.";
}

function rideTick(dt: number) {
  if (real) {
    S.u = Math.min(1, S.u + dt / TRIP);
    S.p = S.u < 0.995 ? S.u * 0.854 : 0.85 + ((S.u - 0.995) / 0.005) * 0.15;
  } else {
    // 34 seconds, slowing down for the arrival
    S.p = Math.min(1, S.p + dt / 34);
    S.u = S.p < 0.85 ? (S.p / 0.85) * 0.995 : 0.995 + 0.005 * (1 - Math.pow(1 - (S.p - 0.85) / 0.15, 3));
  }
  rideShow();
  if (S.p >= 1) arrive();
}

$("real").onclick = () => setReal(!real);
$("land").onclick = arrive;

/* ---------- the end screen ---------- */
function arrive() {
  if (S.mode !== "ride" || S.done) return;
  S.done = true;
  flash(() => {
    S.mode = "end";
    S.done = false;
    $("sum").textContent = S.n
      ? `You moved your photon ${len(dist())} in ${S.n === 1 ? "1 bounce" : words(S.n) + " bounces"}. The real trip takes about 1.8 septillion. The sunlight on your face today has done all of them.`
      : "The real trip out of the Sun takes about 1.8 septillion bounces. The sunlight on your face today has done all of them.";
    look();
    ping(784);
  });
}

$("again").onclick = () => {
  S.n = S.x = S.y = S.z = 0;
  queue.length = 0;
  trail.length = 0;
  trail.push([0, 0, 0]);
  S.mode = "bounce";
  S.view = "photon";
  $<HTMLInputElement>("v-photon").checked = true;
  save();
  resetHead();
  look();
};

$("copy").onclick = async () => {
  const t = S.n
    ? `I moved one photon ${len(dist())} from the centre of the Sun in ${words(S.n)} bounces. Only 695,700 km to go.`
    : "Sunlight takes about 170,000 years to get out of the Sun, then 8 minutes to reach you.";
  try {
    await navigator.clipboard.writeText(t);
    $("copy").textContent = "Copied";
  } catch {
    $("copy").textContent = "Couldn't copy";
  }
  setTimeout(() => ($("copy").textContent = "Copy my result"), 1800);
};

/** Moves the film or the ride on by dt seconds. */
export function tick(dt: number) {
  if (S.mode === "skip" && !paused && !left) skipTick(dt);
  if (S.mode === "ride" && !S.done) rideTick(dt);
}
