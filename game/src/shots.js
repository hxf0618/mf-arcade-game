// The screenshot scenes behind ?shot=title|play|over. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (sweep toward the nearest drifter, fire, switch lanes to
// scoop a gem), so the frame is what real play looks like and the same seed
// always gives the same frame. Nothing here draws: the game's own renderer
// draws the staged state.

import { STEP } from './config.js';
import { createWorld, seedStars, startGame, stepWorld } from './world.js';

function autopilot(world) {
  const ship = world.ship;
  let angle = 0;
  let lane = 0;
  let fire = 0;
  // Chase the nearest drifter: sweep toward its angle, swap lanes for a gem.
  let target = null;
  let best = Infinity;
  for (const foe of world.foes) {
    const d = Math.hypot(foe.x - 640, foe.y - 360);
    if (d < best) {
      best = d;
      target = foe;
    }
  }
  let gem = null;
  let gemBest = Infinity;
  for (const g of world.gems) {
    const d = Math.hypot(g.x - 640, g.y - 360);
    if (d < gemBest) {
      gemBest = d;
      gem = g;
    }
  }
  const aimAt = gem && gemBest < 320 ? gem : target;
  if (aimAt) {
    const want = Math.atan2(aimAt.y - 360, aimAt.x - 640);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    angle = diff > 0.05 ? 1 : diff < -0.05 ? -1 : 0;
    fire = 1;
  }
  return {
    steerAngle: () => angle,
    steerLane: () => lane,
    pointerAngle: () => null,
    pointerFiring: () => false,
    keysFiring: () => fire === 1,
    takeActions: () => 0,
  };
}

/** Run `steps` fixed steps of real play under the autopilot. */
function play(world, steps, audio) {
  for (let i = 0; i < steps; i++) {
    stepWorld(world, autopilot(world), audio, 0);
    if (world.phase !== 'play') break;
  }
}

/**
 * Stage one scene. `name` is title, play or over; `seed` fixes the random
 * stream. Returns the world, ready for the renderer.
 */
export function stageShot(name, seed) {
  const world = createWorld(seed);
  seedStars(world);
  if (name === 'title') {
    world.time = 1.2;
    return world;
  }
  startGame(world, null);
  if (name === 'play') {
    // Play well with the autopilot until wave 3, then let the drifters pile
    // up unopposed for a few seconds (a real player caught flat-footed),
    // then fight back for a beat: the frame shows several drifters at
    // different ranges, bolts in flight and the combo running. Shorter idle
    // times are tried if standing still would already have lost the core.
    const idle = {
      steerAngle: () => 0,
      steerLane: () => 0,
      pointerAngle: () => null,
      pointerFiring: () => false,
      keysFiring: () => false,
      takeActions: () => 0,
    };
    const cap = Math.round(150 / STEP);
    for (const idleSeconds of [7, 5, 3]) {
      const staged = createWorld(seed);
      seedStars(staged);
      startGame(staged, null);
      let j = 0;
      for (; j < cap && staged.phase === 'play'; j++) {
        stepWorld(staged, autopilot(staged), null, 0);
        if (staged.wave === 3) break;
      }
      for (let k = 0; k < Math.round(idleSeconds / STEP) && staged.phase === 'play'; k++) {
        stepWorld(staged, idle, null, 0);
      }
      for (let k = 0; k < Math.round(1.5 / STEP) && staged.phase === 'play'; k++) {
        stepWorld(staged, autopilot(staged), null, 0);
      }
      if (staged.phase === 'play' && staged.foes.length >= 4) {
        return staged;
      }
      // Otherwise fall through and try a shorter idle; the last attempt is
      // kept even if it is quieter, so the shot always stages something.
      world = staged;
      if (staged.phase === 'play') break;
    }
    return world;
  }
  // Over: play until the core falls, then let the explosion settle a beat.
  play(world, Math.round(90 / STEP), null);
  if (world.phase !== 'over') {
    // The autopilot survived the full 90 seconds: force the ending by
    // letting drifters through with the ship parked.
    const idle = {
      steerAngle: () => 0,
      steerLane: () => 0,
      pointerAngle: () => null,
      pointerFiring: () => false,
      keysFiring: () => false,
      takeActions: () => 0,
    };
    for (let i = 0; i < Math.round(60 / STEP) && world.phase !== 'over'; i++) {
      stepWorld(world, idle, null, 0);
    }
  }
  world.time += 1.5;
  return world;
}
