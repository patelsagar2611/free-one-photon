// The badge collection: words, pictures, and the screens that show them. The rules are in shared/badges.ts.
import { BADGES, earnedByHistory, sides, type BadgeId } from "@free-one-photon/shared/badges";
import { count } from "./count";
import { $, calm } from "./dom";
import { S, history, save, saved } from "./state";
import { medalSound } from "./sound";
import { nf, openDialog, say, share } from "./ui";

type Group = "start" | "skill" | "flag" | "legend";
const GROUPS: [id: Group, name: string][] = [
  ["start", "Starting out"],
  ["skill", "Luck and patience"],
  ["flag", "Flags"],
  ["legend", "Legends"],
];

/** Icons are drawn in a 48 by 48 box. "f" fills a shape instead of outlining it. */
const LIST: Record<BadgeId, { group: Group; name: string; how: string; icon: string }> = {
  first: { group: "start", name: "First Light", how: "Free your first photon.", icon: '<path d="M6 34h36M13 34a11 11 0 0 1 22 0M24 10v6M8.500 17.500l4.500 4M39.500 17.500l-4.500 4"/>' },
  close: { group: "start", name: "So Close", how: "Miss the surface by under 20,000 km.", icon: '<path d="M7 16Q24 5 41 16"/><circle class="f" cx="24" cy="27" r="5"/><path d="M24 34v7M17 33l-3 6M31 33l3 6"/>' },
  down: { group: "start", name: "Long Way Down", how: "Fall back 280,000 km, twice in one round.", icon: '<path d="M8 9h32M24 15v24M13 29l11 11 11-11"/>' },
  knock: { group: "start", name: "Knock Knock", how: "Have 3 near misses in one round.", icon: '<path d="M7 10h34M13 38V20M24 38V16M35 38V20M9 24l4-5 4 5M20 20l4-5 4 5M31 24l4-5 4 5"/>' },
  million: { group: "start", name: "Million Years", how: "Pass 1 million years in total.", icon: '<path d="M13 7h22M13 41h22M16 7c0 10 16 13 16 17s-16 7-16 17M32 7c0 10-16 13-16 17s16 7 16 17"/>' },
  express: { group: "skill", name: "Express", how: "Get out faster than 9 in 10 photons.", icon: '<path d="M8 12l12 12L8 36M20 12l12 12-12 12M32 12l12 12-12 12" transform="translate(-2)"/>' },
  old: { group: "skill", name: "Old Soul", how: "Take longer than 9 in 10 photons.", icon: '<path class="f" d="M30 7a18 18 0 1 0 11 25A15 15 0 0 1 30 7z"/>' },
  whisker: { group: "skill", name: "Whisker", how: "Miss the surface by under 10,000 km.", icon: '<path d="M6 13h36"/><circle class="f" cx="24" cy="24" r="6"/><path d="M12 32l-7 3M13 37l-5 5M36 32l7 3M35 37l5 5"/>' },
  comeback: { group: "skill", name: "Comeback", how: "Nearly get out, fall to the core, then escape.", icon: '<path d="M7 14l6 22c2 6 9 6 11 0l5-22M21 20l8-8 8 8" />' },
  textbook: { group: "skill", name: "Textbook", how: "Take within 5,000 years of 170,000.", icon: '<path d="M24 14C19 9 11 9 6 11v26c5-2 13-2 18 3 5-5 13-5 18-3V11c-5-2-13-2-18 3zM24 14v26"/>' },
  sides: { group: "skill", name: "Every Side", how: "Have exits in all 8 parts of the Sun.", icon: '<circle cx="24" cy="24" r="17"/><path d="M24 7v34M7 24h34M12 12l24 24M36 12L12 36"/>' },
  twice: { group: "skill", name: "Twice in One Place", how: "Get two exits within 5 degrees of each other.", icon: '<circle cx="18" cy="24" r="12"/><circle cx="30" cy="24" r="12"/><circle class="f" cx="24" cy="24" r="3"/>' },
  five: { group: "skill", name: "Five Million", how: "Pass 5 million years in total.", icon: '<ellipse cx="24" cy="13" rx="15" ry="5"/><path d="M9 13v7c0 7 30 7 30 0v-7M9 20v8c0 7 30 7 30 0v-8M9 28v7c0 7 30 7 30 0v-7"/>' },
  guess: { group: "flag", name: "Good Guess", how: "Plant a flag within 30 degrees of the exit.", icon: '<path d="M14 42V6"/><path class="f" d="M14 8l24 9-24 9z"/>' },
  sharp: { group: "flag", name: "Sharp Eye", how: "Plant a flag within 10 degrees of the exit.", icon: '<circle cx="24" cy="24" r="13"/><circle class="f" cx="24" cy="24" r="4"/><path d="M24 4v9M24 35v9M4 24h9M35 24h9"/>' },
  prophet: { group: "flag", name: "Prophet", how: "Within 30 degrees, planted before the photon first leaves the core.", icon: '<path d="M4 26c9-14 31-14 40 0-9 13-31 13-40 0z"/><circle class="f" cx="24" cy="26" r="6"/><path d="M24 5v6M10 9l3 5M38 9l-3 5"/>' },
  lightning: { group: "legend", name: "Lightning", how: "One of the fastest 1 in 100.", icon: '<path class="f" d="M28 3L10 27h11l-3 18 20-26H26z"/>' },
  ancient: { group: "legend", name: "Ancient", how: "One of the slowest 1 in 100.", icon: '<path d="M25 25c0-3 5-3 5 1 0 6-11 6-11-2 0-10 18-10 18 3 0 14-27 14-27-4C10 6 38 2 42 20M37 27l5 2M30 37l2 5M18 37l-3 5M10 27l-6 1M14 13l-4-5M25 8V3" />' },
  paper: { group: "legend", name: "Paper Thin", how: "Miss the surface by under 3,000 km.", icon: '<path d="M5 21h38M5 27h38"/><path class="f" d="M24 18l-8-12h16zM24 30l-8 12h16z"/>' },
  bullseye: { group: "legend", name: "Bullseye", how: "Plant a flag within 5 degrees of the exit.", icon: '<circle cx="22" cy="27" r="16"/><circle cx="22" cy="27" r="9"/><circle class="f" cx="22" cy="27" r="3"/><path d="M22 27L39 10M34 6v9h9l3-4-5-2-2-5z"/>' },
};
const MAIN = BADGES.filter((id) => LIST[id].group !== "legend");

