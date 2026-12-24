// The shapes of the world: trees, houses, lantern posts, ruins, boats, creatures and the warden.
// Each builder returns a MeshData in local space with its base at y = 0.

import { MeshData, box, cone, cylinder, rgb, shade, sphere } from './mesh.js';

const BARK = rgb(0x5a3d2b);
const BARK_PALE = rgb(0xd9d3c5);

export function pineTree(tint = 1) {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.42, 0.28, 2.4, 6, BARK);
  const greens = [rgb(0x2f5d3a), rgb(0x376b41), rgb(0x3f7a49)].map((c) => shade(c, tint));
  cone(m, 0, 1.6, 0, 2.6, 3.6, 7, greens[0]);
  cone(m, 0, 3.6, 0, 2.05, 3.3, 7, greens[1]);
  cone(m, 0, 5.6, 0, 1.4, 3.0, 7, greens[2]);
  return m;
}

export function oakTree(tint = 1) {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.55, 0.38, 3.2, 6, BARK);
  const g = shade(rgb(0x5b8f3a), tint);
  sphere(m, 0, 4.6, 0, 2.7, g, 0, 7, 5, 0.85);
  sphere(m, 1.4, 3.9, 0.6, 1.7, shade(g, 0.92), 0, 6, 4, 0.85);
  sphere(m, -1.2, 4.1, -0.8, 1.8, shade(g, 1.05), 0, 6, 4, 0.85);
  return m;
}

export function autumnTree(tint = 1, hue = 0) {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.5, 0.34, 3.0, 6, shade(BARK, 0.9));
  const palette = [rgb(0xd8742b), rgb(0xc9482c), rgb(0xe0a12e), rgb(0xb8532a)];
  const g = shade(palette[hue % palette.length], tint);
  sphere(m, 0, 4.5, 0, 2.6, g, 0, 7, 5, 0.8);
  sphere(m, 1.3, 3.8, -0.5, 1.6, shade(g, 1.08), 0, 6, 4, 0.8);
  sphere(m, -1.3, 3.9, 0.7, 1.7, shade(g, 0.9), 0, 6, 4, 0.8);
  return m;
}

export function birchTree() {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.28, 0.18, 4.2, 6, BARK_PALE);
  sphere(m, 0, 5.2, 0, 1.9, rgb(0x9fbf4a), 0, 7, 5, 1.1);
  sphere(m, 0.7, 4.4, 0.4, 1.2, rgb(0x8fb043), 0, 6, 4, 1.0);
  return m;
}

export function deadTree() {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.45, 0.18, 4.5, 5, rgb(0x6b6258));
  box(m, 0.9, 2.8, 0, 2.0, 0.22, 0.22, rgb(0x6b6258), 0, 0.3);
  box(m, -0.7, 3.5, 0.2, 1.6, 0.2, 0.2, rgb(0x6b6258), 0, -0.5);
  return m;
}

export function bush(color = rgb(0x4f7f36)) {
  const m = new MeshData();
  sphere(m, 0, 0.55, 0, 0.9, color, 0, 6, 4, 0.75);
  sphere(m, 0.6, 0.45, 0.3, 0.6, shade(color, 1.08), 0, 5, 4, 0.75);
  return m;
}

export function rock(tint = 1) {
  const m = new MeshData();
  sphere(m, 0, 0.3, 0, 1.2, shade(rgb(0x8a847b), tint), 0, 6, 4, 0.6);
  sphere(m, 0.8, 0.2, 0.4, 0.7, shade(rgb(0x7b766e), tint), 0, 5, 3, 0.6);
  return m;
}

export function reeds() {
  const m = new MeshData();
  for (let i = 0; i < 5; i += 1) {
    const a = i * 1.3;
    cylinder(m, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4, 0.06, 0.03, 1.6 + (i % 3) * 0.3, 4, rgb(0x8a9a4a));
    sphere(m, Math.cos(a) * 0.4, 1.7 + (i % 3) * 0.3, Math.sin(a) * 0.4, 0.1, rgb(0x6b4a2b), 0, 4, 3, 2.2);
  }
  return m;
}

