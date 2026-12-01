// Emberfall Isle — the simulation: island, needs, gathering, building,
// wolves, day and night. Pure logic, no drawing, no DOM: the same step runs
// in the browser and in the screenshot autopilot.
import { WORLD, PLAYER, NEEDS, DAY, RESOURCES, CRAFT, FOOD, WOLF, FIRE, STEP } from './config.js';
import { createRandom } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_DAY = 2;
export const EVENT_BITE = 4;
export const EVENT_KILL = 8;

export const KIND_WOOD = 'wood';
export const KIND_STONE = 'stone';
export const KIND_BERRY = 'berries';
export const KIND_MEAT = 'meat';
export const KIND_COOKED = 'cooked';

const TAU = Math.PI * 2;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function isNight(state) {
  return state.timeOfDay >= DAY.dayFraction;
}

/** 0 = deep night, 1 = full day. */
export function lightLevel(state) {
  const t = state.timeOfDay;
  const dayF = DAY.dayFraction;
  if (t < dayF) {
    // dawn ramp in the first 8% of the day, dusk ramp in the last 8%
    const dawn = clamp(t / 0.08, 0, 1);
    const dusk = clamp((dayF - t) / 0.08, 0, 1);
    return 0.55 + 0.45 * Math.min(dawn, dusk);
  }
  // night: darkest in the middle
  const n = (t - dayF) / (1 - dayF);
  return 0.16 + 0.1 * Math.abs(n - 0.5) * 2;
}

export function dayName(state) {
  return state.day;
}

function islandRadiusAt(cx, cy, x, y) {
  // Normalised elliptical distance from the island centre: 1 = shoreline.
  const dx = (x - cx) / 1180;
  const dy = (y - cy) / 820;
  return Math.hypot(dx, dy);
}

export function createWorld(seed) {
  const rand = createRandom(seed);
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const world = {
    seed,
    rand,
    cx, cy,
    time: 0,
    day: 1,
    timeOfDay: DAY.startTime,
    over: false,
    overReason: '',
    score: 0,
    player: {
      x: cx, y: cy + 40, angle: -Math.PI / 2,
      health: PLAYER.maxHealth, hunger: PLAYER.maxHunger, warmth: PLAYER.maxWarmth,
      swingT: 0, swingCd: 0, eatCd: 0, hurtCd: 0,
      torchTime: 0, moving: false,
    },
    inv: { wood: 0, stone: 0, berries: 2, meat: 0, cooked: 0 },
    trees: [], rocks: [], bushes: [], fires: [], spikes: [],
    wolves: [], drops: [], respawn: [],
    stats: { gathered: 0, kills: 0, built: 0, eaten: 0, chopped: 0 },
    messages: [],
    nightSpawned: 0,
    wolfTimer: 0,
    wasNight: false,
    best: 0,
  };
  const place = (minR, maxR) => {
    for (let tries = 0; tries < 60; tries += 1) {
      const a = rand() * TAU;
      const r = minR + rand() * (maxR - minR);
      const x = cx + Math.cos(a) * r * 1180;
      const y = cy + Math.sin(a) * r * 820;
      if (islandRadiusAt(cx, cy, x, y) > 0.92) continue;
      if (dist(x, y, world.player.x, world.player.y) < 120) continue;
      return { x, y };
    }
    return { x: cx + (rand() - 0.5) * 600, y: cy + (rand() - 0.5) * 400 };
  };
  for (let i = 0; i < 46; i += 1) {
    const p = place(0.08, 0.88);
    world.trees.push({ x: p.x, y: p.y, hp: RESOURCES.treeHits, maxHp: RESOURCES.treeHits, shake: 0, r: 17 + rand() * 5 });
  }
  for (let i = 0; i < 26; i += 1) {
    const p = place(0.08, 0.9);
    world.rocks.push({ x: p.x, y: p.y, hp: RESOURCES.rockHits, maxHp: RESOURCES.rockHits, shake: 0, r: 18 + rand() * 6 });
  }
  for (let i = 0; i < 20; i += 1) {
    const p = place(0.08, 0.86);
    world.bushes.push({ x: p.x, y: p.y, berries: 3, maxBerries: 3, regrow: 0, r: 16 });
  }
  // A few decorative flowers and shells, purely visual.
  world.flowers = [];
  for (let i = 0; i < 60; i += 1) {
    const p = place(0.05, 0.9);
    world.flowers.push({ x: p.x, y: p.y, hue: rand() });
  }
  return world;
}

