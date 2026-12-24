// Boot and the loop of Lanternmere: builds the terrain and the world, runs the rules at a fixed
// 1/60 s step, places the third-person camera, gathers every moving thing for the renderer and
// paints the HUD. ?shot=<name> stages one of the screenshot scenes instead (see shots below).

import { createTerrain, PLACES } from './terrain.js';
import { buildWorld } from './world.js';
import { createGame, STEP } from './game.js';
import { createRenderer, daylight, project } from './renderer.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import * as P from './props.js';
import { MeshData, rgb } from './mesh.js';
import { clamp, lerp } from './noise.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;
const shotName = params.get('shot');

const glCanvas = document.getElementById('game');
const hudCanvas = document.getElementById('hud');

const terrain = createTerrain(seed);
const world = buildWorld(terrain);
const game = createGame(terrain, world);
const state = game.state;
const renderer = createRenderer(glCanvas);
renderer.setScene(terrain, world);
const hud = createHud(hudCanvas, terrain);
const audio = createAudio();

const meshes = {
  warden: P.warden(),
  skiff: P.sailSkiff(),
  shard: (() => { const m = P.shard(); return m; })(),
  lanternLit: P.lanternPost(true),
  lanternDark: P.lanternPost(false),
  beaconLit: P.beaconTower(true),
  beaconDark: P.beaconTower(false),
  villagers: [0, 1, 2, 3].map((v) => P.villager(v)),
  deer: P.deer(),
  sheep: P.sheep(),
  gull: P.gull(),
  glow: (() => { const m = new MeshData(); return m; })(),
};

// Screenshot scenes: camera and staging chosen so each frame shows the world, the warden, the
// route, landmarks and the task. Each is a real frame of this game's own code.
const SHOTS = {
  vista: { hour: 16.9, player: [-264, 150], facing: -1.37, cam: { yaw: -1.37, pitch: 0.2, dist: 9.5 }, shards: 4, lit: 2 },
  village: { hour: 16.4, player: [-20, 215], facing: Math.PI, cam: { yaw: Math.PI, pitch: 0.14, dist: 8.5 }, shards: 2, lit: 1 },
  sail: { hour: 10.5, boat: true, boatAt: [-34, 52], boatRy: 0.55, player: [-34, 52], cam: { yaw: 0.55 + Math.PI + 0.35, pitch: 0.14, dist: 12 }, shards: 3, lit: 3 },
  map: { hour: 12.5, player: [-150, -40], facing: -0.6, cam: { yaw: -0.6, pitch: 0.25, dist: 9 }, shards: 5, lit: 4, map: true },
};

let mapOpen = false;
let title = shotName ? 0 : 1;
let started = Boolean(shotName);

function stage(shot) {
  state.hour = shot.hour;
  const p = state.player;
  p.x = shot.player[0];
  p.z = shot.player[1];
  p.y = terrain.height(p.x, p.z);
  p.facing = shot.facing ?? 0;
  Object.assign(state.camera, shot.cam);
  state.carried = shot.shards ?? 0;
  state.gathered = (shot.shards ?? 0) + (shot.lit ?? 0) * 3;
  state.lanterns.forEach((l, i) => { l.lit = i < (shot.lit ?? 0); });
  mapOpen = Boolean(shot.map);
  // discover places near the staged route so the map shows their names
  for (const place of Object.values(PLACES)) state.discovered.add(place.name);
  if (shot.boat) {
    const b = state.boats[1];
    if (shot.boatAt) { b.x = shot.boatAt[0]; b.z = shot.boatAt[1]; }
    b.x = shot.player[0];
    b.z = shot.player[1];
    b.ry = shot.boatRy ?? shot.cam.yaw + Math.PI;
    b.speed = 8;
    p.mode = 'boat';
    p.boat = 1;
    p.facing = b.ry;
    p.y = -0.1;
  }
  // hide shards already gathered near the staged warden so the count reads true
  let hide = state.gathered;
  for (const s of state.shards) { if (hide > 0) { s.taken = true; hide -= 1; } }
}

if (shotName && SHOTS[shotName]) {
  const shot = { ...SHOTS[shotName] };
  // staging overrides for composing screenshots: ?px=&pz=&yaw=&pitch=&dist=&hour=
  if (params.has('px')) shot.player = [Number(params.get('px')), Number(params.get('pz'))];
  for (const k of ['yaw', 'pitch', 'dist']) if (params.has(k)) shot.cam = { ...shot.cam, [k]: Number(params.get(k)) };
  if (params.has('hour')) shot.hour = Number(params.get('hour'));
  if (params.has('facing')) shot.facing = Number(params.get('facing'));
  stage(shot);
}

