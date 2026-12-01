// Emberfall Isle — everything the player sees: the island, day and night
// lighting, the castaway, wolves, fires, and the HUD. Canvas 2D only.
import { VIEW, WORLD, PLAYER, DAY, WOLF, FIRE, PALETTE, FONT } from './config.js';
import { isNight, lightLevel, KIND_MEAT } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSE = 'pause';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = PALETTE.barBg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x + 2, y + 2, Math.max(6, (w - 4) * Math.min(1, frac)), h - 4, (h - 4) / 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function drawTree(ctx, t, time) {
  const sh = t.shake > 0 ? Math.sin(time * 40) * t.shake * 8 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, t.x + 4, t.y + 12, t.r + 6, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(t.x - 4 + sh, t.y - 6, 8, 18);
  ctx.fillStyle = PALETTE.treeLeafDark;
  ctx.beginPath();
  ctx.arc(t.x - 8 + sh, t.y - 14, t.r * 0.75, 0, TAU);
  ctx.arc(t.x + 9 + sh, t.y - 12, t.r * 0.7, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.treeLeaf;
  ctx.beginPath();
  ctx.arc(t.x + sh, t.y - 22, t.r * 0.85, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath();
  ctx.arc(t.x - 5 + sh, t.y - 26, t.r * 0.4, 0, TAU);
  ctx.fill();
  if (t.hp < t.maxHp) {
    ctx.fillStyle = PALETTE.barBg;
    ctx.fillRect(t.x - 14, t.y - 44, 28, 5);
    ctx.fillStyle = '#f2c94c';
    ctx.fillRect(t.x - 14, t.y - 44, 28 * (t.hp / t.maxHp), 5);
  }
}

function drawRock(ctx, r, time) {
  const sh = r.shake > 0 ? Math.sin(time * 40) * r.shake * 6 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, r.x + 3, r.y + 8, r.r + 4, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(r.x - r.r + sh, r.y + 6);
  ctx.lineTo(r.x - r.r * 0.5 + sh, r.y - r.r * 0.9);
  ctx.lineTo(r.x + r.r * 0.6 + sh, r.y - r.r * 0.8);
  ctx.lineTo(r.x + r.r + sh, r.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(r.x - r.r * 0.7 + sh, r.y + 4);
  ctx.lineTo(r.x - r.r * 0.3 + sh, r.y - r.r * 0.7);
  ctx.lineTo(r.x + r.r * 0.4 + sh, r.y - r.r * 0.6);
  ctx.lineTo(r.x + r.r * 0.7 + sh, r.y + 4);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.fillStyle = PALETTE.barBg;
    ctx.fillRect(r.x - 14, r.y - r.r - 12, 28, 5);
    ctx.fillStyle = '#f2c94c';
    ctx.fillRect(r.x - 14, r.y - r.r - 12, 28 * (r.hp / r.maxHp), 5);
  }
}

function drawBush(ctx, b) {
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ellipse(ctx, b.x + 3, b.y + 8, 16, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.bush;
  ctx.beginPath();
  ctx.arc(b.x - 7, b.y, 10, 0, TAU);
  ctx.arc(b.x + 7, b.y, 10, 0, TAU);
  ctx.arc(b.x, b.y - 7, 11, 0, TAU);
  ctx.fill();
  for (let i = 0; i < b.berries; i += 1) {
    const a = (i / 3) * TAU - 0.5;
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 8, b.y - 4 + Math.sin(a) * 6, 3.5, 0, TAU);
    ctx.fill();
  }
}

function drawFire(ctx, f, time) {
  const flick = 1 + Math.sin(time * 9 + f.x) * 0.12 + Math.sin(time * 23 + f.y) * 0.08;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, f.x, f.y + 10, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#7a6a55';
  ctx.beginPath();
  ctx.arc(f.x, f.y + 6, 20, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = PALETTE.rock;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 20, f.y + 6 + Math.sin(a) * 5, 4, 0, TAU);
    ctx.fill();
  }
  // logs
  ctx.strokeStyle = PALETTE.treeTrunk;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 10, f.y + 4);
  ctx.lineTo(f.x + 10, f.y + 8);
  ctx.moveTo(f.x + 10, f.y + 4);
  ctx.lineTo(f.x - 10, f.y + 8);
  ctx.stroke();
  // flame
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 26 * flick);
  ctx.quadraticCurveTo(f.x + 13, f.y - 6, f.x + 6, f.y + 6);
  ctx.quadraticCurveTo(f.x, f.y + 10, f.x - 6, f.y + 6);
  ctx.quadraticCurveTo(f.x - 13, f.y - 6, f.x, f.y - 26 * flick);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 16 * flick);
  ctx.quadraticCurveTo(f.x + 7, f.y - 2, f.x + 3, f.y + 6);
  ctx.quadraticCurveTo(f.x, f.y + 8, f.x - 3, f.y + 6);
  ctx.quadraticCurveTo(f.x - 7, f.y - 2, f.x, f.y - 16 * flick);
  ctx.fill();
}

