export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (lo, hi, v) => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
export const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
// Moves `v` toward `to` by at most `step`.
export const approach = (v, to, step) => (v < to ? Math.min(v + step, to) : Math.max(v - step, to));
// Share of the gap to close this step, for smooth following at any step size.
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// Small repeatable random generator, so the scenery is the same every time.
export function createRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
