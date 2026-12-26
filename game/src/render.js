// Lantern Vale — renderer: a painter's-algorithm 3D view over flat-shaded
// polygons. Sky, terrain, road, landmarks, characters and the cart are all
// drawn from the same face list so depth sorting keeps the world coherent.
import { PALETTE, WORLD } from './config.js';
import { FaceList, addBox, addRoof, addCone, addCylinder, addCrystal, addShadow,
  shade, mixHex, faceLight } from './geometry.js';
import { groundHeight, biomeAt, ROAD_SAMPLES, BELLS, LANDMARKS,
  TREES, ROCKS, FLOWERS, LAMPS, HOUSES, NPCS, SHARDS } from './world.js';

export function daylightAt(t) {
  const elev = Math.sin(t * Math.PI * 2);
  return Math.max(0, Math.min(1, elev * 1.5 + 0.28));
}

function skyColours(t) {
  const day = daylightAt(t);
  const elev = Math.sin(t * Math.PI * 2);
  const dusk = Math.max(0, 1 - Math.abs(elev) * 2.6);
  const top = mixHex(PALETTE.nightTop, PALETTE.skyTop, day);
  const mid = mixHex(PALETTE.nightMid, PALETTE.skyMid, day);
  let low = mixHex(PALETTE.nightLow, PALETTE.skyLow, day);
  if (dusk > 0.25) low = mixHex('#f2a65a', '#f7e3b0', day * 0.6);
  return { top, mid, low, day, dusk };
}

export class Camera {
  constructor() { this.yaw = 0.6; this.pitch = 0.42; this.dist = 26; this.x = 0; this.y = 10; this.z = 0; }
  follow(tx, ty, tz) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.x = tx - Math.sin(this.yaw) * this.dist * cp;
    this.z = tz - Math.cos(this.yaw) * this.dist * cp;
    this.y = Math.max(ty + this.dist * sp, groundHeight(this.x, this.z) + 2.2);
    this.tx = tx; this.ty = ty; this.tz = tz;
  }
  // World point -> [screenX, screenY, depth]; depth <= 0 is behind the camera.
  project(p, W, H) {
    const dx = p[0] - this.x, dy = p[1] - this.y, dz = p[2] - this.z;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const right = -dx * cy + dz * sy;
    const fwdH = dx * sy + dz * cy;
    const depth = fwdH * cp - dy * sp;
    const up = fwdH * sp + dy * cp;
    const focal = H * 0.92;
    if (depth < 0.5) return [0, 0, depth];
    return [W / 2 + (right * focal) / depth, H * 0.52 - (up * focal) / depth, depth];
  }
}

