// The instruments. Everything is made in code, with no audio files. score.ts decides what plays when.

/* One scale for everything, so any two sounds fit together: D major pentatonic. */
const STEPS = [0, 2, 4, 7, 9];
/** Note i of the scale, in Hz. 0 is a low D, and 5 notes make an octave. */
export const note = (i: number) => 146.83 * 2 ** (Math.floor(i / 5) + STEPS[((i % 5) + 5) % 5] / 12);

type Voice = {
  /** Seconds from now. */
  at?: number;
  wave?: OscillatorType;
  gain: number;
  attack?: number;
  /** Seconds to fade out. */
  fade: number;
  /** Dulls the sound: nothing much above this many Hz. */
  dull?: number;
  /** -1 is left, 1 is right. */
  pan?: number;
  /** How much echo, 0 to 1. */
  echo?: number;
  /** Slides to this pitch while it fades. */
  to?: number;
};

export type Layer = "rumble" | "hum" | "space" | "wind";

/** Builds all the instruments. */
function build(ctx: BaseAudioContext) {
  const gain = (v: number, to: AudioNode | AudioParam) => {
    const g = ctx.createGain();
    g.gain.value = v;
    g.connect(to as AudioNode); // the same call works for a setting, such as a volume
    return g;
  };
  const filter = (type: BiquadFilterType, hz: number, to: AudioNode, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(to);
    return f;
  };
  const osc = (type: OscillatorType, hz: number, to: AudioNode) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.connect(to);
    o.start();
    return o;
  };

  // Keeps loud moments from crackling
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -14;
  limit.ratio.value = 6;
  limit.connect(ctx.destination);
  const out = gain(0, limit);

  // Echo: a short burst of noise that dies away sounds like a big, soft room
  const room = ctx.createBuffer(2, ctx.sampleRate * 3.2, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = room.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3.2;
  }
  const echo = ctx.createConvolver();
  echo.buffer = room;
  echo.connect(gain(0.55, out));

  // Noise that is louder at the bottom, like wind or a furnace. The ends are blended so the loop has no click
  const n = ctx.sampleRate * 6, blend = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate), d = buffer.getChannelData(0), long = new Float32Array(n + blend);
  for (let i = 0, last = 0; i < long.length; i++) long[i] = (last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 3.5;
  for (let i = 0; i < n; i++) d[i] = i < blend ? long[i] * Math.sqrt(i / blend) + long[n + i] * Math.sqrt(1 - i / blend) : long[i];
  const noise = (to: AudioNode, offset: number) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.connect(to);
    s.start(0, offset);
  };

  const layers = { rumble: gain(0, out), hum: gain(0, out), space: gain(0, out), wind: gain(0, out) };

  // rumble: the furnace all around you. The middle part is for phones, which can't play the lowest notes
  const furnace = filter("lowpass", 420, layers.rumble);
  noise(gain(0.17, furnace), 0);
  noise(filter("bandpass", 260, gain(0.16, layers.rumble), 0.6), 3);
  osc("sine", note(-10), gain(0.035, layers.rumble));

  // hum: time running. Two slightly different pitches make it slowly beat
  const throat = filter("lowpass", 700, layers.hum, 1.1);
  for (const [hz, v] of [[note(-5), 0.05], [note(0), 0.09], [note(0) * 1.006, 0.09], [note(3), 0.07], [note(5) * 1.003, 0.06]]) osc("sawtooth", hz, gain(v, throat));

  // the endless climb: see climb()
  const stack = Array.from({ length: 7 }, (_, k) => {
    const g = gain(0, out);
    g.connect(echo);
    return { osc: osc("sine", 73.4 * 2 ** k, g), gain: g, at: k };
  });

  // space: high, thin and slow, each note swelling in its own time
  layers.space.connect(echo);
  for (const [i, v, speed] of [[5, 0.018, 0.07], [8, 0.016, 0.11], [11, 0.011, 0.05], [13, 0.008, 0.09]]) {
    const swell = gain(v, layers.space);
    osc("sine", speed, gain(v * 0.7, swell.gain));
    osc("sine", note(i), swell);
    osc("sine", note(i) * 1.003, swell);
  }
  noise(filter("highpass", 1800, gain(0.12, layers.space)), 1);

  // wind and water, for the shore
  const breeze = filter("bandpass", 520, gain(0.22, layers.wind), 0.8);
  noise(breeze, 2);
  osc("sine", 0.13, gain(190, breeze.frequency));
  const waves = gain(0.2, layers.wind);
  noise(filter("bandpass", 650, waves, 0.4), 4);
  osc("sine", 0.09, gain(0.15, waves.gain));

  /** One note. */
  const play = (hz: number, v: Voice) => {
    const t = ctx.currentTime + (v.at ?? 0), up = v.attack ?? 0.008, end = t + up + v.fade;
    const pan = ctx.createStereoPanner(), g = ctx.createGain(), o = ctx.createOscillator();
    pan.pan.value = v.pan ?? 0;
    pan.connect(out);
    if (v.echo) {
      const e = gain(v.echo, echo);
      pan.connect(e);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v.gain, t + up);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(v.dull ? filter("lowpass", v.dull, pan) : pan);
    o.type = v.wave ?? "sine";
    o.frequency.setValueAtTime(hz, t);
    if (v.to) o.frequency.exponentialRampToValueAtTime(v.to, end);
    o.connect(g);
    o.start(t);
    o.stop(end + 0.02);
  };

  const glide = (p: AudioParam, v: number, seconds: number) => p.setTargetAtTime(v, ctx.currentTime, seconds / 3);
  return { ctx, out, layers, stack, furnace, throat, play, glide };
}