export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const k of Object.keys(fresh)) world[k] = fresh[k];
}

function toast(world, text) {
  world.messages.push({ text, t: world.time, life: 2.2 });
  if (world.messages.length > 5) world.messages.shift();
}

function nearestFire(world, x, y) {
  let best = Infinity;
  for (const f of world.fires) best = Math.min(best, dist(x, y, f.x, f.y));
  return best;
}

function addDrop(world, x, y, kind, n) {
  world.drops.push({ x, y, kind, n, bob: world.rand() * TAU });
}

function spawnWolf(world) {
  const a = world.rand() * TAU;
  const x = world.cx + Math.cos(a) * 1050;
  const y = world.cy + Math.sin(a) * 720;
  world.wolves.push({
    x, y, hp: WOLF.hp, attackCd: 0, hurtCd: 0,
    state: 'hunt', wanderA: a, wanderT: 0, biteAnim: 0,
  });
}

function swingHits(world) {
  const p = world.player;
  const hits = [];
  const inArc = (tx, ty, r) => {
    const d = dist(p.x, p.y, tx, ty);
    if (d > PLAYER.swingReach + r) return false;
    let a = Math.atan2(ty - p.y, tx - p.x) - p.angle;
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return Math.abs(a) < PLAYER.swingArc;
  };
  for (const t of world.trees) if (inArc(t.x, t.y, t.r)) hits.push({ kind: 'tree', e: t });
  for (const r of world.rocks) if (inArc(r.x, r.y, r.r)) hits.push({ kind: 'rock', e: r });
  for (const w of world.wolves) if (inArc(w.x, w.y, WOLF.radius)) hits.push({ kind: 'wolf', e: w });
  return hits;
}

function damageWolf(world, wolf, dmg) {
  wolf.hp -= dmg;
  wolf.hurtCd = 0.25;
  const p = world.player;
  const d = Math.max(1, dist(p.x, p.y, wolf.x, wolf.y));
  wolf.x += ((wolf.x - p.x) / d) * 26;
  wolf.y += ((wolf.y - p.y) / d) * 26;
  if (wolf.hp <= 0) {
    wolf.dead = true;
    world.stats.kills += 1;
    addDrop(world, wolf.x, wolf.y, KIND_MEAT, WOLF.meatDrop);
    toast(world, `Wolf down! +${WOLF.meatDrop} meat`);
    return EVENT_KILL;
  }
  return 0;
}

/**
 * One fixed step. `input` is { mx, my, aimX, aimY, swing, interact, cook,
 * craft, eat } — all optional. Returns an event bitmask.
 */
