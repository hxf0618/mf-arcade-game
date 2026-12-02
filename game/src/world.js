// The whole game state and its rules: the ship on its orbit, the drifters
// closing on the core, bolts, gems, the nova pickup, waves, combo scoring and
// the three shields that guard the core. No drawing here — render.js reads
// this state and draws it. Every number comes from config.js.

import { BOLT, COMBO, CORE, FIELD, FOE, GEM, NOVA, SHIELDS, SHIP, STEP, WAVE } from './config.js';
import { ACTION_FIRE } from './input.js';
import { createRandom } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_OVER = 'over';

function angleTo(fromX, fromY, toX, toY) {
  return Math.atan2(toY - fromY, toX - fromX);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createWorld(seed) {
  const rng = createRandom(seed);
  return {
    rng,
    phase: PHASE_TITLE,
    time: 0,
    score: 0,
    best: 0,
    wave: 0,
    shields: SHIELDS,
    combo: 1,
    comboTimer: 0,
    kills: 0,
    shotsFired: 0,
    /** Seconds into the current wave; a wave ends when its timer runs out. */
    waveTime: 0,
    waveTotal: 0,
    waveSpawned: 0,
    spawnTimer: 0,
    novaSpawned: false,
    shake: 0,
    flash: 0,
    banner: '',
    bannerTimer: 0,
    ship: {
      angle: -Math.PI / 2,
      lane: 1,
      radius: SHIP.lanes[1],
      radiusFrom: SHIP.lanes[1],
      radiusTo: SHIP.lanes[1],
      laneT: 1,
      cooldown: 0,
      invulnerable: 0,
    },
    foes: [],
    bolts: [],
    gems: [],
    novas: [],
    particles: [],
    floats: [],
    stars: [],
  };
}

/** Fill the backdrop starfield once, from the world's own random stream. */
export function seedStars(world) {
  world.stars = [];
  for (let i = 0; i < 130; i++) {
    world.stars.push({
      x: world.rng.range(0, FIELD.width),
      y: world.rng.range(0, FIELD.height),
      size: world.rng.range(1, 2.6),
      twinkle: world.rng.range(0, Math.PI * 2),
    });
  }
}

function spawnFoe(world) {
  const wave = Math.max(1, world.wave);
  const speedScale = Math.pow(WAVE.speedScale, wave - 1);
  const roll = world.rng.next();
  let kind = 'shard';
  if (wave >= 3 && roll < 0.22) kind = 'bulwark';
  else if (wave >= 2 && roll < 0.45) kind = 'weaver';
  const def = FOE[kind];
  const angle = world.rng.next() * Math.PI * 2;
  // Spawn just outside the playfield's edge, on the ray from the core at
  // this angle, so the threat is visible the moment it arrives.
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const tx = dx > 0 ? (FIELD.width / 2 + 40) / dx : dx < 0 ? (-FIELD.width / 2 - 40) / dx : Infinity;
  const ty = dy > 0 ? (FIELD.height / 2 + 40) / dy : dy < 0 ? (-FIELD.height / 2 - 40) / dy : Infinity;
  const dist = Math.min(tx, ty);
  const foe = {
    kind,
    x: CORE.x + dx * dist,
    y: CORE.y + dy * dist,
    radius: def.radius,
    hp: def.hp,
    speed: def.speed * speedScale * world.rng.range(0.9, 1.15),
    points: def.points,
    angle,
    wobble: world.rng.range(0, Math.PI * 2),
    wobbleSpeed: world.rng.range(1.4, 2.6),
    spin: world.rng.range(-1.6, 1.6),
    rot: world.rng.range(0, Math.PI * 2),
  };
  world.foes.push(foe);
  world.waveSpawned++;
}

function startWave(world) {
  world.wave++;
  world.waveTime = 0;
  world.waveTotal = Math.min(WAVE.baseCount + WAVE.perWave * (world.wave - 1), WAVE.maxCount);
  world.waveSpawned = 0;
  world.spawnTimer = 0.4;
  world.novaSpawned = false;
  world.banner = `WAVE ${world.wave}`;
  world.bannerTimer = 1.6;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = world.rng.next() * Math.PI * 2;
    const v = world.rng.range(speed * 0.4, speed);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: world.rng.range(0.3, 0.7),
      max: 0.7,
      size: world.rng.range(2, 5),
      color,
    });
  }
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 1 });
}

