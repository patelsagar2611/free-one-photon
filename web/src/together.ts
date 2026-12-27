// The shared photon, as one visitor sees it: what the server said, what this browser remembers, and the words.
import { BADGES } from "@free-one-photon/shared/badges";
import { BOOST_AN_HOUR, BOOST_FULL, BOOST_LEAST, PUSHES_A_DAY, QUIET_SECONDS } from "@free-one-photon/shared/limits";
import { nameOf } from "@free-one-photon/shared/names";
import type { Vec } from "@free-one-photon/shared/physics";
import { LIVE_VERSION, packPath, unpackPath, type FromServer } from "@free-one-photon/shared/protocol";
import { bonus, boostYears } from "@free-one-photon/shared/together";
import { $ } from "./dom";
import * as live from "./live";
import { showMarks } from "./scene/sun";
import { S, saved } from "./state";
import { look, nf, note, others, say } from "./ui";

const SUN_KM = 695_700;

/* ---------- what this browser remembers ---------- */
/** Change the number to make every browser forget, when the shared photon starts from zero. */
const KEY = "photon-shared-1";
/** Your own part of the path, in pieces. More than a month of pushing every day. */
const MOST_POINTS = 40_000;

const today = () => new Date().toLocaleDateString("en-CA");
const own = {
  /** Which photon the rest is about. */
  photon: 0,
  /** Pushes on this photon, as the server counted them. */
  pushes: 0,
  /** Pushes today, on any shared photon. */
  day: "",
  used: 0,
  pieces: [] as Vec[][],
};
try {
  const o = JSON.parse(localStorage.getItem(KEY)!);
  const whole = (x: unknown) => (Number.isInteger(x) && (x as number) > 0 ? (x as number) : 0);
  own.photon = whole(o.photon);
  own.pushes = whole(o.pushes);
  if (o.day === today()) {
    own.day = o.day;
    own.used = whole(o.used);
  }
  const points = unpackPath(o.points);
  for (const n of o.lengths as number[]) own.pieces.push(points.splice(0, n));
} catch {}

let unsaved = false;
function keep() {
  if (!unsaved) return;
  unsaved = false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ photon: own.photon, pushes: own.pushes, day: own.day, used: own.used, lengths: own.pieces.map((p) => p.length), points: packPath(own.pieces.flat()) }));
  } catch {}
}
setInterval(keep, 2000);
addEventListener("pagehide", keep);

const leftToday = () => {
  if (own.day !== today()) {
    own.day = today();
    own.used = 0;
  }
  return PUSHES_A_DAY - own.used;
};

/* ---------- the photon, as it's drawn ---------- */
export const shared = {
  /** The server has told us everything at least once, and we are still connected. */
  ready: false,
  photon: 0,
  years: 0,
  pushes: 0,
  online: 0,
  /** The whole path, oldest first. The last point is where the photon is, apart from what is still waiting. */
  path: [[0, 0, 0]] as Vec[],
  pieces: own.pieces,
  /** Where earlier ones came out. */
  marks: [] as Vec[],
  /** Goes up whenever path or pieces change, so they are only sent to the graphics card then. */
  version: 0,
  /** Points on their way to being drawn, and whose they are. */
  queue: [] as { p: Vec; mine: boolean }[],
  /** 0 to 1: how far it has moved towards the first one waiting. */
  part: 0,
  /** Seconds since it last moved. */
  still: Infinity,
  /** A boost is running. */
  boosting: false,
  /** Whose, and how much of it has run, 0 to 1. */
  boostMine: false,
  boostDone: 0,
  /** Out, and showing it until the next one starts. */
  out: false,
};
/** Points a second, while a boost runs. */
let boostPace = 0;
let tank = { tank: 0, pushedAt: 0 };
/** The boost that is running: what the button showed, how full it was, and the years before it. */
let running = { years: 0, fill: 0, from: 0, points: 1 };
/** Years as shown on screen. Follows shared.years. */
let shown = 0;
/** The last thing that moved it was a boost. */
let justBoosted = false;
let failed = 0;
let tooOld = false;
/** The last thing someone else did, in seconds ago. */
let othersPushed = Infinity;
let goneText = "";
/** What to do once everything waiting has been drawn. */
let afterwards: (() => void) | null = null;

function begin(number: number) {
  if (own.photon === number) return;
  own.photon = number;
  own.pushes = 0;
  own.pieces.length = 0;
  unsaved = true;
}

/** Draws a point now. */
function arrive({ p, mine }: { p: Vec; mine: boolean }) {
  if (mine) {
    const from = shared.path[shared.path.length - 1], last = own.pieces[own.pieces.length - 1];
    if (last && last[last.length - 1] === from) last.push(p);
    else own.pieces.push([from, p]);
    let points = own.pieces.reduce((n, piece) => n + piece.length, 0);
    while (points > MOST_POINTS) points -= own.pieces.shift()!.length;
    unsaved = true;
  } else othersPushed = 0;
  shared.path.push(p);
  shared.version++;
}

