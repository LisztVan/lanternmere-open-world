// Populates the archipelago: scatters trees, rocks and reeds by biome, raises the villages,
// landmarks and the eight waylanterns of the Pilgrim Road, and lists the lantern shards to gather.
// Static props are merged into one mesh; things that move or change (lanterns, shards, boats,
// villagers, wildlife) stay separate instances the renderer draws each frame.

import { MeshData } from './mesh.js';
import { makeRandom } from './noise.js';
import { BIOME, GRID_STEP, PLACES, ROAD, ROAD_EAST, WORLD_RADIUS, distToRoad } from './terrain.js';
import * as P from './props.js';

export const WAYLANTERNS = [
  { x: -60, z: 200, name: 'Hearthwick Gate' },
  { x: -140, z: 90, name: 'Merewatch Bend' },
  { x: -200, z: -90, name: 'Choir Road' },
  { x: -160, z: -240, name: 'West Climb' },
  { x: -30, z: -310, name: 'Beacon Stair' },
  { x: 110, z: 190, name: 'East Meadow' },
  { x: 260, z: 80, name: 'Warden Road' },
  { x: 110, z: -210, name: 'Orchard Rise' },
];

function place(list, mesh, x, y, z, ry, scale) {
  list.push({ mesh, x, y, z, ry, scale });
}

