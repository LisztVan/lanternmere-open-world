// WebGL2 renderer: sky dome with sun, moon, stars and clouds, the lit terrain and props, animated
// water, distance fog and a day/night palette. Everything is drawn with one lit program plus a sky
// program; the HUD is painted afterwards on a 2D canvas by hud.js.

import { lookAt, multiply, perspective, compose, normalize3 } from './math.js';
import { MeshData, rgb, shade, uploadMesh } from './mesh.js';
import { BIOME, GRID_STEP, PLACES, ROAD, ROAD_EAST, WORLD_RADIUS, distToRoad } from './terrain.js';
import { fbm } from './noise.js';

const LIT_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec3 aCol;
layout(location=3) in float aGlow;
uniform mat4 uProj, uView, uModel;
uniform float uTime;
uniform float uWave;
out vec3 vN; out vec3 vCol; out float vGlow; out vec3 vWorld;
void main() {
  vec3 p = aPos;
  if (uWave > 0.0) {
    p.y += sin(p.x * 0.08 + uTime * 1.1) * 0.18 * uWave + sin(p.z * 0.11 - uTime * 0.9) * 0.14 * uWave;
  }
  vec4 w = uModel * vec4(p, 1.0);
  vWorld = w.xyz;
  vN = mat3(uModel) * aNrm;
  vCol = aCol;
  vGlow = aGlow;
  gl_Position = uProj * uView * w;
}`;

const LIT_FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vCol; in float vGlow; in vec3 vWorld;
uniform vec3 uSunDir, uSunColor, uSkyColor, uGroundColor, uFogColor, uCam;
uniform float uFogNear, uFogFar, uNight, uWater, uTime;
out vec4 o;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float ndl = max(dot(n, uSunDir), 0.0);
  float hemi = n.y * 0.5 + 0.5;
  vec3 amb = mix(uGroundColor, uSkyColor, hemi);
  vec3 col = vCol * (amb + uSunColor * ndl * 0.9);
  if (uWater > 0.5) {
    vec3 v = normalize(uCam - vWorld);
    vec3 h = normalize(v + uSunDir);
    float spec = pow(max(dot(n, h), 0.0), 90.0);
    float rip = sin(vWorld.x * 0.35 + uTime * 1.7) * sin(vWorld.z * 0.31 - uTime * 1.3);
    col += vec3(0.04, 0.06, 0.07) * rip;
    col += uSunColor * spec * 0.8;
    float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    col = mix(col, uFogColor, fres * 0.5);
  }
  col = mix(col, vCol * (1.25 + 0.6 * uNight), vGlow);
  float d = length(uCam - vWorld);
  float f = smoothstep(uFogNear, uFogFar, d);
  col = mix(col, uFogColor, f);
  o = vec4(col, 1.0);
}`;

