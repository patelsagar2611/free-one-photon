// The random walk. Nothing here may use the browser or Cloudflare.

/** Average distance light travels between two bounces inside the Sun, in metres. */
export const STEP = 0.0009;

/** A random number from a normal distribution: mean 0, standard deviation 1. */
export const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283185 * Math.random());

/** How far the photon ends up after n real bounces, as x, y, z in metres. */
export function hop(n: number): [number, number, number] {
  if (n < 24) {
    // few enough to do one by one
    let x = 0, y = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const u = 2 * Math.random() - 1, a = 6.283185 * Math.random(), s = Math.sqrt(1 - u * u);
      x += s * Math.cos(a);
      y += s * Math.sin(a);
      z += u;
    }
    return [x * STEP, y * STEP, z * STEP];
  }
  const s = STEP * Math.sqrt(n / 3);
  return [gauss() * s, gauss() * s, gauss() * s];
}
