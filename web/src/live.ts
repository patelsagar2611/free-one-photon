// The connection to the shared photon. It finds its own way back when it's lost.
import { readServer, type FromPage, type FromServer, type Now } from "@free-one-photon/shared/protocol";
import { SERVER } from "./count";

const WAITS = [1, 2, 4, 8, 15, 30];

let ws: WebSocket | null = null;
let wanted = false;
let retry = 0;
/** Tries since it last worked. */
let tries = 0;
let told: { message: (m: FromServer) => void; lost: (tries: number) => void };

export const send = (m: FromPage) => {
  if (ws?.readyState !== WebSocket.OPEN) return false;
  ws.send(JSON.stringify(m));
  return true;
};

/** Stays connected until leave(). lost is told how many times in a row it has failed. */
export function join(tell: typeof told) {
  told = tell;
  wanted = true;
  tries = 0;
  open();
}

export function leave() {
  wanted = false;
  clearTimeout(retry);
  ws?.close();
  ws = null;
}

/** Where the shared photon is now, and where it has been since then, without joining. Null if the server can't say, and then nobody needs to know. */
export async function peek(since: number): Promise<Now | null> {
  if (!SERVER) return null;
  try {
    const r = await fetch(`${SERVER}/now?since=${since}`, { credentials: "omit", signal: AbortSignal.timeout(5000) });
    const now = (await r.json()) as Now;
    return r.ok && now.photon > 0 ? now : null;
  } catch {
    return null;
  }
}

function open() {
  clearTimeout(retry);
  if (!SERVER) return told.lost(99);
  const mine = (ws = new WebSocket(`${SERVER.replace(/^http/, "ws")}/live`));
  mine.onopen = () => send({ type: "join" });
  mine.onmessage = (e) => {
    if (mine !== ws) return;
    const m = readServer(e.data);
    if (!m) return;
    if (m.type === "hello") tries = 0;
    told.message(m);
  };
  mine.onclose = () => {
    if (mine !== ws || !wanted) return;
    ws = null;
    told.lost(++tries);
    // a little luck, so that everyone doesn't come back in the same second
    retry = window.setTimeout(open, WAITS[Math.min(tries, WAITS.length) - 1] * 1000 * (0.75 + Math.random() / 2));
  };
}

// back from another tab or a locked phone: ask for everything again, because we may have missed something
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !wanted) return;
  if (!ws) open();
  else send({ type: "join" });
});
