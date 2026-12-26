// Lantern Vale — the island itself: terrain heights, the golden road loop,
// seven bell landmarks, villages, forests and everything scattered between.
import { WORLD } from './config.js';

// Deterministic RNG so every visit (and every screenshot) sees the same vale.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function gauss(x, z, cx, cz, r, h) {
  const dx = x - cx, dz = z - cz;
  return h * Math.exp(-(dx * dx + dz * dz) / (r * r));
}

// Terrain height: an island bowl with a lake basin, a snowy north peak,
// a lighthouse hill in the south-east and a flat village green in the west.
export function groundHeight(x, z) {
  const d = Math.hypot(x, z);
  let h = 2.2;
  h += gauss(x, z, -18, -86, 34, 17);      // Frostcap peak (north)
  h += gauss(x, z, 74, 62, 30, 10.5);      // Lighthouse hill (south-east)
  h += gauss(x, z, -78, 58, 26, 7.5);      // Windmill rise (south-west)
  h += gauss(x, z, 62, -58, 28, 8.5);      // Observatory crag (north-east)
  h += gauss(x, z, -64, -34, 24, 5.5);     // Pinewood knoll (west)
  h += gauss(x, z, 6, 88, 26, 4.5);        // South meadow swell
  h += 1.1 * Math.sin(x * 0.045) * Math.cos(z * 0.05);
  h += 0.55 * Math.sin(x * 0.13 + z * 0.07);
  h -= gauss(x, z, 18, 8, 30, 6.4);        // Mirror Lake basin (centre-east)
  h -= gauss(x, z, -30, 26, 13, 2.6);      // village pond dip
  // Flatten the village green and the market square.
  const village = smooth(30, 13, Math.hypot(x + 52, z - 6));
  h = h * (1 - village) + 2.0 * village;
  const market = smooth(22, 10, Math.hypot(x - 34, z - 66));
  h = h * (1 - market) + 2.6 * market;
  // Island edge falls into the sea.
  h -= smooth(WORLD.radius - 16, WORLD.radius + 26, d) * 9;
  return h;
}

export function biomeAt(x, z, h) {
  if (h < WORLD.waterY + 0.55) return 'sand';
  if (h > 13.5) return 'snow';
  if (h > 9.5) return 'rock';
  const n = Math.sin(x * 0.21) * Math.cos(z * 0.17) + Math.sin((x + z) * 0.06);
  if (n > 0.85) return 'forest';
  if (n < -0.9) return 'grassDry';
  return n > 0.1 ? 'meadow' : 'grass';
}

// The golden road: a closed loop visiting every landmark, drawn as a ribbon
// and used for the minimap route, cart speed and the quest guide line.
export const ROAD_POINTS = [
  [-52, 14], [-40, 34], [-16, 52], [10, 62], [34, 66], [56, 66],
  [72, 58], [66, 38], [52, 22], [46, 2], [52, -22], [62, -44],
  [58, -66], [36, -78], [8, -84], [-18, -78], [-40, -62], [-56, -42],
  [-66, -20], [-64, 2], [-58, 10],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t
    + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
    + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export const ROAD_SAMPLES = (() => {
  const pts = [];
  const n = ROAD_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = ROAD_POINTS[(i - 1 + n) % n], p1 = ROAD_POINTS[i];
    const p2 = ROAD_POINTS[(i + 1) % n], p3 = ROAD_POINTS[(i + 2) % n];
    for (let s = 0; s < 10; s++) pts.push(catmullRom(p0, p1, p2, p3, s / 10));
  }
  return pts;
})();

