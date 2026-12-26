// Lantern Vale — HUD: quest tracker, compass, minimap with the golden route,
// the full parchment map (M), dialogue, title and victory screens.
import { PALETTE, WORLD, CONTROLS_TEXT } from './config.js';
import { groundHeight, biomeAt, ROAD_SAMPLES, BELLS, LANDMARKS } from './world.js';

const BIOME_COLOUR = {
  grass: '#6fae52', meadow: '#82c05f', grassDry: '#a8bd67', forest: '#4c8a4a',
  sand: '#e6d29a', rock: '#96929e', snow: '#f4f7fa',
};

// Pre-render the island once; the minimap and big map both stamp from it.
const mapCanvas = document.createElement('canvas');
mapCanvas.width = 300; mapCanvas.height = 300;
{
  const m = mapCanvas.getContext('2d');
  const toPx = (v) => ((v + WORLD.radius + 14) / (2 * (WORLD.radius + 14))) * 300;
  m.fillStyle = '#3f8fb8';
  m.fillRect(0, 0, 300, 300);
  for (let x = -WORLD.radius - 14; x < WORLD.radius + 14; x += 3) {
    for (let z = -WORLD.radius - 14; z < WORLD.radius + 14; z += 3) {
      const h = groundHeight(x, z);
      if (h < WORLD.waterY) continue;
      m.fillStyle = BIOME_COLOUR[biomeAt(x, z, h)];
      m.fillRect(toPx(x), toPx(z), 4.4, 4.4);
    }
  }
  // Golden road loop.
  m.strokeStyle = '#f5c542';
  m.lineWidth = 3.4;
  m.beginPath();
  ROAD_SAMPLES.forEach(([x, z], i) => {
    if (i === 0) m.moveTo(toPx(x), toPx(z)); else m.lineTo(toPx(x), toPx(z));
  });
  m.closePath(); m.stroke();
  m.strokeStyle = 'rgba(122,84,16,0.55)';
  m.lineWidth = 1;
  m.stroke();
}
const mapPx = (v, size) => ((v + WORLD.radius + 14) / (2 * (WORLD.radius + 14))) * size;

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(22,32,42,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,66,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawMinimap(ctx, W, state) {
  const size = 208, x = W - size - 18, y = 18;
  panel(ctx, x - 8, y - 8, size + 16, size + 16, 0.55);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 10); ctx.clip();
  ctx.drawImage(mapCanvas, x, y, size, size);
  // Route from the player to the current bell, dotted gold.
  const bell = BELLS[state.questIndex];
  if (bell && !state.finished) {
    ctx.strokeStyle = '#fff0a0';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([2, 7]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + mapPx(state.player.x, size), y + mapPx(state.player.z, size));
    ctx.lineTo(x + mapPx(bell.x, size), y + mapPx(bell.z, size));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Bells: lit gold, waiting grey, target pulsing.
  BELLS.forEach((b, i) => {
    const bx = x + mapPx(b.x, size), by = y + mapPx(b.z, size);
    const pulse = i === state.questIndex && !state.finished
      ? 3 + Math.sin(state.elapsed * 4) * 1.6 : 0;
    ctx.fillStyle = state.bellsLit[i] ? PALETTE.gold : '#e8e2cc';
    ctx.beginPath(); ctx.arc(bx, by, 5.4 + pulse * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7a5410'; ctx.lineWidth = 1.6; ctx.stroke();
  });
  // Cart marker.
  ctx.fillStyle = '#2e8f86';
  ctx.fillRect(x + mapPx(state.cart.x, size) - 4, y + mapPx(state.cart.z, size) - 4, 8, 8);
  // Player arrow.
  const px = x + mapPx(state.player.x, size), py = y + mapPx(state.player.z, size);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.sin(state.player.heading), -Math.cos(state.player.heading)) + Math.PI);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#22303e'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(22,32,42,0.65)';
  ctx.beginPath(); ctx.arc(x + 17, y + 17, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('N', x + 17, y + 23);
  ctx.font = '600 13px Georgia, serif';
  ctx.fillText('Lantern Vale · M for map', x + size / 2, y + size - 8);
}

function drawQuestPanel(ctx, state) {
  const bell = BELLS[state.questIndex];
  panel(ctx, 18, 18, 372, state.finished ? 104 : 138);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('✦ LANTERN VALE — THE SEVEN BELLS', 36, 46);
  // Bell progress icons.
  for (let i = 0; i < 7; i++) {
    const bx = 48 + i * 34, by = 72;
    ctx.fillStyle = state.bellsLit[i] ? PALETTE.gold : 'rgba(232,226,204,0.35)';
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + 8); ctx.lineTo(bx, by - 11); ctx.lineTo(bx + 9, by + 8);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(bx, by + 12, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff7e0';
  ctx.font = '700 19px Georgia, serif';
  if (state.finished) {
    ctx.fillText('All seven bells are singing!', 36, 108);
  } else {
    const d = Math.round(Math.hypot(bell.x - state.player.x, bell.z - state.player.z));
    ctx.fillText(`Quest ${state.questIndex + 1}/7: ${bell.name}`, 36, 108);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(`${bell.task}`, 36, 132);
    ctx.fillStyle = '#cfe4ea';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(`➤ ${bell.place} · ${d}m — follow the golden route`, 36, 152 - 8);
  }
}

function drawCompass(ctx, W, state) {
  const w = 340, x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 36, 0.5);
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  // Camera yaw -> compass bearing (north is -z).
  const bearing = Math.atan2(Math.sin(state.cameraYaw), -Math.cos(state.cameraYaw));
  ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    let diff = (i * Math.PI) / 4 - bearing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.25) continue;
    const cx = W / 2 + diff * 128;
    ctx.font = dirs[i].length === 1 ? '700 19px Georgia, serif' : '600 14px Georgia, serif';
    ctx.fillStyle = dirs[i] === 'N' ? PALETTE.gold : '#fff7e0';
    ctx.fillText(dirs[i], cx, y + 25);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 6, y + 36); ctx.lineTo(W / 2 + 6, y + 36); ctx.lineTo(W / 2, y + 45);
  ctx.closePath(); ctx.fill();
}

