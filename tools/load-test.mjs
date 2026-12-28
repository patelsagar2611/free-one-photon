// Many fake people pushing the shared photon at once, on your own computer only.
// First: npm run dev -w server   Then: node tools/load-test.mjs [people] [seconds]
const people = Number(process.argv[2]) || 200, seconds = Number(process.argv[3]) || 20;
const HOST = "localhost:8787"; // never the live server: this would use up its free limit
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const middle = (list, share = 0.5) => list.sort((a, b) => a - b)[Math.floor(list.length * share)] ?? 0;

class Person {
  constructor(i) {
    this.points = [];
    this.mine = this.bytes = this.messages = this.sent = 0;
    this.waits = [];
    this.asked = 0;
    // 4 people for each address, so nobody runs into the limits of a school
    const headers = { origin: "http://localhost:5173", "cf-connecting-ip": `10.1.${i >> 8}.${(i >> 2) & 63}` };
    this.ws = new WebSocket(`ws://${HOST}/live`, { headers });
    this.ready = new Promise((done, failed) => {
      this.ws.onopen = () => this.ws.send('{"type":"join"}');
      this.ws.onerror = () => failed(new Error("could not connect"));
      this.ws.onmessage = (e) => {
        this.bytes += e.data.length;
        this.messages++;
        const m = JSON.parse(e.data);
        if (m.type === "hello") {
          this.hello = m;
          this.points = [];
          done();
        } else if (m.type === "moved") {
          this.points.push(...m.points);
          const n = m.yours;
          this.mine += n;
          if (n && this.asked) this.waits.push(performance.now() - this.asked);
          if (n) this.asked = 0;
          this.pushes = m.pushes;
          this.years = m.years;
        } else if (m.type === "online") this.online = m.count;
        else if (m.type === "escape") this.out = m;
      };
    });
  }
  push(count) {
    this.ws.send(JSON.stringify({ type: "push", count, first: !this.sent }));
    this.sent += count;
    this.asked ||= performance.now();
  }
}

const start = performance.now();
const all = Array.from({ length: people }, (_, i) => new Person(i));
await Promise.all(all.map((p) => p.ready));
await wait(800);
console.log(`${people} people joined in ${((performance.now() - start) / 1000).toFixed(1)} s. The page would say ${all[0].online} people here now.`);
const before = all.at(-1).hello.pushes;
for (const p of all) p.bytes = p.messages = 0;

await Promise.all(
  all.map(async (p) => {
    await wait(Math.random() * 1000);
    for (let i = 0; i < seconds && !p.out; i++) {
      p.push(5);
      await wait(1000);
    }
  }),
);
await wait(1500);

const sent = all.reduce((a, p) => a + p.sent, 0), mine = all.reduce((a, p) => a + p.mine, 0), waits = all.flatMap((p) => p.waits);
const last = JSON.stringify(all[0].points.slice(-200)), same = all.filter((p) => JSON.stringify(p.points.slice(-200)) === last && p.pushes === all[0].pushes).length;
console.log(`Pushes: ${sent} sent, ${all[0].pushes - before} counted, ${mine} recognised by whoever sent them.`);
console.log(`Everyone sees the same photon: ${same} of ${people}.`);
console.log(`From a push to seeing it move: usually ${Math.round(middle(waits))} ms, 95 in 100 within ${Math.round(middle(waits, 0.95))} ms, longest ${Math.round(middle(waits, 0.9999))} ms.`);
console.log(`Each person received ${Math.round(all[0].bytes / 1024 / seconds)} KB a second, in ${(all[0].messages / seconds).toFixed(1)} messages.`);
if (all[0].out) console.log("It got out during the test, so the numbers above may not add up. Run it again.");
process.exit();