function hear(m: FromServer) {
  if (m.type === "hello") {
    if (m.v > LIVE_VERSION) {
      tooOld = true;
      live.leave();
      return;
    }
    // while an escape is still showing, the next photon can wait
    if (shared.out || shared.queue.length || afterwards) {
      if (m.photon !== shared.photon) return;
      while (shared.queue.length) arrive(shared.queue.shift()!);
    }
    failed = 0;
    begin(m.photon);
    // more of ours than there are: the server has started again from nothing
    if (own.pushes > m.pushes) {
      own.photon = 0;
      begin(m.photon);
    }
    Object.assign(shared, { ready: true, photon: m.photon, years: m.years, pushes: m.pushes, online: m.online, marks: m.marks, part: 0, boosting: false, out: false });
    shared.path = [...unpackPath(m.path), m.pos];
    shared.queue.length = 0;
    shared.version++;
    shown = m.years;
    // it was filling already, so don't wait to see if anybody pushes. The next push puts it right
    const quiet = QUIET_SECONDS * 1000;
    tank = { tank: m.tank - (quiet / 3_600_000) * BOOST_AN_HOUR, pushedAt: Date.now() - quiet };
    look();
  } else if (m.type === "online") shared.online = m.count;
  else if (m.photon !== shared.photon || shared.out) return;
  else if (m.type === "moved") {
    justBoosted = false;
    const mine = new Set<number>();
    for (const [from, n] of m.mine) for (let i = from; i < from + n; i++) mine.add(i);
    m.points.forEach((p, i) => shared.queue.push({ p, mine: mine.has(i) }));
    own.pushes += mine.size;
    shared.years = m.years;
    shared.pushes = m.pushes;
    tank = { tank: m.tank, pushedAt: Date.now() };
  } else if (m.type === "boost") {
    while (shared.queue.length) arrive(shared.queue.shift()!);
    shared.part = 0;
    for (const p of m.points) shared.queue.push({ p, mine: m.mine });
    boostPace = m.points.length / m.seconds;
    running = { years: m.years - shared.years, fill: Math.min(1, boostYears(tank, Date.now()) / BOOST_FULL), from: shared.years, points: m.points.length };
    shown = shared.years;
    shared.boosting = justBoosted = true;
    shared.boostMine = m.mine;
    shared.boostDone = 0;
    shared.years = m.years;
    tank = { tank: 0, pushedAt: Date.now() };
    note(m.mine ? "Your boost!" : "Someone just used the boost.", Math.min(4, m.seconds));
  } else if (m.type === "escape") {
    afterwards = () => {
      const { name } = nameOf(m.photon);
      shared.out = true;
      goneText = `${m.mine ? `You freed ${name}!` : `${name} is out!`} After ${nf(Math.round(m.years / 1000) * 1000)} years and ${nf(m.pushes)} pushes.`;
      setTimeout(() => {
        shared.out = false;
        shared.still = Infinity;
        live.send({ type: "join" });
      }, 7000);
    };
  }
}

/* ---------- what a visitor can do ---------- */
/** Pushes not sent yet, and when some last were. */
let waiting = 0, sentAt = 0;
const SEND_EVERY = 1000;

export function push() {
  if (!shared.ready || shared.boosting || shared.out || afterwards || leftToday() < 1) return;
  own.used++;
  unsaved = true;
  waiting++;
  flush();
}

/** The first push goes at once. After that, about one message a second. */
function flush() {
  if (!waiting || performance.now() - sentAt < SEND_EVERY) return;
  const count = Math.min(10, waiting);
  waiting -= count;
  sentAt = performance.now();
  live.send({ type: "push", count, first: !own.pushes });
}

const badges = () => BADGES.filter((b) => saved.badges[b]).length;
$("boost").onclick = () => live.send({ type: "boost", badges: badges(), first: !own.pushes });

/** Call every frame, with the seconds since the last one. */
export function run(dt: number) {
  flush();
  shared.still += dt;
  othersPushed += dt;
  const { queue } = shared;
  if (queue.length) {
    shared.still = 0;
    // pushes arrive in small bunches, so spread them out until the next bunch
    shared.part += dt * (shared.boosting ? boostPace : Math.max(6, queue.length / 0.8));
    while (shared.part >= 1 && queue.length) {
      arrive(queue.shift()!);
      shared.part--;
    }
  }
  if (shared.boosting) {
    shared.boostDone = Math.min(1, 1 - (queue.length - shared.part) / running.points);
    shown = running.from + running.years * shared.boostDone;
  } else shown += (shared.years - shown) * (1 - Math.exp(-dt * 6));
  if (shared.years - shown < 0.5) shown = shared.years;
  if (!queue.length) {
    shared.part = 0;
    shared.boosting = false;
    afterwards?.();
    afterwards = null;
  }
}

