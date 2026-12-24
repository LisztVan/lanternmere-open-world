// The rules of Lanternmere: the warden's movement on foot and aboard the sail skiff, gathering
// lantern shards, lighting the eight waylanterns, waking the Ember Beacon, villagers and wildlife.

import { clamp, lerp } from './noise.js';
import { PLACES } from './terrain.js';

export const STEP = 1 / 60;
export const SHARDS_PER_LANTERN = 3;

export function createGame(terrain, world) {
  const start = { x: PLACES.harbour.x + 2, z: PLACES.harbour.z - 8 };
  const state = {
    time: 0,
    hour: 8.2,
    dayLength: 600, // seconds for a full day
    player: {
      x: start.x, z: start.z, y: terrain.height(start.x, start.z),
      vx: 0, vz: 0, vy: 0, facing: Math.PI, speed: 0, grounded: true, stride: 0, mode: 'foot', boat: -1,
    },
    camera: { yaw: Math.PI, pitch: 0.22, dist: 8.5 },
    shards: world.shards.map((s) => ({ ...s, taken: false, phase: Math.random() * 6 })),
    lanterns: world.waylanterns.map((w) => ({ ...w, lit: false })),
    beaconLit: false,
    carried: 0,
    gathered: 0,
    boats: world.boats.map((b) => ({ ...b, speed: 0 })),
    villagers: world.villagers.map((v) => ({ ...v })),
    wildlife: world.wildlife.map((v) => ({ ...v })),
    message: null,
    messageTime: 0,
    discovered: new Set(['Hearthwick Harbour']),
    won: false,
    wonTime: 0,
    weather: 0, // 0 clear .. 1 rain
  };

  function say(text, seconds = 4) {
    state.message = text;
    state.messageTime = seconds;
  }

  function groundAt(x, z) {
    return terrain.height(x, z);
  }

  function blocked(x, z, r) {
    for (const c of world.colliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    }
    return false;
  }

  function moveFoot(input, dt) {
    const p = state.player;
    const cam = state.camera;
    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
    let mx = fx * input.forward + rx * input.strafe;
    let mz = fz * input.forward + rz * input.strafe;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const wading = groundAt(p.x, p.z) < 0.1;
    const target = (input.sprint && !wading ? 9.2 : 5.0) * (wading ? 0.55 : 1) * (ml > 0 ? 1 : 0);
    const want = target;
    const accel = ml > 0 ? 28 : 36;
    const curSpeed = Math.hypot(p.vx, p.vz);
    const dirx = ml > 0 ? mx : 0, dirz = ml > 0 ? mz : 0;
    const tvx = dirx * want, tvz = dirz * want;
    p.vx = lerp(p.vx, tvx, 1 - Math.exp(-accel * dt * (ml > 0 ? 0.35 : 0.5)));
    p.vz = lerp(p.vz, tvz, 1 - Math.exp(-accel * dt * (ml > 0 ? 0.35 : 0.5)));
    if (ml === 0 && curSpeed < 0.05) { p.vx = 0; p.vz = 0; }
    let nx = p.x + p.vx * dt;
    let nz = p.z + p.vz * dt;
    // deep water turns the warden back
    if (groundAt(nx, nz) < -1.1) {
      if (groundAt(nx, p.z) >= -1.1) nz = p.z;
      else if (groundAt(p.x, nz) >= -1.1) nx = p.x;
      else { nx = p.x; nz = p.z; }
      p.vx *= 0.3; p.vz *= 0.3;
    }
    if (!blocked(nx, p.z, 0.45)) p.x = nx;
    if (!blocked(p.x, nz, 0.45)) p.z = nz;
    // slopes: climbing steep rock is slow
    const slope = 1 - terrain.normal(p.x, p.z)[1];
    if (slope > 0.5) { p.vx *= 0.96; p.vz *= 0.96; }
    p.speed = Math.hypot(p.vx, p.vz);
    if (p.speed > 0.3) {
      const wantFacing = Math.atan2(p.vx, p.vz);
      let d = wantFacing - p.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.facing += d * (1 - Math.exp(-12 * dt));
      p.stride += p.speed * dt * 1.9;
    }
    if (input.jump && p.grounded) { p.vy = 6.2; p.grounded = false; }
    const g = groundAt(p.x, p.z);
    p.vy -= 18 * dt;
    p.y += p.vy * dt;
    if (p.y <= g) { p.y = g; p.vy = 0; p.grounded = true; }
  }

  function moveBoat(input, dt) {
    const p = state.player;
    const b = state.boats[p.boat];
    b.ry -= input.strafe * dt * 1.3 * clamp(Math.abs(b.speed) / 3 + 0.35, 0, 1) * (b.speed < -0.2 ? -1 : 1);
    const target = input.forward > 0 ? 13 : input.forward < 0 ? -3.5 : 0;
    b.speed = lerp(b.speed, target * Math.abs(input.forward || 0), 1 - Math.exp(-1.2 * dt));
    const nx = b.x + Math.sin(b.ry) * b.speed * dt;
    const nz = b.z + Math.cos(b.ry) * b.speed * dt;
    if (groundAt(nx, nz) < -0.55) { b.x = nx; b.z = nz; } else b.speed *= -0.2;
    p.x = b.x; p.z = b.z; p.y = -0.1;
    p.facing = b.ry;
    p.speed = Math.abs(b.speed);
  }

  function nearestBoat() {
    const p = state.player;
    let best = -1, bd = 7;
    state.boats.forEach((b, i) => {
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function nearestUnlitLantern() {
    const p = state.player;
    let best = null, bd = 4.5;
    for (const l of state.lanterns) {
      const d = Math.hypot(l.x - p.x, l.z - p.z);
      if (!l.lit && d < bd) { bd = d; best = l; }
    }
    return best;
  }

  function interact() {
    const p = state.player;
    if (p.mode === 'boat') {
      // step ashore: look around the boat for land
      const b = state.boats[p.boat];
      for (let a = 0; a < 16; a += 1) {
        const ang = (a / 16) * Math.PI * 2;
        for (const r of [3, 5, 7]) {
          const x = b.x + Math.cos(ang) * r, z = b.z + Math.sin(ang) * r;
          if (groundAt(x, z) > 0.3) {
            p.mode = 'foot'; p.boat = -1; p.x = x; p.z = z; p.y = groundAt(x, z); b.speed = 0;
            say('Ashore again.');
            return;
          }
        }
      }
      say('No shore close enough to step onto.');
      return;
    }
    const lantern = nearestUnlitLantern();
    if (lantern) {
      if (state.carried >= SHARDS_PER_LANTERN) {
        lantern.lit = true;
        state.carried -= SHARDS_PER_LANTERN;
        const lit = state.lanterns.filter((l) => l.lit).length;
        say(lit === state.lanterns.length ? 'Every waylantern burns! Climb to the Ember Beacon.' : `${lantern.name} is lit (${lit}/${state.lanterns.length}).`, 5);
      } else {
        say(`This waylantern needs ${SHARDS_PER_LANTERN} lantern shards; you carry ${state.carried}.`);
      }
      return;
    }
    const beaconD = Math.hypot(PLACES.beacon.x - p.x, PLACES.beacon.z - p.z);
    if (beaconD < 9) {
      if (state.lanterns.every((l) => l.lit)) {
        state.beaconLit = true;
        state.won = true;
        state.wonTime = state.time;
        say('The Ember Beacon wakes. Light rolls down every road of Lanternmere.', 12);
      } else {
        const left = state.lanterns.filter((l) => !l.lit).length;
        say(`The Beacon is cold. ${left} waylantern${left === 1 ? '' : 's'} still dark.`);
      }
      return;
    }
    const bi = nearestBoat();
    if (bi >= 0) {
      p.mode = 'boat';
      p.boat = bi;
      say('Aboard the sail skiff. W/S sail, A/D steer, E to step ashore.', 5);
    }
  }

  function wander(list, dt, pace) {
    for (const v of list) {
      v.phase += dt;
      const tx = v.home[0] + Math.sin(v.phase * 0.23 + v.r) * v.r * 0.6;
      const tz = v.home[1] + Math.cos(v.phase * 0.19 + v.r * 0.7) * v.r * 0.6;
      const dx = tx - v.x, dz = tz - v.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.3) {
        const nx = v.x + (dx / d) * pace * dt, nz = v.z + (dz / d) * pace * dt;
        if (terrain.height(nx, nz) > 0.4) { v.x = nx; v.z = nz; }
        v.facing = Math.atan2(dx, dz);
      }
    }
  }

  function update(input, dt) {
    state.time += dt;
    state.hour = (state.hour + (dt / state.dayLength) * 24) % 24;
    const p = state.player;
    if (input.interact) interact();
    if (p.mode === 'boat') moveBoat(input, dt); else moveFoot(input, dt);

    for (const s of state.shards) {
      if (s.taken) continue;
      s.phase += dt;
      if (Math.hypot(s.x - p.x, s.z - p.z) < 1.9 && Math.abs(terrain.height(s.x, s.z) - p.y) < 4) {
        s.taken = true;
        state.carried += 1;
        state.gathered += 1;
        say(state.carried >= SHARDS_PER_LANTERN ? 'A lantern shard! You have enough to light a waylantern.' : 'A lantern shard!', 3);
      }
    }
    for (const place of Object.values(PLACES)) {
      if (!state.discovered.has(place.name) && Math.hypot(place.x - p.x, place.z - p.z) < (place.r ?? 55)) {
        state.discovered.add(place.name);
        say(`Discovered: ${place.name}`, 4);
      }
    }
    wander(state.villagers, dt, 1.1);
    wander(state.wildlife, dt, 1.4);
    if (state.messageTime > 0) {
      state.messageTime -= dt;
      if (state.messageTime <= 0) state.message = null;
    }
  }

  /** Context prompt for the HUD. */
  function prompt() {
    const p = state.player;
    if (p.mode === 'boat') return 'E  Step ashore';
    const l = nearestUnlitLantern();
    if (l) return `E  Light ${l.name}  (${Math.min(state.carried, SHARDS_PER_LANTERN)}/${SHARDS_PER_LANTERN} shards)`;
    if (Math.hypot(PLACES.beacon.x - p.x, PLACES.beacon.z - p.z) < 9 && !state.beaconLit) return 'E  Wake the Ember Beacon';
    if (nearestBoat() >= 0) return 'E  Board the sail skiff';
    return null;
  }

  return { state, update, prompt, say };
}