function drawSpikes(ctx, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ellipse(ctx, s.x, s.y + 8, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#a9804e';
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(s.x + i * 11 - 5, s.y + 8);
    ctx.lineTo(s.x + i * 11, s.y - 12);
    ctx.lineTo(s.x + i * 11 + 5, s.y + 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWolf(ctx, w, time) {
  const moving = w.state === 'hunt';
  const bob = moving ? Math.sin(time * 10 + w.x) * 2 : 0;
  const ang = Math.atan2(w.y - (w.y + 1), w.x - (w.x + 1));
  void ang;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ellipse(ctx, w.x + 3, w.y + 10, 16, 5);
  ctx.fill();
  ctx.fillStyle = w.hurtCd > 0 ? '#8a8f9c' : PALETTE.wolf;
  // body
  ellipse(ctx, w.x, w.y + bob, 18, 10);
  ctx.fill();
  // head
  ctx.beginPath();
  ctx.arc(w.x + 16, w.y - 4 + bob, 9, 0, TAU);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(w.x + 10, w.y - 10 + bob);
  ctx.lineTo(w.x + 13, w.y - 18 + bob);
  ctx.lineTo(w.x + 17, w.y - 10 + bob);
  ctx.closePath();
  ctx.fill();
  // snout + eye
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.beginPath();
  ctx.arc(w.x + 22, w.y - 2 + bob, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = w.biteAnim > 0 ? '#ff5a4d' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(w.x + 18, w.y - 6 + bob, 2, 0, TAU);
  ctx.fill();
  // tail
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w.x - 16, w.y - 2 + bob);
  ctx.quadraticCurveTo(w.x - 26, w.y - 8 + bob, w.x - 24, w.y - 14 + bob);
  ctx.stroke();
  // legs
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 4;
  for (const lx of [-10, -4, 6, 12]) {
    ctx.beginPath();
    ctx.moveTo(w.x + lx, w.y + 6);
    ctx.lineTo(w.x + lx + (moving ? Math.sin(time * 12 + lx) * 3 : 0), w.y + 12);
    ctx.stroke();
  }
  if (w.hp < WOLF.hp) {
    ctx.fillStyle = PALETTE.barBg;
    ctx.fillRect(w.x - 16, w.y - 26, 32, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(w.x - 16, w.y - 26, 32 * (w.hp / WOLF.hp), 5);
  }
}

function drawPlayer(ctx, p, time) {
  const walk = p.moving ? Math.sin(time * 14) * 4 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ellipse(ctx, p.x + 2, p.y + 15, 15, 5);
  ctx.fill();
  // legs
  ctx.strokeStyle = PALETTE.playerPants;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 5, p.y + 2);
  ctx.lineTo(p.x - 6 + walk, p.y + 14);
  ctx.moveTo(p.x + 5, p.y + 2);
  ctx.lineTo(p.x + 6 - walk, p.y + 14);
  ctx.stroke();
  // body (shirt)
  ctx.strokeStyle = PALETTE.playerShirt;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 8);
  ctx.lineTo(p.x, p.y + 4);
  ctx.stroke();
  // head
  ctx.fillStyle = PALETTE.playerSkin;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 16, 10, 0, TAU);
  ctx.fill();
  // hair
  ctx.fillStyle = '#4a2f1d';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 19, 10, Math.PI, TAU);
  ctx.fill();
  // eyes look toward aim
  const ex = Math.cos(p.angle) * 3;
  const ey = Math.sin(p.angle) * 2;
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(p.x - 3.5 + ex, p.y - 16 + ey, 1.6, 0, TAU);
  ctx.arc(p.x + 3.5 + ex, p.y - 16 + ey, 1.6, 0, TAU);
  ctx.fill();
  // axe in hand, pointing at aim
  const ax = p.x + Math.cos(p.angle) * 18;
  const ay = p.y - 2 + Math.sin(p.angle) * 18;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.angle) * 6, p.y - 2 + Math.sin(p.angle) * 6);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#b9c1c9';
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8d9299';
  ctx.beginPath();
  ctx.arc(ax, ay, 3.5, 0, TAU);
  ctx.fill();
  // swing arc
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / 0.32;
    const a0 = p.angle - 1.9 + prog * 2.4;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 44, a0, a0 + 0.9);
    ctx.stroke();
  }
  // hurt flash
  if (p.hurtCd > 0.3) {
    ctx.fillStyle = 'rgba(229,72,77,0.25)';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 24, 0, TAU);
    ctx.fill();
  }
}