function drawSky(ctx, W, H, cam, t, elapsed) {
  const sky = skyColours(t);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, sky.top); grad.addColorStop(0.55, sky.mid); grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stars fade in at night.
  if (sky.day < 0.45) {
    ctx.fillStyle = `rgba(255,255,255,${(0.45 - sky.day) * 1.6})`;
    for (let i = 0; i < 130; i++) {
      const sx = ((i * 137.5 + 40) % W), sy = ((i * 89.3) % (H * 0.5));
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  // Sun / moon travel across the sky with the day cycle.
  const sunA = t * Math.PI * 2;
  const sunDir = [Math.cos(sunA) * 0.8, Math.sin(sunA), -0.55];
  const sp = cam.project([cam.x + sunDir[0] * 300, cam.y + sunDir[1] * 190, cam.z + sunDir[2] * 300], W, H);
  if (sp[2] > 0 && sunDir[1] > -0.12) {
    const glow = ctx.createRadialGradient(sp[0], sp[1], 4, sp[0], sp[1], 130);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)');
    glow.addColorStop(0.25, 'rgba(255,205,110,0.45)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sp[0] - 130, sp[1] - 130, 260, 260);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(sp[0], sp[1], 26, 0, Math.PI * 2); ctx.fill();
  }
  if (sky.day < 0.3) {
    const mp = cam.project([cam.x - sunDir[0] * 300, cam.y + 120, cam.z - sunDir[2] * 300], W, H);
    if (mp[2] > 0) {
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath(); ctx.arc(mp[0], mp[1], 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = sky.top;
      ctx.beginPath(); ctx.arc(mp[0] + 8, mp[1] - 5, 16, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Drifting clouds: soft ellipse clusters pinned far away.
  ctx.fillStyle = `rgba(255,255,255,${0.32 + sky.day * 0.5})`;
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4 + elapsed * 0.004;
    const cx = Math.cos(a) * 230, cz = Math.sin(a) * 230;
    const p = cam.project([cx, 62 + (i % 4) * 7, cz], W, H);
    if (p[2] <= 0) continue;
    const s = 9000 / p[2];
    for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.18, 0.7], [0.85, 0.15, 0.75], [0.2, -0.3, 0.65]]) {
      ctx.beginPath();
      ctx.ellipse(p[0] + ox * s * 1.6, p[1] + oy * s, s * 1.7 * r, s * 0.52 * r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return sky;
}

let terrainGridCache = null;
function addTerrain(list, cam) {
  const step = WORLD.terrainStep, R = WORLD.radius + 22;
  // Vertex heights are computed once on a shared grid and cached for good:
  // the island never changes shape while you play.
  const n = Math.ceil((2 * R) / step) + 1;
  if (!terrainGridCache) {
    const heights = new Float32Array(n * n);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        heights[j * n + i] = groundHeight(-R + i * step, -R + j * step);
      }
    }
    terrainGridCache = heights;
  }
  const heights = terrainGridCache;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const x = -R + i * step, z = -R + j * step;
      const cx = x + step / 2, cz = z + step / 2;
      if (Math.hypot(cx - cam.x, cz - cam.z) > 185) continue;
      const h00 = heights[j * n + i], h10 = heights[j * n + i + 1];
      const h11 = heights[(j + 1) * n + i + 1], h01 = heights[(j + 1) * n + i];
      const hMid = (h00 + h10 + h11 + h01) / 4;
      const colour = PALETTE[biomeAt(cx, cz, hMid)];
      list.quad([x, h00, z], [x + step, h10, z], [x + step, h11, z + step], [x, h01, z + step],
        colour, { depthBias: 0.25, stroke: true });
    }
  }
  // Sea and lake surface with slow-moving light bands.
  list.quad([-260, WORLD.waterY, -260], [260, WORLD.waterY, -260],
    [260, WORLD.waterY, 260], [-260, WORLD.waterY, 260],
    PALETTE.water, { alpha: 0.8, flat: true, depthBias: 0.15 });
}

let roadFaceCache = null;
function addRoad(list) {
  if (roadFaceCache) { list.faces.push(...roadFaceCache); return; }
  const built = new FaceList();
  buildRoad(built);
  roadFaceCache = built.faces;
  list.faces.push(...roadFaceCache);
}

function buildRoad(list) {
  const width = 2.1;
  for (let i = 0; i < ROAD_SAMPLES.length; i += 1) {
    const [x0, z0] = ROAD_SAMPLES[i];
    const [x1, z1] = ROAD_SAMPLES[(i + 1) % ROAD_SAMPLES.length];
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * width, nz = (dx / len) * width;
    const y = (x, z) => groundHeight(x, z) + 0.16;
    list.quad([x0 - nx * 1.18, y(x0 - nx * 1.18, z0 - nz * 1.18), z0 - nz * 1.18],
      [x0 + nx * 1.18, y(x0 + nx * 1.18, z0 + nz * 1.18), z0 + nz * 1.18],
      [x1 + nx * 1.18, y(x1 + nx * 1.18, z1 + nz * 1.18), z1 + nz * 1.18],
      [x1 - nx * 1.18, y(x1 - nx * 1.18, z1 - nz * 1.18), z1 - nz * 1.18],
      PALETTE.roadEdge, { flat: true, depthBias: 0.1, stroke: true });
    list.quad([x0 - nx, y(x0 - nx, z0 - nz), z0 - nz],
      [x0 + nx, y(x0 + nx, z0 + nz), z0 + nz],
      [x1 + nx, y(x1 + nx, z1 + nz), z1 + nz],
      [x1 - nx, y(x1 - nx, z1 - nz), z1 - nz],
      i % 10 < 5 ? PALETTE.road : '#d3b57c', { flat: true, depthBias: 0.05, stroke: true });
  }
}

