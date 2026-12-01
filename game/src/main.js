// Emberfall Isle — boot, fixed-step loop, screens, camera and the ?shot=
// screenshot mode. The game runs from static files, no network request.
import { VIEW, WORLD, STEP, BEST_KEY } from './config.js';
import { createWorld, resetWorld, stepWorld, isNight, bestScore, saveBest, EVENT_OVER, EVENT_DAY, EVENT_BITE, EVENT_KILL } from './world.js';
import { render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_PAUSE } from './render.js';
import { createInput, attachInput, pollMove, clearEdges } from './input.js';
import { stageShot } from './shots.js';
import { sfx, startCrackle, stopCrackle } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const world = createWorld(seed);
world.best = bestScore();

let screen = SCREEN_TITLE;
let paused = false;
let acc = 0;
let last = performance.now();
let cam = { x: 0, y: 0 };
let frames = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
}
window.addEventListener('resize', resize);
resize();

const input = createInput();
attachInput(input, canvas, (sx, sy) => {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  const ox = (canvas.width - VIEW.width * scale) / 2;
  const oy = (canvas.height - VIEW.height * scale) / 2;
  const lx = ((sx - rect.left) * (canvas.width / rect.width) - ox) / scale;
  const ly = ((sy - rect.top) * (canvas.height / rect.height) - oy) / scale;
  return { x: lx + cam.x, y: ly + cam.y };
});

function updateCamera() {
  const p = world.player;
  cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
  cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function applyEvents(ev) {
  if (ev & EVENT_BITE) sfx.hurt();
  if (ev & EVENT_KILL) sfx.wolfDie();
  if (ev & EVENT_DAY) sfx.dawn();
  if (ev & EVENT_OVER) {
    world.best = saveBest(world.score);
    sfx.gameOver();
    stopCrackle();
    screen = SCREEN_OVER;
    announce(`Game over. Score ${world.score} after ${world.day} days.`);
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (screen === SCREEN_TITLE) {
    // a living backdrop: the island idles behind the title
    stepWorld(world, dt, { mx: 0, my: 0, aimX: world.player.x, aimY: world.player.y - 10 });
    if (input.startPressed) {
      sfx.unlock();
      sfx.click();
      screen = SCREEN_PLAY;
      announce('Survive. Gather, build, eat.');
    }
    updateCamera();
    render(ctx, world, SCREEN_TITLE, cam);
    clearEdges(input);
    requestAnimationFrame(frame);
    return;
  }
  if (input.pausePressed && screen === SCREEN_PLAY) { paused = !paused; sfx.click(); }
  if (input.mutePressed) { const m = sfx.toggleMute(); announce(m ? 'Sound off' : 'Sound on'); }
  if (input.restartPressed && (screen === SCREEN_OVER || paused)) {
    resetWorld(world);
    world.best = bestScore();
    screen = SCREEN_PLAY;
    paused = false;
    announce('A new island. A new chance.');
  }
  if (screen === SCREEN_OVER) {
    render(ctx, world, SCREEN_OVER, cam);
    clearEdges(input);
    requestAnimationFrame(frame);
    return;
  }
  if (!paused) {
    const move = pollMove(input);
    const sim = {
      mx: move.mx, my: move.my,
      aimX: input.aimX || world.player.x,
      aimY: input.aimY || world.player.y - 10,
      swing: input.swing || input.mouseDown,
      interact: input.interact,
      cook: input.cook,
      craft: input.craft,
      eat: input.eat,
    };
    acc += dt;
    while (acc >= STEP) {
      const ev = stepWorld(world, STEP, sim);
      applyEvents(ev);
      acc -= STEP;
      if (world.over) break;
    }
    if (sim.swing) sfx.chop();
    if (sim.interact) sfx.gather();
    if (sim.cook) sfx.cook();
    if (sim.craft) sfx.build();
    if (sim.eat) sfx.eat();
    const nearFire = world.fires.some((f) => Math.hypot(f.x - world.player.x, f.y - world.player.y) < 150);
    if (nearFire) startCrackle(); else stopCrackle();
    if (isNight(world) && world.wolves.length > 0 && Math.random() < dt * 0.05) sfx.growl();
  }
  updateCamera();
  render(ctx, world, paused ? SCREEN_PAUSE : SCREEN_PLAY, cam);
  clearEdges(input);
  frames += 1;
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot mode: stage the scene deterministically, draw one frame.
  const staged = stageShot(shot, world);
  world.best = staged.best;
  screen = staged.screen;
  updateCamera();
  render(ctx, world, screen, cam);
  document.title = `Emberfall Isle — ${shot}`;
  window.__shotReady = true;
  announce(`Screenshot scene ${shot} ready.`);
} else {
  requestAnimationFrame(frame);
}