const input = shotName ? null : createInput(glCanvas);
let lastStep = 0;

function updateCamera(dt, look) {
  const cam = state.camera;
  const p = state.player;
  if (look) {
    cam.yaw -= look.dx * 0.0045;
    cam.pitch = clamp(cam.pitch + look.dy * 0.0035, -0.15, 1.1);
    cam.dist = clamp(cam.dist + look.wheel * 0.01, 4, 22);
  }
  const focus = [p.x, p.y + 1.7, p.z];
  const cp = Math.cos(cam.pitch);
  let eye = [focus[0] + Math.sin(cam.yaw) * cam.dist * cp, focus[1] + Math.sin(cam.pitch) * cam.dist + 0.6, focus[2] + Math.cos(cam.yaw) * cam.dist * cp];
  // keep the camera out of hillsides: march from the warden back to the eye and lift or pull it in
  for (let i = 1; i <= 12; i += 1) {
    const t = i / 12;
    const sx = focus[0] + (eye[0] - focus[0]) * t, sz = focus[2] + (eye[2] - focus[2]) * t;
    const sy = focus[1] + (eye[1] - focus[1]) * t;
    const g = Math.max(terrain.height(sx, sz), -0.15) + 0.9;
    if (sy < g) eye[1] += (g - sy) / t * 0.9;
  }
  // slip past tree crowns between the warden and the camera: swing the camera sideways a little
  for (const t of world.crowns) {
    const cx = eye[0], cz = eye[2];
    if (eye[1] > t.top || eye[1] < t.base + 1.2) continue;
    const d = Math.hypot(cx - t.x, cz - t.z);
    if (d < t.r + 0.6) {
      const push = t.r + 0.6 - d;
      const ox = d > 0.01 ? (cx - t.x) / d : 1, oz = d > 0.01 ? (cz - t.z) / d : 0;
      eye = [eye[0] + ox * push, eye[1] + push * 0.6, eye[2] + oz * push];
    }
  }
  if (!state.camEye) state.camEye = eye;
  const k = 1 - Math.exp(-10 * dt);
  state.camEye = state.camEye.map((v, i) => lerp(v, eye[i], k));
  return { eye: state.camEye, target: focus, fov: 1.0 };
}

function collectDraws(time) {
  const draws = [];
  const p = state.player;
  if (p.mode === 'boat') {
    const b = state.boats[p.boat];
    draws.push({ mesh: meshes.skiff, x: b.x, y: -0.15 + Math.sin(time * 1.6) * 0.08, z: b.z, ry: b.ry, rz: Math.sin(time * 1.1) * 0.03 });
    draws.push({ mesh: meshes.warden, x: b.x - Math.sin(b.ry) * 1.0, y: 0.55, z: b.z - Math.cos(b.ry) * 1.0, ry: b.ry });
    state.boats.forEach((o, i) => { if (i !== p.boat) draws.push({ mesh: meshes.skiff, x: o.x, y: -0.15 + Math.sin(time * 1.6 + i) * 0.08, z: o.z, ry: o.ry }); });
  } else {
    const bob = p.grounded ? Math.abs(Math.sin(p.stride)) * 0.06 * Math.min(1, p.speed / 3) : 0;
    draws.push({ mesh: meshes.warden, x: p.x, y: p.y + bob, z: p.z, ry: p.facing, rx: p.speed > 6 ? 0.12 : 0 });
    state.boats.forEach((o, i) => draws.push({ mesh: meshes.skiff, x: o.x, y: -0.15 + Math.sin(time * 1.6 + i) * 0.08, z: o.z, ry: o.ry }));
  }
  for (const l of state.lanterns) draws.push({ mesh: l.lit ? meshes.lanternLit : meshes.lanternDark, x: l.x, y: terrain.height(l.x, l.z) - 0.05, z: l.z });
  draws.push({ mesh: state.beaconLit ? meshes.beaconLit : meshes.beaconDark, x: PLACES.beacon.x, y: terrain.height(PLACES.beacon.x, PLACES.beacon.z) - 0.3, z: PLACES.beacon.z });
  for (const s of state.shards) {
    if (s.taken) continue;
    const h = terrain.height(s.x, s.z);
    draws.push({ mesh: meshes.shard, x: s.x, y: h + 1.0 + Math.sin(time * 2 + s.phase) * 0.18, z: s.z, ry: time * 1.3 + s.phase });
  }
  for (const v of state.villagers) draws.push({ mesh: meshes.villagers[v.variant % 4], x: v.x, y: terrain.height(v.x, v.z), z: v.z, ry: v.facing ?? 0 });
  for (const w of state.wildlife) draws.push({ mesh: w.kind === 'sheep' ? meshes.sheep : meshes.deer, x: w.x, y: terrain.height(w.x, w.z), z: w.z, ry: w.facing ?? 0 });
  for (const g of world.gulls) {
    const a = time * 0.35 + g.phase;
    draws.push({ mesh: meshes.gull, x: g.cx + Math.cos(a) * g.r, y: g.h + Math.sin(a * 2) * 1.2, z: g.cz + Math.sin(a) * g.r, ry: -a, rz: Math.sin(time * 6 + g.phase) * 0.35 });
  }
  return draws;
}