export function stepWorld(world, dt, input) {
  if (world.over) return 0;
  let events = 0;
  const p = world.player;
  world.time += dt;

  // ---- clock ----
  const prevTod = world.timeOfDay;
  world.timeOfDay += dt / DAY.cycleSeconds;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    events |= EVENT_DAY;
    toast(world, `Day ${world.day} — you survived the night!`);
  }
  const night = isNight(world);
  if (night && !world.wasNight) {
    world.nightSpawned = 0;
    world.wolfTimer = 2;
    toast(world, 'Night falls. Something stirs in the dark…');
  }
  world.wasNight = night;

  // ---- movement ----
  const mx = input.mx || 0;
  const my = input.my || 0;
  const len = Math.hypot(mx, my);
  p.moving = len > 0.01;
  if (p.moving) {
    const nx = p.x + (mx / Math.max(1, len)) * PLAYER.speed * dt;
    const ny = p.y + (my / Math.max(1, len)) * PLAYER.speed * dt;
    p.x = nx;
    p.y = ny;
    // stay on the island: the shoreline pushes back
    if (islandRadiusAt(world.cx, world.cy, p.x, p.y) > 0.97) {
      const a = Math.atan2(p.y - world.cy, p.x - world.cx);
      p.x = world.cx + Math.cos(a) * 0.97 * 1180;
      p.y = world.cy + Math.sin(a) * 0.97 * 820;
    }
    // solid trunks and boulders
    for (const t of [...world.trees, ...world.rocks]) {
      const d = dist(p.x, p.y, t.x, t.y);
      const min = PLAYER.radius + t.r - 6;
      if (d < min && d > 0.01) {
        p.x = t.x + ((p.x - t.x) / d) * min;
        p.y = t.y + ((p.y - t.y) / d) * min;
      }
    }
    for (const s of world.spikes) {
      const d = dist(p.x, p.y, s.x, s.y);
      if (d < PLAYER.radius + 14) {
        p.x = s.x + ((p.x - s.x) / Math.max(0.01, d)) * (PLAYER.radius + 14);
        p.y = s.y + ((p.y - s.y) / Math.max(0.01, d)) * (PLAYER.radius + 14);
      }
    }
  }
  if (input.aimX !== undefined && input.aimY !== undefined) {
    p.angle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
  }

  // ---- axe swing ----
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swingT = Math.max(0, p.swingT - dt);
  if (input.swing && p.swingCd <= 0) {
    p.swingCd = PLAYER.swingCooldown;
    p.swingT = PLAYER.swingTime;
    let hitSomething = false;
    for (const h of swingHits(world)) {
      hitSomething = true;
      if (h.kind === 'tree') {
        h.e.hp -= 1;
        h.e.shake = 0.25;
        world.stats.chopped += 1;
        if (h.e.hp <= 0) {
          world.inv.wood += RESOURCES.treeWood;
          world.stats.gathered += RESOURCES.treeWood;
          toast(world, `+${RESOURCES.treeWood} wood`);
          world.respawn.push({ kind: 'tree', at: world.time + 40 });
          world.trees.splice(world.trees.indexOf(h.e), 1);
        }
      } else if (h.kind === 'rock') {
        h.e.hp -= 1;
        h.e.shake = 0.25;
        if (h.e.hp <= 0) {
          world.inv.stone += RESOURCES.rockStone;
          world.stats.gathered += RESOURCES.rockStone;
          toast(world, `+${RESOURCES.rockStone} stone`);
          world.respawn.push({ kind: 'rock', at: world.time + 50 });
          world.rocks.splice(world.rocks.indexOf(h.e), 1);
        }
      } else if (h.kind === 'wolf') {
        events |= damageWolf(world, h.e, PLAYER.axeDamage);
      }
    }
    if (!hitSomething) { /* swinging at air: no message, it would spam */ }
  }

  // ---- interact: pick berries, pick up drops ----
  if (input.interact) {
    let done = false;
    for (const b of world.bushes) {
      if (b.berries > 0 && dist(p.x, p.y, b.x, b.y) < RESOURCES.gatherRadius) {
        b.berries -= 1;
        b.regrow = 45;
        world.inv.berries += 1;
        world.stats.gathered += 1;
        toast(world, '+1 berries');
        done = true;
        break;
      }
    }
    if (!done) {
      for (let i = world.drops.length - 1; i >= 0; i -= 1) {
        const d = world.drops[i];
        if (dist(p.x, p.y, d.x, d.y) < RESOURCES.pickupRadius + 14) {
          world.inv[d.kind] = (world.inv[d.kind] || 0) + d.n;
          world.stats.gathered += d.n;
          toast(world, `+${d.n} ${d.kind}`);
          world.drops.splice(i, 1);
          done = true;
        }
      }
    }
  }

  // ---- cook at a campfire ----
  if (input.cook) {
    if (nearestFire(world, p.x, p.y) < FIRE.cookRange && world.inv.meat > 0) {
      world.inv.meat -= 1;
      world.inv.cooked += 1;
      toast(world, 'Cooked meat! (+42 hunger)');
    } else if (world.inv.meat <= 0) {
      toast(world, 'No raw meat to cook');
    } else {
      toast(world, 'Get closer to a campfire to cook');
    }
  }

  // ---- eat ----
  p.eatCd = Math.max(0, p.eatCd - dt);
  if (input.eat && p.eatCd <= 0) {
    if (input.eat === KIND_BERRY && world.inv.berries > 0 && p.hunger < PLAYER.maxHunger) {
      world.inv.berries -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      world.stats.eaten += 1;
      p.eatCd = FOOD.eatCooldown;
      toast(world, `Ate berries (+${FOOD.berryHunger} hunger)`);
    } else if (input.eat === KIND_COOKED && world.inv.cooked > 0 && p.hunger < PLAYER.maxHunger) {
      world.inv.cooked -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.cookedHunger);
      world.stats.eaten += 1;
      p.eatCd = FOOD.eatCooldown;
      toast(world, `Ate cooked meat (+${FOOD.cookedHunger} hunger)`);
    }
  }

  // ---- craft / build ----
  if (input.craft) {
    const bx = p.x + Math.cos(p.angle) * 52;
    const by = p.y + Math.sin(p.angle) * 52;
    if (input.craft === 'campfire' && world.inv.wood >= CRAFT.campfire.wood && world.inv.stone >= CRAFT.campfire.stone) {
      world.inv.wood -= CRAFT.campfire.wood;
      world.inv.stone -= CRAFT.campfire.stone;
      world.fires.push({ x: bx, y: by, age: 0 });
      world.stats.built += 1;
      toast(world, 'Campfire built! Warmth and light. Cook meat with C.');
    } else if (input.craft === 'torch' && world.inv.wood >= CRAFT.torch.wood) {
      world.inv.wood -= CRAFT.torch.wood;
      p.torchTime = 90;
      world.stats.built += 1;
      toast(world, 'Torch lit — 90 seconds of light');
    } else if (input.craft === 'spikes' && world.inv.wood >= CRAFT.spikes.wood && world.inv.stone >= CRAFT.spikes.stone) {
      world.inv.wood -= CRAFT.spikes.wood;
      world.inv.stone -= CRAFT.spikes.stone;
      world.spikes.push({ x: bx, y: by, hp: 60 });
      world.stats.built += 1;
      toast(world, 'Spikes set — wolves beware');
    } else {
      toast(world, 'Not enough resources');
    }
  }

  // ---- needs ----
  const fireDist = nearestFire(world, p.x, p.y);
  const nearFire = fireDist < FIRE.radius;
  p.hunger = Math.max(0, p.hunger - NEEDS.hungerDrainPerSec * dt);
  if (nearFire) p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + NEEDS.warmthHealNearFire * dt);
  else p.warmth = Math.max(0, p.warmth - (night ? NEEDS.warmthDrainNight : NEEDS.warmthDrainDay) * dt);
  if (p.torchTime > 0) p.torchTime -= dt;
  if (p.hunger <= 0) p.health -= NEEDS.hungerDamagePerSec * dt;
  if (p.warmth <= 0) p.health -= NEEDS.coldDamagePerSec * dt;
  if (p.hunger > 60 && p.warmth > 40 && p.health > 0 && p.health < PLAYER.maxHealth) {
    p.health = Math.min(PLAYER.maxHealth, p.health + NEEDS.healPerSecFull * dt);
  }
  p.hurtCd = Math.max(0, p.hurtCd - dt);

  // ---- wolves ----
  if (night) {
    const target = Math.min(WOLF.maxAlive, 1 + world.day);
    world.wolfTimer -= dt;
    if (world.wolves.length < target && world.wolfTimer <= 0) {
      spawnWolf(world);
      world.wolfTimer = 7;
      world.nightSpawned += 1;
    }
  }
  for (let i = world.wolves.length - 1; i >= 0; i -= 1) {
    const w = world.wolves[i];
    if (w.dead) { world.wolves.splice(i, 1); continue; }
    w.attackCd = Math.max(0, w.attackCd - dt);
    w.hurtCd = Math.max(0, w.hurtCd - dt);
    w.biteAnim = Math.max(0, w.biteAnim - dt);
    const d = dist(w.x, w.y, p.x, p.y);
    const speed = (night ? WOLF.speedNight : WOLF.speed) * (w.hurtCd > 0 ? 0.4 : 1);
    if (d < WOLF.senseRadius) {
      // wolves will not step into a campfire's glow
      const fireD = nearestFire(world, w.x, w.y);
      const step = speed * dt;
      let nx = w.x + ((p.x - w.x) / Math.max(1, d)) * step;
      let ny = w.y + ((p.y - w.y) / Math.max(1, d)) * step;
      if (nearestFire(world, nx, ny) < FIRE.radius * 0.7 && fireD >= FIRE.radius * 0.7) {
        // circle the fire instead of crossing it
        const a = Math.atan2(w.y - p.y, w.x - p.x) + 0.9 * dt;
        nx = p.x + Math.cos(a) * Math.max(d, FIRE.radius);
        ny = p.y + Math.sin(a) * Math.max(d, FIRE.radius);
      }
      w.x = nx;
      w.y = ny;
      if (d < PLAYER.radius + WOLF.radius + 6 && w.attackCd <= 0 && p.hurtCd <= 0) {
        w.attackCd = WOLF.biteCooldown;
        w.biteAnim = 0.3;
        p.health -= WOLF.biteDamage;
        p.hurtCd = 0.6;
        events |= EVENT_BITE;
        toast(world, `Bitten! -${WOLF.biteDamage} health`);
      }
    } else {
      // wander
      w.wanderT -= dt;
      if (w.wanderT <= 0) { w.wanderA = world.rand() * TAU; w.wanderT = 2 + world.rand() * 3; }
      w.x += Math.cos(w.wanderA) * speed * 0.35 * dt;
      w.y += Math.sin(w.wanderA) * speed * 0.35 * dt;
    }
    // spikes hurt wolves that step on them
    for (let s = world.spikes.length - 1; s >= 0; s -= 1) {
      const sp = world.spikes[s];
      if (dist(w.x, w.y, sp.x, sp.y) < WOLF.radius + 14) {
        w.hp -= 26 * dt;
        sp.hp -= 8 * dt;
        if (sp.hp <= 0) world.spikes.splice(s, 1);
        if (w.hp <= 0) events |= damageWolf(world, w, 0);
      }
    }
    // despawn at dawn if far away
    if (!night && d > 700) world.wolves.splice(i, 1);
  }

  // ---- regrowth / respawn ----
  for (const b of world.bushes) {
    if (b.berries < b.maxBerries) {
      b.regrow -= dt;
      if (b.regrow <= 0) { b.berries += 1; b.regrow = 45; }
    }
  }
  for (let i = world.respawn.length - 1; i >= 0; i -= 1) {
    if (world.time >= world.respawn[i].at) {
      const kind = world.respawn[i].kind;
      const a = world.rand() * TAU;
      const r = 0.1 + world.rand() * 0.75;
      const x = world.cx + Math.cos(a) * r * 1180;
      const y = world.cy + Math.sin(a) * r * 820;
      if (kind === 'tree') world.trees.push({ x, y, hp: RESOURCES.treeHits, maxHp: RESOURCES.treeHits, shake: 0, r: 17 + world.rand() * 5 });
      else world.rocks.push({ x, y, hp: RESOURCES.rockHits, maxHp: RESOURCES.rockHits, shake: 0, r: 18 + world.rand() * 6 });
      world.respawn.splice(i, 1);
    }
  }
  for (const f of world.fires) f.age += dt;
  for (const t of world.trees) t.shake = Math.max(0, t.shake - dt);
  for (const r of world.rocks) r.shake = Math.max(0, r.shake - dt);
  for (let i = world.messages.length - 1; i >= 0; i -= 1) {
    if (world.time - world.messages[i].t > world.messages[i].life) world.messages.splice(i, 1);
  }

  // ---- score + death ----
  world.score = (world.day - 1) * 100 + world.stats.kills * 25 + world.stats.gathered * 2 + world.stats.built * 10;
  if (p.health <= 0) {
    p.health = 0;
    world.over = true;
    world.overReason = p.hunger <= 0 ? 'starved' : p.warmth <= 0 ? 'froze' : 'mauled by wolves';
    events |= EVENT_OVER;
  }
  return events;
}

export function bestScore() {
  try {
    return Number(localStorage.getItem('emberfall-isle.best') || 0) || 0;
  } catch { return 0; }
}

export function saveBest(score) {
  try {
    const prev = bestScore();
    if (score > prev) localStorage.setItem('emberfall-isle.best', String(score));
    return Math.max(prev, score);
  } catch { return score; }
}
