// Emberfall Isle — every tuning number and colour in one place.
// The world is a fixed island the camera roams over; the renderer scales a
// 1280x720 logical viewport to the window, so no rule depends on screen size.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 230,
  swingReach: 58,
  swingArc: 1.9, // radians, centred on aim
  swingTime: 0.32,
  swingCooldown: 0.38,
  axeDamage: 34,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
};

export const NEEDS = {
  hungerDrainPerSec: 0.55, // ~3 minutes from full to empty
  hungerDamagePerSec: 2.2, // starving hurts
  warmthDrainDay: 0.35,
  warmthDrainNight: 2.6,
  warmthHealNearFire: 14,
  coldDamagePerSec: 2.6,
  healPerSecFull: 0.8, // slow regen while fed and warm
};

export const DAY = {
  cycleSeconds: 150, // full day+night
  dayFraction: 0.62, // share of the cycle that is daylight
  startTime: 0.06, // morning, just after dawn
};

export const RESOURCES = {
  treeWood: 3,
  rockStone: 3,
  bushBerries: 3,
  treeHits: 3,
  rockHits: 4,
  gatherRadius: 74,
  pickupRadius: 30,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1', range: 90 },
  torch: { wood: 3, label: 'Torch', key: '2' },
  spikes: { wood: 4, stone: 2, label: 'Spikes', key: '3', range: 90 },
};

export const FOOD = {
  berryHunger: 14,
  meatHunger: 12,
  cookedHunger: 42,
  eatCooldown: 0.6,
};

export const WOLF = {
  radius: 15,
  speed: 148,
  speedNight: 172,
  hp: 100,
  biteDamage: 9,
  biteCooldown: 1.1,
  senseRadius: 520,
  meatDrop: 2,
  maxAlive: 7,
};

export const FIRE = { radius: 150, lightRadius: 260, cookRange: 95 };

export const PALETTE = {
  grass: '#5d9b4a',
  grassDark: '#4c8440',
  grassLight: '#6fae57',
  sand: '#d9c184',
  waterDeep: '#1d5f8a',
  water: '#2b7fb5',
  waterShallow: '#5fb2d8',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f7d32',
  treeLeafDark: '#256b2a',
  rock: '#8d9299',
  rockDark: '#6f747b',
  berry: '#c0392b',
  bush: '#3e7d3a',
  playerSkin: '#e8b98a',
  playerShirt: '#c96f2e',
  playerPants: '#3d5a80',
  wolf: '#5a5f6b',
  wolfDark: '#434753',
  fire: '#ff9d2e',
  fireCore: '#ffd23e',
  ember: '#ff6b1a',
  night: '#0a1230',
  dusk: '#e2703a',
  dawn: '#f2a65a',
  hudPanel: 'rgba(12, 18, 26, 0.88)',
  hudText: '#f4f1e6',
  hudMuted: '#b8b39e',
  barBg: 'rgba(0, 0, 0, 0.55)',
  health: '#e5484d',
  hunger: '#f2a93b',
  warmth: '#e2703a',
  xp: '#7ec8e3',
  title: '#f4f1e6',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-isle.best';