const SKY_VS = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos; gl_Position = vec4(aPos, 0.9999, 1.0); }`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform vec3 uFwd, uRight, uUp;
uniform float uTanHalf, uAspect, uTime, uDay;
uniform vec3 uSunDir, uZenith, uHorizon, uSunColor;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec3 dir = normalize(uFwd + uRight * vUv.x * uTanHalf * uAspect + uUp * vUv.y * uTanHalf);
  float h = dir.y;
  vec3 col = mix(uHorizon, uZenith, smoothstep(0.0, 0.55, h));
  col = mix(col, uHorizon * 0.8, smoothstep(0.0, -0.25, h));
  float sd = max(dot(dir, uSunDir), 0.0);
  col += uSunColor * pow(sd, 900.0) * 3.0 * step(0.0, uSunDir.y + 0.05);
  col += uSunColor * pow(sd, 8.0) * 0.25;
  vec3 moonDir = -uSunDir;
  float md = max(dot(dir, moonDir), 0.0);
  col += vec3(0.8, 0.85, 1.0) * pow(md, 1400.0) * 2.0 * (1.0 - uDay);
  // stars
  if (h > 0.0) {
    vec2 sp = dir.xz / (h + 0.25) * 40.0;
    float s = hash(floor(sp));
    float star = step(0.992, s) * (1.0 - uDay) * smoothstep(0.0, 0.2, h);
    col += vec3(star) * (0.6 + 0.4 * sin(uTime * 2.0 + s * 50.0));
    // clouds on a projected plane
    vec2 cp = dir.xz / (h + 0.15) * 1.2 + vec2(uTime * 0.006, uTime * 0.003);
    float c = noise(cp * 2.0) * 0.5 + noise(cp * 4.1) * 0.3 + noise(cp * 8.3) * 0.2;
    float cover = smoothstep(0.52, 0.72, c) * smoothstep(0.0, 0.12, h);
    vec3 cloudCol = mix(vec3(0.18, 0.2, 0.3), vec3(1.0, 0.97, 0.92), uDay) + uSunColor * 0.1;
    col = mix(col, cloudCol, cover * 0.85);
  }
  o = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i += 1) {
    const info = gl.getActiveUniform(p, i);
    u[info.name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

const PALETTE = {
  [BIOME.DEEP]: rgb(0x1f4d6b),
  [BIOME.SEA]: rgb(0x2f6d80),
  [BIOME.SHALLOWS]: rgb(0xbfb68c),
  [BIOME.BEACH]: rgb(0xe2d09a),
  [BIOME.MEADOW]: rgb(0x7fae45),
  [BIOME.FOREST]: rgb(0x4f8338),
  [BIOME.AUTUMN]: rgb(0xa8863a),
  [BIOME.MARSH]: rgb(0x6f8a4a),
  [BIOME.HIGHLAND]: rgb(0x8a9a55),
  [BIOME.ROCK]: rgb(0x8b847a),
  [BIOME.SNOW]: rgb(0xeef1f4),
};

/** Terrain colour at a point, shared by the mesh and the map. */
export function groundColor(terrain, x, z) {
  const h = terrain.height(x, z);
  const b = terrain.biome(x, z, h);
  let c = PALETTE[b] ?? PALETTE[BIOME.MEADOW];
  if (b === BIOME.MEADOW || b === BIOME.FOREST || b === BIOME.AUTUMN) {
    const v = fbm(x / 23, z / 23, terrain.seed + 77, 3);
    c = shade(c, 0.88 + v * 0.24);
    if (b === BIOME.MEADOW && v > 0.62) c = [c[0] * 1.05, c[1] * 0.98, c[2] * 0.8];
  }
  if (h > 0.3) {
    const rd = distToRoad(x, z);
    if (rd < 3.2) c = shade(rgb(0xb99a6b), 0.92 + fbm(x / 5, z / 5, 3, 2) * 0.16);
    else if (rd < 4.6) c = shade(c, 0.8).map((v, i) => v * 0.6 + rgb(0xb99a6b)[i] * 0.4);
    const vd = Math.hypot(x - PLACES.village.x, z - PLACES.village.z);
    if (vd < 44) c = shade(rgb(0xb59b70), 0.92 + fbm(x / 4, z / 4, 5, 2) * 0.16);
  }
  return { c, b, h };
}

function buildTerrainMesh(terrain) {
  const m = new MeshData();
  const ext = WORLD_RADIUS + 260;
  const n = Math.ceil((ext * 2) / GRID_STEP);
  const xs = new Float32Array(n + 1);
  for (let i = 0; i <= n; i += 1) xs[i] = -ext + i * GRID_STEP;
  const hs = [];
  const cs = [];
  for (let j = 0; j <= n; j += 1) {
    hs.push(new Float32Array(n + 1));
    cs.push([]);
    for (let i = 0; i <= n; i += 1) {
      hs[j][i] = terrain.height(xs[i], xs[j]);
      cs[j].push(groundColor(terrain, xs[i], xs[j]).c);
    }
  }
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const x0 = xs[i], x1 = xs[i + 1], z0 = xs[j], z1 = xs[j + 1];
      const a = [x0, hs[j][i], z0], b = [x1, hs[j][i + 1], z0], c = [x1, hs[j + 1][i + 1], z1], d = [x0, hs[j + 1][i], z1];
      // one colour per cell (average of its corners) so shores and roads do not turn into a sawtooth
      const col = [0, 1, 2].map((k) => (cs[j][i][k] + cs[j][i + 1][k] + cs[j + 1][i][k] + cs[j + 1][i + 1][k]) / 4);
      const col2 = col;
      // alternate the diagonal for a less regular look
      if ((i + j) % 2 === 0) {
        m.tri(a, d, c, col);
        m.tri(a, c, b, col2);
      } else {
        m.tri(a, d, b, col);
        m.tri(b, d, c, col2);
      }
    }
  }
  return m;
}

function buildWaterMesh() {
  const m = new MeshData();
  const ext = WORLD_RADIUS + 1400;
  const step = 12;
  const n = Math.ceil((ext * 2) / step);
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const x0 = -ext + i * step, x1 = x0 + step, z0 = -ext + j * step, z1 = z0 + step;
      const depthTint = 1;
      m.quad([x0, -0.15, z0], [x0, -0.15, z1], [x1, -0.15, z1], [x1, -0.15, z0], shade(rgb(0x2a6f8e), depthTint));
    }
  }
  return m;
}

const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Sky and light colours for a time of day in hours [0, 24). */
export function daylight(hour) {
  const t = ((hour - 6) / 24) * Math.PI * 2; // 6:00 sunrise
  const elev = Math.sin(t);
  const az = Math.cos(t);
  const sunDir = normalize3([az * 0.8, elev, 0.45]);
  const day = smooth(-0.12, 0.18, elev);
  const dusk = Math.max(0, 1 - Math.abs(elev) / 0.28);
  let zenith = mix3(rgb(0x0b1230), rgb(0x3d7cc9), day);
  let horizon = mix3(rgb(0x1b2346), rgb(0xbcd8ee), day);
  horizon = mix3(horizon, rgb(0xf2a15e), dusk * 0.75);
  zenith = mix3(zenith, rgb(0x5a5a9a), dusk * 0.35);
  const sunColor = mix3(mix3(rgb(0x5566aa), rgb(0xfff1d6), day), rgb(0xffb070), dusk * 0.6);
  const fog = mix3(horizon, rgb(0xd6e4ee), day * 0.3);
  return { sunDir, day, dusk, zenith, horizon, sunColor, fog, elev };
}

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) throw new Error('WebGL2 is not available');
  const lit = program(gl, LIT_VS, LIT_FS);
  const sky = program(gl, SKY_VS, SKY_FS);
  const skyVao = gl.createVertexArray();
  gl.bindVertexArray(skyVao);
  const sb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  gl.enable(gl.DEPTH_TEST);

  const identity = compose(0, 0, 0, 0, 0, 0, 1);
  let terrainGpu = null;
  let staticGpu = null;
  let waterGpu = null;
  const propCache = new Map();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr);
    const h = Math.floor(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function setScene(terrain, world) {
    terrainGpu = uploadMesh(gl, buildTerrainMesh(terrain));
    staticGpu = uploadMesh(gl, world.staticMesh);
    waterGpu = uploadMesh(gl, buildWaterMesh());
  }

  function gpuFor(mesh) {
    let g = propCache.get(mesh);
    if (!g) {
      g = uploadMesh(gl, mesh);
      propCache.set(mesh, g);
    }
    return g;
  }

  function drawMesh(g, model) {
    gl.uniformMatrix4fv(lit.u.uModel, false, model);
    gl.bindVertexArray(g.vao);
    gl.drawArrays(gl.TRIANGLES, 0, g.count);
  }

  /**
   * camera: {eye, target}; env: {hour, time, fogFar}; draws: list of {mesh, x, y, z, ry, rx, rz, scale}
   */
  function render(camera, env, draws) {
    resize();
    const aspect = canvas.width / canvas.height;
    const fovy = camera.fov ?? 1.05;
    const proj = perspective(fovy, aspect, 0.3, 4000);
    const view = lookAt(camera.eye, camera.target, [0, 1, 0]);
    const L = daylight(env.hour);

    // sky
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(sky.p);
    const fwd = normalize3([camera.target[0] - camera.eye[0], camera.target[1] - camera.eye[1], camera.target[2] - camera.eye[2]]);
    const right = normalize3([fwd[2], 0, -fwd[0]]);
    const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
    gl.uniform3fv(sky.u.uFwd, fwd);
    gl.uniform3fv(sky.u.uRight, right);
    gl.uniform3fv(sky.u.uUp, up);
    gl.uniform1f(sky.u.uTanHalf, Math.tan(fovy / 2));
    gl.uniform1f(sky.u.uAspect, aspect);
    gl.uniform1f(sky.u.uTime, env.time);
    gl.uniform1f(sky.u.uDay, L.day);
    gl.uniform3fv(sky.u.uSunDir, L.sunDir);
    gl.uniform3fv(sky.u.uZenith, L.zenith);
    gl.uniform3fv(sky.u.uHorizon, L.horizon);
    gl.uniform3fv(sky.u.uSunColor, L.sunColor);
    gl.bindVertexArray(skyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);

    gl.useProgram(lit.p);
    gl.uniformMatrix4fv(lit.u.uProj, false, proj);
    gl.uniformMatrix4fv(lit.u.uView, false, view);
    // at night the moon lights the world from the opposite side
    const lightDir = L.elev > -0.05 ? L.sunDir : normalize3([-L.sunDir[0], Math.max(0.35, -L.sunDir[1]), -L.sunDir[2]]);
    gl.uniform3fv(lit.u.uSunDir, lightDir);
    gl.uniform3fv(lit.u.uSunColor, L.elev > -0.05 ? L.sunColor : [0.25, 0.3, 0.45]);
    gl.uniform3fv(lit.u.uSkyColor, mix3([0.36, 0.4, 0.58], [0.62, 0.72, 0.86], L.day));
    gl.uniform3fv(lit.u.uGroundColor, mix3([0.2, 0.21, 0.28], [0.36, 0.34, 0.28], L.day));
    gl.uniform3fv(lit.u.uFogColor, L.fog);
    gl.uniform3fv(lit.u.uCam, camera.eye);
    gl.uniform1f(lit.u.uFogNear, env.fogNear ?? 260);
    gl.uniform1f(lit.u.uFogFar, env.fogFar ?? 1150);
    gl.uniform1f(lit.u.uNight, 1 - L.day);
    gl.uniform1f(lit.u.uTime, env.time);
    gl.uniform1f(lit.u.uWave, 0);
    gl.uniform1f(lit.u.uWater, 0);
    if (terrainGpu) drawMesh(terrainGpu, identity);
    if (staticGpu) drawMesh(staticGpu, identity);
    for (const d of draws) {
      const g = gpuFor(d.mesh);
      drawMesh(g, compose(d.x, d.y, d.z, d.ry ?? 0, d.rx ?? 0, d.rz ?? 0, d.scale ?? 1, d.sy ?? d.scale ?? 1, d.scale ?? 1));
    }
    if (waterGpu) {
      gl.uniform1f(lit.u.uWave, 1);
      gl.uniform1f(lit.u.uWater, 1);
      gl.enable(gl.BLEND);
      gl.blendColor(0, 0, 0, 0.82);
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      drawMesh(waterGpu, identity);
      gl.disable(gl.BLEND);
      gl.uniform1f(lit.u.uWave, 0);
      gl.uniform1f(lit.u.uWater, 0);
    }
    return { proj, view };
  }

  return { gl, setScene, render, resize };
}

/** Project a world point to CSS pixels; null when behind the camera. */
export function project(proj, view, p, width, height) {
  const m = multiply(proj, view);
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w <= 0.01) return null;
  return [((x / w) * 0.5 + 0.5) * width, (0.5 - (y / w) * 0.5) * height];
}