function drawHud(ctx, world, screen) {
  const p = world.player;
  const W = VIEW.width;
  // top-left: needs panel
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, 14, 14, 250, 108, 10);
  ctx.fill();
  bar(ctx, 26, 26, 226, 20, p.health / 100, PALETTE.health, `HEALTH ${Math.ceil(p.health)}`);
  bar(ctx, 26, 54, 226, 20, p.hunger / 100, PALETTE.hunger, `HUNGER ${Math.ceil(p.hunger)}`);
  bar(ctx, 26, 82, 226, 20, p.warmth / 100, PALETTE.warmth, `WARMTH ${Math.ceil(p.warmth)}${p.torchTime > 0 ? `  · TORCH ${Math.ceil(p.torchTime)}s` : ''}`);
  // top-centre: day + clock
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, W / 2 - 110, 14, 220, 56, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${world.day}`, W / 2, 34);
  const night = isNight(world);
  const frac = night ? (world.timeOfDay - DAY.dayFraction) / (1 - DAY.dayFraction) : world.timeOfDay / DAY.dayFraction;
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(night ? `Night ${Math.round(frac * 100)}% — wolves hunt` : `Day ${Math.round(frac * 100)}%`, W / 2, 56);
  // clock dial
  ctx.strokeStyle = PALETTE.hudMuted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2 + 88, 42, 12, 0, TAU);
  ctx.stroke();
  const ca = -Math.PI / 2 + world.timeOfDay * TAU;
  ctx.fillStyle = night ? '#cdd6ff' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(W / 2 + 88 + Math.cos(ca) * 12, 42 + Math.sin(ca) * 12, 4.5, 0, TAU);
  ctx.fill();
  // top-right: score
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, W - 164, 14, 150, 56, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${world.score}`, W - 26, 34);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(`BEST ${world.best}`, W - 26, 56);
  // bottom: inventory + crafting
  const inv = world.inv;
  const items = [
    ['WOOD', inv.wood, '#a9804e'],
    ['STONE', inv.stone, '#9aa0a8'],
    ['BERRIES', inv.berries, '#c0392b'],
    ['MEAT', inv.meat, '#e08a7a'],
    ['COOKED', inv.cooked, '#c96f2e'],
  ];
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, 14, VIEW.height - 58, 560, 44, 10);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  let ix = 28;
  for (const [label, n, color] of items) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ix + 6, VIEW.height - 36, 7, 0, TAU);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`${label} ${n}`, ix + 18, VIEW.height - 36);
    ix += ctx.measureText(`${label} ${n}`).width + 34;
  }
  // crafting hints
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, VIEW.width - 466, VIEW.height - 58, 452, 44, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('1 Campfire (5 wood, 3 stone)  ·  2 Torch (3 wood)  ·  3 Spikes (4 wood, 2 stone)', VIEW.width - 452, VIEW.height - 44);
  ctx.fillText('E gather · Click / Space swing · C cook · 4 / 5 eat · P pause · M mute', VIEW.width - 452, VIEW.height - 24);
  // toasts
  ctx.textAlign = 'center';
  let ty = 150;
  for (const m of world.messages) {
    const age = world.time - m.t;
    const alpha = Math.min(1, (m.life - age) / 0.5);
    ctx.fillStyle = `rgba(12,18,26,${0.72 * alpha})`;
    const w = ctx.measureText(m.text).width + 24;
    rr(ctx, W / 2 - w / 2, ty, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = `rgba(244,241,230,${alpha})`;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(m.text, W / 2, ty + 13);
    ty += 32;
  }
  if (screen === SCREEN_PAUSE) {
    ctx.fillStyle = 'rgba(6,10,18,0.6)';
    ctx.fillRect(0, 0, W, VIEW.height);
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, VIEW.height / 2 - 10);
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText('Press P to keep surviving', W / 2, VIEW.height / 2 + 28);
  }
}