/** A cottage: plaster walls, timber frame hint, steep roof, chimney, warm windows. */
export function cottage(variant = 0) {
  const m = new MeshData();
  const walls = [rgb(0xe8dcc0), rgb(0xdcc9a8), rgb(0xeadfcb), rgb(0xd6c3a0)][variant % 4];
  const roofs = [rgb(0x8c3b2e), rgb(0x5d4a3a), rgb(0x3f5566), rgb(0x7a4a2c)][variant % 4];
  const w = 7 + (variant % 3), d = 6 + ((variant + 1) % 2) * 1.5, h = 3.6;
  box(m, 0, 0, 0, w, h, d, walls);
  // Timber corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1), 0.3, h, 0.3, rgb(0x5a3d2b));
  // Roof: a gabled prism with overhanging eaves, ridge running along z
  const over = 0.7;
  const rh = 2.8;
  const hw = w / 2 + over, hd = d / 2 + over;
  const eave = h - 0.15;
  const A = [-hw, eave, -hd], B = [hw, eave, -hd], C = [hw, eave, hd], D = [-hw, eave, hd];
  const R0 = [0, h + rh, -hd], R1 = [0, h + rh, hd];
  // left slope (-x) and right slope (+x)
  m.quad(A, D, R1, R0, shade(roofs, 0.92));
  m.quad(C, B, R0, R1, shade(roofs, 1.05));
  // gable ends
  m.tri(D, C, R1, shade(walls, 0.95));
  m.tri(B, A, R0, shade(walls, 0.9));
  // eave boards
  box(m, -hw, eave - 0.18, 0, 0.16, 0.2, hd * 2, shade(roofs, 0.7));
  box(m, hw, eave - 0.18, 0, 0.16, 0.2, hd * 2, shade(roofs, 0.7));
  // Door and glowing windows on the front (+z)
  box(m, 0, 0, d / 2 + 0.02, 1.2, 2.3, 0.12, rgb(0x4a3222));
  box(m, -w / 4 - 0.3, 1.4, d / 2 + 0.03, 1.1, 1.1, 0.1, rgb(0xffc76b), 0.9);
  box(m, w / 4 + 0.3, 1.4, d / 2 + 0.03, 1.1, 1.1, 0.1, rgb(0xffc76b), 0.9);
  box(m, w / 2 + 0.03, 1.4, 0, 0.1, 1.0, 1.0, rgb(0xffc76b), 0.8);
  // Chimney
  box(m, w / 4, h + 0.8, -d / 5, 0.9, 2.6, 0.9, rgb(0x7d6a5c));
  return m;
}

export function well() {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 1.4, 1.4, 1.1, 10, rgb(0x8d8780));
  cylinder(m, 0, 1.1, 0, 1.1, 1.1, 0.05, 10, rgb(0x1d2a33));
  box(m, -1.2, 1.1, 0, 0.2, 2.2, 0.2, BARK);
  box(m, 1.2, 1.1, 0, 0.2, 2.2, 0.2, BARK);
  box(m, 0, 3.3, 0, 3.4, 0.25, 2.2, rgb(0x8c3b2e));
  return m;
}

export function fence() {
  const m = new MeshData();
  box(m, -1.5, 0, 0, 0.18, 1.2, 0.18, shade(BARK, 1.1));
  box(m, 1.5, 0, 0, 0.18, 1.2, 0.18, shade(BARK, 1.1));
  box(m, 0, 0.8, 0, 3.2, 0.14, 0.1, shade(BARK, 1.2));
  box(m, 0, 0.4, 0, 3.2, 0.14, 0.1, shade(BARK, 1.2));
  return m;
}

