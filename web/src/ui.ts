// Buttons, words and panels. All visible text lives here, in story.ts and in index.html.
import { INTRO_TAPS } from "@free-one-photon/shared/limits";
import { hop } from "@free-one-photon/shared/physics";
import { $, calm } from "./dom";
import { S, dist, queue, type Mode } from "./state";
import { resetView } from "./scene/camera";
import { R } from "./scene/gl";
import { near } from "./near";
import { addLabel } from "./scene/labels";
import { gas } from "./scene/follow";
import { head } from "./scene/sun";
import { moving, round, tap, years } from "./solo";
import { ping, toggleSound } from "./sound";

const OUT = 1.79e24; // bounces to get out of the Sun
const YEAR = 3.156e7; // seconds
const CPS = 5; // taps per second while the button is held
const EVERYONE = 8.3e9; // people on Earth
const SUN_KM = 695_700; // from the centre to the surface

/* ---------- numbers in words ---------- */
export const nf = (x: number, d = 0) => x.toLocaleString("en-US", { maximumFractionDigits: d });

const BIG: [number, string][] = [
  [1e15, "quadrillion"],
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
];
const words = (x: number) => {
  for (const [v, w] of BIG) if (x >= v) return nf(x / v, x / v < 10 ? 1 : 0) + " " + w;
  return nf(x);
};

/** Years, rounded so they don't look more exact than they are. */
export const roughly = (y: number) => nf(Math.round(y / 1000) * 1000);
/** A distance given in Sun radii. */
const km = (r: number) => nf(Math.round((r * SUN_KM) / 1000) * 1000) + " km";
const count = (n: number, one: string) => `${nf(n)} ${one}${n === 1 ? "" : "s"}`;

/** Changes the words only when they are different, because this runs every frame. */
export const say = (id: string, text: string) => {
  const el = $(id);
  if (el.textContent !== text) el.textContent = text;
};

/* ---------- captions: how long is that? ---------- */
const CAPTIONS: [years: number, text: string][] = [
  [0, "Light made in the Sun's core starts its way out."],
  [4_400, "As long as from Lothal's busy days to now."],
  [11_700, "As long as from the end of the ice age to now."],
  [20_000, "As long as from the coldest part of the ice age to now."],
  [40_000, "As long as since the last Neanderthals."],
  [51_200, "As long as since the oldest known picture that tells a story."],
  [74_000, "As long as since the Toba volcano covered India in ash."],
  [125_000, "As long as since hippos swam in the Thames."],
  [170_000, "The average photon is out by now. This one isn't."],
  [300_000, "As long as there have been people like us."],
  [430_000, "As long as since the earliest known Neanderthals."],
];

/* ---------- words on screen ---------- */
function introWords() {
  const pace = OUT / CPS / YEAR; // years to get out, tapping 5 times a second
  const mm = nf(dist() * 1e3, 1);
  say("dist", mm + " mm");
  say("sub", "from the centre of the Sun");
  say("cmp", S.n ? "" : "Each tap is one real bounce: 0.9 mm in a random direction.");
  say("f1", count(S.n, "bounce"));
  say("f2", nf(SUN_KM) + " km to go");
  say("f3", "");
  say(
    "eta",
    S.n < INTRO_TAPS
      ? "This is light, deep inside the Sun. Help it get out."
      : `You've moved about ${mm} mm. At this pace you'd need ${words(pace)} years. Everyone on Earth tapping together would still need ${words(pace / EVERYONE)}.`,
  );
}

function roundWords() {
  // dark words on the bright gas, light words against space
  const was = document.body.dataset.look, now = R && gas > 0.5 ? "photon" : "sun";
  if (was !== now) document.body.dataset.look = now;
  say("dist", nf(years < 1000 ? years : Math.round(years / 100) * 100));
  say("sub", "years inside the Sun");
  say("cmp", CAPTIONS.filter((c) => c[0] <= years).pop()![1]);
  const r = Math.hypot(...(R ? head : round.pos));
  say("f1", `Now: ${km(r)}, ${r < 0.25 ? "core" : r < 0.7 ? "radiative zone" : "convective zone"}`);
  say("f2", `Furthest: ${km(round.furthest)}`);
  say("f3", `Surface: ${nf(SUN_KM)} km`);
  const last = near.misses[near.misses.length - 1];
  const fell = near.fallAge < 3.5;
  $("eta").classList.toggle("shout", fell || (!!last && near.age < 4));
  if (fell) say("eta", `It fell back ${km(near.lost)}.`);
  else if (last && near.age < 4) say("eta", `So close! Missed by ${km(last.gap)}.`);
  else say("eta", !round.taps ? "Hold the button to run time. Drag to look around the Sun." : moving ? "Time is running." : "Time has stopped. Tap to start it again.");
}

