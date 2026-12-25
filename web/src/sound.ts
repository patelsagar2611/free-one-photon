let ac: AudioContext | null = null;
let loud = false;

/** One soft note. Silent until the visitor turns sound on. */
export function ping(f?: number) {
  if (!loud || !ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = "triangle";
  o.frequency.value = f || [392, 440, 523, 587, 659, 784, 880][(Math.random() * 7) | 0];
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.13, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.52);
}

/** Turns sound on or off, and says which it is now. */
export function toggleSound() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ac = ac || new Ctx();
    ac.resume();
    loud = !loud;
  } catch {
    loud = false;
  }
  return loud;
}
