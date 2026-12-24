// The 2D layer over the 3D view: title card, quest log, shard counter, clock, compass strip,
// rotating minimap, interaction prompt, messages, floating labels, the full map (M) and the ending.

import { groundColor } from './renderer.js';
import { PLACES, ROAD, ROAD_EAST, WORLD_RADIUS } from './terrain.js';
import { SHARDS_PER_LANTERN } from './game.js';

const MAP_EXTENT = WORLD_RADIUS + 60;

export function createHud(canvas, terrain) {
  const ctx = canvas.getContext('2d');
  // Pre-paint the world map once from the same terrain colours the ground uses.
  const mapSize = 512;
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = mapSize;
  mapCanvas.height = mapSize;
  const mc = mapCanvas.getContext('2d');
  const img = mc.createImageData(mapSize, mapSize);
  for (let j = 0; j < mapSize; j += 1) {
    for (let i = 0; i < mapSize; i += 1) {
      const x = ((i + 0.5) / mapSize) * 2 * MAP_EXTENT - MAP_EXTENT;
      const z = ((j + 0.5) / mapSize) * 2 * MAP_EXTENT - MAP_EXTENT;
      const { c, h } = groundColor(terrain, x, z);
      let col = c;
      if (h < 0) col = h < -6 ? [0.1, 0.27, 0.42] : [0.18, 0.42, 0.55];
      else {
        // hillshade from the north-west
        const n = terrain.normal(x, z);
        const k = 0.78 + 0.35 * Math.max(0, -n[0] * 0.6 + n[2] * 0.6 + n[1] * 0.3);
        col = c.map((v) => Math.min(1, v * k));
      }
      const o = (j * mapSize + i) * 4;
      img.data[o] = col[0] * 255;
      img.data[o + 1] = col[1] * 255;
      img.data[o + 2] = col[2] * 255;
      img.data[o + 3] = 255;
    }
  }
  mc.putImageData(img, 0, 0);
  const toMap = (x, z) => [((x + MAP_EXTENT) / (2 * MAP_EXTENT)) * mapSize, ((z + MAP_EXTENT) / (2 * MAP_EXTENT)) * mapSize];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [canvas.clientWidth, canvas.clientHeight];
  }

  function panel(x, y, w, h, alpha = 0.62) {
    ctx.fillStyle = `rgba(18, 20, 28, ${alpha})`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawRoute(scale, ox, oy) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2.2 / scale * Math.min(scale, 1.2);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.85)';
    for (const line of [ROAD, ROAD_EAST]) {
      ctx.beginPath();
      line.forEach(([x, z], i) => {
        const [mx, mz] = toMap(x, z);
        if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  function markers(state, scale, ox, oy, labels) {
    const put = (x, z) => {
      const [mx, mz] = toMap(x, z);
      return [ox + mx * scale, oy + mz * scale];
    };
    for (const s of state.shards) {
      if (s.taken) continue;
      const [x, y] = put(s.x, s.z);
      ctx.fillStyle = '#ffd36b';
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const l of state.lanterns) {
      const [x, y] = put(l.x, l.z);
      ctx.fillStyle = l.lit ? '#ffb23f' : '#3b3f4a';
      ctx.strokeStyle = '#ffe2a0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    for (const b of state.boats) {
      const [x, y] = put(b.x, b.z);
      ctx.fillStyle = '#f4efe2';
      ctx.beginPath();
      ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y + 4); ctx.lineTo(x - 4, y + 4);
      ctx.closePath();
      ctx.fill();
    }
    const [bx, by] = put(PLACES.beacon.x, PLACES.beacon.z);
    ctx.fillStyle = state.beaconLit ? '#ffd36b' : '#e8e2d0';
    ctx.beginPath();
    ctx.moveTo(bx, by - 9); ctx.lineTo(bx + 6, by + 5); ctx.lineTo(bx - 6, by + 5);
    ctx.closePath();
    ctx.fill();
    if (labels) {
      ctx.font = '600 13px Georgia, serif';
      ctx.textAlign = 'center';
      for (const p of Object.values(PLACES)) {
        if (!state.discovered.has(p.name) && p !== PLACES.beacon) continue;
        const [x, y] = put(p.x, p.z);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.strokeText(p.name, x, y - 10);
        ctx.fillStyle = '#fff4dc';
        ctx.fillText(p.name, x, y - 10);
      }
    }
  }

  function playerArrow(state, x, y, size) {
    const p = state.player;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-p.facing + Math.PI);
    ctx.fillStyle = '#ff5a4a';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -size); ctx.lineTo(size * 0.7, size * 0.7); ctx.lineTo(0, size * 0.3); ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function minimap(state, W) {
    const R = 92;
    const cx = W - R - 22, cy = R + 22;
    const p = state.player;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(state.camera.yaw + Math.PI);
    const scale = 0.62;
    const [mx, mz] = toMap(p.x, p.z);
    ctx.drawImage(mapCanvas, -mx * scale, -mz * scale, mapSize * scale, mapSize * scale);
    drawRoute(scale, -mx * scale, -mz * scale);
    markers(state, scale, -mx * scale, -mz * scale, false);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
    playerArrow(state, cx, cy, 8);
    // north tick
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.camera.yaw + Math.PI);
    ctx.fillStyle = '#fff4dc';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -R + 14);
    ctx.restore();
  }

  function compass(state, W) {
    const w = 320, x0 = W / 2 - w / 2, y = 18;
    panel(x0, y, w, 26, 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y, w, 26);
    ctx.clip();
    const heading = (-state.camera.yaw * 180) / Math.PI; // degrees, 0 = north (-z)
    const dirs = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
    ctx.font = '600 13px Georgia, serif';
    ctx.textAlign = 'center';
    for (const [name, deg] of dirs) {
      let d = deg - heading;
      d = ((d + 540) % 360) - 180;
      const x = W / 2 + (d / 90) * (w / 2);
      ctx.fillStyle = name === 'N' ? '#ffcf7a' : '#f1eadb';
      ctx.fillText(name, x, y + 18);
    }
    // bearing to the next objective
    const obj = nextObjective(state);
    if (obj) {
      const p = state.player;
      const b = (Math.atan2(obj.x - p.x, -(obj.z - p.z)) * 180) / Math.PI;
      let d = b - heading;
      d = ((d + 540) % 360) - 180;
      const x = W / 2 + Math.max(-1, Math.min(1, d / 90)) * (w / 2 - 8);
      ctx.fillStyle = '#ffb23f';
      ctx.beginPath();
      ctx.moveTo(x, y + 25); ctx.lineTo(x - 5, y + 19); ctx.lineTo(x + 5, y + 19);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#ffcf7a';
    ctx.fillRect(W / 2 - 1, y - 3, 2, 32);
  }

  function nextObjective(state) {
    const p = state.player;
    if (state.lanterns.every((l) => l.lit)) return PLACES.beacon;
    let best = null, bd = Infinity;
    for (const l of state.lanterns) {
      if (l.lit) continue;
      const d = Math.hypot(l.x - p.x, l.z - p.z);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  function clock(state, W) {
    const h = Math.floor(state.hour);
    const m = Math.floor((state.hour - h) * 60);
    const label = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const night = state.hour < 5.5 || state.hour > 18.8;
    ctx.font = '600 14px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff4dc';
    ctx.fillText(`${night ? '☾' : '☀'} ${label}`, W - 206, 222);
  }

  function questLog(state) {
    const lit = state.lanterns.filter((l) => l.lit).length;
    panel(18, 18, 300, 118);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcf7a';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('The Pilgrim Road', 32, 42);
    ctx.fillStyle = '#f1eadb';
    ctx.font = '14px Georgia, serif';
    const allLit = lit === state.lanterns.length;
    ctx.fillText(allLit ? 'Climb to the Ember Beacon and wake it' : 'Relight the waylanterns of the old road', 32, 64);
    ctx.fillText(`Waylanterns lit   ${lit} / ${state.lanterns.length}`, 32, 88);
    ctx.fillText(`Lantern shards    ${state.carried} carried · ${SHARDS_PER_LANTERN} per lantern`, 32, 108);
    ctx.fillStyle = '#cdbf9f';
    ctx.font = '12px Georgia, serif';
    ctx.fillText(`Places discovered  ${state.discovered.size} / ${Object.keys(PLACES).length}`, 32, 126);
  }

  function fullMap(state, W, H) {
    ctx.fillStyle = 'rgba(8, 10, 16, 0.72)';
    ctx.fillRect(0, 0, W, H);
    const size = Math.min(H - 80, W - 360);
    const ox = W / 2 - size / 2 + 120, oy = H / 2 - size / 2 + 10;
    const scale = size / mapSize;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ox - 8, oy - 8, size + 16, size + 16, 12);
    ctx.clip();
    ctx.drawImage(mapCanvas, ox, oy, size, size);
    ctx.restore();
    drawRoute(scale, ox, oy);
    markers(state, scale, ox, oy, true);
    const p = state.player;
    const [mx, mz] = toMap(p.x, p.z);
    playerArrow(state, ox + mx * scale, oy + mz * scale, 9);
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(ox - 8, oy - 8, size + 16, size + 16, 12);
    ctx.stroke();
    // legend
    const lx = 30, ly = oy;
    panel(lx, ly, 230, 250, 0.7);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffcf7a';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('Map of Lanternmere', lx + 16, ly + 30);
    ctx.font = '14px Georgia, serif';
    const rows = [
      ['#ff5a4a', 'You, the lamplighter'],
      ['#ffd36b', 'Lantern shard'],
      ['#3b3f4a', 'Waylantern, dark'],
      ['#ffb23f', 'Waylantern, lit'],
      ['#f4efe2', 'Sail skiff'],
      ['#e8e2d0', 'The Ember Beacon'],
    ];
    rows.forEach(([c, t], i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(lx + 26, ly + 58 + i * 26, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f1eadb';
      ctx.fillText(t, lx + 42, ly + 63 + i * 26);
    });
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.beginPath();
    ctx.moveTo(lx + 18, ly + 214); ctx.lineTo(lx + 34, ly + 214);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f1eadb';
    ctx.fillText('The Pilgrim Road', lx + 42, ly + 219);
    ctx.fillStyle = '#cdbf9f';
    ctx.font = '12px Georgia, serif';
    ctx.fillText('M  close the map', lx + 16, ly + 240);
  }

  function labels(state, projected) {
    ctx.textAlign = 'center';
    ctx.font = '600 13px Georgia, serif';
    for (const l of projected) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(l.text, l.x, l.y);
      ctx.fillStyle = l.color ?? '#fff4dc';
      ctx.fillText(l.text, l.x, l.y);
    }
  }

  function draw(state, ui) {
    const [W, H] = resize();
    ctx.clearRect(0, 0, W, H);
    labels(state, ui.labels ?? []);
    questLog(state);
    compass(state, W);
    minimap(state, W);
    clock(state, W);
    // controls hint
    ctx.font = '12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 244, 220, 0.8)';
    ctx.fillText('WASD move · Shift run · Space jump · drag / mouse look · wheel zoom · E interact · M map · N time', 18, H - 16);
    const prompt = ui.prompt;
    if (prompt) {
      ctx.font = '600 16px Georgia, serif';
      const w = ctx.measureText(prompt).width + 36;
      panel(W / 2 - w / 2, H - 92, w, 36, 0.66);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe2a0';
      ctx.fillText(prompt, W / 2, H - 68);
    }
    if (state.message) {
      ctx.font = 'italic 18px Georgia, serif';
      const w = ctx.measureText(state.message).width + 44;
      panel(W / 2 - w / 2, 64, w, 40, 0.6);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff4dc';
      ctx.fillText(state.message, W / 2, 90);
    }
    if (ui.mapOpen) fullMap(state, W, H);
    if (state.won) {
      const t = Math.min(1, (state.time - state.wonTime) / 2);
      ctx.fillStyle = `rgba(10, 8, 16, ${0.45 * t})`;
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd98a';
      ctx.font = `bold ${Math.round(44 * t + 10)}px Georgia, serif`;
      ctx.fillText('Lanternmere is lit again', W / 2, H / 2 - 10);
      ctx.fillStyle = '#fff4dc';
      ctx.font = '18px Georgia, serif';
      ctx.fillText(`${state.gathered} shards gathered · ${state.discovered.size} places discovered · keep wandering`, W / 2, H / 2 + 26);
    }
    if (ui.title > 0) {
      const a = Math.min(1, ui.title);
      ctx.fillStyle = `rgba(8, 10, 18, ${0.55 * a})`;
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffd98a';
      ctx.font = 'bold 64px Georgia, serif';
      ctx.fillText('LANTERNMERE', W / 2, H / 2 - 30);
      ctx.fillStyle = '#fff4dc';
      ctx.font = 'italic 22px Georgia, serif';
      ctx.fillText('The lamplighter of the Pilgrim Road', W / 2, H / 2 + 8);
      ctx.font = '15px Georgia, serif';
      ctx.fillText('Press any key or click to begin', W / 2, H / 2 + 52);
      ctx.globalAlpha = 1;
    }
  }

  return { draw };
}