export function readout() {
  if (S.mode === "intro") introWords();
  if (S.mode === "round") roundWords();
}

if (R) {
  addLabel("start", "Centre of the Sun");
  addLabel("me", "Your photon");
  addLabel("mer", "Mercury's orbit");
  addLabel("ven", "Venus's orbit");
  addLabel("ear", "Earth");
  addLabel("sun", "The Sun");
}

/* ---------- moving between scenes ---------- */
const PANELS: Record<Mode, string> = { intro: "p-play", round: "p-play", escape: "p-escape", ride: "p-ride", end: "p-end" };
const LOOKS: Record<Mode, string> = { intro: "photon", round: "sun", escape: "sun", ride: "ride", end: "earth" };

/** Shows the panel and colours that match the current mode. */
export function look() {
  document.body.dataset.look = LOOKS[S.mode];
  $("kites").toggleAttribute("hidden", S.mode !== "end");
  for (const id of new Set(Object.values(PANELS))) $(id).hidden = PANELS[S.mode] !== id;
  $("read").style.visibility = $("p-play").hidden ? "hidden" : "";
  say("bounce", S.mode === "intro" ? "Bounce" : "Push");
  const offer = S.mode === "intro" && S.n >= INTRO_TAPS;
  $("bounce").hidden = offer;
  $("speed").hidden = !offer;
  if (S.mode !== "escape") resetView();
  if (S.mode !== "round") $("eta").classList.remove("shout");
  readout();
}

/** Covers a change of scene with a bright flash. */
export function flash(then: () => void) {
  if (calm) {
    then();
    return;
  }
  $("flash").style.opacity = "1";
  setTimeout(() => {
    then();
    $("flash").style.opacity = "0";
  }, 650);
}

/* ---------- tapping ---------- */
export function bounce() {
  if (S.mode === "round") {
    if (tap()) ping();
    return;
  }
  if (S.mode !== "intro" || S.n >= INTRO_TAPS) return;
  const d = hop(1);
  S.x += d[0];
  S.y += d[1];
  S.z += d[2];
  S.n++;
  queue.push([S.x, S.y, S.z]);
  ping();
  if (S.n < INTRO_TAPS) {
    readout();
    return;
  }
  // The new button appears where people are tapping, so wait a moment before it works
  up();
  const speed = $<HTMLButtonElement>("speed"), hadFocus = document.activeElement === $("bounce");
  speed.disabled = true;
  look();
  setTimeout(() => {
    speed.disabled = false;
    if (hadFocus) speed.focus({ preventScroll: true });
  }, 900);
}

const HOLD_DELAY = 400; // ms before holding starts to repeat, so an ordinary click is one tap
let hold = 0; // the running timer, or 0 when nothing is held
const down = () => {
  if (hold) return;
  $("bounce").classList.add("on");
  hold = window.setTimeout(() => {
    hold = window.setInterval(bounce, 1000 / CPS);
    bounce();
  }, HOLD_DELAY);
  bounce();
};
/** Lets go of the button. */
export function up() {
  if (!hold) return;
  clearTimeout(hold); // also stops an interval
  hold = 0;
  $("bounce").classList.remove("on");
}

$("bounce").addEventListener("pointerdown", (e) => {
  if (e.button) return;
  try {
    $("bounce").setPointerCapture(e.pointerId);
  } catch {}
  down();
});
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) $("bounce").addEventListener(t, up);
$("bounce").addEventListener("contextmenu", (e) => e.preventDefault());
// Enter on the focused button, or a screen reader, arrives as a click with no pointer
$("bounce").addEventListener("click", (e) => {
  if (e.detail === 0 && !hold) bounce();
});
addEventListener("keydown", (e) => {
  if (e.code !== "Space" || $<HTMLDialogElement>("dlg").open) return;
  // A held key must never press a button that has only just appeared
  if (e.repeat) e.preventDefault();
  if ($("p-play").hidden || $("bounce").hidden) return;
  // Space still presses the other buttons and links when they have focus
  const on = e.target as Element;
  if (on !== $("bounce") && /^(BUTTON|A|INPUT)$/.test(on.tagName)) return;
  e.preventDefault();
  if (!e.repeat) down();
});
addEventListener("keyup", (e) => {
  if (e.code !== "Space") return;
  if (e.target === $("bounce")) e.preventDefault(); // or some browsers add a click, and a second tap
  up();
});
addEventListener("blur", up);

/* ---------- the other controls ---------- */
$("snd").onclick = () => {
  const on = toggleSound();
  say("snd", on ? "Sound on" : "Sound off");
  $("snd").setAttribute("aria-pressed", String(on));
  ping();
};
$("how").onclick = () => {
  up();
  $("replay").hidden = S.mode !== "round";
  $<HTMLDialogElement>("dlg").returnValue = "";
  $<HTMLDialogElement>("dlg").showModal();
};