export function marketStall(variant = 0) {
  const m = new MeshData();
  box(m, 0, 0, 0, 3.2, 1.0, 1.8, shade(BARK, 1.2));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, sx * 1.5, 0, sz * 0.8, 0.14, 2.8, 0.14, BARK);
  const cloth = variant % 2 ? rgb(0xc9482c) : rgb(0x3f6f9c);
  box(m, 0, 2.8, 0, 3.8, 0.18, 2.4, cloth);
  for (let i = 0; i < 4; i += 1) box(m, -1.2 + i * 0.8, 2.62, 1.2, 0.4, 0.3, 0.05, i % 2 ? cloth : rgb(0xf1e6cf));
  sphere(m, -0.8, 1.25, 0, 0.3, rgb(0xd8742b), 0, 5, 3);
  sphere(m, 0, 1.25, 0.2, 0.3, rgb(0xc9482c), 0, 5, 3);
  sphere(m, 0.8, 1.25, -0.1, 0.3, rgb(0x7fa03a), 0, 5, 3);
  return m;
}

/** A lantern post: wooden pole, iron arm and a glass lantern that glows once lit. */
export function lanternPost(lit) {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.16, 0.12, 3.6, 6, rgb(0x3a2c24));
  box(m, 0, 0, 0, 0.6, 0.25, 0.6, rgb(0x6f6a63));
  const glass = lit ? rgb(0xffd27a) : rgb(0x6d7a80);
  box(m, 0, 3.55, 0, 0.55, 0.75, 0.55, glass, lit ? 1 : 0);
  cone(m, 0, 4.3, 0, 0.45, 0.35, 4, rgb(0x2c2520));
  return m;
}

/** The floating lantern shards the warden gathers: a small warm crystal. */
export function shard() {
  const m = new MeshData();
  const c = rgb(0xffc65a);
  cone(m, 0, 0, 0, 0.32, 0.55, 6, c);
  // lower half
  const low = new MeshData();
  cone(low, 0, 0, 0, 0.32, 0.55, 6, shade(c, 0.9));
  m.append(low, { y: 0, rx: 0 });
  for (let i = 0; i < m.glow.length; i += 1) m.glow[i] = 1;
  return m;
}

export function standingStone(h = 5) {
  const m = new MeshData();
  box(m, 0, 0, 0, 1.6, h, 0.9, rgb(0x8b8f95), 0, 0.2);
  box(m, 0, h * 0.55, 0.46, 0.5, 0.5, 0.05, rgb(0x7fe0d0), 0.7);
  return m;
}

export function ruinColumn(h = 6) {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 0.9, 0.8, h, 8, rgb(0xb9b3a4));
  box(m, 0, 0, 0, 2.2, 0.4, 2.2, rgb(0xa9a394));
  if (h > 5) box(m, 0, h, 0, 2.0, 0.4, 2.0, rgb(0xa9a394));
  return m;
}

export function ruinArch() {
  const m = new MeshData();
  m.append(ruinColumn(7), { x: -3 });
  m.append(ruinColumn(7), { x: 3 });
  box(m, 0, 7.4, 0, 8.4, 1.0, 1.6, rgb(0xb9b3aa4 & 0xffffff));
  return m;
}

/** The Ember Beacon: a tall stone tower with a great lantern room at the top. */
export function beaconTower(lit) {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 6.5, 5.5, 2, 10, rgb(0x7d7870));
  cylinder(m, 0, 2, 0, 4.6, 3.4, 22, 10, rgb(0xcfc6b4));
  for (let i = 0; i < 4; i += 1) cylinder(m, 0, 5 + i * 4.5, 0, 4.45 - i * 0.24, 4.4 - i * 0.24, 0.6, 10, rgb(0x8c3b2e));
  cylinder(m, 0, 24, 0, 4.6, 4.6, 0.7, 10, rgb(0x6f6a63));
  cylinder(m, 0, 24.7, 0, 3.2, 3.2, 4.2, 8, lit ? rgb(0xffd98a) : rgb(0x8fa3ad), lit ? 1 : 0);
  cone(m, 0, 28.9, 0, 4.4, 4.5, 8, rgb(0x3f5566));
  box(m, 0, 2, 4.2, 1.6, 2.8, 0.3, rgb(0x4a3222));
  return m;
}

