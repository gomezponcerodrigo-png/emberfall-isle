// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { STEP, PLAYER, RESOURCES, WOLF, FIRE } from './config.js';
import { stepWorld, isNight, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 55;
const NIGHT_EXTRA_SECONDS = 45;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearest(list, x, y, pred) {
  let best = null;
  let bd = Infinity;
  for (const e of list) {
    if (pred && !pred(e)) continue;
    const d = dist(x, y, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best ? { e: best, d: bd } : null;
}

/** The play autopilot: gather, build a fire, eat when hungry, fight wolves. */
function playPilot(world) {
  const p = world.player;
  const input = { mx: 0, my: 0, aimX: p.x, aimY: p.y - 10 };
  // a wolf close by: face it and swing
  const wolf = nearest(world.wolves, p.x, p.y);
  if (wolf && wolf.d < 130) {
    input.aimX = wolf.e.x;
    input.aimY = wolf.e.y;
    input.swing = true;
    return input;
  }
  // build the first campfire once we can afford it
  if (world.fires.length === 0 && world.inv.wood >= 5 && world.inv.stone >= 3) {
    input.craft = 'campfire';
    return input;
  }
  // cook meat at the fire
  const fire = nearest(world.fires, p.x, p.y);
  if (fire && fire.d < FIRE.cookRange && world.inv.meat > 0) {
    input.cook = true;
    return input;
  }
  // eat when hungry
  if (p.hunger < 55 && world.inv.cooked > 0) { input.eat = 'cooked'; return input; }
  if (p.hunger < 55 && world.inv.berries > 0) { input.eat = 'berries'; return input; }
  // pick up drops lying at our feet
  const drop = nearest(world.drops, p.x, p.y);
  if (drop && drop.d < 44) { input.interact = true; return input; }
  // gather by need, so the inventory shows a spread, not one resource
  const needWood = world.inv.wood < 12;
  const needStone = world.inv.stone < 9;
  const needBerries = world.inv.berries < 6;
  const tree = nearest(world.trees, p.x, p.y);
  const bush = nearest(world.bushes, p.x, p.y, (b) => b.berries > 0);
  const rock = nearest(world.rocks, p.x, p.y);
  // settled: needs met, fire and spikes up — stay by the fire, rest
  if (!needWood && !needStone && !needBerries && world.fires.length > 0 && world.spikes.length > 0) {
    const fire = nearest(world.fires, p.x, p.y);
    if (fire && fire.d > 70) {
      input.mx = (fire.e.x - p.x) / fire.d;
      input.my = (fire.e.y - p.y) / fire.d;
      input.aimX = fire.e.x;
      input.aimY = fire.e.y;
    } else {
      input.aimX = p.x + Math.cos(world.time * 0.5) * 40;
      input.aimY = p.y + Math.sin(world.time * 0.5) * 40;
    }
    return input;
  }
  let target = null;
  let action = null;
  if (needWood && tree) { target = tree.e; action = 'swing'; }
  else if (needStone && rock) { target = rock.e; action = 'swing'; }
  else if (needBerries && bush) { target = bush.e; action = 'gather'; }
  else if (world.fires.length > 0 && world.inv.wood >= 10 && world.inv.stone >= 4 && world.spikes.length === 0) {
    input.craft = 'spikes';
    return input;
  } else if (tree && (!bush || tree.d < bush.d + 120)) { target = tree.e; action = 'swing'; }
  else if (bush) { target = bush.e; action = 'gather'; }
  else if (rock) { target = rock.e; action = 'swing'; }
  else if (tree) { target = tree.e; action = 'swing'; }
  if (!target) return input;
  const d = dist(p.x, p.y, target.x, target.y);
  input.aimX = target.x;
  input.aimY = target.y;
  if (d > (action === 'gather' ? RESOURCES.gatherRadius - 10 : PLAYER.swingReach - 6)) {
    input.mx = (target.x - p.x) / d;
    input.my = (target.y - p.y) / d;
  } else if (action === 'swing') {
    input.swing = true;
  } else {
    input.interact = true;
  }
  return input;
}

/** The night autopilot: stay by the fire, swing at wolves that close in. */
function nightPilot(world) {
  const p = world.player;
  const input = { mx: 0, my: 0, aimX: p.x, aimY: p.y - 10 };
  const wolf = nearest(world.wolves, p.x, p.y);
  if (wolf && wolf.d < 85) {
    input.aimX = wolf.e.x;
    input.aimY = wolf.e.y;
    input.swing = true;
    return input;
  }
  const fire = nearest(world.fires, p.x, p.y);
  if (fire && fire.d > 60) {
    const d = fire.d;
    input.mx = (fire.e.x - p.x) / d;
    input.my = (fire.e.y - p.y) / d;
    input.aimX = fire.e.x;
    input.aimY = fire.e.y;
  }
  if (p.hunger < 50 && world.inv.cooked > 0) input.eat = 'cooked';
  else if (p.hunger < 50 && world.inv.berries > 0) input.eat = 'berries';
  return input;
}

/** The end autopilot: wanders, never eats, never fights — the island wins. */
function endPilot(world) {
  const p = world.player;
  const a = Math.sin(world.time * 0.31) * 2.1 + Math.cos(world.time * 0.13) * 1.2;
  return { mx: Math.cos(a), my: Math.sin(a), aimX: p.x + Math.cos(a) * 40, aimY: p.y + Math.sin(a) * 40 };
}

function run(world, seconds, pilot) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const ev = stepWorld(world, SAMPLE, pilot(world));
    if (ev & EVENT_OVER) return true;
  }
  return world.over;
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.best = 0;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    run(world, START_SECONDS, () => ({ mx: 0, my: 0, aimX: world.player.x, aimY: world.player.y - 10 }));
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // Play well first, so the game-over screen shows a real run — then the
    // island wins: wander, never eat, never fight.
    run(world, 100, playPilot);
    run(world, END_LIMIT_SECONDS, endPilot);
    return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
  }
  // play: gather and build through the first day
  run(world, PLAY_SECONDS, playPilot);
  if (name === 'play') {
    return { screen: SCREEN_PLAY, best: world.score };
  }
  // night: keep playing until night, then hold by the fire while wolves close in.
  // The night lasts 57 s of game time, so keep the night scenes short.
  let guard = 0;
  while (!isNight(world) && guard < 3000) {
    stepWorld(world, SAMPLE, playPilot(world));
    guard += 1;
  }
  run(world, 18, nightPilot);
  // make sure a wolf is actually on screen: wait until one closes in
  let extra = 0;
  const wolfNear = () => world.wolves.some((w) => Math.hypot(w.x - world.player.x, w.y - world.player.y) < 430);
  while (!wolfNear() && extra < 900 && !world.over && isNight(world)) {
    stepWorld(world, SAMPLE, nightPilot(world));
    extra += 1;
  }
  return { screen: world.over ? SCREEN_OVER : SCREEN_PLAY, best: world.score };
}