function addHouse(list, house, night) {
  const { x, z, h, rot, w, d, tall } = house;
  addShadow(list, x, h, z, w * 0.75);
  addBox(list, x, h, z, w, tall, d, rot, PALETTE.cream);
  addBox(list, x, h, z, w * 1.02, 0.5, d * 1.02, rot, PALETTE.woodDark);
  addRoof(list, x, h + tall, z, w, tall * 0.62, d, rot, PALETTE[house.roof]);
  // Door and glowing windows on the front face.
  const fx = Math.sin(rot), fz = Math.cos(rot);
  const rx = Math.cos(rot), rz = -Math.sin(rot);
  const front = (side, up, ww, hh, colour, glow) => {
    const cx = x + fx * (d / 2 + 0.06) + rx * side;
    const cz = z + fz * (d / 2 + 0.06) + rz * side;
    list.quad(
      [cx - rx * ww / 2, h + up, cz - rz * ww / 2],
      [cx + rx * ww / 2, h + up, cz + rz * ww / 2],
      [cx + rx * ww / 2, h + up + hh, cz + rz * ww / 2],
      [cx - rx * ww / 2, h + up + hh, cz - rz * ww / 2],
      colour, { glow, flat: true });
  };
  front(0, 0, 1.0, 1.9, PALETTE.woodDark, false);
  front(-w * 0.3, 1.5, 0.85, 0.85, night ? '#ffd97a' : '#9fc6d8', night);
  front(w * 0.3, 1.5, 0.85, 0.85, night ? '#ffd97a' : '#9fc6d8', night);
  // Chimney with a wisp of smoke handled by particles in main.
  addBox(list, x + rx * w * 0.28, h + tall + tall * 0.4, z + rz * w * 0.28,
    0.55, 1.1, 0.55, rot, '#9a8f8a');
}

function addTree(list, tree) {
  const { x, z, h, s, v } = tree;
  addShadow(list, x, h, z, 1.5 * s);
  addCylinder(list, x, h, z, 0.24 * s, 0.16 * s, 1.5 * s, PALETTE.woodDark, 5);
  if (v < 0.62) { // pine: stacked cones
    const green = v < 0.3 ? '#2f6e3e' : '#3c7f47';
    addCone(list, x, h + 1.1 * s, z, 1.65 * s, 2.9 * s, green, 7);
    addCone(list, x, h + 2.7 * s, z, 1.2 * s, 2.4 * s, shade(green, 1.12).startsWith('#') ? green : green, 7);
    addCone(list, x, h + 4.2 * s, z, 0.72 * s, 1.7 * s, '#4c9455', 7);
  } else { // round orchard tree
    const green = v < 0.82 ? '#5da24e' : '#7ab648';
    addCone(list, x, h + 1.3 * s, z, 1.9 * s, 2.2 * s, green, 8);
    addCone(list, x, h + 2.9 * s, z, 1.35 * s, 1.9 * s, '#6cb457', 8);
    if (v > 0.9) addCrystal(list, x + 0.8 * s, h + 2.4 * s, z, 0.22, 0.4, '#e4572e');
  }
}

function addBellTower(list, bell, lit, isTarget, elapsed) {
  const h = groundHeight(bell.x, bell.z);
  addShadow(list, bell.x, h, bell.z, 2.6);
  addCylinder(list, bell.x, h, bell.z, 2.3, 2.5, 0.5, '#b8a888', 10);
  for (const [ox, oz] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]]) {
    addBox(list, bell.x + ox, h + 0.4, bell.z + oz, 0.42, 4.6, 0.42, 0, PALETTE.wood);
  }
  addRoof(list, bell.x, h + 5.0, bell.z, 4.6, 1.9, 4.6, 0, lit ? PALETTE.gold : PALETTE.roofRed);
  addCrystal(list, bell.x, h + 7.3, bell.z, 0.55, elapsed * 0.8,
    lit ? '#ffe27a' : '#c9c2b4');
  // The bell itself: golden cone with a clapper, swinging gently when lit.
  const swing = lit ? Math.sin(elapsed * 2.2) * 0.35 : 0;
  addCone(list, bell.x + swing, h + 2.7, bell.z, 0.95, 1.5, lit ? PALETTE.gold : '#a89a72', 9,
    { glow: lit });
  addCrystal(list, bell.x + swing, h + 2.45, bell.z, 0.3, 0, lit ? '#fff0a0' : '#8a7f63');
  if (lit || isTarget) {
    const beamH = lit ? 26 : 15 + Math.sin(elapsed * 2.4) * 2;
    list.quad([bell.x - 0.55, h + 6.8, bell.z], [bell.x + 0.55, h + 6.8, bell.z],
      [bell.x + 1.5, h + 6.8 + beamH, bell.z], [bell.x - 1.5, h + 6.8 + beamH, bell.z],
      lit ? '#ffe9a0' : '#fff6cf', { alpha: lit ? 0.34 : 0.22, glow: true, flat: true });
  }
}