export function lighthouse() {
  const m = new MeshData();
  cylinder(m, 0, 0, 0, 3.4, 2.4, 16, 12, rgb(0xeee6d6));
  cylinder(m, 0, 4, 0, 3.15, 3.0, 2.2, 12, rgb(0xb8432f));
  cylinder(m, 0, 9, 0, 2.85, 2.7, 2.2, 12, rgb(0xb8432f));
  cylinder(m, 0, 16, 0, 3.0, 3.0, 0.5, 12, rgb(0x3a3a3a));
  cylinder(m, 0, 16.5, 0, 2.0, 2.0, 2.6, 8, rgb(0xffe2a0), 1);
  cone(m, 0, 19.1, 0, 2.6, 2.2, 8, rgb(0x2f3b45));
  return m;
}

export function dock() {
  const m = new MeshData();
  for (let i = 0; i < 8; i += 1) box(m, 0, 0.9, i * 1.0, 3.0, 0.18, 0.85, shade(rgb(0x8a6a45), 0.95 + (i % 2) * 0.08));
  for (const z of [0.5, 4, 7.5]) for (const x of [-1.4, 1.4]) cylinder(m, x, -2, z, 0.18, 0.18, 3.1, 5, rgb(0x5a3d2b));
  return m;
}

/** The sail skiff: a wooden hull, mast and a patched cream sail. Sits with its keel at y = 0. */
export function sailSkiff() {
  const m = new MeshData();
  const hull = rgb(0x7a4f2c);
  box(m, 0, 0, 0, 1.9, 0.7, 4.6, hull);
  // bow and stern wedges
  const bow = [0, 0.0, 3.4];
  m.tri([-0.95, 0, 2.3], bow, [0.95, 0, 2.3], shade(hull, 0.8));
  m.tri([-0.95, 0.7, 2.3], [0.95, 0.7, 2.3], [0, 0.8, 3.4], shade(hull, 1.05));
  m.tri([0.95, 0, 2.3], [0, 0, 3.4], [0.95, 0.7, 2.3], hull);
  m.tri([0.95, 0.7, 2.3], [0, 0, 3.4], [0, 0.8, 3.4], hull);
  m.tri([-0.95, 0, 2.3], [-0.95, 0.7, 2.3], [0, 0, 3.4], shade(hull, 0.9));
  m.tri([-0.95, 0.7, 2.3], [0, 0.8, 3.4], [0, 0, 3.4], shade(hull, 0.9));
  box(m, 0, 0.7, -0.3, 1.5, 0.08, 3.6, rgb(0xb28a5a));
  box(m, 0, 0.78, -1.2, 1.6, 0.12, 0.4, rgb(0x8a6a45));
  cylinder(m, 0, 0.7, 0.4, 0.09, 0.06, 5.2, 5, rgb(0x5a3d2b));
  // sail
  const sail = rgb(0xf3ead2);
  // a bellied sail: three panels bowed to leeward
  const belly = [0.55, 3.3, -1.0];
  m.tri([0.05, 1.4, 0.4], [0.05, 5.6, 0.4], belly, sail);
  m.tri([0.05, 5.6, 0.4], [0.05, 1.4, -2.4], belly, shade(sail, 0.95));
  m.tri([0.05, 1.4, -2.4], [0.05, 1.4, 0.4], belly, shade(sail, 0.88));
  m.tri(belly, [0.05, 5.6, 0.4], [0.05, 1.4, 0.4], shade(sail, 0.9));
  m.tri(belly, [0.05, 1.4, -2.4], [0.05, 5.6, 0.4], shade(sail, 0.86));
  m.tri(belly, [0.05, 1.4, 0.4], [0.05, 1.4, -2.4], shade(sail, 0.84));
  m.tri([0.06, 5.6, 0.4], [0.06, 5.9, 0.4], [0.06, 5.55, -0.6], rgb(0xc9482c));
  // a little stern lantern
  box(m, 0, 0.8, -2.1, 0.3, 0.4, 0.3, rgb(0xffd27a), 1);
  return m;
}

