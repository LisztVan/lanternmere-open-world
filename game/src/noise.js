// Seeded gradient noise and fractal sums: every height, moisture and placement in the world comes
// from here, so one seed always grows the same isle.

/** 32-bit integer hash to [0, 1). */
export function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hash1(i, seed) {
  return hash2(i, i * 7919 + 17, seed);
}

const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/** Smooth value noise in [0, 1]. */
export function valueNoise(x, z, seed) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fz = fade(z - iz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** Fractal value noise in [0, 1], `octaves` layers, each half the weight and twice the frequency. */
export function fbm(x, z, seed, octaves = 5) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let fx = x;
  let fz = z;
  for (let o = 0; o < octaves; o += 1) {
    sum += valueNoise(fx, fz, seed + o * 101) * amp;
    norm += amp;
    amp *= 0.5;
    // Rotate a little each octave so grid artefacts do not line up.
    const nx = fx * 1.93 - fz * 0.51;
    fz = fx * 0.51 + fz * 1.93;
    fx = nx;
  }
  return sum / norm;
}

/** Ridged noise in [0, 1]: sharp crests for mountain spines. */
export function ridged(x, z, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o += 1) {
    const n = 1 - Math.abs(valueNoise(x, z, seed + o * 57) * 2 - 1);
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    x *= 2.07;
    z *= 2.07;
  }
  return sum / norm;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Small deterministic PRNG (mulberry32) for scattering props. */
export function makeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
