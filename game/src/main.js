// Lantern Vale — The Seven Bells. An original open-world game: cross a whole
// island valley on foot or by cart, follow the golden road between seven
// landmarks, talk to villagers, gather star shards and light every bell.
// Entry point: game state, movement, driving, quests and the frame loop.
import { WORLD, PLAYER, CART } from './config.js';
import { groundHeight, distanceToRoad, BELLS, NPCS, SHARDS, HOUSES, TREES } from './world.js';
import { Camera, renderScene, daylightAt } from './render.js';
import { drawHud, drawTitle, drawVictory } from './hud.js';
import { Input } from './input.js';
import { ValeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const audio = new ValeAudio();
const camera = new Camera();

function freshState() {
  SHARDS.forEach((s) => { s.taken = false; });
  return {
    phase: 'title',            // title -> play -> victory overlay stays explorable
    elapsed: 0,
    timeOfDay: WORLD.startTime,
    clockLabel: '🌅 Morning',
    player: { x: -48, z: 15, y: groundHeight(-48, 15), heading: 1.35,
      vy: 0, moving: false, walkPhase: 0, speed: 0 },
    cart: { x: -43.5, z: 18.5, heading: 1.15, speed: 0, wheelSpin: 0 },
    mode: 'foot',
    cameraYaw: 1.35,
    bellsLit: BELLS.map(() => false),
    questIndex: 0,
    finished: false,
    finishTime: 0,
    score: 0,
    shardsCollected: 0,
    stamina: PLAYER.staminaMax,
    particles: [],
    prompt: null,
    dialogue: null,
    toast: null,
    mapOpen: false,
    paused: false,
    frozen: false,
    stepTimer: 0,
    victoryAt: 0,
  };
}
let state = freshState();

function toast(text, seconds = 3.4) {
  state.toast = { text, until: state.elapsed + seconds };
  statusEl.textContent = text;
}

function burst(x, y, z, colour, count = 42, spread = 5) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 1.5 + Math.random() * spread;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * v, vy: 3 + Math.random() * 5, vz: Math.sin(a) * v,
      life: 1, decay: 0.45 + Math.random() * 0.5,
      size: 0.14 + Math.random() * 0.22, colour,
    });
  }
}

function clockLabel(t) {
  if (t < 0.06 || t > 0.94) return '🌅 Dawn';
  if (t < 0.2) return '🌄 Morning';
  if (t < 0.34) return '☀️ Midday';
  if (t < 0.46) return '🌤️ Afternoon';
  if (t < 0.56) return '🌇 Dusk';
  return '🌙 Night';
}

function collide(x, z, radius) {
  // Island bounds and deep water block both feet and wheels.
  if (Math.hypot(x, z) > WORLD.radius - 2) return true;
  const onBridge = Math.abs(z - 26) < 2.4 && x > -38 && x < -22;
  if (groundHeight(x, z) < WORLD.waterY - 0.55 && !onBridge) return true;
  for (const house of HOUSES) {
    if (Math.hypot(x - house.x, z - house.z) < house.w * 0.58 + radius) return true;
  }
  for (const bell of BELLS) {
    if (Math.hypot(x - bell.x, z - bell.z) < 1.7 + radius) return true;
  }
  if (Math.hypot(x - 78, z - 66) < 3.4 + radius) return true;   // lighthouse
  if (Math.hypot(x + 82, z - 52) < 3.8 + radius) return true;   // windmill
  if (Math.hypot(x - 66, z + 60) < 4.6 + radius) return true;   // observatory
  for (const tree of TREES) {
    if (Math.abs(tree.x - x) > 2 || Math.abs(tree.z - z) > 2) continue;
    if (Math.hypot(x - tree.x, z - tree.z) < 0.62 * tree.s + radius) return true;
  }
  return false;
}

function tryMove(entity, dx, dz, radius) {
  if (!collide(entity.x + dx, entity.z + dz, radius)) {
    entity.x += dx; entity.z += dz;
  } else if (!collide(entity.x + dx, entity.z, radius)) {
    entity.x += dx;
  } else if (!collide(entity.x, entity.z + dz, radius)) {
    entity.z += dz;
  }
}

function angleLerp(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * Math.min(1, t);
}