/** Where the photon is drawn now, in Sun radii. */
export function head(): Vec {
  const a = shared.path[shared.path.length - 1], b = shared.queue[0]?.p;
  return b ? (a.map((v, i) => v + (b[i] - v) * Math.min(1, shared.part)) as Vec) : a;
}

/* ---------- coming and going ---------- */
export function enter() {
  S.mode = "shared";
  waiting = 0;
  shared.still = Infinity;
  look();
  live.join({
    message: hear,
    lost: (tries) => {
      failed = tries;
      waiting = 0;
      shared.ready = false;
    },
  });
}

export function leave() {
  live.leave();
  keep();
  Object.assign(shared, { ready: false, out: false, boosting: false, photon: 0, part: 0 });
  shared.queue.length = 0;
  afterwards = null;
  showMarks();
  S.mode = saved.seen ? "round" : "intro";
  look();
}

/* ---------- words ---------- */
function status() {
  if (tooOld) return "There's a newer version. Please refresh the page.";
  if (shared.out) return goneText;
  if (!shared.ready) return failed > 2 ? "The shared photon is resting. Your own one is still here." : failed ? "Lost the connection. Trying again." : "Finding the shared photon.";
  const { name } = nameOf(shared.photon);
  if (shared.boosting) return "Time is racing. Nobody knows where it will end up.";
  if (leftToday() < 1) return "That's all your pushes for today. Come back tomorrow.";
  if (shared.still < 3 && justBoosted) return "The boost is used up. It fills again while nobody pushes.";
  if (shared.still < 1.5) return othersPushed < 1.5 ? `Someone else is pushing ${name} too.` : `You're pushing ${name}.`;
  return own.pushes ? "Time has stopped. Push to start it again." : `Hold the button to push ${name}. Your part of the path turns gold.`;
}

/** The button shows the tank, and exactly how many years this visitor would get from it. */
function boostButton() {
  const b = $<HTMLButtonElement>("boost"), on = shared.boosting, extra = bonus(badges());
  const years = shared.photon ? Math.max(0, boostYears(tank, Date.now())) : 0, fill = on ? running.fill * (1 - shared.boostDone) : years / BOOST_FULL;
  const ready = shared.ready && !on && !shared.out && !afterwards && years >= BOOST_LEAST, full = years >= BOOST_FULL;
  const number = `${nf(Math.floor(on ? running.years * (1 - shared.boostDone) : years * extra))} years`;
  const wait = Math.ceil(((BOOST_LEAST - years) / BOOST_AN_HOUR) * 60);
  const small = !shared.photon ? "Not connected" : on ? "Racing" : years < BOOST_LEAST ? `Ready in ${wait} min` : extra > 1 ? `+${Math.round((extra - 1) * 100)}% from badges` : full ? "Full" : "Filling";
  say("boost-n", number);
  say("boost-s", small);
  b.style.setProperty("--fill", fill.toFixed(3));
  b.disabled = !ready;
  b.classList.toggle("ready", ready);
  b.classList.toggle("brim", ready && full);
  b.classList.toggle("on", on);
}

function words() {
  const known = shared.photon > 0, { name, language } = nameOf(shared.photon || 1);
  say("dist", known ? name : "");
  say("sub", known ? `It means "light" in ${language}.` : "");
  say("cmp", known ? `${name} has been inside the Sun for ${nf(Math.floor(shown))} years. Everyone pushes this photon, so each push is 7 months, not 570 years.` : "");
  say("f1", !shared.ready ? "" : shared.online > 1 ? `${nf(shared.online)} people here now` : "Just you here now");
  say("f2", known ? `${nf(Math.max(0, Math.round(((1 - Math.hypot(...head())) * SUN_KM) / 100) * 100))} km to the surface` : "");
  say("f3", known && own.pushes ? `Yours: ${nf(own.pushes)} of ${nf(shared.pushes)} pushes` : known ? `${nf(shared.pushes)} ${shared.pushes === 1 ? "push" : "pushes"} so far` : "");
  boostButton();
  $<HTMLButtonElement>("bounce").disabled = !shared.ready || shared.boosting || shared.out || leftToday() < 1;
  return status();
}

others.shared = { push, words };

/* ---------- the way in, for now ---------- */
if (new URLSearchParams(location.search).has("shared")) {
  $("swap").hidden = false;
  $("swap").onclick = () => (S.mode === "shared" ? leave() : enter());
}

/** Only while developing: the buttons that a real server ignores. */
if (import.meta.env.DEV && new URLSearchParams(location.search).has("shared")) {
  const row = document.createElement("details");
  row.id = "tests";
  row.innerHTML = "<summary>Test buttons</summary>";
  for (const [text, tankTo, depth] of [["Half boost", 12_000, null], ["Full boost", 24_000, null], ["Near the edge", null, 0.95], ["Very edge", null, 0.9995]] as const) {
    const b = document.createElement("button");
    b.textContent = text;
    b.onclick = () => live.send({ type: "test", tank: tankTo, depth });
    row.append(b);
  }
  document.body.append(row);
}