function addLandmarks(list, state) {
  const night = daylightAt(state.timeOfDay) < 0.42;
  // Gullwatch Lighthouse: striped tower, lamp room, rotating beam at night.
  {
    const x = 78, z = 66, h = groundHeight(x, z);
    addShadow(list, x, h, z, 3.4);
    for (let i = 0; i < 5; i++) {
      addCylinder(list, x, h + i * 3.1, z, 2.5 - i * 0.24, 2.26 - i * 0.24, 3.1,
        i % 2 ? '#f4efe2' : '#c0453a', 11);
    }
    addCylinder(list, x, h + 15.5, z, 1.55, 1.55, 1.9, night ? '#ffe9a0' : '#bfe0ea', 9,
      { glow: night });
    addCone(list, x, h + 17.4, z, 2.0, 1.9, PALETTE.roofBlue, 9);
    if (night) {
      const a = state.elapsed * 0.45;
      const ex = x + Math.cos(a) * 55, ez = z + Math.sin(a) * 55;
      list.tri([x, h + 16.4, z], [ex, h + 9, ez - 4], [ex, h + 9, ez + 4],
        '#fff2b0', { alpha: 0.16, glow: true, flat: true });
    }
  }
  // Wheatwind Mill: tapered tower with four turning sails.
  {
    const x = -82, z = 52, h = groundHeight(x, z);
    addShadow(list, x, h, z, 3.6);
    addCylinder(list, x, h, z, 3.1, 2.1, 10.5, PALETTE.cream, 10);
    addCone(list, x, h + 10.5, z, 2.7, 2.6, PALETTE.roofRed, 10);
    const hubY = h + 9.2, hubX = x + 2.6;
    for (let i = 0; i < 4; i++) {
      const a = state.elapsed * 0.55 + (i * Math.PI) / 2;
      const ex = hubX, ey = hubY + Math.sin(a) * 6.4, ez = z + Math.cos(a) * 6.4;
      const px = Math.cos(a) * 0.9, py = Math.sin(a) * 0.9;
      list.quad([hubX, hubY, z], [ex, ey, ez],
        [ex, ey + py, ez + px], [hubX, hubY + py * 0.2, z + px * 0.2],
        '#f7efdc', { flat: false });
      list.quad([hubX, hubY, z], [ex, ey, ez],
        [ex, ey, ez], [hubX, hubY, z], PALETTE.woodDark, { flat: true });
    }
    addCrystal(list, hubX, hubY, z, 0.5, 0, PALETTE.woodDark);
  }
  // Starfall Observatory: stone drum, copper dome, telescope.
  {
    const x = 66, z = -60, h = groundHeight(x, z);
    addShadow(list, x, h, z, 4.2);
    addCylinder(list, x, h, z, 4.0, 3.7, 5.2, '#a89f96', 11);
    addCone(list, x, h + 5.2, z, 4.1, 3.4, '#4a7d8c', 11);
    addBox(list, x + 2.4, h + 7.4, z - 1.5, 0.8, 0.8, 4.6, 0.7, '#d8c9a0');
    addCrystal(list, x, h + 9.3, z, 0.55, state.elapsed, '#bfe6ff');
  }
  // Sunmarket stalls: striped canopies over crates.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const x = 34 + Math.cos(a) * 9.5, z = 66 + Math.sin(a) * 9.5;
    const h = groundHeight(x, z);
    addBox(list, x, h, z, 3.2, 1.15, 2.0, -a, PALETTE.wood);
    addRoof(list, x, h + 2.35, z, 3.8, 1.05, 2.7, -a,
      ['#e4572e', '#2e8f86', '#e9b44c', '#7a5fb0'][i % 4]);
    for (const [ox, oz] of [[-1.5, -0.9], [1.5, -0.9], [1.5, 0.9], [-1.5, 0.9]]) {
      const c = Math.cos(-a), s = Math.sin(-a);
      addBox(list, x + ox * c - oz * s, h, z + ox * s + oz * c, 0.18, 2.4, 0.18, 0, PALETTE.woodDark);
    }
    addCrystal(list, x, h + 1.55, z, 0.34, i, ['#e4572e', '#f5c542', '#7ac74f'][i % 3]);
  }
  // Old stone bridge over the village pond inlet.
  {
    const x = -30, z = 26;
    for (let i = -4; i <= 4; i++) {
      const bx = x + i * 1.7, by = groundHeight(bx, z) + 1.15 - Math.abs(i) * 0.13;
      addBox(list, bx, by, z, 1.75, 0.42, 3.6, 0, '#a49a8c');
      addBox(list, bx, by + 0.42, z - 1.65, 1.75, 0.55, 0.28, 0, '#8d8474');
      addBox(list, bx, by + 0.42, z + 1.65, 1.75, 0.55, 0.28, 0, '#8d8474');
    }
  }
  // Frostcap shrine gate near the summit bell.
  {
    const x = -18, z = -82, h = groundHeight(x, z);
    addBox(list, x - 2.6, h, z, 0.6, 5.4, 0.6, 0.4, '#c0453a');
    addBox(list, x + 2.6, h, z, 0.6, 5.4, 0.6, 0.4, '#c0453a');
    addBox(list, x, h + 5.2, z, 7.4, 0.62, 0.8, 0.4, '#c0453a');
    addBox(list, x, h + 3.9, z, 5.8, 0.45, 0.6, 0.4, '#a83a30');
  }
}

