// The front door: checks every request, and passes the good ones to the one object that remembers things.
import { MAX_LENGTH, unpack } from "@free-one-photon/shared/report";
import type { PhotonRoom } from "./room";
import { page } from "./stats";

export { PhotonRoom } from "./room";

export type Env = {
  PHOTON: DurableObjectNamespace<PhotonRoom>;
  /** Sites that may send reports, with commas between them. */
  ALLOWED_ORIGINS: string;
  /** Set with "wrangler secret put". Never in the code. */
  STATS_PASSWORD?: string;
};

const answer = (status: number, text: string | null = null, headers: Record<string, string> = {}) => new Response(text, { status, headers: { "cache-control": "no-store", ...headers } });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const address = request.headers.get("cf-connecting-ip") ?? "";
    const room = () => env.PHOTON.get(env.PHOTON.idFromName("world"));

    if (pathname === "/count") {
      if (request.method !== "POST") return answer(405);
      // This stops other websites. It can't stop a script, which is why the numbers are never exact
      if (!env.ALLOWED_ORIGINS.split(",").includes(request.headers.get("origin") ?? "")) return answer(403);
      // Look at the size before reading. Browsers always send it
      const size = Number(request.headers.get("content-length") ?? NaN);
      if (!(size <= MAX_LENGTH)) return answer(413);
      const report = unpack(await request.text());
      if (!report) return answer(400);
      return answer((await room().count(report, address)) ? 204 : 429);
    }

    if (pathname === "/stats") {
      if (request.method !== "GET") return answer(405);
      if (!env.STATS_PASSWORD) return answer(503, "No password has been set yet.");
      const given = request.headers.get("authorization");
      const ask = () => answer(401, "This page needs a password.", { "www-authenticate": 'Basic realm="Stats", charset="UTF-8"' });
      if (!given) return ask();
      // Count the try before looking at the password, so guessing is slow
      const stats = await room().stats(address);
      if (!stats) return answer(429, "Too many tries. Wait a minute.");
      if (!(await same(password(given), env.STATS_PASSWORD))) return ask();
      return answer(200, page(stats.all, stats.days), {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
        "x-robots-tag": "noindex",
      });
    }

    return answer(404);
  },
} satisfies ExportedHandler<Env>;

/** The password from the browser's own box. The name typed next to it doesn't matter. */
function password(header: string) {
  try {
    const bytes = Uint8Array.from(atob(header.replace(/^Basic /i, "")), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes).replace(/^[^:]*:/, "");
  } catch {
    return "";
  }
}

/** Compares without giving away, by how long it takes, how much was right. */
async function same(a: string, b: string) {
  const hash = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return crypto.subtle.timingSafeEqual(await hash(a), await hash(b));
}