function drawTitle(ctx, world) {
  const W = VIEW.width;
  ctx.fillStyle = 'rgba(6,10,18,0.45)';
  ctx.fillRect(0, 0, W, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('EMBERFALL ISLE', W / 2, 168);
  ctx.fillStyle = PALETTE.title;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('A castaway. An island. One long night at a time.', W / 2, 208);
  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = PALETTE.hudMuted;
  const lines = [
    'Gather wood and stone. Pick berries. Build a campfire before dark.',
    'Wolves hunt at night — your fire keeps them back, your axe keeps them down.',
    'Eat to stay alive. Cook meat at the fire. Survive as many days as you can.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 262 + i * 26));
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, W / 2 - 260, 360, 520, 92, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('WASD / Arrows — move      Mouse — aim      Click / Space — swing axe', W / 2, 388);
  ctx.fillText('E — gather      1 / 2 / 3 — build      C — cook      4 / 5 — eat', W / 2, 416);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('CLICK TO START', W / 2, 512);
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Best score: ${world.best}`, W / 2, 548);
  }
}

function drawOver(ctx, world) {
  const W = VIEW.width;
  ctx.fillStyle = 'rgba(6,8,14,0.72)';
  ctx.fillRect(0, 0, W, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e5484d';
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText("YOU DIDN'T SURVIVE", W / 2, 190);
  ctx.fillStyle = PALETTE.title;
  const reason = world.overReason === 'starved' ? 'Hunger got the better of you.'
    : world.overReason === 'froze' ? 'The cold night took you.'
    : 'The wolves of Emberfall Isle took you.';
  ctx.font = `20px ${FONT}`;
  ctx.fillText(reason, W / 2, 232);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`SCORE ${world.score}`, W / 2, 300);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.fillText(`Days survived: ${world.day}    Wolves defeated: ${world.stats.kills}    Resources gathered: ${world.stats.gathered}    Built: ${world.stats.built}`, W / 2, 344);
  ctx.fillStyle = '#ffd23e';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press R to try again', W / 2, 420);
  if (world.best > 0) {
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Best score: ${world.best}`, W / 2, 452);
  }
}

