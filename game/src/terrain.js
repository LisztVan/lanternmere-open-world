// The terrain of the Lanternmere archipelago: height, moisture, biome and the old Pilgrim Road.
// Pure functions of (x, z) and the seed, shared by the terrain mesh, the props, the map and physics.

import { clamp, fbm, hash2, lerp, ridged, smoothstep } from './noise.js';

export const WORLD_RADIUS = 520; // the sea ring begins here
export const SEA_LEVEL = 0;
export const GRID_STEP = 3; // metres between terrain vertices

export const BIOME = {
  DEEP: 'deep sea',
  SEA: 'sea',
  SHALLOWS: 'shallows',
  BEACH: 'beach',
  MEADOW: 'meadow',
  FOREST: 'forest',
  AUTUMN: 'autumn wood',
  MARSH: 'marsh',
  HIGHLAND: 'highland',
  ROCK: 'rock',
  SNOW: 'snow',
  ROAD: 'road',
  VILLAGE: 'village',
};

// Places of the isle, laid out by hand so the route reads well: the harbour village in the south,
// the Mere in the middle, the Ember Ridge and its Beacon in the north.
export const PLACES = {
  harbour: { x: -40, z: 300, name: 'Hearthwick Harbour' },
  village: { x: -20, z: 250, name: 'Hearthwick' },
  mere: { x: 30, z: 10, name: 'The Lanternmere', r: 120 },
  isle: { x: 36, z: 4, name: 'Hollowlight Isle' },
  beacon: { x: 20, z: -330, name: 'The Ember Beacon' },
  ridge: { x: 40, z: -300, name: 'Ember Ridge' },
  ruins: { x: -250, z: -120, name: 'The Sunken Choir' },
  stones: { x: 230, z: 150, name: 'The Warden Stones' },
  falls: { x: -170, z: 60, name: 'Mistfall' },
  orchard: { x: 200, z: -60, name: 'Amber Orchard' },
  lighthouse: { x: -300, z: 260, name: 'Gullspire Light' },
  marsh: { x: 250, z: 300, name: 'Reedwater Marsh' },
};

/** The Pilgrim Road: a polyline from the harbour, round the Mere, up to the Beacon. */
export const ROAD = [
  [-40, 330], [-34, 290], [-20, 250], [-60, 200], [-110, 150], [-140, 90], [-120, 30],
  [-150, -40], [-200, -90], [-250, -120], [-220, -190], [-160, -240], [-90, -280], [-30, -310], [20, -330],
];

export const ROAD_EAST = [
  [-20, 250], [40, 220], [110, 190], [180, 170], [230, 150], [260, 80], [240, 0], [200, -60],
  [150, -130], [110, -210], [60, -270], [20, -330],
];

