// Buttons, words and panels. All visible text lives here and in story.ts.
import { hop } from "@free-one-photon/shared/physics";
import { $, calm } from "./dom";
import { CREW, S, dist, queue, save, type Mode, type View } from "./state";
import { resetView } from "./scene/camera";
import { R } from "./scene/gl";
import { addLabel } from "./scene/labels";
import { ping, toggleSound } from "./sound";

const OUT = 1.79e24; // bounces to get out of the Sun
const AGE = 13.8e9; // age of the universe, in years
const YEAR = 3.156e7; // seconds
const CPS = 5; // taps per second while the button is held

/* ---------- numbers in words ---------- */
export const nf = (x: number, d = 0) => x.toLocaleString("en-US", { maximumFractionDigits: d });

const BIG: [number, string][] = [
  [1e24, "septillion"],
  [1e21, "sextillion"],
  [1e18, "quintillion"],
  [1e15, "quadrillion"],
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
];
export const words = (x: number) => {
  for (const [v, w] of BIG) if (x >= v) return nf(x / v, x / v < 10 ? 1 : 0) + " " + w;
  return nf(x);
};

/** A length given in metres. */
export const len = (m: number) =>
  m < 0.01 ? nf(m * 1e3, 1) + " mm"
  : m < 1 ? nf(m * 100, 1) + " cm"
  : m < 1e3 ? nf(m, m < 10 ? 2 : m < 100 ? 1 : 0) + " m"
  : nf(m / 1e3, 2) + " km";

const THINGS: [metres: number, name: string][] = [
  [0.006, "a grain of rice"],
  [0.018, "a thumbnail"],
  [0.071, "a cricket ball"],
  [0.18, "a pencil"],
  [0.3, "a school ruler"],
  [0.96, "a cricket bat"],
  [2, "a doorway is tall"],
  [4.5, "a car"],
  [12, "a city bus"],
  [20.12, "a cricket pitch"],
  [73, "the Taj Mahal is tall"],
  [182, "the Statue of Unity is tall"],
  [330, "the Eiffel Tower is tall"],
  [828, "the Burj Khalifa is tall"],
  [8849, "Mount Everest is tall"],
];

/* ---------- words on screen ---------- */
function compare(d: number) {
  if (S.view === "sun") return "Your photon is still at the centre. At this scale you can't see that it has moved.";
  if (S.view === "earth") return "Nothing looks different from here. This sunlight set out from the core about 170,000 years ago.";
  if (!S.n) return "Tap Bounce. Each one moves the light 0.9 mm in a random direction, just as it happens in the Sun.";
  const t = THINGS.filter((q) => q[0] <= d).pop();
  if (!t) return "Still closer than the length of a grain of rice.";
  return /is tall$/.test(t[1]) ? `Further than ${t[1]}.` : `Further than the length of ${t[1]}.`;
}

export function readout() {
  const d = dist();
  $("dist").textContent = S.n ? len(d) : "0 mm";
  $("cnt").textContent = S.n === 1 ? "1 bounce" : words(S.n) + " bounces";
  $("cmp").textContent = compare(d);
  const c = CREW[S.crew], y = OUT / (c.n * CPS) / YEAR;
  $("eta").textContent = S.crew
    ? `With ${c.who} each tapping 5 times a second, it still takes ${words(y)} years to get out.`
    : `Tapping 5 times a second, you'd need ${words(y)} years. That's ${nf(Math.round(y / AGE / 1e4) * 1e4)} times the age of the universe.`;
}

if (!R) $("cmp").textContent = "The 3D view couldn't start on this device, but the bounces and the numbers still work.";
else {
  addLabel("start", "Centre of the Sun");
  addLabel("rad", "Radiative zone");
  addLabel("con", "Convective zone");
  addLabel("me", "Your photon");
  addLabel("mer", "Mercury's orbit");
  addLabel("ven", "Venus's orbit");
  addLabel("ear", "Earth");
  addLabel("sun", "The Sun");
}

/* ---------- moving between scenes ---------- */
const PANELS: [Mode, string][] = [
  ["bounce", "p-play"],
  ["skip", "p-skip"],
  ["ride", "p-ride"],
  ["end", "p-end"],
];

/** Shows the panel and colours that match the current mode and view. */
export function look() {
  const now = S.mode === "skip" ? "sun" : S.mode === "ride" ? "ride" : S.mode === "end" ? "earth" : S.view;
  document.body.dataset.look = now;
  $("kites").toggleAttribute("hidden", now !== "earth");
  for (const [m, id] of PANELS) $(id).hidden = S.mode !== m;
  $("read").style.visibility = $("views").style.visibility = S.mode === "bounce" ? "" : "hidden";
  resetView();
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

/* ---------- bouncing ---------- */
export function bounce() {
  const n = CREW[S.crew].n, k = n === 1 ? 1 : 9;
  for (let i = 0; i < k; i++) {
    const d = hop(n / k);
    S.x += d[0];
    S.y += d[1];
    S.z += d[2];
    queue.push([S.x, S.y, S.z]);
  }
  S.n += n;
  ping();
  readout();
}

const HOLD_DELAY = 400; // ms before holding starts to repeat, so an ordinary click is one bounce
let hold = 0; // the running timer, or 0 when nothing is held
const down = () => {
  if (hold) return;
  $("bounce").classList.add("on");
  bounce();
  hold = window.setTimeout(() => {
    bounce();
    hold = window.setInterval(bounce, 1000 / CPS);
  }, HOLD_DELAY);
};
const up = () => {
  if (!hold) return;
  clearTimeout(hold); // also stops an interval
  hold = 0;
  $("bounce").classList.remove("on");
  save();
};

$("bounce").addEventListener("pointerdown", (e) => {
  if (e.button) return;
  down();
  try {
    $("bounce").setPointerCapture(e.pointerId);
  } catch {}
});
for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) $("bounce").addEventListener(t, up);
$("bounce").addEventListener("contextmenu", (e) => e.preventDefault());
// Enter on the focused button, or a screen reader, arrives as a click with no pointer
$("bounce").addEventListener("click", (e) => {
  if (e.detail === 0 && !hold) {
    bounce();
    save();
  }
});
addEventListener("keydown", (e) => {
  if (e.code !== "Space" || S.mode !== "bounce" || $<HTMLDialogElement>("dlg").open) return;
  // Space still presses the other buttons and links when they have focus
  const on = e.target as Element;
  if (on !== $("bounce") && /^(BUTTON|A)$/.test(on.tagName)) return;
  e.preventDefault();
  if (!e.repeat) down();
});
addEventListener("keyup", (e) => {
  if (e.code !== "Space") return;
  if (e.target === $("bounce")) e.preventDefault(); // or some browsers add a click, and a second bounce
  up();
});
addEventListener("blur", up);

/* ---------- the other controls ---------- */
$<HTMLInputElement>("v-" + S.view).checked = true;
$<HTMLInputElement>("c" + S.crew).checked = true;
$("views").onchange = (e) => {
  S.view = (e.target as HTMLInputElement).value as View;
  look();
};
$("crew").onchange = (e) => {
  S.crew = +(e.target as HTMLInputElement).value;
  save();
  readout();
};
$("snd").onclick = () => {
  const on = toggleSound();
  $("snd").textContent = on ? "Sound on" : "Sound off";
  $("snd").setAttribute("aria-pressed", String(on));
  ping();
};
$("how").onclick = () => $<HTMLDialogElement>("dlg").showModal();