export function buildWorld(terrain) {
  const rand = makeRandom(terrain.seed ^ 0x9e3779b9);
  const stat = new MeshData();
  const instances = [];
  const colliders = []; // {x, z, r} circles the warden cannot walk through
  const crowns = []; // {x, z, r} crowns, so the camera can slip past foliage instead of sitting inside it

  const add = (mesh, x, z, ry = rand() * Math.PI * 2, scale = 1, sink = 0.1) => {
    stat.append(mesh, { x, y: terrain.height(x, z) - sink, z, ry, scale });
  };

  // --- scattered nature ---
  const trees = { pine: P.pineTree(), pine2: P.pineTree(0.85), oak: P.oakTree(), oak2: P.oakTree(1.1), birch: P.birchTree(), dead: P.deadTree() };
  const autumns = [0, 1, 2, 3].map((h) => P.autumnTree(1, h));
  const bush = P.bush();
  const rocks = [P.rock(), P.rock(0.85)];
  const reeds = P.reeds();
  const step = 7;
  for (let x = -WORLD_RADIUS; x <= WORLD_RADIUS; x += step) {
    for (let z = -WORLD_RADIUS; z <= WORLD_RADIUS; z += step) {
      const px = x + (rand() - 0.5) * step;
      const pz = z + (rand() - 0.5) * step;
      const h = terrain.height(px, pz);
      const b = terrain.biome(px, pz, h);
      const rd = distToRoad(px, pz);
      const nearVillage = Math.hypot(px - PLACES.village.x, pz - PLACES.village.z) < 50;
      const r = rand();
      if (h < 0.2) {
        if ((b === BIOME.SHALLOWS || h > -1.5) && Math.hypot(px - PLACES.marsh.x, pz - PLACES.marsh.z) < 120 && r < 0.35) add(reeds, px, pz, undefined, 0.8 + rand() * 0.6, 0.2);
        continue;
      }
      if (rd < 4.5 || nearVillage) continue;
      const slope = 1 - terrain.normal(px, pz)[1];
      if (slope > 0.45) {
        if (r < 0.12) add(rocks[r < 0.06 ? 0 : 1], px, pz, undefined, 0.8 + rand() * 1.6, 0.4);
        continue;
      }
      let tree = null;
      let chance = 0;
      if (b === BIOME.FOREST) { chance = 0.62; tree = r < 0.3 ? trees.pine : r < 0.42 ? trees.birch : r < 0.5 ? trees.oak2 : trees.oak; }
      else if (b === BIOME.AUTUMN) { chance = 0.5; tree = autumns[Math.floor(rand() * 4)]; }
      else if (b === BIOME.HIGHLAND) { chance = 0.35; tree = r < 0.5 ? trees.pine : trees.pine2; }
      else if (b === BIOME.MEADOW) { chance = 0.07; tree = r < 0.5 ? trees.oak : trees.birch; }
      else if (b === BIOME.MARSH) { chance = 0.12; tree = trees.dead; }
      else if (b === BIOME.ROCK) { if (r < 0.2) add(rocks[0], px, pz, undefined, 1 + rand() * 2, 0.5); if (r > 0.9) add(trees.pine2, px, pz, undefined, 0.7 + rand() * 0.4); continue; }
      else if (b === BIOME.BEACH) { if (r < 0.05) add(rocks[1], px, pz, undefined, 0.6 + rand()); continue; }
      if (tree && rand() < chance) {
        const sc = 0.75 + rand() * 0.6;
        add(tree, px, pz, undefined, sc);
        colliders.push({ x: px, z: pz, r: 0.6 * sc });
        crowns.push({ x: px, z: pz, r: 2.4 * sc, base: terrain.height(px, pz), top: terrain.height(px, pz) + 8.5 * sc });
      } else if (rand() < 0.08 && b !== BIOME.SNOW) {
        add(bush, px, pz, undefined, 0.7 + rand() * 0.7);
      }
    }
  }

  // --- Hearthwick village ---
  const cottageMeshes = [0, 1, 2, 3].map((v) => P.cottage(v));
  const vx = PLACES.village.x, vz = PLACES.village.z;
  const homes = [
    [-26, -14, 0.4], [-28, 10, 1.2], [-10, -26, -0.2], [16, -22, -0.6], [28, 2, -1.6], [22, 22, 2.6], [-4, 26, 3.1], [-34, -2, 1.5],
  ];
  homes.forEach(([dx, dz, ry], i) => {
    const x = vx + dx, z = vz + dz;
    stat.append(cottageMeshes[i % 4], { x, y: terrain.height(x, z) - 0.2, z, ry, scale: 1 });
    colliders.push({ x, z, r: 4.6 });
  });
  add(P.well(), vx + 1, vz + 1, 0, 1, 0);
  colliders.push({ x: vx + 1, z: vz + 1, r: 1.6 });
  [[-12, 4, 0.3], [10, 8, -0.4], [4, -10, 1.2]].forEach(([dx, dz, ry], i) => add(P.marketStall(i), vx + dx, vz + dz, ry, 1, 0));
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    add(P.fence(), vx + Math.cos(a) * 46, vz + Math.sin(a) * 46, -a, 1, 0);
  }
  add(P.signpost(), vx + 6, vz - 4, 0.4, 1, 0);
  // harbour dock and crates
  const hx = PLACES.harbour.x, hz = PLACES.harbour.z;
  stat.append(P.dock(), { x: hx, y: 0.0, z: hz + 14, ry: 0 });
  add(P.crate(), hx + 6, hz + 8, 0.3, 1, 0);
  add(P.crate(), hx + 7, hz + 8.4, 0.9, 1, 0);
  add(P.crate(), hx + 6.4, hz + 8.2, 0.2, 1, -0.9);

  // --- The Sunken Choir ruins ---
  const rx = PLACES.ruins.x, rz = PLACES.ruins.z;
  stat.append(P.ruinArch(), { x: rx, y: terrain.height(rx, rz) - 0.2, z: rz + 16, ry: 0 });
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const x = rx + Math.cos(a) * 18, z = rz + Math.sin(a) * 12;
    stat.append(P.ruinColumn(i % 3 === 0 ? 2.5 + (i % 2) : 5 + (i % 4)), { x, y: terrain.height(x, z) - 0.2, z, ry: a });
    colliders.push({ x, z, r: 1.1 });
  }

  // --- The Warden Stones ---
  const sx = PLACES.stones.x, sz = PLACES.stones.z;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    const x = sx + Math.cos(a) * 12, z = sz + Math.sin(a) * 12;
    stat.append(P.standingStone(4 + (i % 3)), { x, y: terrain.height(x, z) - 0.3, z, ry: -a });
    colliders.push({ x, z, r: 1.2 });
  }

  // --- Gullspire Light ---
  const lx = PLACES.lighthouse.x, lz = PLACES.lighthouse.z;
  stat.append(P.lighthouse(), { x: lx, y: terrain.height(lx, lz) - 0.3, z: lz });
  colliders.push({ x: lx, z: lz, r: 3.6 });

  // --- lantern shards: along roads, in clearings, around landmarks ---
  const shards = [];
  const lines = [ROAD, ROAD_EAST];
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i += 1) {
      for (const t of [0.35, 0.75]) {
        const x = line[i][0] + (line[i + 1][0] - line[i][0]) * t + (rand() - 0.5) * 16;
        const z = line[i][1] + (line[i + 1][1] - line[i][1]) * t + (rand() - 0.5) * 16;
        if (terrain.height(x, z) > 0.6) shards.push({ x, z });
      }
    }
  }
  for (const p of [PLACES.ruins, PLACES.stones, PLACES.orchard, PLACES.falls, PLACES.isle, PLACES.marsh, PLACES.lighthouse]) {
    for (let i = 0; i < 3; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = 8 + rand() * 22;
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (terrain.height(x, z) > 0.6) shards.push({ x, z });
    }
  }

  // --- villagers and wildlife ---
  const villagers = [];
  for (let i = 0; i < 7; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = 6 + rand() * 18;
    villagers.push({ x: vx + Math.cos(a) * d, z: vz + Math.sin(a) * d, home: [vx, vz], r: 14, variant: i, phase: rand() * 10, kind: 'villager' });
  }
  const wildlife = [];
  for (let i = 0; i < 26; i += 1) {
    const x = (rand() - 0.5) * 800, z = (rand() - 0.5) * 800;
    const b = terrain.biome(x, z);
    if (b === BIOME.FOREST || b === BIOME.AUTUMN || b === BIOME.MEADOW) wildlife.push({ x, z, home: [x, z], r: 18, phase: rand() * 10, kind: b === BIOME.MEADOW ? 'sheep' : 'deer' });
  }
  const gulls = [];
  for (let i = 0; i < 14; i += 1) gulls.push({ cx: hx + (rand() - 0.5) * 120, cz: hz + 40 + rand() * 60, r: 14 + rand() * 24, phase: rand() * 10, h: 14 + rand() * 12 });

  // --- boats ---
  const boats = [
    { x: hx, z: hz + 26, ry: 0.0, kind: 'harbour' },
    { x: PLACES.mere.x - 80, z: PLACES.mere.z + 62, ry: 2.2, kind: 'mere' },
  ];
  for (const b of boats) {
    // moor each boat on water at least a metre deep, searching outward from its spot
    if (terrain.height(b.x, b.z) > -1.2) {
      let best = null;
      for (let r = 2; r < 140 && !best; r += 2) {
        for (let a = 0; a < 48; a += 1) {
          const x = b.x + Math.cos((a / 48) * Math.PI * 2) * r, z = b.z + Math.sin((a / 48) * Math.PI * 2) * r;
          if (terrain.height(x, z) < -1.4) { best = [x, z]; break; }
        }
      }
      if (best) { b.x = best[0]; b.z = best[1]; }
    }
  }

  return {
    staticMesh: stat, instances, colliders, crowns, shards, villagers, wildlife, gulls, boats,
    waylanterns: WAYLANTERNS.map((w) => ({ ...w })),
    gridStep: GRID_STEP,
  };
}