function fireBolt(world) {
  const ship = world.ship;
  const x = CORE.x + Math.cos(ship.angle) * ship.radius;
  const y = CORE.y + Math.sin(ship.angle) * ship.radius;
  // Auto-aim at the nearest drifter; with none in sight, fire outward.
  let target = null;
  let best = Infinity;
  for (const foe of world.foes) {
    const d = Math.hypot(foe.x - x, foe.y - y);
    if (d < best) {
      best = d;
      target = foe;
    }
  }
  const aim = target ? angleTo(x, y, target.x, target.y) : ship.angle;
  world.bolts.push({ x, y, vx: Math.cos(aim) * BOLT.speed, vy: Math.sin(aim) * BOLT.speed, life: BOLT.life });
  world.shotsFired++;
  ship.cooldown = SHIP.fireCooldown;
  return true;
}

function killFoe(world, foe, audio) {
  const def = FOE[foe.kind];
  const gained = foe.points * world.combo;
  world.score += gained;
  world.kills++;
  world.comboTimer = COMBO.window;
  if (world.combo < COMBO.max) world.combo++;
  addFloat(world, foe.x, foe.y, `+${gained}`, '#ffe66d');
  burst(world, foe.x, foe.y, def.color, foe.kind === 'bulwark' ? 22 : 12, 190);
  if (audio) audio.pop();
  // One in three drifters leaves a star shard behind, drifting toward the core.
  if (world.rng.next() < 0.34) {
    world.gems.push({ x: foe.x, y: foe.y, life: GEM.life });
  }
}

function breachCore(world, foe, audio) {
  world.shields--;
  world.combo = 1;
  world.comboTimer = 0;
  world.shake = 0.5;
  world.flash = 0.35;
  world.ship.invulnerable = 1.2;
  burst(world, foe.x, foe.y, '#ff5d73', 26, 260);
  if (audio) audio.hit();
  if (world.shields <= 0) {
    world.phase = PHASE_OVER;
    world.banner = '';
    burst(world, CORE.x, CORE.y, '#ffd166', 60, 320);
    if (audio) audio.over();
  }
}

function detonateNova(world, audio) {
  for (const foe of world.foes) {
    const gained = foe.points * world.combo;
    world.score += gained;
    world.kills++;
    addFloat(world, foe.x, foe.y, `+${gained}`, '#f8f9fa');
    burst(world, foe.x, foe.y, FOE[foe.kind].color, 10, 170);
  }
  world.foes.length = 0;
  world.flash = 0.5;
  world.shake = 0.4;
  burst(world, CORE.x, CORE.y, '#f8f9fa', 40, 380);
  if (audio) audio.nova();
}

/** Start a fresh run from the title screen. */
export function startGame(world, audio) {
  world.phase = PHASE_PLAY;
  world.time = 0;
  world.score = 0;
  world.wave = 0;
  world.shields = SHIELDS;
  world.combo = 1;
  world.comboTimer = 0;
  world.kills = 0;
  world.shotsFired = 0;
  world.foes.length = 0;
  world.bolts.length = 0;
  world.gems.length = 0;
  world.novas.length = 0;
  world.particles.length = 0;
  world.floats.length = 0;
  world.ship.angle = -Math.PI / 2;
  world.ship.lane = 1;
  world.ship.radius = SHIP.lanes[1];
  world.ship.radiusFrom = SHIP.lanes[1];
  world.ship.radiusTo = SHIP.lanes[1];
  world.ship.laneT = 1;
  world.ship.cooldown = 0;
  world.ship.invulnerable = 0;
  startWave(world);
  if (audio) audio.wave();
}

