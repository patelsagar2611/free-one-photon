// The shared photon, as one visitor sees it: what the server said, what this browser remembers, and the words.
import { BADGES } from "@free-one-photon/shared/badges";
import { BOOST_AN_HOUR, BOOST_FULL, BOOST_LEAST, PUSHES_A_DAY, QUIET_SECONDS } from "@free-one-photon/shared/limits";
import { nameAt } from "@free-one-photon/shared/names";
import { MAX_STEP_YEARS, type Vec } from "@free-one-photon/shared/physics";
import { LIVE_VERSION, packPath, unpackPath, type FromServer, type Gone, type Now } from "@free-one-photon/shared/protocol";
import { bonus, boostYears } from "@free-one-photon/shared/together";
import { $, calm } from "./dom";
import { count } from "./count";
import * as live from "./live";
import { showMarks } from "./scene/sun";
import { S, saved } from "./state";
import { look, nf, note, others, say, share, up } from "./ui";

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
  /** The latest photon whose escape they have seen. */
  seen: 0,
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
  own.seen = whole(o.seen);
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
    localStorage.setItem(KEY, JSON.stringify({ photon: own.photon, pushes: own.pushes, seen: own.seen, day: own.day, used: own.used, lengths: own.pieces.map((p) => p.length), points: packPath(own.pieces.flat()) }));
  } catch {}
}
setInterval(keep, 2000);
addEventListener("pagehide", keep);

/** Their last look: when, at which photon, its name, and how many visits it had had. In a place of its own, because it's written often. */
const LOOK = `${KEY}-look`;
type Look = { at: number; photon: number; name: number; visits: number };
function lastLook(): Look | null {
  try {
    const o = JSON.parse(localStorage.getItem(LOOK)!);
    return [o.at, o.photon, o.name, o.visits].every(Number.isFinite) ? o : null;
  } catch {
    return null;
  }
}
/** Away for less than this is no news if somebody came, and if nobody did, in milliseconds. */
const AWAY = 2 * 60_000, QUIET = 10 * 60_000;
/** Visits to this photon, as the server last said. */
let visits = 0;
setInterval(() => {
  if (S.mode !== "shared" || !shared.ready || !shared.photon || shared.name === null || trip.now || document.hidden) return;
  try {
    localStorage.setItem(LOOK, JSON.stringify({ at: Date.now(), photon: shared.photon, name: shared.name, visits }));
  } catch {}
}, 3000);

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
  /** Its place in the list of names. null while someone is choosing. */
  name: null as number | null,
  years: 0,
  pushes: 0,
  online: 0,
  /** The whole path, oldest first. The last point is where the photon is, apart from what is still waiting. */
  path: [[0, 0, 0]] as Vec[],
  pieces: own.pieces,
  /** Where earlier ones came out. */
  marks: [] as Vec[],
  gone: [] as Gone[],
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
  /** It's out, and flying. S.e has the seconds. */
  out: false,
  /** They were away when it got out: offer to show it. */
  news: false,
};