export function render(ctx, world, screen, cam) {
  const W = VIEW.width;
  const H = VIEW.height;
  const time = world.time;
  const night = isNight(world);
  const light = lightLevel(world);

  // ---- water ----
  ctx.fillStyle = PALETTE.waterDeep;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // gentle wave rings
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = time * 0.12 + i * 0.7;
    ctx.beginPath();
    ctx.ellipse(world.cx, world.cy, 1250 + i * 26 + Math.sin(a) * 6, 880 + i * 18 + Math.cos(a) * 5, 0, 0, TAU);
    ctx.stroke();
  }
  // ---- island: sand then grass ----
  ctx.fillStyle = PALETTE.sand;
  ellipse(ctx, world.cx, world.cy, 1180, 820);
  ctx.fill();
  ctx.fillStyle = PALETTE.grass;
  ellipse(ctx, world.cx, world.cy, 1090, 745);
  ctx.fill();
  // grass mottling
  ctx.fillStyle = PALETTE.grassLight;
  for (let i = 0; i < 90; i += 1) {
    const a = (i * 2.39996) % TAU;
    const r = ((i * 0.61803) % 1) * 0.9;
    const x = world.cx + Math.cos(a) * r * 1050;
    const y = world.cy + Math.sin(a) * r * 710;
    ctx.beginPath();
    ctx.arc(x, y, 14 + ((i * 7) % 22), 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 60; i += 1) {
    const a = (i * 2.39996 + 1.3) % TAU;
    const r = ((i * 0.75488) % 1) * 0.88;
    const x = world.cx + Math.cos(a) * r * 1020;
    const y = world.cy + Math.sin(a) * r * 690;
    ctx.beginPath();
    ctx.arc(x, y, 10 + ((i * 11) % 16), 0, TAU);
    ctx.fill();
  }
  // flowers
  for (const f of world.flowers) {
    ctx.fillStyle = f.hue < 0.33 ? '#e86a92' : f.hue < 0.66 ? '#f2d16b' : '#ffffff';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, TAU);
    ctx.fill();
  }
  // ---- entities sorted by y ----
  const drawables = [];
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b) });
  for (const r of world.rocks) drawables.push({ y: r.y, f: () => drawRock(ctx, r, time) });
  for (const s of world.spikes) drawables.push({ y: s.y, f: () => drawSpikes(ctx, s) });
  for (const t of world.trees) drawables.push({ y: t.y, f: () => drawTree(ctx, t, time) });
  for (const d of world.drops) {
    drawables.push({ y: d.y, f: () => {
      const bob = Math.sin(time * 3 + d.bob) * 2;
      ctx.fillStyle = d.kind === KIND_MEAT ? '#e08a7a' : '#c0392b';
      ctx.beginPath();
      ctx.arc(d.x, d.y + bob, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(`×${d.n}`, d.x, d.y - 12 + bob);
    } });
  }
  for (const f of world.fires) drawables.push({ y: f.y, f: () => drawFire(ctx, f, time) });
  for (const w of world.wolves) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, time) });
  drawables.push({ y: world.player.y, f: () => drawPlayer(ctx, world.player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  ctx.restore();

  // ---- day/night lighting ----
  const darkness = 1 - light;
  if (darkness > 0.02) {
    const tint = night ? '10,18,48' : '226,112,58';
    ctx.fillStyle = `rgba(${tint},${(darkness * (night ? 0.82 : 0.28)).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
  // warm light pools at night
  if (night || light < 0.9) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, a) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(255,170,60,${a})`);
      g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    };
    for (const f of world.fires) {
      const sx = f.x - cam.x;
      const sy = f.y - cam.y;
      glow(sx, sy, FIRE.lightRadius, 0.5);
    }
    if (world.player.torchTime > 0) {
      glow(world.player.x - cam.x, world.player.y - cam.y, 190, 0.4);
    } else {
      glow(world.player.x - cam.x, world.player.y - cam.y, 110, 0.16);
    }
    ctx.restore();
  }

  // ---- HUD + screens ----
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  else {
    drawHud(ctx, world, screen);
    if (screen === SCREEN_OVER) drawOver(ctx, world);
  }
}