export function stepWorld(world, input, audio, actions) {
  world.time += STEP;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - STEP);
  if (world.flash > 0) world.flash = Math.max(0, world.flash - STEP);
  if (world.bannerTimer > 0) world.bannerTimer -= STEP;
  if (world.comboTimer > 0) {
    world.comboTimer -= STEP;
    if (world.comboTimer <= 0) world.combo = 1;
  }

  // Particles and floating scores fade on every screen, even the title's.
  for (const p of world.particles) {
    p.x += p.vx * STEP;
    p.y += p.vy * STEP;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= STEP;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floats) {
    f.y -= 34 * STEP;
    f.life -= STEP * 0.9;
  }
  world.floats = world.floats.filter((f) => f.life > 0);

  if (world.phase !== PHASE_PLAY) return;

  const ship = world.ship;
  if (ship.cooldown > 0) ship.cooldown -= STEP;
  if (ship.invulnerable > 0) ship.invulnerable -= STEP;

  // --- steering: keys sweep the orbit; the pointer pulls the ship to its angle.
  const steer = input.steerAngle();
  if (steer !== 0) {
    ship.angle += steer * SHIP.sweep * STEP;
  } else {
    const pointer = input.pointerAngle();
    if (pointer !== null) {
      const diff = wrapAngle(pointer - ship.angle);
      const maxStep = SHIP.sweep * STEP;
      ship.angle += Math.max(-maxStep, Math.min(maxStep, diff));
    }
  }
  const lane = input.steerLane();
  if (lane !== 0) {
    const next = Math.max(0, Math.min(SHIP.lanes.length - 1, ship.lane + lane));
    if (next !== ship.lane) {
      ship.lane = next;
      ship.radiusFrom = ship.radius;
      ship.radiusTo = SHIP.lanes[next];
      ship.laneT = 0;
    }
  }
  if (ship.laneT < 1) {
    ship.laneT = Math.min(1, ship.laneT + STEP / SHIP.laneTime);
    const t = ship.laneT * ship.laneT * (3 - 2 * ship.laneT);
    ship.radius = ship.radiusFrom + (ship.radiusTo - ship.radiusFrom) * t;
  }

  // --- firing: hold Space or the pointer button; one bolt per cooldown.
  // `actions` arrives from the main loop, which already took it once.
  if ((actions & ACTION_FIRE) || input.keysFiring() || input.pointerFiring()) {
    if (ship.cooldown <= 0 && fireBolt(world) && audio) audio.shoot();
  }

  // --- waves: spawn on a timer until the wave's budget is spent, then roll on.
  world.waveTime += STEP;
  if (world.waveSpawned < world.waveTotal) {
    world.spawnTimer -= STEP;
    if (world.spawnTimer <= 0) {
      spawnFoe(world);
      const interval = Math.max(
        WAVE.minInterval,
        WAVE.interval * Math.pow(WAVE.intervalScale, world.wave - 1),
      );
      world.spawnTimer = interval * world.rng.range(0.7, 1.3);
    }
  }
  if (world.wave >= 2 && !world.novaSpawned && world.waveTime > WAVE.novaAt) {
    world.novaSpawned = true;
    const a = world.rng.next() * Math.PI * 2;
    const lane = world.rng.int(0, SHIP.lanes.length - 1);
    world.novas.push({
      x: CORE.x + Math.cos(a) * SHIP.lanes[lane],
      y: CORE.y + Math.sin(a) * SHIP.lanes[lane],
      life: NOVA.life,
    });
  }
  if (world.waveTime >= WAVE.seconds && world.foes.length === 0 && world.waveSpawned >= world.waveTotal) {
    world.score += 100 * world.wave;
    addFloat(world, CORE.x, CORE.y - 90, `WAVE BONUS +${100 * world.wave}`, '#80ed99');
    startWave(world);
    if (audio) audio.wave();
  }

  // --- drifters close on the core; weavers snake as they come.
  for (const foe of world.foes) {
    const def = FOE[foe.kind];
    foe.wobble += foe.wobbleSpeed * STEP;
    foe.rot += foe.spin * STEP;
    const toCore = angleTo(foe.x, foe.y, CORE.x, CORE.y);
    let heading = toCore;
    if (foe.kind === 'weaver') heading += Math.sin(foe.wobble) * 0.55;
    foe.x += Math.cos(heading) * foe.speed * STEP;
    foe.y += Math.sin(heading) * foe.speed * STEP;
    foe.angle = toCore;
  }

  // --- bolts fly straight and die off-screen.
  for (const bolt of world.bolts) {
    bolt.x += bolt.vx * STEP;
    bolt.y += bolt.vy * STEP;
    bolt.life -= STEP;
  }
  world.bolts = world.bolts.filter(
    (b) => b.life > 0 && b.x > -20 && b.x < FIELD.width + 20 && b.y > -20 && b.y < FIELD.height + 20,
  );

  // --- bolts meet drifters.
  for (const bolt of world.bolts) {
    for (const foe of world.foes) {
      if (foe.hp <= 0) continue;
      const d = Math.hypot(foe.x - bolt.x, foe.y - bolt.y);
      if (d < foe.radius + BOLT.radius) {
        foe.hp--;
        bolt.life = 0;
        burst(world, bolt.x, bolt.y, '#ffe66d', 4, 90);
        if (foe.hp <= 0) killFoe(world, foe, audio);
        break;
      }
    }
  }
  world.foes = world.foes.filter((f) => f.hp > 0);

  // --- drifters that reach the core cost a shield.
  const shipX = CORE.x + Math.cos(ship.angle) * ship.radius;
  const shipY = CORE.y + Math.sin(ship.angle) * ship.radius;
  for (const foe of world.foes) {
    const dCore = Math.hypot(foe.x - CORE.x, foe.y - CORE.y);
    if (dCore < CORE.radius + foe.radius * 0.5) {
      foe.hp = 0;
      breachCore(world, foe, audio);
    }
  }
  world.foes = world.foes.filter((f) => f.hp > 0);
  if (world.phase !== PHASE_PLAY) return;

  // --- the ship scoops gems and novas by flying through them.
  for (const gem of world.gems) {
    const a = angleTo(gem.x, gem.y, CORE.x, CORE.y);
    gem.x += Math.cos(a) * GEM.drift * STEP;
    gem.y += Math.sin(a) * GEM.drift * STEP;
    gem.life -= STEP;
    if (Math.hypot(gem.x - shipX, gem.y - shipY) < SHIP.scoop + 8) {
      gem.life = 0;
      const gained = GEM.points * world.combo;
      world.score += gained;
      addFloat(world, gem.x, gem.y, `+${gained}`, '#80ed99');
      if (audio) audio.gem();
    }
  }
  world.gems = world.gems.filter((g) => g.life > 0);
  for (const nova of world.novas) {
    nova.life -= STEP;
    if (Math.hypot(nova.x - shipX, nova.y - shipY) < SHIP.scoop + NOVA.radius) {
      nova.life = 0;
      detonateNova(world, audio);
    }
  }
  world.novas = world.novas.filter((n) => n.life > 0);

  // --- a drifter ramming the ship costs the combo, not a shield.
  if (ship.invulnerable <= 0) {
    for (const foe of world.foes) {
      const d = Math.hypot(foe.x - shipX, foe.y - shipY);
      if (d < foe.radius + 16) {
        foe.hp = 0;
        world.combo = 1;
        world.comboTimer = 0;
        ship.invulnerable = 1.2;
        burst(world, shipX, shipY, '#4cc9f0', 16, 200);
        if (audio) audio.hit();
      }
    }
    world.foes = world.foes.filter((f) => f.hp > 0);
  }
}