let kit: ReturnType<typeof build> | null = null;
let on = false;

/** Builds the instruments on first use. A test can pass its own context, to record instead of play. */
export function open(ctx?: BaseAudioContext) {
  if (!kit || ctx) kit = build(ctx ?? new AudioContext());
  return kit;
}

/** Turns sound on or off. Browsers only allow it from a tap or a key press. Returns whether it's on. */
export function setSound(v: boolean) {
  on = v;
  try {
    if (!v && !kit) return on;
    const k = open(), c = k.ctx as AudioContext;
    if (v) c.resume();
    k.out.gain.cancelScheduledValues(c.currentTime);
    k.glide(k.out.gain, v ? 0.9 : 0, 0.3);
    if (!v) setTimeout(() => !on && c.suspend(), 600);
  } catch {
    on = false;
  }
  return on;
}
/** Sound is wanted, and the browser is really playing it. */
export const sounding = () => on && kit?.ctx.state === "running";

document.addEventListener("visibilitychange", () => {
  const c = kit?.ctx as AudioContext | undefined;
  if (!c || !on) return;
  if (document.hidden) c.suspend();
  else c.resume();
});

/* ---------- what score.ts and the buttons can ask for ---------- */
const now = new Map<string, number>();
/** Moves something towards a level. Asks only when it changed, because this runs every frame. */
function level(key: string, p: AudioParam, v: number, seconds: number) {
  const was = now.get(key) ?? 0;
  if (Math.abs(was - v) < Math.max(0.01, Math.abs(v) * 0.02) && !(v === 0 && was !== 0)) return;
  now.set(key, v);
  kit!.glide(p, v, seconds);
}
export const layer = (l: Layer, v: number, seconds: number) => sounding() && level(l, kit!.layers[l].gain, v, seconds);
/** How bright the furnace and the hum are, in Hz. */
export const furnace = (hz: number) => sounding() && level("furnace", kit!.furnace.frequency, hz, 0.8);
export const throat = (hz: number) => sounding() && level("throat", kit!.throat.frequency, hz, 0.5);

const play = (hz: number, v: Voice) => sounding() && kit!.play(hz, v);

/** The opening: a dull pluck, as if heard through something thick. */
export const pluck = () => play(note([0, 2, 3, 5, 6][(Math.random() * 5) | 0]), { wave: "triangle", gain: 0.3, fade: 0.55, dull: 620, echo: 0.25 });

/* ---------- the endless climb ----------
 * A Shepard tone: the same note in several octaves at once, loud in the middle and silent at both ends.
 * As it slides up, the top one fades out while a new one fades in at the bottom, so it seems to rise
 * for ever without getting anywhere. Slid the other way, it sinks for ever.
 */
/** How loud a note is, by its place in the stack. 0 is the bottom, 1 the top. */
const hump = (x: number) => Math.exp(-(((x - 0.5) / 0.19) ** 2));
const LOWEST = note(-10);

let place = 0; // how far the slide has moved, in octaves
let waited = 0;
/** speed: octaves a second, minus is down. loud: 0 to 1. */
export function climb(speed: number, loud: number, dt: number) {
  place += speed * dt;
  waited += dt;
  // often enough to sound smooth, without flooding the browser with changes
  if (!sounding() || waited < 0.04) return;
  waited = 0;
  const { stack, ctx } = kit!, n = stack.length;
  stack.forEach((s, k) => {
    const x = (((k + place) % n) + n) % n, hz = LOWEST * 2 ** x;
    // one that jumps from an end to the other is silent there, so the jump can't be heard
    if (Math.abs(x - s.at) > 1) s.osc.frequency.setValueAtTime(hz, ctx.currentTime);
    else s.osc.frequency.setTargetAtTime(hz, ctx.currentTime, 0.03);
    s.gain.gain.setTargetAtTime(0.13 * hump(x / n) * loud, ctx.currentTime, 0.12);
    s.at = x;
  });
}