/** A photon that got out, for this visitor: from the moment it does until they go on to the next one. */
export type Trip = { photon: number; name: string; years: number; pushes: number; people: number; country: string | null; mine: boolean; yours: number; replay: boolean };
export const trip = {
  now: null as Trip | null,
  next: null as number | null,
  /** The story takes over here, for the ride. */
  ride: () => {},
  /** Puts a new solo photon ready, if the last one has already landed. */
  solo: () => {},
};
/** Three names to choose from, and until when. */
type Choice = { offer: number[]; until: number };
let choice: Choice | null = null;
/** How the story ends for someone who was away: the last stretch of the path, and when it was. */
let ending: { part: Vec[]; at: number } | null = null;
const ESCAPE_SECONDS = calm ? 2.5 : 3.4;
/** A little less than the server allows. */
const CHOOSE_SECONDS = 28;
/** The last stretch of a replay: this many points, over this many seconds. */
const LAST_POINTS = 340, LAST_SECONDS = 8;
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
    if (trip.now) {
      if (m.photon !== trip.now.photon) trip.next = m.name;
      return;
    }
    if (shared.queue.length || afterwards) {
      if (m.photon !== shared.photon) return;
      while (shared.queue.length) arrive(shared.queue.shift()!);
    }
    failed = 0;
    // theirs got out while they were away
    if (own.photon && own.photon < m.photon && own.seen < own.photon) {
      Object.assign(shared, { ready: true, online: m.online, marks: m.marks.slice(m.photon - own.photon), gone: [] });
      trip.next = m.name;
      live.send({ type: "replay", photon: own.photon });
      return;
    }
    begin(m.photon);
    // more of ours than there are: the server has started again from nothing
    if (own.pushes > m.pushes) {
      own.photon = 0;
      begin(m.photon);
    }
    Object.assign(shared, { ready: true, photon: m.photon, name: m.name, gone: m.gone, years: m.years, pushes: m.pushes, online: m.online, marks: m.marks, part: 0, boosting: false, out: false, news: false });
    shared.path = [...unpackPath(m.path), m.pos];
    shared.queue.length = 0;
    shared.version++;
    visits = m.visits;
    shown = m.years;
    // it was filling already, so don't wait to see if anybody pushes. The next push puts it right
    const quiet = QUIET_SECONDS * 1000;
    tank = { tank: m.tank - (quiet / 3_600_000) * BOOST_AN_HOUR, pushedAt: Date.now() - quiet };
    look();
  } else if (m.type === "online") shared.online = m.count;
  else if (m.type === "named") {
    if (m.photon === shared.photon) shared.name = m.name;
    else trip.next = m.name;
    choice = null;
  } else if (m.type === "replay") tell(m);
  else if (m.photon !== shared.photon || shared.out) return;
  else if (m.type === "moved") {
    justBoosted = false;
    const mine = new Set<number>();
    for (const [from, n] of m.mine) for (let i = from; i < from + n; i++) mine.add(i);
    m.points.forEach((p, i) => shared.queue.push({ p, mine: mine.has(i) }));
    own.pushes += m.yours;
    shared.years = m.years;
    shared.pushes = m.pushes;
    visits = m.visits;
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
    trip.next = null;
    const { photon, name, years, pushes, people, country, mine } = m;
    afterwards = () => {
      trip.now = { photon, name: nameAt(name).name, years, pushes, people, country, mine, yours: own.pushes, replay: false };
      if (m.offer) choice = { offer: m.offer, until: performance.now() + CHOOSE_SECONDS * 1000 };
      getOut();
    };
  }
}

/** The moment it breaks through. */
function getOut() {
  shared.out = true;
  shared.marks = [shared.path[shared.path.length - 1], ...shared.marks];
  shared.gone = [];
  shared.version++;
  S.e = 0;
  own.seen = trip.now!.photon;
  unsaved = true;
  // it's on its way to Earth now, and the button must be let go
  waiting = 0;
  up();
  note("", 0);
}

/* ---------- for someone who was away ---------- */
function tell(m: FromServer & { type: "replay" }) {
  if (trip.now || m.photon !== own.photon) {
    // nothing is known about it, so there is nothing to show
    if (m.photon === null) goOn();
    return;
  }
  trip.now = { photon: m.photon, name: nameAt(m.name).name, years: m.years, pushes: m.pushes, people: m.people, country: m.country, mine: false, yours: own.pushes, replay: true };
  const path = m.path ? unpackPath(m.path) : [], cut = Math.max(1, path.length - LAST_POINTS);
  ending = path.length > 1 ? { part: [...path.slice(cut, -1), m.exit], at: m.at } : { part: [], at: m.at };
  Object.assign(shared, { photon: m.photon, name: m.name, years: m.years, pushes: m.pushes, news: true });
  shared.path = path.length > 1 ? path.slice(0, cut) : [[0, 0, 0]];
  shared.version++;
  shown = m.years;
  $("watch").hidden = !ending.part.length;
  look();
}

$("watch").onclick = () => {
  if (!shared.news || !ending) return;
  shared.news = false;
  shared.part = 0;
  for (const p of ending.part) shared.queue.push({ p, mine: false });
  const n = ending.part.length, seconds = Math.max(2, (LAST_SECONDS * n) / LAST_POINTS), years = Math.min(shared.years, n * MAX_STEP_YEARS);
  boostPace = n / seconds;
  running = { years, fill: 0, from: shared.years - years, points: n };
  shared.boosting = true;
  shared.boostMine = false;
  shared.boostDone = 0;
  afterwards = getOut;
};

/** On to the photon that everyone is pushing now. */
export function goOn() {
  own.seen = Math.max(own.seen, own.photon);
  unsaved = true;
  if (choice) choose(0);
  trip.now = ending = null;
  Object.assign(shared, { out: false, news: false, boosting: false, photon: 0, name: null, still: Infinity });
  shared.queue.length = 0;
  S.mode = "shared";
  look();
  live.send({ type: "join" });
}
$("skip").onclick = goOn;