function updateFoot(dt) {
  const p = state.player;
  const { forward, strafe } = input.moveAxes();
  const sprinting = input.down('shift') && state.stamina > 1 && forward !== 0;
  const speed = sprinting ? PLAYER.runSpeed : PLAYER.walkSpeed;
  state.stamina = Math.max(0, Math.min(PLAYER.staminaMax,
    state.stamina + (sprinting ? -26 : 17) * dt));
  p.moving = forward !== 0 || strafe !== 0;
  if (p.moving) {
    const moveYaw = camera.yaw + Math.atan2(-strafe, forward);
    p.heading = angleLerp(p.heading, moveYaw, dt * 10);
    const groundY = groundHeight(p.x, p.z);
    const aheadY = groundHeight(p.x + Math.sin(p.heading) * 2, p.z + Math.cos(p.heading) * 2);
    const slopeFactor = Math.max(0.45, 1 - Math.max(0, aheadY - groundY) * 0.22);
    const inShallows = groundY < WORLD.waterY + 0.25;
    const v = speed * slopeFactor * (inShallows ? 0.55 : 1);
    p.speed = v;
    tryMove(p, Math.sin(moveYaw) * v * dt, Math.cos(moveYaw) * v * dt, 0.45);
    p.walkPhase += dt * (sprinting ? 13 : 9.5);
    state.stepTimer -= dt;
    if (state.stepTimer <= 0 && p.vy === 0) {
      state.stepTimer = sprinting ? 0.27 : 0.38;
      audio.footstep(sprinting);
      if (inShallows) burst(p.x, WORLD.waterY + 0.25, p.z, '#bfe6f5', 5, 1.2);
    }
  } else {
    p.speed = 0;
  }
  // Jump and gravity, landing back on the terrain.
  const groundY = groundHeight(p.x, p.z);
  if (input.justPressed(' ') && p.y <= groundY + 0.05) {
    p.vy = PLAYER.jumpSpeed;
    audio.jump();
  }
  p.vy -= PLAYER.gravity * dt;
  p.y += p.vy * dt;
  if (p.y <= groundY) {
    if (p.vy < -4) audio.land();
    p.y = groundY;
    p.vy = 0;
  }
}

function updateCart(dt) {
  const cart = state.cart;
  const { forward, strafe } = input.moveAxes();
  const onRoad = distanceToRoad(cart.x, cart.z) < 3.4;
  const top = onRoad ? CART.topSpeed : CART.offRoadSpeed;
  if (forward > 0) cart.speed += CART.accel * dt;
  else if (forward < 0) cart.speed -= (cart.speed > 0.5 ? CART.brake : CART.accel * 0.55) * dt;
  else cart.speed -= cart.speed * 0.55 * dt;
  cart.speed = Math.max(-8, Math.min(top, cart.speed));
  if (Math.abs(cart.speed) > 0.4) {
    cart.heading += -strafe * CART.turnSpeed * dt * Math.sign(cart.speed)
      * Math.min(1, Math.abs(cart.speed) / 7);
  }
  const dx = Math.sin(cart.heading) * cart.speed * dt;
  const dz = Math.cos(cart.heading) * cart.speed * dt;
  const beforeX = cart.x, beforeZ = cart.z;
  tryMove(cart, dx, dz, 1.15);
  if (Math.hypot(cart.x - beforeX, cart.z - beforeZ) < Math.abs(cart.speed) * dt * 0.3
      && Math.abs(cart.speed) > 6) {
    cart.speed *= 0.35; // bumped into something solid
    burst(cart.x, groundHeight(cart.x, cart.z) + 1, cart.z, '#d8c9a0', 10, 2);
  }
  cart.wheelSpin += (cart.speed * dt) / 0.8;
  state.player.x = cart.x;
  state.player.z = cart.z;
  state.player.y = groundHeight(cart.x, cart.z);
  state.player.heading = cart.heading;
  state.player.moving = Math.abs(cart.speed) > 0.5;
  if (Math.abs(cart.speed) > 9 && Math.random() < 0.5) {
    burst(cart.x - Math.sin(cart.heading) * 2, groundHeight(cart.x, cart.z) + 0.4,
      cart.z - Math.cos(cart.heading) * 2, '#e8dcc0', 1, 0.7);
  }
}

function nearestInteractable() {
  const p = state.player;
  const bell = BELLS[state.questIndex];
  if (bell && !state.finished && Math.hypot(p.x - bell.x, p.z - bell.z) < 8.5) {
    return { kind: 'bell', prompt: `🔔 Press E to ring the ${bell.name}` };
  }
  const cartDist = Math.hypot(p.x - state.cart.x, p.z - state.cart.z);
  if (state.mode === 'foot' && cartDist < 5) {
    return { kind: 'mount', prompt: '🛒 Press E to drive the cart — roads are fastest' };
  }
  if (state.mode === 'cart') {
    return { kind: 'dismount', prompt: 'Press E to hop off the cart' };
  }
  for (const npc of NPCS) {
    if (Math.hypot(p.x - npc.x, p.z - npc.z) < 4.6) {
      return { kind: 'talk', npc, prompt: `💬 Press E to talk to ${npc.name}` };
    }
  }
  return null;
}