export function distanceToRoad(x, z) {
  let best = Infinity;
  for (const [rx, rz] of ROAD_SAMPLES) {
    const d = (x - rx) * (x - rx) + (z - rz) * (z - rz);
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// The seven bells: the quest chain. Each bell stands at a named landmark and
// lighting one points the golden route at the next.
export const BELLS = [
  { id: 'village', name: 'Ember Village Bell', place: 'Ember Village', x: -52, z: 6,
    task: 'Ring the village bell to wake the vale.',
    hint: 'Follow the golden road west to the village green.' },
  { id: 'market', name: 'Market Bell', place: 'Sunmarket', x: 34, z: 66,
    task: 'Light the market bell above the stalls.',
    hint: 'The road runs south past Mirror Lake to Sunmarket.' },
  { id: 'lighthouse', name: 'Lighthouse Bell', place: 'Gullwatch Lighthouse', x: 74, z: 62,
    task: 'Climb Gullwatch hill and light the sea bell.',
    hint: 'East along the coast road, up the lighthouse hill.' },
  { id: 'observatory', name: 'Observatory Bell', place: 'Starfall Observatory', x: 62, z: -56,
    task: 'Wake the observatory bell under the stars.',
    hint: 'North up the east road to the observatory crag.' },
  { id: 'frostcap', name: 'Frostcap Bell', place: 'Frostcap Shrine', x: -14, z: -74,
    task: 'Cross the snowline and ring the Frostcap bell.',
    hint: 'The high north road climbs toward the white peak.' },
  { id: 'pinewood', name: 'Pinewood Bell', place: 'Pinewood Hollow', x: -64, z: -32,
    task: 'Find the hollow bell deep in the pines.',
    hint: 'South-west down the forest road into Pinewood.' },
  { id: 'windmill', name: 'Windmill Bell', place: 'Wheatwind Mill', x: -78, z: 56,
    task: 'Light the last bell as the mill sails turn.',
    hint: 'The road ends at Wheatwind Mill on the south-west rise.' },
];

export const LANDMARKS = [
  { name: 'Ember Village', x: -52, z: 6, kind: 'village' },
  { name: 'Mirror Lake', x: 18, z: 8, kind: 'lake' },
  { name: 'Sunmarket', x: 34, z: 66, kind: 'market' },
  { name: 'Gullwatch Lighthouse', x: 74, z: 62, kind: 'lighthouse' },
  { name: 'Starfall Observatory', x: 62, z: -56, kind: 'observatory' },
  { name: 'Frostcap Peak', x: -18, z: -86, kind: 'peak' },
  { name: 'Pinewood Hollow', x: -64, z: -32, kind: 'forest' },
  { name: 'Wheatwind Mill', x: -78, z: 56, kind: 'windmill' },
  { name: 'Old Stone Bridge', x: -30, z: 26, kind: 'bridge' },
];

const rng = mulberry32(20261224);

function scatter(count, accept) {
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * (WORLD.radius - 6);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = groundHeight(x, z);
    if (accept(x, z, h)) out.push({ x, z, h, s: 0.75 + rng() * 0.7, rot: rng() * Math.PI * 2, v: rng() });
  }
  return out;
}

const clearOfRoad = (x, z) => distanceToRoad(x, z) > 4.2;
const clearOfBells = (x, z) => BELLS.every((b) => Math.hypot(x - b.x, z - b.z) > 7);

export const TREES = scatter(340, (x, z, h) =>
  h > WORLD.waterY + 0.8 && h < 12.5 && clearOfRoad(x, z) && clearOfBells(x, z)
  && Math.hypot(x + 52, z - 6) > 15 && Math.hypot(x - 34, z - 66) > 13);
export const ROCKS = scatter(90, (x, z, h) => h > WORLD.waterY + 0.2 && clearOfRoad(x, z));
export const FLOWERS = scatter(420, (x, z, h) =>
  h > WORLD.waterY + 0.7 && h < 10 && clearOfRoad(x, z));
export const LAMPS = ROAD_SAMPLES.filter((_, i) => i % 14 === 0)
  .map(([x, z], i) => ({ x: x + (i % 2 ? 3.4 : -3.4), z, h: groundHeight(x, z) }));

// Houses ring the village green and the market square; roofs alternate colours.
function houseRing(cx, cz, count, radius) {
  const houses = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rng() * 0.35;
    const x = cx + Math.cos(a) * radius * (0.85 + rng() * 0.4);
    const z = cz + Math.sin(a) * radius * (0.85 + rng() * 0.4);
    houses.push({ x, z, h: groundHeight(x, z), rot: -a + Math.PI / 2,
      w: 4.1 + rng() * 2.0, d: 3.7 + rng() * 1.5, tall: 2.7 + rng() * 1.3,
      roof: i % 3 === 0 ? 'roofBlue' : 'roofRed' });
  }
  return houses;
}
export const HOUSES = [...houseRing(-52, 6, 11, 17), ...houseRing(34, 66, 7, 15),
  { x: 8, z: -70, h: groundHeight(8, -70), rot: 0.6, w: 5.4, d: 4.4, tall: 3.4, roof: 'roofBlue' },
  { x: -44, z: 44, h: groundHeight(-44, 44), rot: -0.4, w: 5, d: 4.2, tall: 3.2, roof: 'roofRed' }];

export const NPCS = [
  { name: 'Mira the Baker', x: -47, z: 11, color: '#c95d7b', line: 'Seven bells, courier! Ring them all before the vale sleeps.' },
  { name: 'Old Fen', x: -57, z: 2, color: '#5b7a99', line: 'Take my cart by the green. Roads are kind to wheels.' },
  { name: 'Pippa', x: 30, z: 61, color: '#e0a458', line: 'Sunmarket sells nothing today — the bell decides the fair!' },
  { name: 'Keeper Sol', x: 70, z: 57, color: '#7a6fc0', line: 'Gullwatch light guides every boat home. Ring it bright.' },
  { name: 'Astrid', x: 58, z: -51, color: '#4a9e8f', line: 'The observatory bell only sings when the stars can hear.' },
  { name: 'Bram', x: -60, z: -27, color: '#8a6d3b', line: 'Pinewood hides its bell. Follow the lantern posts.' },
];

// Star shards: optional collectibles sprinkled along and off the route.
export const SHARDS = scatter(36, (x, z, h) => h > WORLD.waterY + 0.6 && h < 15)
  .map((s, i) => ({ ...s, id: i, taken: false }));