/* ---------- choosing the next name ---------- */
function choose(pick: number) {
  if (!choice) return;
  live.send({ type: "name", pick });
  trip.next = choice.offer[pick];
  choice = null;
}
$("pick-b").onclick = (e) => {
  const b = (e.target as Element).closest?.<HTMLElement>("[data-pick]");
  if (b) choose(+b.dataset.pick!);
};
let offered: Choice | null = null;
/** Runs by itself, because it goes on from the escape through the ride to the end. */
setInterval(() => {
  if (choice && performance.now() > choice.until) choose(0);
  if (offered !== choice) {
    offered = choice;
    $("pick-b").innerHTML = (choice?.offer ?? []).map((n, i) => `<button class="solid" data-pick="${i}">${nameAt(n).name}</button>`).join("");
  }
  $("pick").hidden = !choice;
  if (choice && trip.now) say("pick-t", `You freed ${trip.now.name}! Choose who's next. ${Math.ceil((choice.until - performance.now()) / 1000)} seconds left.`);
  if (trip.now && S.mode === "end") say("again", trip.next === null ? "Push the next one" : `Push ${nameAt(trip.next).name}`);
}, 200);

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
  if (shared.out) {
    S.e += dt;
    if (S.e >= ESCAPE_SECONDS) {
      shared.out = false;
      trip.ride();
    }
    return;
  }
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
    const then = afterwards;
    afterwards = null;
    then?.();
  }
}

/** Where the photon is drawn now, in Sun radii. */
export function head(): Vec {
  const a = shared.path[shared.path.length - 1], b = shared.queue[0]?.p;
  return b ? (a.map((v, i) => v + (b[i] - v) * Math.min(1, shared.part)) as Vec) : a;
}

/* ---------- coming and going ---------- */
export function enter(from: "end" | "side" | "link") {
  count({ type: "shared", from });
  // so a refresh comes back here
  history.replaceState(null, "", "?shared=1");
  document.body.dataset.trip = "";
  hint("");
  $("join").classList.remove("fresh");
  S.mode = "shared";
  say("swap", saved.seen ? "Your own photon" : "Free your own");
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
  if (choice) choose(0);
  trip.now = null;
  shared.news = false;
  showMarks();
  // words() doesn't run any more, so put the buttons back here
  $("p-play").classList.remove("quiet");
  $("news").hidden = true;
  history.replaceState(null, "", location.pathname);
  trip.solo();
  S.mode = saved.seen ? "round" : "intro";
  invite();
  look();
}

