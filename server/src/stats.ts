// The private stats page. It holds only our own words and numbers, so there is nothing to escape.
import { BADGES } from "@free-one-photon/shared/badges";
import { GROUPS, sum, type Totals } from "@free-one-photon/shared/report";
import type { Day } from "./room";

const nf = (x: number) => Math.round(x).toLocaleString("en-US");
const PHOTON: Record<(typeof GROUPS)[number], string> = { "1": "1st photon", "2": "2nd photon", "3-5": "3rd to 5th", "6-10": "6th to 10th", "11+": "11th or later" };
/** A number and its share, or just the number when there is nothing sensible to compare it with. */
const part = (n: number, of: number) => (of && n <= of ? `${nf(n)} <i>${Math.round((n / of) * 100)}%</i>` : nf(n));

type Cell = (t: Totals) => string;
/** One name is one count. */
const n = (name: string): Cell => (t) => nf(t[name] ?? 0);
const share = (name: string, of: string): Cell => (t) => part(t[name] ?? 0, t[of] ?? 0);
const average = (name: string, of: string): Cell => (t) => (t[of] ? nf((t[name] ?? 0) / t[of]) : "–");

export function page(all: Totals, days: Day[]) {
  const today = days[0]?.day === new Date().toISOString().slice(0, 10) ? days[0].totals : {}, month = sum(days.map((d) => d.totals));
  const table = (title: string, rows: [string, Cell][], note = "") =>
    `<section><h2>${title}</h2>${note && `<p>${note}</p>`}<table><thead><tr><th></th><th scope="col">Today</th><th scope="col">30 days</th><th scope="col">All</th></tr></thead><tbody>${rows
      .map(([name, cell]) => `<tr><th scope="row">${name}</th>${[today, month, all].map((t) => `<td>${cell(t)}</td>`).join("")}</tr>`)
      .join("")}</tbody></table></section>`;
  const ride = (g: string): Cell => (t) => {
    const [watched, skipped, real] = ["watched", "skipped", "real"].map((how) => t[`ride.${how}.${g}`] ?? 0);
    return part(skipped, watched + skipped + real);
  };
  // people who had already freed two or more before counting began have started a second one too
  const freed = (all["round.1"] ?? 0) + (all.before ?? 0), second = (all["start.2"] ?? 0) + (all.before ?? 0) - (all["before.freed.1"] ?? 0);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Free one photon: stats</title>
<style>
:root{color-scheme:light dark;--line:light-dark(#d9d2c6,#443a50);--soft:light-dark(#6b6257,#b3a8bf)}
*{box-sizing:border-box}
body{margin:0 auto;max-width:720px;padding:20px 16px 48px;font:16px/1.45 system-ui,sans-serif;background:light-dark(#fffaf0,#150a26);color:light-dark(#2e0400,#fff4d9)}
h1{font-size:22px;margin:0 0 16px}
h2{font-size:18px;margin:32px 0 6px}
p{margin:0 0 8px;color:var(--soft)}
.top{font-size:20px;line-height:1.35;color:inherit}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
th,td{padding:8px 0 8px 12px;border-bottom:1px solid var(--line);text-align:right;vertical-align:top;font-weight:400}
tbody th,thead th:first-child{text-align:left;padding-left:0}
thead th{font-size:14px;color:var(--soft)}
td i{display:block;font-style:normal;font-size:14px;color:var(--soft)}
</style>
</head>
<body>
<h1>Free one photon: stats</h1>
<p class="top">${freed ? `<strong>${nf(second)} of ${nf(freed)}</strong> people who freed a photon started a second one.` : "Nobody has freed a photon yet."}</p>
<p>Totals only, reported by browsers, so don't quote them as exact. "People" are browsers. A day starts at 05:30 in India.</p>
${table("How far people get", [
  ["Visits", n("visit")],
  ["First visits", n("visit.first")],
  ["Finished the opening", share("opening", "visit.first")],
  ["Freed a 1st photon", share("round.1", "visit.first")],
  ["Started a 2nd", share("start.2", "round.1")],
  ["Freed a 2nd", share("round.2", "round.1")],
], "Finished and freed are compared with first visits. The 2nd photon is compared with the 1st.")}
${table("Coming back", [
  ["Later the same day", n("back.same")],
  ["The next day", n("back.next")],
  ["2 to 7 days later", n("back.week")],
  ["Later than that", n("back.later")],
], "Opening the page again, or refreshing it, counts as the same day.")}
${table("Photons", [
  ["Freed", n("round")],
  ...GROUPS.map((g): [string, Cell] => [PHOTON[g], share(`round.${g}`, "round")]),
  ["Average years", average("years", "round")],
  ["Average taps", average("taps", "round")],
])}
${table("Rides skipped", GROUPS.map((g): [string, Cell] => [PHOTON[g], ride(g)]), "Everyone else watched to the end, or left during the ride.")}
${table("Phones and sharing", [
  ["Visits on a phone or tablet", share("visit.phone", "visit")],
  ["Visits on a computer", share("visit.computer", "visit")],
  ["Shared a result", n("share.result")],
  ["Shared a badge", n("share.badge")],
])}
${table("The shared photon", [
  ["Opened it", share("shared", "visit")],
  ["From the end of a ride", n("shared.end")],
  ["From the button at the side", n("shared.side")],
  ["From a link", n("shared.link")],
  ["Pressed Call for help", n("share.help")],
], "Going in twice in one visit counts twice.")}
${table("Flags", [
  ["Within 10 degrees", n("flag.10")],
  ["10 to 30", n("flag.30")],
  ["30 to 90", n("flag.90")],
  ["Further off", n("flag.far")],
])}
${table("Badges earned", BADGES.map((b): [string, Cell] => [b, n(`badge.${b}`)]), "Since counting began. Older ones are further down.")}
<section><h2>Before counting began</h2><p>Sent once by each browser that had already played.</p><table><tbody>
<tr><th scope="row">People</th><td>${nf(all.before ?? 0)}</td></tr>
<tr><th scope="row">Photons they had freed</th><td>${nf(all["before.photons"] ?? 0)}</td></tr>
${GROUPS.map((g) => `<tr><th scope="row">Got as far as: ${PHOTON[g]}</th><td>${nf(all[`before.freed.${g}`] ?? 0)}</td></tr>`).join("")}
${BADGES.filter((b) => all[`before.badge.${b}`]).map((b) => `<tr><th scope="row">Badge: ${b}</th><td>${nf(all[`before.badge.${b}`])}</td></tr>`).join("")}
</tbody></table></section>
<section><h2>Day by day</h2><table><thead><tr><th scope="col">Day</th><th scope="col">Visits</th><th scope="col">First visits</th><th scope="col">Photons</th></tr></thead><tbody>
${days.map(({ day, totals: t }) => `<tr><th scope="row">${day}</th><td>${nf(t.visit ?? 0)}</td><td>${nf(t["visit.first"] ?? 0)}</td><td>${nf(t.round ?? 0)}</td></tr>`).join("") || '<tr><th scope="row">Nothing yet</th><td></td><td></td><td></td></tr>'}
</tbody></table></section>
</body>
</html>`;
}