/* ---------- a medal ---------- */
const points = (n: number, inner: number, outer: number, unit = "") =>
  Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer, a = (i / n) * Math.PI - Math.PI / 2;
    return `${(50 + r * Math.cos(a)).toFixed(2)}${unit}${unit ? " " : ","}${(50 + r * Math.sin(a)).toFixed(2)}${unit}`;
  });
const SHAPES: Record<Group, string> = {
  start: '<circle cx="50" cy="50" r="44"/>',
  skill: '<path d="M46 5.500q4-2 8 0l31 18q4 2.500 4 7v39q0 4.500-4 7l-31 18q-4 2-8 0l-31-18q-4-2.500-4-7v-39q0-4.500 4-7z"/>',
  flag: '<path d="M50 5q18 11 38 11v32c0 24-16 39-38 47C28 87 12 72 12 48V16Q32 16 50 5z"/>',
  legend: `<polygon points="${points(14, 41, 49).join(" ")}"/>`,
};
document.documentElement.style.setProperty("--star", `polygon(${points(14, 41, 49, "%").join(",")})`);

/** The picture of a badge. */
export function medal(id: BadgeId, got = true) {
  const { group, icon } = LIST[id];
  return `<span class="medal ${group}${got ? "" : " locked"}" aria-hidden="true">${group === "legend" ? '<i class="foil"></i>' : ""}<svg viewBox="0 0 100 100"><g class="shape">${SHAPES[group]}</g><g class="inner" transform="translate(50 50) scale(.84) translate(-50 -50)">${group === "legend" ? '<circle cx="50" cy="50" r="43"/>' : SHAPES[group]}</g><g class="icon" transform="translate(24 24) scale(1.083)">${icon}</g></svg></span>`;
}

/* ---------- earning ---------- */
/** Badges earned since this round began. */
let round: BadgeId[] = [];
export const newRoundBadges = () => (round = []);
export const roundBadges = () => [...round];

const today = () => new Date().toLocaleDateString("en-CA"); // 2026-12-26, in the visitor's own time zone

/** Adds the ones that are new, and returns them. */
export function award(ids: BadgeId[]) {
  const fresh = ids.filter((id) => !saved.badges[id]);
  if (!fresh.length) return fresh;
  for (const id of fresh) saved.badges[id] = today();
  saved.unseen.push(...fresh);
  round.push(...fresh);
  save();
  icon();
  return fresh;
}

/**
 * Badges earned while the photon is still inside. The button at the side lights up, and that's all:
 * the photon is what people are watching, so nothing may cover it. The result screen shows them properly.
 */
export function awardNow(ids: BadgeId[]) {
  const fresh = award(ids);
  if (!fresh.length) return;
  // nudge again, even if it was already lit
  $("medal").classList.remove("fresh");
  void $("medal").offsetWidth;
  icon();
  medalSound(fresh.some((id) => LIST[id].group === "legend"));
}