// A little hooded courier (or villager) built from boxes and cones, with
// swinging legs and arms, a scarf, backpack and a hand lantern.
export function addCharacter(list, x, groundY, z, heading, walkPhase, moving, colours, lanternLit) {
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const rx = Math.cos(heading), rz = -Math.sin(heading);
  const at = (side, up, fwd) => [x + rx * side + fx * fwd, groundY + up, z + rz * side + fz * fwd];
  addShadow(list, x, groundY, z, 0.85);
  const swing = moving ? Math.sin(walkPhase) * 0.42 : 0;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 0.09 : Math.sin(walkPhase * 0.4) * 0.03;
  // Legs and boots.
  for (const side of [-0.21, 0.21]) {
    const fwd = (side < 0 ? swing : -swing);
    const hip = at(side, 0.92 + bob, 0), foot = at(side, 0.1, fwd);
    list.quad([hip[0] - rx * 0.15, hip[1], hip[2] - rz * 0.15],
      [hip[0] + rx * 0.15, hip[1], hip[2] + rz * 0.15],
      [foot[0] + rx * 0.16, foot[1], foot[2] + rz * 0.16],
      [foot[0] - rx * 0.16, foot[1], foot[2] - rz * 0.16], '#4a4238');
    const boot = at(side, 0.02, fwd + 0.14);
    addBox(list, boot[0], boot[1], boot[2], 0.3, 0.18, 0.52, heading, '#3a2c20');
  }
  // Cloak body, belt, backpack.
  addCone(list, x, groundY + 0.78 + bob, z, 0.62, 1.25, colours.cloak, 8);
  addBox(list, x, groundY + 1.28 + bob, z, 0.78, 0.62, 0.52, heading, colours.cloak);
  addBox(list, x, groundY + 1.22 + bob, z, 0.84, 0.16, 0.58, heading, '#6b4a2a');
  const pack = at(0, 1.34 + bob, -0.42);
  addBox(list, pack[0], pack[1], pack[2], 0.62, 0.78, 0.34, heading, '#b07a3f');
  addCrystal(list, pack[0], pack[1] + 0.95, pack[2], 0.17, walkPhase, PALETTE.gold);
  // Arms; the right hand carries the lantern forward.
  for (const side of [-0.52, 0.52]) {
    const fwd = side > 0 ? 0.38 : (moving ? -swing * 0.8 : 0.05);
    const shoulder = at(side, 1.82 + bob, 0), hand = at(side * 1.08, 1.12 + bob, fwd);
    list.quad([shoulder[0] - rx * 0.14, shoulder[1], shoulder[2] - rz * 0.14],
      [shoulder[0] + rx * 0.14, shoulder[1], shoulder[2] + rz * 0.14],
      [hand[0] + rx * 0.13, hand[1], hand[2] + rz * 0.13],
      [hand[0] - rx * 0.13, hand[1], hand[2] - rz * 0.13], colours.cloak);
    addCrystal(list, hand[0], hand[1] - 0.08, hand[2], 0.15, 0, '#f2c49b');
    if (side > 0) {
      addBox(list, hand[0], hand[1] - 0.62, hand[2], 0.34, 0.44, 0.34, heading, '#54432c');
      addCrystal(list, hand[0], hand[1] - 0.4, hand[2], 0.2, walkPhase * 0.7,
        lanternLit ? '#ffd97a' : '#cfe4ea');
    }
  }
  // Head, hood and scarf.
  const head = at(0, 1.98 + bob, 0.02);
  addBox(list, head[0], head[1], head[2], 0.52, 0.56, 0.52, heading, '#f2c49b');
  addCone(list, x - fx * 0.05, groundY + 2.34 + bob, z - fz * 0.05, 0.48, 0.72, colours.cloak, 8);
  addBox(list, x, groundY + 1.9 + bob, z, 0.66, 0.2, 0.66, heading, colours.scarf);
  const tail = at(0.3, 1.55 + bob, -0.34);
  addBox(list, tail[0], tail[1], tail[2], 0.24, 0.62, 0.1, heading + 0.3, colours.scarf);
}