/* ---------- words ---------- */
function status() {
  if (tooOld) return "There's a newer version. Please refresh the page.";
  const t = trip.now;
  // the box with the names says it already
  if (t && shared.out) return choice ? "" : t.mine ? `You freed ${t.name}!` : `${t.name} is out!`;
  if (t && shared.news) return "";
  if (t) return "The last stretch, once more.";
  if (!shared.ready) return failed > 2 ? "The shared photon is resting. Your own one is still here." : failed ? "Lost the connection. Trying again." : "Finding the shared photon.";
  const { name } = title();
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

/** Kilometres to the surface, as text. */
const far = () => nf(Math.max(0, Math.round(((1 - Math.hypot(...head())) * SUN_KM) / 100) * 100));
const title = () => (shared.name === null ? { name: "the next photon", language: "" } : nameAt(shared.name));

/** For someone who was away: when it got out, and what they gave. */
function newsWords(t: Trip) {
  const day = new Date(ending!.at).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  say("dist", t.name);
  say("sub", shared.news ? "It got out while you were away." : "");
  say("cmp", `${t.name} got out on ${day}, after ${nf(Math.round(t.years / 1000) * 1000)} years.`);
  say("f1", t.yours ? `You gave ${nf(t.yours)} of its ${nf(t.pushes)} pushes` : `It took ${nf(t.pushes)} pushes`);
  say("f2", `${nf(t.people)} ${t.people === 1 ? "person" : "people"} pushed it`);
  say("f3", "");
  say("skip", $("watch").hidden ? "Go on" : "Skip");
}

function words() {
  const known = shared.photon > 0, { name, language } = title(), t = trip.now;
  $("news").hidden = !shared.news;
  $("p-play").classList.toggle("quiet", !!t);
  // with news of an old photon there is nobody to call, but they can still go to their own
  $("more").hidden = !!t && !shared.news;
  $("call").hidden = !!t;
  if (t && shared.out) {
    // nothing to read now but the moment itself
    say("dist", t.name);
    say("sub", `Out, after ${nf(Math.round(t.years / 1000) * 1000)} years inside the Sun.`);
    for (const id of ["cmp", "f1", "f2", "f3"]) say(id, "");
    return status();
  }
  if (t?.replay) {
    newsWords(t);
    return status();
  }
  say("dist", !known ? "" : shared.name === null ? "Who's next?" : name);
  say("sub", !known ? "" : language ? `It means "light" in ${language}.` : "Someone is choosing its name.");
  say("cmp", known ? `${name[0].toUpperCase()}${name.slice(1)} has been inside the Sun for ${nf(Math.floor(shown))} years. Everyone pushes this photon, so each push is 7 months, not 570 years.` : "");
  say("f1", !shared.ready ? "" : shared.online > 1 ? `${nf(shared.online)} people here now` : "Just you here now");
  say("f2", known ? `${far()} km to the surface` : "");
  say("f3", known && own.pushes ? `Yours: ${nf(own.pushes)} of ${nf(shared.pushes)} pushes` : known ? `${nf(shared.pushes)} ${shared.pushes === 1 ? "push" : "pushes"} so far` : "");
  boostButton();
  $<HTMLButtonElement>("bounce").disabled = !shared.ready || shared.boosting || shared.out || leftToday() < 1;
  return status();
}

others.shared = { push, words };

/* ---------- the way in ---------- */
$("swap").onclick = $("home").onclick = leave;
$("join").onclick = () => enter("side");
$("invite-b").onclick = () => enter("end");
$("call").onclick = () => {
  count({ type: "share", what: "help" });
  share($("call"), `${title().name} is ${far()} km from getting out of the Sun, and everyone can push. Come and help.`, true);
};

/** What happened to the shared photon since they last looked at it, or nothing. */
function whatHappened(look: Look, now: Now) {
  const { name } = nameAt(look.name), away = Date.now() - look.at;
  if (away < AWAY) return "";
  if (now.photon !== look.photon) return now.photon > look.photon ? `${name} got out while you were away!` : "";
  const visitors = now.visits - look.visits;
  if (visitors < 1) return away < QUIET ? "" : `Nobody has pushed ${name} since you left. The boost is ${now.tank >= BOOST_FULL ? "full" : "filling up"}.`;
  const who = `While you were away, ${visitors === 1 ? "1 visitor" : `${nf(visitors)} visitors`} pushed ${name}.`;
  if (now.furthest >= 0.9) return `${who} ${now.depth < 0.8 ? "It nearly got out, then fell back." : "It's close to the surface."}`;
  return now.furthest - now.nearest > 0.4 && now.depth < now.nearest + 0.15 ? `${who} It fell a long way back in.` : who;
}

/** The news stays beside the button until they push their own photon. The button stays lit until they go and look. */
let hinted = 0;
$("bounce").addEventListener("pointerdown", () => hint(""));
addEventListener("keydown", (e) => e.code === "Space" && S.mode === "round" && hint(""));
// the whole box closes it, because × is a small target on a phone
$("join-hint").onclick = () => hint("");
function hint(text: string) {
  clearTimeout(hinted);
  $("join-hint").hidden = !text;
  if (!text) return;
  say("join-news", text);
  hinted = window.setTimeout(() => hint(""), 15_000);
}

let asked = -1e9;
/** Solo people hear about the shared photon once they have freed one, and only if the server is there. */
export async function invite() {
  if (!saved.freed || performance.now() - asked < 20_000) return;
  asked = performance.now();
  const look = lastLook(), now = await live.peek(look?.at ?? 0);
  $("join").hidden = $("invite").hidden = !now;
  if (!now) return hint("");
  const name = now.name === null ? "the next photon" : nameAt(now.name).name, km = nf(Math.max(0, Math.round(((1 - now.depth) * SUN_KM) / 1000) * 1000));
  const news = look ? whatHappened(look, now) : "", where = now.name === null ? "The next one has just started." : `${name} is ${km} km from the surface${now.tank >= BOOST_FULL ? ", and the boost is full" : ""}.`;
  say("invite-t", news ? `${news} ${where}` : `Everyone is pushing one photon together. ${where}`);
  say("invite-b", `Push ${name}`);
  $("join").classList.toggle("fresh", !!news);
  // on the end screen, the box says it
  hint(S.mode === "round" ? news : "");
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
