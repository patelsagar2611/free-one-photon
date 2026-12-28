// Buttons, words and panels. All visible text lives here, in story.ts and in index.html.
import { INTRO_TAPS } from "@free-one-photon/shared/limits";
import { hop } from "@free-one-photon/shared/physics";
import { countStart } from "./count";
import { $, calm } from "./dom";
import { S, dist, queue, save, saved, type Mode } from "./state";
import { resetView } from "./scene/camera";
import { R } from "./scene/gl";
import { rarity } from "@free-one-photon/shared/rarity";
import { REMEMBER, near } from "./near";
import { addLabel } from "./scene/labels";
import { bright } from "./scene/follow";
import { head } from "./scene/sun";
import { moving, round, tap, years } from "./solo";
import { chime, click, pluck, setSound, sounding } from "./sound";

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

/* ---------- captions: how long is that? Every one was checked against a source, in December 2026 ---------- */
const CAPTIONS: [years: number, text: string][] = [
  [0, "Light made in the Sun's core starts its way out."],
  [4_400, "As long as since the Indus port of Lothal, in India, was new."],
  [11_700, "As long as from the end of the ice age to now."],
  [20_000, "As long as from the coldest part of the ice age to now."],
  [40_000, "As long as since the last Neanderthals."],
  [51_200, "As long as since the oldest known picture that tells a story."],
  [74_000, "As long as since the Toba volcano dropped ash across India."],
  [125_000, "As long as since hippos swam in the Thames."],
  [170_000, "The average photon is out by now. This one isn't."],
  [300_000, "As long as there have been people like us."],
  [430_000, "As long as since the earliest known Neanderthals."],
];

/* ---------- words on screen ---------- */
/** Views that bring their own words and their own push. words returns the line above the button. */
export const others: { shared?: { push(): void; words(): string } } = {};
let noted = "", notedUntil = 0;
/** Puts something in the line above the button for a few seconds. */
export function note(text: string, seconds: number) {
  noted = text;
  notedUntil = performance.now() + seconds * 1000;
}

function introWords() {
  const pace = OUT / CPS / YEAR; // years to get out, tapping 5 times a second
  const mm = nf(dist() * 1e3, 1);
  // the first words anyone reads: what this is, and what to do
  say("dist", S.n ? mm + " mm" : "Help it out");
  say("sub", S.n ? "from the centre of the Sun" : "This is one photon of light, stuck deep inside the Sun.");
  say("cmp", S.n ? "" : "Light needs about 170,000 years to get out, and then only 8 minutes to reach you.");
  say("f1", S.n ? count(S.n, "bounce") : "");
  say("f2", S.n ? nf(SUN_KM) + " km to go" : "");
  say("f3", "");
  say(
    "eta",
    S.n < INTRO_TAPS
      ? S.n ? "Each tap is one real bounce: 0.9 mm in a random direction." : "Tap Bounce to push it."
      : `You've moved about ${mm} mm. At this pace you'd need ${words(pace)} years. Everyone on Earth tapping together would still need ${words(pace / EVERYONE)}.`,
  );
}

function roundWords() {
  // dark words on the bright gas, light words against space
  const was = document.body.dataset.look, now = R && bright() ? "photon" : "sun";
  if (was !== now) document.body.dataset.look = now;
  say("dist", nf(years < 1000 ? years : Math.round(years / 100) * 100));
  say("sub", "years inside the Sun");
  const caption = CAPTIONS.filter((c) => c[0] <= years).pop()!;
  // the counter starts at 0 after the opening, so say why: 10 steps of 0.9 mm at the speed of light
  say("cmp", S.joined && !caption[0] ? "Your 10 bounces took about 30 trillionths of a second. Each second you hold is now about 2,800 years." : caption[1]);
  const r = Math.hypot(...(R ? head : round.pos));
  say("f1", `Now: ${km(r)}, ${r < 0.25 ? "core" : r < 0.7 ? "radiative zone" : "convective zone"}`);
  say("f2", `Furthest: ${km(round.furthest)}`);
  say("f3", `Surface: ${nf(SUN_KM)} km`);
  const last = near.misses[near.misses.length - 1];
  // a near miss gets its moment first, and then a fall
  const close = !!last && near.age < 5, fell = !close && near.fallAge < 7, rare = rarity(years);
  $("eta").classList.toggle("shout", fell || close);
  if (close) say("eta", `So close! Missed by ${km(last.gap)}.`);
  else if (fell) say("eta", `It fell back ${km(near.lost)}.`);
  else if (!round.taps) say("eta", "Hold the button to run time. Drag to look around the Sun.");
  else if (!moving) say("eta", "Time has stopped. Tap to start it again.");
  else if (last && near.age < REMEMBER) say("eta", `Near miss: only ${km(last.gap)} short.`);
  else if (rare?.kind === "slow") say("eta", `You're on a rare one. Only 1 photon in ${nf(rare.oneIn)} takes this long.`);
  else say("eta", "Time is running.");
}

export function readout() {
  if (S.mode === "intro") introWords();
  if (S.mode === "round") roundWords();
  if (S.mode === "shared" && others.shared) {
    const line = others.shared.words(), now = performance.now() < notedUntil;
    $("eta").classList.toggle("shout", now);
    say("eta", now ? noted : line);
  }
}