// The solar cart: wooden bed, big spoked wheels, striped canopy, crates and
// a front lantern. Crossing the whole vale by cart is the fast route.
export function addCart(list, cart, elapsed) {
  const { x, z, heading } = cart;
  const groundY = groundHeight(x, z);
  const fx = Math.sin(heading), fz = Math.cos(heading);
  const rx = Math.cos(heading), rz = -Math.sin(heading);
  const at = (side, up, fwd) => [x + rx * side + fx * fwd, groundY + up, z + rz * side + fz * fwd];
  addShadow(list, x, groundY, z, 2.3);
  const bed = at(0, 0.95, 0);
  addBox(list, bed[0], bed[1], bed[2], 2.3, 0.5, 3.7, heading, PALETTE.wood);
  const railL = at(-1.12, 1.45, 0), railR = at(1.12, 1.45, 0);
  addBox(list, railL[0], railL[1], railL[2], 0.16, 0.65, 3.7, heading, PALETTE.woodDark);
  addBox(list, railR[0], railR[1], railR[2], 0.16, 0.65, 3.7, heading, PALETTE.woodDark);
  const bench = at(0, 1.5, 1.05);
  addBox(list, bench[0], bench[1], bench[2], 2.0, 0.35, 0.8, heading, '#a06a38');
  const crate = at(-0.45, 1.45, -1.05);
  addBox(list, crate[0], crate[1], crate[2], 1.05, 0.95, 1.05, heading + 0.12, '#b07a3f');
  const crate2 = at(0.55, 1.45, -1.15);
  addBox(list, crate2[0], crate2[1], crate2[2], 0.85, 0.75, 0.85, heading - 0.1, '#96662f');
  addCrystal(list, crate[0], crate[1] + 1.25, crate[2], 0.3, elapsed, PALETTE.gold);
  // Canopy on four posts.
  for (const [side, fwd] of [[-1.05, 1.6], [1.05, 1.6], [-1.05, -1.6], [1.05, -1.6]]) {
    const p = at(side, 1.45, fwd);
    addBox(list, p[0], p[1], p[2], 0.16, 1.9, 0.16, heading, PALETTE.woodDark);
  }
  const canopy = at(0, 3.35, 0);
  addRoof(list, canopy[0], canopy[1], canopy[2], 2.9, 0.85, 4.1, heading, '#2e8f86');
  // Wheels: tyre discs approximated by short cylinders turned sideways.
  for (const [side, fwd, r] of [[-1.25, 1.25, 0.72], [1.25, 1.25, 0.72], [-1.25, -1.25, 0.85], [1.25, -1.25, 0.85]]) {
    const c = at(side, r, fwd);
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + cart.wheelSpin;
      pts.push([c[0] + fx * Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + fz * Math.cos(a) * r]);
    }
    list.add(pts, '#4a3421', { flat: true });
    addCrystal(list, c[0], c[1], c[2], 0.2, cart.wheelSpin, '#d8b878');
  }
  const lamp = at(0, 2.0, 2.05);
  addCrystal(list, lamp[0], lamp[1], lamp[2], 0.3, elapsed * 1.4, '#ffd97a');
}