function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function distToRoad(x, z) {
  let best = Infinity;
  for (const line of [ROAD, ROAD_EAST]) {
    for (let i = 0; i < line.length - 1; i += 1) {
      const d = distToSegment(x, z, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

export function createTerrain(seed) {
  const s = seed >>> 0;

  function islandMask(x, z) {
    // A wobbly coastline: radius varies with angle.
    const r = Math.hypot(x * 0.92, z);
    const a = Math.atan2(z, x);
    const wobble = 1 + 0.08 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 7 + 0.4) + 0.04 * (fbm(Math.cos(a) * 2, Math.sin(a) * 2, s + 9, 3) - 0.5);
    return 1 - smoothstep(WORLD_RADIUS * 0.72 * wobble, WORLD_RADIUS * wobble, r);
  }

  function rawHeight(x, z) {
    const mask = islandMask(x, z);
    const rolling = (fbm(x / 170, z / 170, s, 5) - 0.45) * 46;
    const detail = (fbm(x / 38, z / 38, s + 3, 4) - 0.5) * 5;
    // The Ember Ridge rises in the north.
    const ridgeD = Math.hypot((x - PLACES.ridge.x) / 1.25, z - PLACES.ridge.z);
    const ridge = (1 - smoothstep(40, 260, ridgeD)) * (34 + ridged(x / 120, z / 120, s + 5) * 70);
    // Western hills above Mistfall.
    const westD = Math.hypot(x + 300, z - 20);
    const west = (1 - smoothstep(30, 190, westD)) * (20 + ridged(x / 90, z / 90, s + 8) * 36);
    let h = 7 + rolling + detail + ridge + west;
    h = lerp(-26, h, mask);
    // The Lanternmere: a lake bowl in the middle of the isle.
    const m = PLACES.mere;
    const wob = 1 + 0.12 * Math.sin(Math.atan2(z - m.z, x - m.x) * 3 + 0.7);
    const md = Math.hypot(x - m.x, z - m.z) / (m.r * wob);
    h = lerp(-7.5, h, smoothstep(0.5, 1.12, md));
    // Hollowlight Isle stands in the lake.
    const id = Math.hypot(x - PLACES.isle.x, z - PLACES.isle.z);
    h = lerp(h, 5.5 + (1 - smoothstep(0, 22, id)) * 2, 1 - smoothstep(14, 30, id));
    return h;
  }

  function moisture(x, z) {
    return fbm(x / 210 + 11, z / 210 - 7, s + 21, 4);
  }

  /** Distance to the nearest flatten zone centre, used to level villages and landmarks. */
  const FLATS = [
    { x: PLACES.village.x, z: PLACES.village.z, r: 62, h: 6.5 },
    { x: PLACES.harbour.x, z: PLACES.harbour.z, r: 40, h: 2.2 },
    { x: PLACES.ruins.x, z: PLACES.ruins.z, r: 46, h: null },
    { x: PLACES.stones.x, z: PLACES.stones.z, r: 34, h: null },
    { x: PLACES.beacon.x, z: PLACES.beacon.z, r: 26, h: null },
  ];

  function height(x, z) {
    let h = rawHeight(x, z);
    for (const f of FLATS) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < f.r * 1.6) {
        const target = f.h ?? rawHeight(f.x, f.z);
        h = lerp(target, h, smoothstep(f.r * 0.7, f.r * 1.6, d));
      }
    }
    // Roads are cut gently into the land.
    const rd = distToRoad(x, z);
    if (rd < 9 && h > 1) {
      const along = rawHeight(x, z);
      h = lerp(h * 0.35 + along * 0.65, h, smoothstep(3.5, 9, rd));
    }
    return h;
  }

  function normal(x, z) {
    const e = 1.2;
    const hx = height(x + e, z) - height(x - e, z);
    const hz = height(x, z + e) - height(x, z - e);
    const n = [-hx, 2 * e, -hz];
    const l = Math.hypot(n[0], n[1], n[2]);
    return [n[0] / l, n[1] / l, n[2] / l];
  }

  function biome(x, z, h = height(x, z)) {
    if (h < -9) return BIOME.DEEP;
    if (h < -1.2) return BIOME.SEA;
    if (h < 0.35) return BIOME.SHALLOWS;
    const m = moisture(x, z);
    const slope = 1 - normal(x, z)[1];
    if (h < 1.6) return BIOME.BEACH;
    if (h > 74) return BIOME.SNOW;
    if (h > 50 || slope > 0.42) return BIOME.ROCK;
    if (h > 34) return BIOME.HIGHLAND;
    const marshD = Math.hypot(x - PLACES.marsh.x, z - PLACES.marsh.z);
    if (marshD < 95 && h < 5) return BIOME.MARSH;
    const orchardD = Math.hypot(x - PLACES.orchard.x, z - PLACES.orchard.z);
    if (orchardD < 110) return BIOME.AUTUMN;
    if (m > 0.5) return x < -40 ? BIOME.FOREST : BIOME.AUTUMN;
    return BIOME.MEADOW;
  }

  return { height, normal, biome, moisture, seed: s, hash: (ix, iz, k = 0) => hash2(ix, iz, s + k) };
}