/** The warden: a lamplighter in a teal cloak, wide hat and a hand lantern. Faces +z. */
export function warden() {
  const body = new MeshData();
  const cloak = rgb(0x2f6f73);
  const leather = rgb(0x4a3222);
  cylinder(body, 0, 0.55, 0, 0.42, 0.3, 1.05, 7, cloak);
  box(body, -0.15, 0, 0.02, 0.2, 0.6, 0.22, leather);
  box(body, 0.15, 0, 0.02, 0.2, 0.6, 0.22, leather);
  sphere(body, 0, 1.82, 0, 0.24, rgb(0xe8b990), 0, 7, 5);
  cylinder(body, 0, 1.95, 0, 0.52, 0.5, 0.06, 9, rgb(0x3a2c24));
  cone(body, 0, 2.0, 0, 0.3, 0.32, 8, rgb(0x3a2c24));
  box(body, -0.42, 1.0, 0.05, 0.16, 0.55, 0.16, cloak);
  box(body, 0.42, 1.0, 0.05, 0.16, 0.55, 0.16, cloak);
  box(body, 0.5, 0.62, 0.12, 0.24, 0.34, 0.24, rgb(0xffd27a), 1);
  box(body, 0, 1.25, -0.32, 0.4, 0.5, 0.2, rgb(0x8a6a45));
  return body;
}

/** A villager in one of several coat colours. */
export function villager(variant = 0) {
  const m = new MeshData();
  const coats = [rgb(0x8c3b2e), rgb(0x3f5566), rgb(0x7a6a2c), rgb(0x5b4a7a)];
  cylinder(m, 0, 0.5, 0, 0.36, 0.28, 0.95, 7, coats[variant % coats.length]);
  box(m, -0.13, 0, 0, 0.18, 0.52, 0.2, rgb(0x3a2c24));
  box(m, 0.13, 0, 0, 0.18, 0.52, 0.2, rgb(0x3a2c24));
  sphere(m, 0, 1.66, 0, 0.22, rgb(0xe0b08a), 0, 6, 4);
  sphere(m, 0, 1.78, -0.03, 0.23, variant % 2 ? rgb(0x4a3222) : rgb(0xbfae8a), 0, 6, 3, 0.6);
  return m;
}

export function deer() {
  const m = new MeshData();
  const c = rgb(0xa8703e);
  box(m, 0, 0.8, 0, 0.55, 0.55, 1.4, c);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, sx * 0.18, 0, sz * 0.5, 0.12, 0.82, 0.12, shade(c, 0.85));
  box(m, 0, 1.25, 0.75, 0.25, 0.6, 0.25, c, 0);
  box(m, 0, 1.75, 0.95, 0.28, 0.26, 0.5, c);
  box(m, -0.12, 2.0, 0.8, 0.05, 0.45, 0.05, rgb(0xe6d8b8));
  box(m, 0.12, 2.0, 0.8, 0.05, 0.45, 0.05, rgb(0xe6d8b8));
  return m;
}

export function sheep() {
  const m = new MeshData();
  sphere(m, 0, 0.65, 0, 0.55, rgb(0xefe9dc), 0, 6, 4, 0.8);
  sphere(m, 0, 0.75, 0.55, 0.24, rgb(0x3a3330), 0, 5, 3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(m, sx * 0.2, 0, sz * 0.3, 0.1, 0.45, 0.1, rgb(0x3a3330));
  return m;
}

/** A gull: two wings, drawn as thin triangles. Animated by the caller. */
export function gull() {
  const m = new MeshData();
  const c = rgb(0xf4f1ea);
  m.tri([0, 0, 0.3], [-1.1, 0.25, -0.2], [0, 0, -0.3], c);
  m.tri([0, 0, 0.3], [0, 0, -0.3], [1.1, 0.25, -0.2], c);
  return m;
}

export function signpost() {
  const m = new MeshData();
  box(m, 0, 0, 0, 0.16, 2.4, 0.16, BARK);
  box(m, 0.5, 1.9, 0, 1.3, 0.32, 0.08, rgb(0xb28a5a));
  box(m, -0.45, 1.45, 0, 1.2, 0.32, 0.08, rgb(0xb28a5a));
  return m;
}

export function crate() {
  const m = new MeshData();
  box(m, 0, 0, 0, 0.9, 0.9, 0.9, rgb(0xa07a4a));
  return m;
}