function paintFaces(ctx, W, H, cam, list, sky) {
  const drawn = [];
  for (const face of list.faces) {
    let depth = 0;
    const pts = [];
    let behind = false;
    for (const p of face.pts) {
      const s = cam.project(p, W, H);
      if (s[2] < 1.2) { behind = true; break; }
      pts.push(s); depth += s[2];
    }
    if (behind) continue;
    depth = depth / face.pts.length + face.depthBias;
    if (depth > 360) continue;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [sx, sy] of pts) {
      minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
    }
    if (maxX < -80 || minX > W + 80 || maxY < -80 || minY > H + 80) continue;
    drawn.push({ face, pts, depth });
  }
  drawn.sort((a, b) => b.depth - a.depth);
  const fogColour = sky.low;
  for (const { face, pts, depth } of drawn) {
    let colour = face.color;
    if (!face.flat && colour.startsWith('#')) {
      colour = shade(colour, faceLight(face.pts) * (0.38 + 0.72 * sky.day));
    } else if (colour.startsWith('#')) {
      colour = shade(colour, 0.42 + 0.68 * sky.day);
    }
    const fog = Math.max(0, Math.min(0.46, (depth - 95) / 300));
    ctx.globalAlpha = face.alpha;
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
    if (face.stroke) ctx.stroke();
    if (fog > 0.02 && !face.glow) {
      ctx.globalAlpha = fog * face.alpha;
      ctx.fillStyle = fogColour;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawLabels(ctx, W, H, cam, state) {
  ctx.textAlign = 'center';
  for (const mark of LANDMARKS) {
    const d = Math.hypot(mark.x - state.player.x, mark.z - state.player.z);
    if (d > 105 || d < 9) continue;
    const y = groundHeight(mark.x, mark.z) + (mark.kind === 'lighthouse' ? 21 : 11);
    const p = cam.project([mark.x, y, mark.z], W, H);
    if (p[2] <= 0 || p[0] < 60 || p[0] > W - 60 || p[1] < 40 || p[1] > H - 60) continue;
    ctx.font = '600 15px Georgia, serif';
    const w = ctx.measureText(mark.name).width + 18;
    ctx.fillStyle = 'rgba(24,34,44,0.55)';
    ctx.beginPath(); ctx.roundRect(p[0] - w / 2, p[1] - 13, w, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.fillText(mark.name, p[0], p[1] + 4);
  }
  // Golden target marker over the current bell.
  const bell = BELLS[state.questIndex];
  if (bell && !state.finished) {
    const y = groundHeight(bell.x, bell.z) + 10.5 + Math.sin(state.elapsed * 2.6) * 0.7;
    const p = cam.project([bell.x, y, bell.z], W, H);
    if (p[2] > 0) {
      const d = Math.round(Math.hypot(bell.x - state.player.x, bell.z - state.player.z));
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - 15); ctx.lineTo(p[0] + 11, p[1]); ctx.lineTo(p[0], p[1] + 15);
      ctx.lineTo(p[0] - 11, p[1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5410'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = '700 16px Georgia, serif';
      ctx.fillStyle = '#fff7e0';
      ctx.strokeStyle = 'rgba(24,34,44,0.8)';
      ctx.strokeText(`${bell.place} · ${d}m`, p[0], p[1] - 24);
      ctx.fillText(`${bell.place} · ${d}m`, p[0], p[1] - 24);
    }
  }
}

function drawParticles(ctx, W, H, cam, state) {
  for (const particle of state.particles) {
    const p = cam.project([particle.x, particle.y, particle.z], W, H);
    if (p[2] <= 0) continue;
    const r = Math.max(1.2, (particle.size * 320) / p[2]);
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life));
    ctx.fillStyle = particle.colour;
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Birds circling the lake.
  ctx.strokeStyle = 'rgba(40,55,70,0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const a = state.elapsed * 0.07 + i * 0.9;
    const bx = 18 + Math.cos(a) * (26 + i * 3), bz = 8 + Math.sin(a) * (26 + i * 3);
    const p = cam.project([bx, 26 + Math.sin(state.elapsed + i) * 1.6, bz], W, H);
    if (p[2] <= 0) continue;
    const flap = Math.sin(state.elapsed * 6 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(p[0] - 9, p[1] + flap); ctx.lineTo(p[0], p[1]); ctx.lineTo(p[0] + 9, p[1] + flap);
    ctx.stroke();
  }
}

export function renderScene(ctx, W, H, cam, state) {
  const sky = drawSky(ctx, W, H, cam, state.timeOfDay, state.elapsed);
  const list = new FaceList();
  // Distant peaks ring the island so the horizon always has landmarks.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.35;
    const x = Math.cos(a) * 272, z = Math.sin(a) * 272;
    addCone(list, x, -4, z, 46 + (i % 3) * 12, 36 + (i % 4) * 8,
      i % 2 ? '#6f8dab' : '#7f9db8', 7, { flat: true });
    addCone(list, x, 20 + (i % 4) * 8, z, 13 + (i % 3) * 3, 14, '#eef4fa', 7, { flat: true });
  }
  addTerrain(list, cam);
  addRoad(list);
  addLandmarks(list, state);
  const night = sky.day < 0.42;
  for (const house of HOUSES) {
    if (Math.hypot(house.x - cam.x, house.z - cam.z) < 175) addHouse(list, house, night);
  }
  BELLS.forEach((bell, i) => addBellTower(list, bell, state.bellsLit[i],
    i === state.questIndex && !state.finished, state.elapsed));
  for (const tree of TREES) {
    if (Math.hypot(tree.x - cam.x, tree.z - cam.z) < 140) {
      if (!tree.faceCache) {
        const built = new FaceList();
        addTree(built, tree);
        tree.faceCache = built.faces;
      }
      list.faces.push(...tree.faceCache);
    }
  }
  for (const rock of ROCKS) {
    if (Math.hypot(rock.x - cam.x, rock.z - cam.z) < 130) {
      addCone(list, rock.x, rock.h - 0.3, rock.z, 1.1 * rock.s, 1.5 * rock.s, PALETTE.rock, 6);
    }
  }
  for (const flower of FLOWERS) {
    if (Math.hypot(flower.x - cam.x, flower.z - cam.z) < 48) {
      addCrystal(list, flower.x, flower.h + 0.42, flower.z, 0.2,
        flower.rot, ['#f28bb4', '#ffd97a', '#ffffff', '#c39bd3'][Math.floor(flower.v * 4)]);
    }
  }
  for (const lamp of LAMPS) {
    if (Math.hypot(lamp.x - cam.x, lamp.z - cam.z) < 120) {
      addBox(list, lamp.x, lamp.h, lamp.z, 0.2, 3.1, 0.2, 0, PALETTE.woodDark);
      addCrystal(list, lamp.x, lamp.h + 3.35, lamp.z, 0.34, state.elapsed,
        night ? '#ffd97a' : '#e8e2cc');
    }
  }
  for (const shard of SHARDS) {
    if (shard.taken) continue;
    if (Math.hypot(shard.x - cam.x, shard.z - cam.z) < 110) {
      addCrystal(list, shard.x, shard.h + 1.5 + Math.sin(state.elapsed * 2 + shard.id) * 0.3,
        shard.z, 0.55, state.elapsed * 1.6 + shard.id, '#9be7ff');
    }
  }
  for (const npc of NPCS) {
    addCharacter(list, npc.x, groundHeight(npc.x, npc.z), npc.z,
      Math.atan2(state.player.x - npc.x, state.player.z - npc.z),
      state.elapsed * 2 + npc.x, false, { cloak: npc.color, scarf: '#f2e4c4' }, night);
  }
  addCart(list, state.cart, state.elapsed);
  if (state.mode === 'foot') {
    addCharacter(list, state.player.x, state.player.y, state.player.z, state.player.heading,
      state.player.walkPhase, state.player.moving,
      { cloak: PALETTE.cloak, scarf: PALETTE.scarf }, true);
  } else {
    // Courier seated on the cart bench, lantern held high.
    const fx = Math.sin(state.cart.heading), fz = Math.cos(state.cart.heading);
    addCharacter(list, state.cart.x + fx * 1.05, groundHeight(state.cart.x, state.cart.z) + 1.55,
      state.cart.z + fz * 1.05, state.cart.heading, state.elapsed * 3, false,
      { cloak: PALETTE.cloak, scarf: PALETTE.scarf }, true);
  }
  paintFaces(ctx, W, H, cam, list, sky);
  drawParticles(ctx, W, H, cam, state);
  drawLabels(ctx, W, H, cam, state);
}