if (R) {
  addLabel("start", "Centre of the Sun");
  addLabel("me", "Your photon");
  addLabel("mer", "Mercury's orbit");
  addLabel("ven", "Venus's orbit");
  addLabel("ear", "Earth");
  addLabel("sun", "The Sun");
  for (const id of ["shared", "gone0", "gone1", "gone2"]) addLabel(id, "");
}

/* ---------- moving between scenes ---------- */
const PANELS: Record<Mode, string> = { intro: "p-play", round: "p-play", shared: "p-play", escape: "p-escape", ride: "p-ride", end: "p-end" };
const LOOKS: Record<Mode, string> = { intro: "photon", round: "sun", shared: "sun", escape: "sun", ride: "ride", end: "earth" };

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
  $("boost").hidden = S.mode !== "shared";
  if (S.mode !== "shared") $<HTMLButtonElement>("bounce").disabled = false;
  $("more").hidden = S.mode !== "shared";
  if (S.mode !== "escape") resetView();
  if (S.mode !== "round" && S.mode !== "shared") $("eta").classList.remove("shout");
  readout();
  document.body.dataset.mode = S.mode;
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
    tap();
    countStart();
    return;
  }
  if (S.mode === "shared") {
    others.shared?.push();
    return;
  }
  if (S.mode !== "intro" || S.n >= INTRO_TAPS) return;
  const d = hop(1);
  S.x += d[0];
  S.y += d[1];
  S.z += d[2];
  S.n++;
  queue.push([S.x, S.y, S.z]);
  pluck();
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
/** They got to the button in focus by clicking or tapping, and not with the Tab key. :focus-visible can't tell once a key is down. */
let byPointer = false;
addEventListener("pointerdown", () => (byPointer = true), true);
addEventListener("keydown", (e) => e.key === "Tab" && (byPointer = false), true);
addEventListener("keydown", (e) => {
  if (e.code !== "Space" || document.querySelector("dialog[open]")) return;
  // A held key must never press a button that has only just appeared
  if (e.repeat) e.preventDefault();
  if ($("p-play").hidden || $("bounce").hidden) return;
  // Space still presses the other buttons and links when they have focus
  // or not even that, if they were only clicked: after a click on Boost, space should push again
  const on = e.target as HTMLElement;
  if (on !== $("bounce") && /^(BUTTON|A|INPUT|SUMMARY)$/.test(on.tagName)) {
    if (!byPointer) return;
    on.blur();
  }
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
const showSound = () => {
  say("snd-t", saved.sound ? "Sound on" : "Sound off");
  $("snd").setAttribute("aria-label", saved.sound ? "Sound is on" : "Sound is off");
  $("snd").setAttribute("aria-pressed", String(saved.sound));
};
showSound();
$("snd").onclick = () => {
  saved.sound = setSound(!saved.sound);
  save();
  showSound();
  if (saved.sound) setTimeout(() => chime(8), 150);
};
// Someone who left the sound on hears it again from their first tap or key press, as browsers allow
for (const t of ["pointerdown", "pointerup", "keydown"])
  addEventListener(t, (e) => {
    if (saved.sound && !sounding() && !$("snd").contains(e.target as Node)) setSound(true);
  });
addEventListener("click", (e) => {
  const b = (e.target as Element).closest?.("button");
  if (b && b.id !== "bounce" && b.id !== "snd") click();
});
/** Opens a popup at its top, and lets go of the button. */
export function openDialog(id: "dlg" | "help" | "badges") {
  up();
  const d = $<HTMLDialogElement>(id);
  d.returnValue = "";
  if (!d.open) d.showModal();
  d.querySelector(".scroll")!.scrollTop = 0;
}
$("how").onclick = () => openDialog("dlg");
const help = () => {
  $("replay").hidden = S.mode !== "round";
  openDialog("help");
};
$("help-b").onclick = help;
$("to-help").onclick = () => {
  $<HTMLDialogElement>("dlg").close();
  help();
};
// A tap outside a popup closes it
for (const d of document.querySelectorAll("dialog"))
  d.addEventListener("click", (e) => {
    const b = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) d.close();
  });

/**
 * Opens the share menu of the phone or computer. Where there is none, such as Firefox on a computer, it copies
 * instead, and says so on the button.
 */
export async function share(button: HTMLElement, text: string, together = false) {
  const url = location.origin + location.pathname + (together ? "?shared=1" : "");
  // not there at all on an address without https
  if ("share" in navigator) {
    try {
      return await navigator.share({ text, url });
    } catch (e) {
      // they closed the menu. Anything else means it didn't work, so copy
      if ((e as Error).name === "AbortError") return;
    }
  }
  const was = (button.dataset.was ??= button.textContent!);
  button.textContent = (await copied(`${text} ${url}`)) ? "Copied, now paste it" : "Couldn't share";
  setTimeout(() => (button.textContent = was), 2500);
}

async function copied(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  // the old way, which also works without https
  const box = document.createElement("textarea"), focused = document.activeElement as HTMLElement | null;
  box.value = text;
  box.readOnly = true; // or a phone opens its keyboard
  box.style.cssText = "position:fixed;top:0;opacity:0";
  (document.querySelector("dialog[open]") ?? document.body).append(box);
  box.select();
  box.setSelectionRange(0, text.length);
  const ok = document.execCommand("copy");
  box.remove();
  focused?.focus({ preventScroll: true });
  return ok;
}