function ringBell() {
  const bell = BELLS[state.questIndex];
  state.bellsLit[state.questIndex] = true;
  audio.bell(state.questIndex * 2);
  burst(bell.x, groundHeight(bell.x, bell.z) + 4.4, bell.z, '#ffd97a', 70, 6);
  burst(bell.x, groundHeight(bell.x, bell.z) + 6.5, bell.z, '#fff3c4', 40, 3.5);
  state.questIndex += 1;
  if (state.questIndex >= BELLS.length) {
    state.finished = true;
    state.finishTime = state.elapsed;
    state.score = 7000 + state.shardsCollected * 50
      + Math.max(0, 2400 - Math.floor(state.elapsed) * 4);
    state.victoryAt = state.elapsed + 1.6;
    audio.fanfare();
    toast('🔔 All seven bells are singing across Lantern Vale!', 6);
  } else {
    const next = BELLS[state.questIndex];
    toast(`🔔 ${bell.name} lit! Next: ${next.place}`, 4.2);
  }
}

function handleInteract(action) {
  if (!action) return;
  audio.ensureStarted();
  if (action.kind === 'bell') ringBell();
  else if (action.kind === 'mount') {
    state.mode = 'cart';
    audio.cartMount();
    toast('🛒 Driving! W/S speed · A/D steer · E hop off', 3);
  } else if (action.kind === 'dismount') {
    state.mode = 'foot';
    state.cart.speed = 0;
    state.player.x = state.cart.x + Math.cos(state.cart.heading) * 2.6;
    state.player.z = state.cart.z - Math.sin(state.cart.heading) * 2.6;
    state.player.y = groundHeight(state.player.x, state.player.z);
    audio.cartMount();
  } else if (action.kind === 'talk') {
    state.dialogue = { name: action.npc.name, line: action.npc.line };
    audio.talk();
    setTimeout(() => { if (state.dialogue?.name === action.npc.name) state.dialogue = null; }, 5200);
  }
}