function collectLabels(mats) {
  const W = hudCanvas.clientWidth, H = hudCanvas.clientHeight;
  const out = [];
  const p = state.player;
  const add = (x, y, z, text, color, maxD) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > maxD) return;
    const s = project(mats.proj, mats.view, [x, y, z], W, H);
    if (s && s[0] > 0 && s[0] < W && s[1] > 0 && s[1] < H) out.push({ x: s[0], y: s[1], text, color });
  };
  for (const l of state.lanterns) add(l.x, terrain.height(l.x, l.z) + 5.2, l.z, l.lit ? l.name : `${l.name} · dark`, l.lit ? '#ffd27a' : '#d8d2c4', 70);
  add(PLACES.beacon.x, terrain.height(PLACES.beacon.x, PLACES.beacon.z) + 36, PLACES.beacon.z, 'The Ember Beacon', '#ffe2a0', 420);
  for (const place of [PLACES.village, PLACES.ruins, PLACES.stones, PLACES.lighthouse, PLACES.isle]) {
    add(place.x, terrain.height(place.x, place.z) + 12, place.z, place.name, '#fff4dc', 150);
  }
  return out;
}

let last = performance.now();
let acc = 0;
let frames = 0;
let footTimer = 0;
let prevGathered = state.gathered;
let prevLit = state.lanterns.filter((l) => l.lit).length;

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  let look = null;
  if (input) {
    const r = input.read();
    look = r;
    if (r.map) mapOpen = !mapOpen;
    if (r.hour) state.hour = (state.hour + 3) % 24;
    if (!started && (r.forward || r.strafe || r.interact || r.jump || r.dx || r.dy)) { started = true; audio.start(); }
    if (started) {
      if (r.forward || r.strafe || r.interact) audio.start();
      acc += dt;
      let steps = 0;
      while (acc >= STEP && steps < 8) {
        game.update({ ...r, jump: r.jump && steps === 0, interact: r.interact && steps === 0 }, STEP);
        acc -= STEP;
        steps += 1;
      }
    } else {
      title = 1;
      state.time += dt;
    }
    if (started && title > 0) title = Math.max(0, title - dt * 1.5);
  } else {
    state.time += dt;
  }
  if (started && title <= 0) title = 0;

  const camera = updateCamera(dt || 0.016, look);
  const draws = collectDraws(state.time + (shotName ? 3 : 0));
  const mats = renderer.render(camera, { hour: state.hour, time: state.time + (shotName ? 3 : 0) }, draws);
  hud.draw(state, { mapOpen, title: started ? title : 1, prompt: game.prompt(), labels: collectLabels(mats) });

  // sounds
  const p = state.player;
  if (p.mode === 'foot' && p.speed > 0.8 && p.grounded) {
    footTimer -= dt;
    if (footTimer <= 0) { audio.step(p.y < 0.1); footTimer = p.speed > 6 ? 0.28 : 0.42; }
  }
  if (state.gathered > prevGathered) { audio.chime('shard'); prevGathered = state.gathered; }
  const lit = state.lanterns.filter((l) => l.lit).length;
  if (lit > prevLit) { audio.chime(state.won ? 'win' : 'lantern'); prevLit = lit; }
  const L = daylight(state.hour);
  audio.setNight(1 - L.day);

  frames += 1;
  if (shotName && frames >= 4) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('pointerdown', () => { if (!shotName) audio.start(); }, { once: true });