/* ---------- where they show ---------- */
const LEGENDS = BADGES.filter((id) => LIST[id].group === "legend");
const have = (ids: readonly BadgeId[]) => ids.filter((id) => saved.badges[id]).length;

/**
 * The button at the side is always there. It shows how many you have, and lights up when there's a new one.
 * Legends are an extra, so they get a star of their own, and only once you have one.
 */
export function icon() {
  const n = saved.unseen.length, l = have(LEGENDS), all = `${have(MAIN)}/${MAIN.length}`;
  $("medal").classList.toggle("fresh", n > 0);
  $("medal-n").hidden = !n;
  say("medal-n", String(n));
  say("medal-all", all);
  $("medal-l").hidden = !l;
  say("medal-l", `★${l}`);
  $("medal").setAttribute("aria-label", `Your badges: ${have(MAIN)} of ${MAIN.length}${l ? `, and ${l} of ${LEGENDS.length} legends` : ""}${n ? `, ${n} new` : ""}`);
}

/** The first few times, open the collection by itself, so people know it exists. */
const SHOW_BY_ITSELF = 3;
let opening = 0;

/** The result screen: what this round earned. */
export function showEarned() {
  const order = [...round].sort((a, b) => BADGES.indexOf(b) - BADGES.indexOf(a)), shown = order.slice(0, 3), more = order.length - shown.length;
  $("earned").hidden = !order.length;
  $("earned").innerHTML =
    shown.map((id, i) => `<li style="--i:${i}">${medal(id)}<strong>${LIST[id].name}</strong><button class="ghost" data-share="${id}" aria-label="Share ${LIST[id].name}">Share</button></li>`).join("") +
    (more ? `<li class="more" style="--i:3">+${more} more</li>` : "");
  if (!order.length) return;
  medalSound(order.some((id) => LIST[id].group === "legend"));
  if (saved.shown >= SHOW_BY_ITSELF) return;
  opening = window.setTimeout(() => {
    if (S.mode !== "end" || document.querySelector("dialog[open]")) return;
    saved.shown++;
    show();
  }, calm ? 1500 : 3200);
}

const progress = (id: BadgeId) => {
  const h = history(), part = (n: number, all: number) => `<progress max="${all}" value="${Math.min(n, all)}"></progress>`;
  if (id === "million" || id === "five") {
    const all = id === "five" ? 5e6 : 1e6;
    return `${part(h.total, all)}<small>${nf(Math.floor(Math.min(h.total, all) / 1000) * 1000)} of ${nf(all)}</small>`;
  }
  if (id === "sides") return `${part(sides(h.marks), 8)}<small>${sides(h.marks)} of 8</small>`;
  return "";
};
const day = (d: string) => new Date(d + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Opens the whole collection. */
export function show() {
  clearTimeout(opening);
  const fresh = new Set(saved.unseen);
  $("badge-list").innerHTML =
    `<div class="tally"><p><strong>${have(MAIN)} of ${MAIN.length}</strong>badges</p><p class="gold"><strong>★ ${have(LEGENDS)} of ${LEGENDS.length}</strong>legends. Very rare, and not needed for the full set.</p></div>` +
    GROUPS.map(
      ([g, name]) =>
        `<section class="${g}"><h3>${name}</h3>${g === "legend" ? "<p>Much harder to get. Lightning and Ancient usually take over 100 photons.</p>" : ""}<ul class="medals">` +
        BADGES.filter((id) => LIST[id].group === g)
          .map((id) => {
            const got = saved.badges[id], b = LIST[id];
            return `<li class="${got ? "got" : ""}">${fresh.has(id) ? '<em class="new">New</em>' : ""}${medal(id, !!got)}<strong>${b.name}</strong><span>${b.how}</span>${got ? `<small>${day(got)}</small><button class="link" data-share="${id}" aria-label="Share ${b.name}">Share</button>` : progress(id) || "<small>Not yet</small>"}</li>`;
          })
          .join("") +
        "</ul></section>",
    ).join("");
  saved.unseen.length = 0;
  save();
  icon();
  openDialog("badges");
}

$("medal").onclick = $("help-badges").onclick = () => {
  $<HTMLDialogElement>("help").close();
  show();
};
addEventListener("click", (e) => {
  const b = (e.target as Element).closest?.<HTMLElement>("[data-share]");
  if (!b) return;
  const { name, how } = LIST[b.dataset.share as BadgeId];
  count({ type: "share", what: "badge" });
  share(b, `I earned the "${name}" badge in Free One Photon. ${how}`);
});

// People who played before badges existed get what they had already earned
award(earnedByHistory(history()));