function drawStatusBar(ctx, W, H, state) {
  const w = 372, x = 18, y = H - 86;
  panel(ctx, x, y, w, 68, 0.55);
  ctx.textAlign = 'left';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillStyle = '#fff7e0';
  const modeText = state.mode === 'cart'
    ? `🛒 Driving the cart · ${Math.abs(Math.round(state.cart.speed * 3.6))} km/h`
    : '🚶 On foot — find the cart by Ember Village green';
  ctx.fillText(modeText, x + 16, y + 27);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#cfe4ea';
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  ctx.fillText(`✦ Star shards ${state.shardsCollected}/36    ⏱ ${mins}:${String(secs).padStart(2, '0')}    ${state.clockLabel}`,
    x + 16, y + 52);
  // Stamina bar.
  if (state.mode === 'foot') {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.roundRect(x + 16, y + 58, 180, 6, 3); ctx.fill();
    ctx.fillStyle = '#7ac74f';
    ctx.beginPath(); ctx.roundRect(x + 16, y + 58, 180 * (state.stamina / 100), 6, 3); ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.font = '600 15px Georgia, serif';
  ctx.fillStyle = 'rgba(255,247,224,0.92)';
  ctx.strokeStyle = 'rgba(22,32,42,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeText(CONTROLS_TEXT, W / 2 + 128, H - 18);
  ctx.fillText(CONTROLS_TEXT, W / 2 + 128, H - 18);
}

function drawPrompt(ctx, W, H, state) {
  if (!state.prompt) return;
  ctx.font = '700 20px Georgia, serif';
  const w = ctx.measureText(state.prompt).width + 44;
  panel(ctx, W / 2 - w / 2, H - 150, w, 46, 0.72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff7e0';
  ctx.fillText(state.prompt, W / 2, H - 120);
}

function drawToast(ctx, W, state) {
  if (!state.toast || state.elapsed > state.toast.until) return;
  ctx.font = '700 24px Georgia, serif';
  const w = ctx.measureText(state.toast.text).width + 56;
  panel(ctx, W / 2 - w / 2, 74, w, 54, 0.78);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(state.toast.text, W / 2, 109);
}

function drawDialogue(ctx, W, H, state) {
  if (!state.dialogue) return;
  const w = Math.min(680, W - 80), x = W / 2 - w / 2, y = H - 238;
  panel(ctx, x, y, w, 84, 0.82);
  ctx.textAlign = 'left';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(state.dialogue.name, x + 24, y + 32);
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#fff7e0';
  ctx.fillText(`“${state.dialogue.line}”`, x + 24, y + 62);
}

export function drawBigMap(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(18,26,36,0.72)';
  ctx.fillRect(0, 0, W, H);
  const size = Math.min(W, H) - 152;
  const x = W / 2 - size / 2, y = H / 2 - size / 2 + 8;
  panel(ctx, x - 14, y - 52, size + 28, size + 78, 0.92);
  ctx.textAlign = 'center';
  ctx.font = '700 27px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('🗺  Map of Lantern Vale — the golden road loop', W / 2, y - 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 12); ctx.clip();
  ctx.drawImage(mapCanvas, x, y, size, size);
  const bell = BELLS[state.questIndex];
  if (bell && !state.finished) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.setLineDash([3, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + mapPx(state.player.x, size), y + mapPx(state.player.z, size));
    ctx.lineTo(x + mapPx(bell.x, size), y + mapPx(bell.z, size));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  ctx.font = '700 16px Georgia, serif';
  for (const mark of LANDMARKS) {
    const mx = x + mapPx(mark.x, size), my = y + mapPx(mark.z, size);
    ctx.fillStyle = '#22303e';
    ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff7e0';
    ctx.strokeStyle = 'rgba(22,32,42,0.85)'; ctx.lineWidth = 3.4;
    ctx.strokeText(mark.name, mx, my - 11);
    ctx.fillText(mark.name, mx, my - 11);
  }
  BELLS.forEach((b, i) => {
    const bx = x + mapPx(b.x, size), by = y + mapPx(b.z, size);
    ctx.fillStyle = state.bellsLit[i] ? PALETTE.gold : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(bx, by - 13); ctx.lineTo(bx + 9, by); ctx.lineTo(bx, by + 13); ctx.lineTo(bx - 9, by);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5410'; ctx.lineWidth = 1.8; ctx.stroke();
  });
  const px = x + mapPx(state.player.x, size), py = y + mapPx(state.player.z, size);
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.font = '700 17px Georgia, serif';
  ctx.fillStyle = '#fff7e0';
  ctx.fillText('You are the orange dot · ◆ bells · gold loop = road · M to close', W / 2, y + size + 34);
}

export function drawTitle(ctx, W, H, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(16,26,40,0.18)');
  grad.addColorStop(0.62, 'rgba(16,26,40,0.06)');
  grad.addColorStop(1, 'rgba(16,26,40,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '700 76px Georgia, serif';
  ctx.fillStyle = '#fff7e0';
  ctx.strokeStyle = 'rgba(90,58,10,0.9)';
  ctx.lineWidth = 7;
  ctx.strokeText('LANTERN VALE', W / 2, 138);
  ctx.fillText('LANTERN VALE', W / 2, 138);
  ctx.font = 'italic 700 32px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.strokeText('— The Seven Bells —', W / 2, 184);
  ctx.fillText('— The Seven Bells —', W / 2, 184);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = '#fff7e0';
  ctx.fillText('Cross the open valley on foot or by cart. Follow the golden road,', W / 2, H - 168);
  ctx.fillText('visit seven landmarks and light every bell before the vale sleeps.', W / 2, H - 138);
  const pulse = 1 + Math.sin(state.elapsed * 3) * 0.035;
  ctx.save();
  ctx.translate(W / 2, H - 84);
  ctx.scale(pulse, pulse);
  panel(ctx, -190, -30, 380, 58, 0.85);
  ctx.font = '700 25px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('▶  Click or press Enter to play', 0, 9);
  ctx.restore();
  ctx.font = '600 16px Georgia, serif';
  ctx.fillStyle = 'rgba(255,247,224,0.95)';
  ctx.fillText(CONTROLS_TEXT, W / 2, H - 22);
}

export function drawVictory(ctx, W, H, state) {
  ctx.fillStyle = 'rgba(16,26,40,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, H / 2 - 190, 660, 380, 0.9);
  ctx.textAlign = 'center';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('🔔 The Vale Sings! 🔔', W / 2, H / 2 - 104);
  ctx.font = '23px Georgia, serif';
  ctx.fillStyle = '#fff7e0';
  const mins = Math.floor(state.finishTime / 60), secs = Math.floor(state.finishTime % 60);
  ctx.fillText('All seven bells are lit, from Ember Village to Wheatwind Mill.', W / 2, H / 2 - 48);
  ctx.fillText(`Time ${mins}:${String(secs).padStart(2, '0')}   ·   Star shards ${state.shardsCollected}/36`, W / 2, H / 2 - 4);
  ctx.fillText(`Score ${state.score} — courier of Lantern Vale`, W / 2, H / 2 + 42);
  ctx.font = '700 22px Georgia, serif';
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('Press R to play again · keep exploring with M for the map', W / 2, H / 2 + 112);
}

export function drawHud(ctx, W, H, state) {
  drawQuestPanel(ctx, state);
  drawCompass(ctx, W, state);
  drawMinimap(ctx, W, state);
  drawStatusBar(ctx, W, H, state);
  drawPrompt(ctx, W, H, state);
  drawDialogue(ctx, W, H, state);
  drawToast(ctx, W, state);
  if (state.mapOpen) drawBigMap(ctx, W, H, state);
  if (state.paused) {
    ctx.fillStyle = 'rgba(16,26,40,0.5)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '700 52px Georgia, serif';
    ctx.fillStyle = '#fff7e0';
    ctx.fillText('Paused — press P to continue', W / 2, H / 2);
  }
}
