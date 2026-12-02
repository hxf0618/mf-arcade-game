// NOVA RING — every tuning number and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. The reactor core sits dead centre; the ship
// orbits it on one of three lanes and shoots the drifters coming for the core.

export const FIELD = { width: 1280, height: 720 };
export const CORE = { x: 640, y: 360, radius: 46 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  /** Orbit lanes, radii in pixels from the core. */
  lanes: [120, 185, 250],
  /** Radians per second the ship sweeps around the core at full steer. */
  sweep: 2.6,
  /** Seconds to glide between lanes. */
  laneTime: 0.22,
  /** Seconds between shots. */
  fireCooldown: 0.16,
  /** How close a gem must be to be scooped up. */
  scoop: 34,
};

export const BOLT = { speed: 780, radius: 5, life: 0.9 };

/** Enemy kinds: what they look like, how they move, what they pay. */
export const FOE = {
  shard: { radius: 14, hp: 1, speed: 62, points: 10, color: '#ff5d73' },
  weaver: { radius: 17, hp: 2, speed: 48, points: 20, color: '#c77dff' },
  bulwark: { radius: 30, hp: 4, speed: 30, points: 40, color: '#ff9f1c' },
};

/** Wave N spawns this many drifters, faster and sooner as N grows. */
export const WAVE = {
  seconds: 24,
  baseCount: 6,
  perWave: 3,
  maxCount: 34,
  interval: 1.15,
  intervalScale: 0.93,
  minInterval: 0.34,
  speedScale: 1.07,
  /** A nova pickup appears once per wave from wave 2 on, this far into it. */
  novaAt: 12,
};

export const COMBO = { max: 8, window: 4.0 };
export const GEM = { points: 50, drift: 26, life: 9 };
export const NOVA = { radius: 22, life: 10 };

export const SHIELDS = 3;
export const BEST_KEY = 'nova-ring.best';

export const PALETTE = {
  backdrop: '#070a18',
  ring: '#1b2350',
  ringHot: '#2c3a7d',
  core: '#ffd166',
  coreGlow: '#ff9f1c',
  ship: '#4cc9f0',
  shipTrim: '#f72585',
  bolt: '#ffe66d',
  gem: '#80ed99',
  nova: '#f8f9fa',
  panel: '#10142a',
  text: '#f4f6ff',
  muted: '#8b93b8',
  danger: '#ff5d73',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
