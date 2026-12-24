// Low-poly mesh building: every prop (trees, houses, the warden, boats, lanterns) is assembled from
// boxes, cones, cylinders, spheres and prisms into one MeshData, then uploaded once to the GPU.
// Faces are flat shaded: each triangle carries its face normal.

export class MeshData {
  constructor() {
    this.pos = [];
    this.nrm = [];
    this.col = [];
    this.glow = [];
  }

  get triangles() {
    return this.pos.length / 9;
  }

  /** One triangle with a flat normal; colour is [r, g, b] in 0..1; glow 0..1 marks lantern light. */
  tri(a, b, c, color, glow = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nrm.push(nx, ny, nz);
      this.col.push(color[0], color[1], color[2]);
      this.glow.push(glow);
    }
  }

  quad(a, b, c, d, color, glow = 0) {
    this.tri(a, b, c, color, glow);
    this.tri(a, c, d, color, glow);
  }

  /** Append another mesh, transformed by translate / rotate-Y / scale, optionally tinted. */
  append(other, { x = 0, y = 0, z = 0, ry = 0, scale = 1, sx = scale, sy = scale, sz = scale, tint = null, glow = null } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const tf = (i, arr) => {
      const px = arr[i] * sx, py = arr[i + 1] * sy, pz = arr[i + 2] * sz;
      return [px * c + pz * s + x, py + y, -px * s + pz * c + z];
    };
    const tn = (i) => {
      const px = other.nrm[i] / sx, py = other.nrm[i + 1] / sy, pz = other.nrm[i + 2] / sz;
      const nx = px * c + pz * s, nz = -px * s + pz * c;
      const l = Math.hypot(nx, py, nz) || 1;
      return [nx / l, py / l, nz / l];
    };
    for (let i = 0; i < other.pos.length; i += 3) {
      const p = tf(i, other.pos);
      this.pos.push(p[0], p[1], p[2]);
      const n = tn(i);
      this.nrm.push(n[0], n[1], n[2]);
      if (tint) this.col.push(other.col[i] * tint[0], other.col[i + 1] * tint[1], other.col[i + 2] * tint[2]);
      else this.col.push(other.col[i], other.col[i + 1], other.col[i + 2]);
      this.glow.push(glow ?? other.glow[i / 3]);
    }
    return this;
  }
}

export const rgb = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export function shade(color, k) {
  return [color[0] * k, color[1] * k, color[2] * k];
}

export function box(m, cx, cy, cz, w, h, d, color, glow = 0, ry = 0) {
  const hw = w / 2, hd = d / 2;
  const c = Math.cos(ry), s = Math.sin(ry);
  const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c];
  const p = [
    P(-hw, 0, -hd), P(hw, 0, -hd), P(hw, 0, hd), P(-hw, 0, hd),
    P(-hw, h, -hd), P(hw, h, -hd), P(hw, h, hd), P(-hw, h, hd),
  ];
  m.quad(p[3], p[2], p[6], p[7], color, glow); // +z
  m.quad(p[1], p[0], p[4], p[5], color, glow); // -z
  m.quad(p[2], p[1], p[5], p[6], shade(color, 0.92), glow); // +x
  m.quad(p[0], p[3], p[7], p[4], shade(color, 0.92), glow); // -x
  m.quad(p[7], p[6], p[5], p[4], shade(color, 1.06), glow); // top
  m.quad(p[0], p[1], p[2], p[3], shade(color, 0.7), glow); // bottom
  return m;
}

/** Cylinder or cone (top radius 0) with `sides` faces, base at y. */
export function cylinder(m, cx, cy, cz, rBottom, rTop, h, sides, color, glow = 0, cap = true) {
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * Math.PI * 2;
    const a1 = ((i + 1) / sides) * Math.PI * 2;
    const b0 = [cx + Math.cos(a0) * rBottom, cy, cz + Math.sin(a0) * rBottom];
    const b1 = [cx + Math.cos(a1) * rBottom, cy, cz + Math.sin(a1) * rBottom];
    const t0 = [cx + Math.cos(a0) * rTop, cy + h, cz + Math.sin(a0) * rTop];
    const t1 = [cx + Math.cos(a1) * rTop, cy + h, cz + Math.sin(a1) * rTop];
    const k = 0.86 + 0.14 * Math.cos(a0 + 0.8);
    if (rTop === 0) m.tri(b0, t0, b1, shade(color, k), glow);
    else {
      m.tri(b0, t0, b1, shade(color, k), glow);
      m.tri(b1, t0, t1, shade(color, k), glow);
    }
    if (cap && rTop > 0) m.tri([cx, cy + h, cz], t1, t0, shade(color, 1.05), glow);
  }
  return m;
}

export function cone(m, cx, cy, cz, r, h, sides, color) {
  return cylinder(m, cx, cy, cz, r, 0, h, sides, color, 0, false);
}

/** Faceted sphere (icosphere-like via lat/long), centred at (cx, cy, cz). */
export function sphere(m, cx, cy, cz, r, color, glow = 0, seg = 7, rings = 5, sy = 1) {
  const P = (i, j) => {
    const phi = (j / rings) * Math.PI;
    const th = (i / seg) * Math.PI * 2;
    return [cx + r * Math.sin(phi) * Math.cos(th), cy + r * Math.cos(phi) * sy, cz + r * Math.sin(phi) * Math.sin(th)];
  };
  for (let j = 0; j < rings; j += 1) {
    for (let i = 0; i < seg; i += 1) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      const k = 0.9 + 0.1 * Math.cos((i / seg) * Math.PI * 2 + 0.6);
      if (j === 0) m.tri(a, c, d, shade(color, k), glow);
      else if (j === rings - 1) m.tri(a, b, c, shade(color, k), glow);
      else {
        m.tri(a, b, c, shade(color, k), glow);
        m.tri(a, c, d, shade(color, k), glow);
      }
    }
  }
  return m;
}

/** Upload a MeshData as a static VAO. Layout: position 3, normal 3, colour 3, glow 1. */
export function uploadMesh(gl, data) {
  const n = data.pos.length / 3;
  const inter = new Float32Array(n * 10);
  for (let i = 0; i < n; i += 1) {
    inter[i * 10] = data.pos[i * 3];
    inter[i * 10 + 1] = data.pos[i * 3 + 1];
    inter[i * 10 + 2] = data.pos[i * 3 + 2];
    inter[i * 10 + 3] = data.nrm[i * 3];
    inter[i * 10 + 4] = data.nrm[i * 3 + 1];
    inter[i * 10 + 5] = data.nrm[i * 3 + 2];
    inter[i * 10 + 6] = data.col[i * 3];
    inter[i * 10 + 7] = data.col[i * 3 + 1];
    inter[i * 10 + 8] = data.col[i * 3 + 2];
    inter[i * 10 + 9] = data.glow[i];
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, inter, gl.STATIC_DRAW);
  const stride = 40;
  [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]].forEach(([loc, size, off]) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off);
  });
  gl.bindVertexArray(null);
  return { vao, count: n };
}
