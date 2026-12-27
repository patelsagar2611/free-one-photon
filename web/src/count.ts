// Sends anonymous totals. Nothing waits for it, and nobody notices if it fails.
import { BADGES } from "@free-one-photon/shared/badges";
import { pack, type Back, type Report } from "@free-one-photon/shared/report";
import { save, saved } from "./state";

/** Without an address, nothing is sent or remembered. */
const address: string | undefined = import.meta.env.VITE_API_URL;
/** While developing, a phone opens the page at this computer's address, so the server is there too. */
export const SERVER = import.meta.env.DEV ? address?.replace("localhost", location.hostname) : address;

export function count(report: Report) {
  if (!SERVER) return;
  // keepalive: it still arrives if the page closes. no-cors: we never read the answer
  fetch(`${SERVER}/count`, { method: "POST", body: pack(report), mode: "no-cors", credentials: "omit", keepalive: true }).catch(() => {});
}

const today = () => new Date().toLocaleDateString("en-CA"); // 2026-12-26, in the visitor's own time zone

/** Only the group is sent, never the date. */
function since(day: string): Back {
  if (!day) return null;
  const days = Math.round((Date.parse(today()) - Date.parse(day)) / 86_400_000);
  return days < 1 ? "same" : days === 1 ? "next" : days <= 7 ? "week" : "later";
}

/** Call once, when the page opens. */
export function countVisit() {
  if (!SERVER) return;
  const known = !!saved.visited;
  count({ type: "visit", first: !known && !saved.seen, phone: matchMedia("(pointer:coarse)").matches, back: since(saved.visited) });
  // they played before we counted, so say how far they had got
  if (!known && saved.freed) count({ type: "before", freed: saved.freed, years: saved.total, badges: BADGES.filter((b) => saved.badges[b]) });
  saved.visited = today();
  save();
}

/** Call for every push. Counts the first one on each photon after the first, even if the page was closed in between. */
export function countStart() {
  const nth = saved.freed + 1;
  if (!SERVER || nth < 2 || saved.started >= nth) return;
  saved.started = nth;
  save();
  count({ type: "start", nth });
}