/** One beat: a short note from the same endless ladder. step may go up or down for ever. */
export function beat(step: number, close: number) {
  const base = note((((step % 5) + 5) % 5) - 5);
  for (let o = 0; o < 5; o++)
    play(base * 2 ** o, { wave: "triangle", gain: 0.0002 + (0.2 + 0.16 * close) * hump((o + (((step % 5) + 5) % 5) / 5 + 0.5) / 5.5), attack: 0.012, fade: 0.3 + 0.12 * (1 - close), dull: 1800 + 2600 * close, pan: (o % 2 ? 1 : -1) * 0.25, echo: 0.3 });
}

/** So close: reaches up, hangs, and sinks. */
export function miss() {
  play(note(14), { wave: "triangle", gain: 0.34, attack: 0.03, fade: 0.55, echo: 0.6 });
  play(note(13), { at: 0.28, wave: "triangle", gain: 0.42, attack: 0.04, fade: 1.8, to: note(7), echo: 0.7 });
  play(note(8), { at: 0.3, wave: "triangle", gain: 0.24, attack: 0.1, fade: 1.8, to: note(2), dull: 1500 });
}

/** A long fall back in. */
export const fall = () => play(note(12), { wave: "sawtooth", gain: 0.3, attack: 0.12, fade: 2.2, to: note(0), dull: 1500, echo: 0.6 });

/** It's out: one wide, bright chord. */
export function chord() {
  const notes: [i: number, gain: number, pan: number][] = [[-5, 0.16, 0], [0, 0.14, -0.3], [3, 0.12, 0.3], [5, 0.11, -0.6], [7, 0.1, 0.6], [8, 0.09, -0.8], [11, 0.07, 0.8], [15, 0.045, 0]];
  notes.forEach(([i, gain, pan], k) => {
    play(note(i), { at: k * 0.018, gain, attack: 0.02, fade: 4.2, pan, echo: 0.6 });
    play(note(i) * 1.004, { at: k * 0.018, wave: "triangle", gain: gain * 0.4, attack: 0.05, fade: 3, pan: -pan, dull: 3200, echo: 0.4 });
  });
}

/** Passing an orbit. */
export function chime(i: number) {
  play(note(i), { gain: 0.12, fade: 2.8, echo: 0.8 });
  play(note(i) * 2.76, { gain: 0.025, fade: 1.1, echo: 0.8 });
  play(note(i + 3), { at: 0.22, gain: 0.08, fade: 2.6, pan: 0.4, echo: 0.8 });
}

/** A boost starts: a deep thump, and everything is pulled upwards. */
export function ignite(mine: boolean) {
  const loud = mine ? 1 : 0.6;
  play(110, { wave: "triangle", gain: 0.5 * loud, attack: 0.004, fade: 0.5, to: 45, echo: 0.3 });
  play(note(-5), { wave: "sawtooth", gain: 0.2 * loud, attack: 0.25, fade: 1.3, to: note(5), dull: 1400, pan: -0.4, echo: 0.5 });
  play(note(-3), { at: 0.05, wave: "sawtooth", gain: 0.16 * loud, attack: 0.25, fade: 1.3, to: note(7), dull: 1700, pan: 0.4, echo: 0.5 });
}
/** And it's over: the pull lets go. */
export const settle = () => play(note(7), { wave: "triangle", gain: 0.2, attack: 0.03, fade: 1.6, to: note(0), dull: 1500, echo: 0.7 });

/** Home: a warm chord that arrives slowly, from the bottom up. */
export function home() {
  [[-5, 0.15], [0, 0.13], [2, 0.11], [5, 0.1], [8, 0.07], [10, 0.05]].forEach(([i, gain], k) =>
    play(note(i), { at: k * 0.16, wave: k < 3 ? "triangle" : "sine", gain, attack: 0.12, fade: 4.5, dull: 1500, pan: (k % 2 ? 1 : -1) * k * 0.1, echo: 0.45 }),
  );
}

export const click = () => play(1250, { gain: 0.05, attack: 0.002, fade: 0.04, to: 800 });
/** Planting a flag. */
export const thud = () => play(190, { wave: "triangle", gain: 0.3, attack: 0.003, fade: 0.16, to: 90, echo: 0.2 });
/** A new badge. A legend gets a longer, higher climb. */
export function medalSound(legend: boolean) {
  (legend ? [8, 10, 12, 13, 15, 18, 20] : [10, 12, 15]).forEach((n, k) =>
    play(note(n), { at: k * 0.09, wave: "triangle", gain: legend ? 0.2 : 0.17, fade: legend ? 1.8 : 1, pan: (k % 2 ? 1 : -1) * 0.3, echo: 0.6 }),
  );
}
