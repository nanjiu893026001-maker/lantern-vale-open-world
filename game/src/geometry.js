// Lantern Vale — tiny flat-shaded geometry kit. Every building, tree and
// character is built from coloured polygons pushed into one face list,
// which the renderer depth-sorts and paints back to front.

export function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shade(hex, f) {
  const [r, g, b] = hexRgb(hex);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

export function mixHex(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  const c = (i) => Math.round(A[i] + (B[i] - A[i]) * t);
  return `rgb(${c(0)},${c(1)},${c(2)})`;
}

// Sun direction used for flat shading; faces turned toward it glow warmer.
const SUN = [-0.45, 0.8, -0.35];
export function faceLight(pts) {
  const [a, b, c] = pts;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len; ny /= len; nz /= len;
  if (ny < -0.9) return 0.55;
  const dot = Math.abs(nx * SUN[0] + ny * SUN[1] + nz * SUN[2]);
  return 0.62 + 0.5 * dot;
}

export class FaceList {
  constructor() { this.faces = []; }
  add(pts, color, opts = {}) {
    this.faces.push({ pts, color, alpha: opts.alpha ?? 1, glow: !!opts.glow,
      flat: !!opts.flat, stroke: !!opts.stroke, depthBias: opts.depthBias ?? 0 });
  }
  quad(a, b, c, d, color, opts) { this.add([a, b, c, d], color, opts); }
  tri(a, b, c, color, opts) { this.add([a, b, c], color, opts); }
}

function rotY(x, z, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [x * c - z * s, x * s + z * c];
}

// Axis-aligned box rotated about Y, centred at (cx, baseY + h/2, cz).
export function addBox(list, cx, baseY, cz, w, h, d, rot, color, opts = {}) {
  const hw = w / 2, hd = d / 2;
  const corner = (x, y, z) => {
    const [rx, rz] = rotY(x, z, rot);
    return [cx + rx, baseY + y, cz + rz];
  };
  const b = [corner(-hw, 0, -hd), corner(hw, 0, -hd), corner(hw, 0, hd), corner(-hw, 0, hd)];
  const t = [corner(-hw, h, -hd), corner(hw, h, -hd), corner(hw, h, hd), corner(-hw, h, hd)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    list.quad(b[i], b[j], t[j], t[i], color, opts);
  }
  list.quad(t[0], t[1], t[2], t[3], color, opts);
  return t;
}

// Pitched roof prism sitting on a box of width w, depth d.
export function addRoof(list, cx, baseY, cz, w, h, d, rot, color) {
  const hw = w / 2 + 0.35, hd = d / 2 + 0.35;
  const corner = (x, y, z) => {
    const [rx, rz] = rotY(x, z, rot);
    return [cx + rx, baseY + y, cz + rz];
  };
  const e = [corner(-hw, 0, -hd), corner(hw, 0, -hd), corner(hw, 0, hd), corner(-hw, 0, hd)];
  const r0 = corner(0, h, -hd), r1 = corner(0, h, hd);
  list.quad(e[0], r0, r1, e[3], color);
  list.quad(r0, e[1], e[2], r1, color);
  list.tri(e[0], e[1], r0, color);
  list.tri(e[2], e[3], r1, color);
}

// Cone (trees, peaks, hats) with n sides.
export function addCone(list, cx, baseY, cz, radius, h, color, sides = 7, opts = {}) {
  const apex = [cx, baseY + h, cz];
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    list.tri(
      [cx + Math.cos(a0) * radius, baseY, cz + Math.sin(a0) * radius],
      [cx + Math.cos(a1) * radius, baseY, cz + Math.sin(a1) * radius],
      apex, color, opts);
  }
}

// Tapered cylinder (lighthouse, tower, trunks, bell posts).
export function addCylinder(list, cx, baseY, cz, rBottom, rTop, h, color, sides = 9, opts = {}) {
  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
    list.quad(
      [cx + Math.cos(a0) * rBottom, baseY, cz + Math.sin(a0) * rBottom],
      [cx + Math.cos(a1) * rBottom, baseY, cz + Math.sin(a1) * rBottom],
      [cx + Math.cos(a1) * rTop, baseY + h, cz + Math.sin(a1) * rTop],
      [cx + Math.cos(a0) * rTop, baseY + h, cz + Math.sin(a0) * rTop],
      color, opts);
  }
  const cap = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    cap.push([cx + Math.cos(a) * rTop, baseY + h, cz + Math.sin(a) * rTop]);
  }
  list.add(cap, color, opts);
}

// Spinning octahedron for star shards and bell crystals.
export function addCrystal(list, cx, cy, cz, size, rot, color) {
  const ring = [];
  for (let i = 0; i < 4; i++) {
    const a = rot + (i / 4) * Math.PI * 2;
    ring.push([cx + Math.cos(a) * size * 0.55, cy, cz + Math.sin(a) * size * 0.55]);
  }
  const top = [cx, cy + size, cz], bottom = [cx, cy - size, cz];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    list.tri(ring[i], ring[j], top, color, { glow: true });
    list.tri(ring[j], ring[i], bottom, color, { glow: true });
  }
}

// Soft round shadow blob lying on the ground.
export function addShadow(list, cx, y, cz, radius) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * radius, y + 0.06, cz + Math.sin(a) * radius]);
  }
  list.add(pts, '#1d3320', { alpha: 0.28, flat: true, depthBias: 0.4 });
}