function updateShards() {
  const p = state.player;
  for (const shard of SHARDS) {
    if (shard.taken) continue;
    if (Math.hypot(p.x - shard.x, p.z - shard.z) < 2.6) {
      shard.taken = true;
      state.shardsCollected += 1;
      audio.shard();
      burst(shard.x, shard.h + 1.8, shard.z, '#9be7ff', 22, 2.6);
      toast(`✦ Star shard ${state.shardsCollected}/36`, 1.8);
    }
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.z += particle.vz * dt;
    particle.vy -= 5.5 * dt;
    particle.life -= particle.decay * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  // Fireflies drift over the meadows at night.
  if (daylightAt(state.timeOfDay) < 0.3 && Math.random() < 0.25) {
    const a = Math.random() * Math.PI * 2, r = 6 + Math.random() * 22;
    const x = state.player.x + Math.cos(a) * r, z = state.player.z + Math.sin(a) * r;
    state.particles.push({ x, y: groundHeight(x, z) + 1 + Math.random() * 1.6, z,
      vx: (Math.random() - 0.5) * 0.7, vy: 0.15, vz: (Math.random() - 0.5) * 0.7,
      life: 1, decay: 0.22, size: 0.1, colour: '#ffe9a0' });
  }
}

function update(dt) {
  if (state.frozen) return;
  state.elapsed += dt;
  state.timeOfDay = (state.timeOfDay + dt / WORLD.dayLength) % 1;
  state.clockLabel = clockLabel(state.timeOfDay);
  audio.updateAmbient(dt, daylightAt(state.timeOfDay));

  if (state.phase === 'title') {
    camera.yaw += dt * 0.055;
    camera.pitch = 0.4;
    camera.dist = 34;
    state.cameraYaw = camera.yaw;
    if (input.clicked || input.justPressed('enter')) {
      state.phase = 'play';
      audio.ensureStarted();
      camera.yaw = state.player.heading;
      camera.dist = 25;
      toast('🔔 Quest 1: ring the Ember Village Bell on the green', 4.5);
    }
    updateParticles(dt);
    return;
  }

  if (input.justPressed('m')) state.mapOpen = !state.mapOpen;
  if (input.justPressed('p')) state.paused = !state.paused;
  if (input.justPressed('r') && state.finished) {
    const keepPhase = 'play';
    state = freshState();
    state.phase = keepPhase;
    camera.yaw = state.player.heading;
    toast('🔔 A new day in Lantern Vale — seven bells await', 3.5);
    return;
  }
  if (state.paused || state.mapOpen) { updateParticles(dt); return; }

  // Camera orbit and zoom.
  camera.yaw -= input.orbitX * 0.0052;
  camera.pitch = Math.max(0.1, Math.min(1.15, camera.pitch + input.orbitY * 0.004));
  camera.dist = Math.max(11, Math.min(46, camera.dist + input.zoomDelta * 2.6));
  state.cameraYaw = camera.yaw;

  if (state.mode === 'foot') updateFoot(dt); else updateCart(dt);

  const action = nearestInteractable();
  state.prompt = action ? action.prompt : null;
  if (input.justPressed('e')) handleInteract(action);

  updateShards();
  updateParticles(dt);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

// Screenshot presets (?shot=cover|cart|map|night) place the courier, cart,
// camera and quest in a composed scene of the real game for the dossier.
function applyShotPreset(name) {
  const place = (x, z, heading, yaw, pitch, dist) => {
    state.player.x = x; state.player.z = z;
    state.player.y = groundHeight(x, z);
    state.player.heading = heading;
    state.player.moving = true;
    state.player.walkPhase = 2.1;
    camera.yaw = yaw; camera.pitch = pitch; camera.dist = dist;
    state.cameraYaw = yaw;
  };
  state.phase = 'play';
  state.frozen = true;
  if (name === 'cover') {
    place(-25, 47, 1.27, 1.27, 0.42, 23);
    state.cart.x = -20.5; state.cart.z = 51.5; state.cart.heading = 1.25;
    state.bellsLit[0] = true; state.questIndex = 1;
    state.shardsCollected = 3; state.elapsed = 96; state.timeOfDay = 0.27;
    state.clockLabel = '🌄 Morning';
    toast('🔔 Village Bell lit! Next: Sunmarket', 999);
  } else if (name === 'cart') {
    state.mode = 'cart';
    state.cart.x = 50; state.cart.z = -6; state.cart.heading = 2.9;
    state.cart.speed = 19; state.cart.wheelSpin = 2.4;
    place(50, -6, 2.9, 2.72, 0.36, 21);
    state.bellsLit[0] = state.bellsLit[1] = state.bellsLit[2] = true; state.questIndex = 3;
    state.shardsCollected = 12; state.elapsed = 356; state.timeOfDay = 0.42;
    state.clockLabel = '🌤️ Afternoon';
    state.prompt = '🛒 Driving the lake road to Starfall Observatory';
  } else if (name === 'map') {
    place(2, 36, 0.4, 0.4, 0.44, 28);
    state.cart.x = 5; state.cart.z = 39; state.cart.heading = 0.5;
    state.bellsLit[0] = state.bellsLit[1] = state.bellsLit[2] = true;
    state.questIndex = 3; state.shardsCollected = 14;
    state.elapsed = 402; state.timeOfDay = 0.32; state.clockLabel = '☀️ Midday';
    state.mapOpen = true;
  } else if (name === 'night') {
    place(48, -50, 1.98, 1.98, 0.36, 24);
    state.cart.x = 44; state.cart.z = -46; state.cart.heading = 1.95;
    state.bellsLit[0] = state.bellsLit[1] = state.bellsLit[2] = state.bellsLit[3] = true;
    state.questIndex = 4; state.shardsCollected = 21;
    state.elapsed = 618; state.timeOfDay = 0.74; state.clockLabel = '🌙 Night';
    toast('🔔 Observatory Bell lit! Next: Frostcap', 999);
    burst(62, groundHeight(62, -56) + 5, -56, '#ffd97a', 36, 4);
    state.particles.forEach((p) => { p.life = 0.9; });
  }
}
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) applyShotPreset(shotName);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  const W = canvas.width, H = canvas.height;
  const focus = state.mode === 'cart' ? state.cart : state.player;
  const focusY = groundHeight(focus.x, focus.z) + 2.1;
  camera.follow(focus.x, focusY, focus.z);
  renderScene(ctx, W, H, camera, state);
  if (state.phase === 'title') drawTitle(ctx, W, H, state);
  else {
    drawHud(ctx, W, H, state);
    if (state.finished && state.elapsed >= state.victoryAt && !state.mapOpen) {
      drawVictory(ctx, W, H, state);
    }
  }
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing and screenshot checks.
window.__lanternVale = { get state() { return state; }, camera, BELLS };
