// Everything the player sees: the starfield, the orbit lanes, the pulsing core,
// the ship and its enemies, the bolts and pickups, and the HUD — score at the
// top, wave at the left, shields at the right — plus the title, pause and game
// over screens. It only reads the world; it never changes it.

import { CORE, FIELD, FOE, PALETTE, SHIP, FONT } from './config.js';
import { PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-11, -6, -6, -14, 0, -7);
  ctx.bezierCurveTo(6, -14, 11, -6, 0, 5);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5d73' : 'rgba(255,93,115,0.22)';
  ctx.fill();
  ctx.restore();
}

function drawShip(ctx, x, y, angle, blink) {
  // While invulnerable the ship flickers instead of vanishing: a ghost at
  // low alpha, so a screenshot never catches it missing entirely.
  ctx.save();
  ctx.globalAlpha = blink ? 0.6 : 1;
  ctx.translate(x, y);
  ctx.scale(1.4, 1.4);
  ctx.rotate(angle + Math.PI / 2);
  // A dart: bright hull, pink trim, a glowing engine dot.
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(12, 12);
  ctx.lineTo(0, 6);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fillStyle = PALETTE.ship;
  ctx.fill();
  ctx.strokeStyle = PALETTE.shipTrim;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 10, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe66d';
  ctx.fill();
  ctx.restore();
}

function drawFoe(ctx, foe) {
  const def = FOE[foe.kind];
  ctx.save();
  ctx.translate(foe.x, foe.y);
  ctx.rotate(foe.rot);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  if (foe.kind === 'shard') {
    // A jagged shard: a four-point star.
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? foe.radius : foe.radius * 0.45;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (foe.kind === 'weaver') {
    // A ringed weaver: a hexagon with a hollow eye.
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * foe.radius, Math.sin(a) * foe.radius);
      else ctx.lineTo(Math.cos(a) * foe.radius, Math.sin(a) * foe.radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, foe.radius * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = '#1b1035';
    ctx.fill();
  } else {
    // A bulwark: a heavy square slab with rivets, slow and hard to crack.
    const s = foe.radius;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [dx, dy] of [[-s / 2, -s / 2], [s / 2, -s / 2], [-s / 2, s / 2], [s / 2, s / 2]]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cracks show how much hull is left.
    ctx.strokeStyle = '#7a2d00';
    ctx.lineWidth = 2;
    const cracks = 4 - foe.hp;
    for (let i = 0; i < cracks; i++) {
      ctx.beginPath();
      ctx.moveTo(-s + i * 9, -s);
      ctx.lineTo(-s + 6 + i * 9, s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const w = FIELD.width;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  // Score, big, dead centre at the top.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText(String(world.score).padStart(6, '0'), w / 2, 12);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText('SCORE', w / 2, 60);
  // Wave number, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText(`WAVE ${Math.max(1, world.wave)}`, 24, 18);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`BEST ${Math.max(world.best, world.score)}`, 24, 52);
  // Shields, top right: one heart per shield left.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText('SHIELDS', w - 24, 18);
  for (let i = 0; i < 3; i++) {
    drawHeart(ctx, w - 40 - i * 32, 66, 20, i < world.shields);
  }
  // Combo meter under the score, when a streak is running.
  if (world.combo > 1) {
    const pct = world.comboTimer / 4;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe66d';
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText(`COMBO x${world.combo}`, w / 2, 84);
    ctx.fillStyle = 'rgba(255,230,109,0.25)';
    ctx.fillRect(w / 2 - 60, 110, 120, 6);
    ctx.fillStyle = '#ffe66d';
    ctx.fillRect(w / 2 - 60, 110, 120 * Math.max(0, pct), 6);
  }
  // Wave banner, centre screen, fading.
  if (world.bannerTimer > 0 && world.banner) {
    ctx.globalAlpha = Math.min(1, world.bannerTimer);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 54px ${FONT}`;
    ctx.fillText(world.banner, w / 2, 250);
    ctx.globalAlpha = 1;
  }
}

function drawPanel(ctx, lines) {
  const w = 700;
  const h = 44 + lines.length * 34;
  const x = (FIELD.width - w) / 2;
  const y = (FIELD.height - h) / 2;
  ctx.fillStyle = 'rgba(16,20,42,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.ringHot;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  return { x, y, w, h };
}

export function render(ctx, world, canvasW, canvasH) {
  const scale = Math.min(canvasW / FIELD.width, canvasH / FIELD.height);
  const ox = (canvasW - FIELD.width * scale) / 2;
  const oy = (canvasH - FIELD.height * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.backdrop;
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake * 18, (Math.random() - 0.5) * world.shake * 18);
  }

  // Starfield, gently twinkling.
  for (const star of world.stars) {
    ctx.globalAlpha = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(world.time * 2 + star.twinkle));
    ctx.fillStyle = '#cdd6ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;

  // Orbit lanes: the ship's lane glows.
  for (let i = 0; i < SHIP.lanes.length; i++) {
    ctx.beginPath();
    ctx.arc(CORE.x, CORE.y, SHIP.lanes[i], 0, Math.PI * 2);
    ctx.strokeStyle = world.ship && world.ship.lane === i && world.phase === PHASE_PLAY ? PALETTE.ringHot : PALETTE.ring;
    ctx.lineWidth = world.ship && world.ship.lane === i && world.phase === PHASE_PLAY ? 2.5 : 1.5;
    ctx.stroke();
  }

  // The reactor core: a pulsing sun with a hazard ring.
  const pulse = 1 + 0.06 * Math.sin(world.time * 3.2);
  const glow = ctx.createRadialGradient(CORE.x, CORE.y, 4, CORE.x, CORE.y, CORE.radius * 2.4);
  glow.addColorStop(0, 'rgba(255,159,28,0.5)');
  glow.addColorStop(1, 'rgba(255,159,28,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(CORE.x, CORE.y, CORE.radius * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CORE.x, CORE.y, CORE.radius * pulse, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.core;
  ctx.fill();
  ctx.strokeStyle = PALETTE.coreGlow;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CORE.x, CORE.y, CORE.radius * 0.55 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  // Shield ring around the core: one arc per shield left.
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(CORE.x, CORE.y, CORE.radius + 12, (i / 3) * Math.PI * 2 - Math.PI / 2 + 0.12, ((i + 1) / 3) * Math.PI * 2 - Math.PI / 2 - 0.12);
    ctx.strokeStyle = i < world.shields ? '#80ed99' : 'rgba(128,237,153,0.15)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Pickups: star shards drift in green, the nova burns white.
  for (const gem of world.gems) {
    const blink = 0.6 + 0.4 * Math.sin(world.time * 6);
    ctx.globalAlpha = blink;
    ctx.save();
    ctx.translate(gem.x, gem.y);
    ctx.rotate(world.time * 2);
    ctx.fillStyle = '#80ed99';
    ctx.fillRect(-7, -7, 14, 14);
    ctx.fillStyle = '#d8f3dc';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  for (const nova of world.novas) {
    const blink = 0.6 + 0.4 * Math.sin(world.time * 8);
    ctx.globalAlpha = blink;
    ctx.beginPath();
    ctx.arc(nova.x, nova.y, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#f8f9fa';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(nova.x, nova.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('NOVA', nova.x, nova.y + 30);
  }

  // Drifters, bolts, particles, floating scores.
  for (const foe of world.foes) drawFoe(ctx, foe);
  ctx.fillStyle = '#ffe66d';
  for (const bolt of world.bolts) {
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,230,109,0.4)';
    ctx.beginPath();
    ctx.arc(bolt.x, bolt.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
  }
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = `800 20px ${FONT}`;
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // The ship, blinking while invulnerable after a hit.
  if (world.phase === PHASE_PLAY || world.phase === PHASE_OVER) {
    const ship = world.ship;
    const x = CORE.x + Math.cos(ship.angle) * ship.radius;
    const y = CORE.y + Math.sin(ship.angle) * ship.radius;
    const blink = ship.invulnerable > 0 && Math.floor(world.time * 12) % 2 === 0;
    drawShip(ctx, x, y, ship.angle, blink);
  }

  if (world.phase === PHASE_PLAY) drawHud(ctx, world);

  if (world.phase === PHASE_TITLE) {
    ctx.fillStyle = 'rgba(7,10,24,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.core;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('NOVA RING', FIELD.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('Hold the ring. Guard the core. Cash in the combo.', FIELD.width / 2, 232);
    const panel = drawPanel(ctx, [
      '◀ ▶ / A D — sweep around the core',
      '▲ ▼ / W S — switch orbit lane',
      'SPACE / CLICK — fire (hold to keep firing)',
      'Scoop green shards · grab the white NOVA to clear the sky',
      'Drifters that reach the core cost a shield — lose 3 and it is over',
    ]);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    const lines = [
      '◀ ▶ / A D — sweep around the core',
      '▲ ▼ / W S — switch orbit lane',
      'SPACE / CLICK — fire (hold to keep firing)',
      'Scoop green shards · grab the white NOVA to clear the sky',
      'Drifters that reach the core cost a shield — lose 3 and it is over',
    ];
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, panel.y + 40 + i * 34);
    });
    ctx.fillStyle = '#ffe66d';
    ctx.font = `800 28px ${FONT}`;
    const blink = Math.floor(world.time * 2) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE TO LAUNCH', FIELD.width / 2, 560);
    if (world.best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 18px ${FONT}`;
      ctx.fillText(`BEST ${world.best}`, FIELD.width / 2, 600);
    }
  }

  if (world.phase === PHASE_OVER) {
    ctx.fillStyle = 'rgba(7,10,24,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d73';
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText(`FINAL SCORE ${world.score}`, FIELD.width / 2, 280);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(`Wave ${Math.max(1, world.wave)}  ·  ${world.kills} drifters destroyed  ·  ${world.shotsFired} shots fired`, FIELD.width / 2, 340);
    if (world.score >= world.best && world.score > 0) {
      ctx.fillStyle = '#ffe66d';
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText('NEW BEST!', FIELD.width / 2, 388);
    } else {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `600 22px ${FONT}`;
      ctx.fillText(`Best ${world.best}`, FIELD.width / 2, 388);
    }
    ctx.fillStyle = '#ffe66d';
    ctx.font = `800 28px ${FONT}`;
    const blink = Math.floor(world.time * 2) % 2 === 0;
    if (blink) ctx.fillText('PRESS SPACE TO PLAY AGAIN', FIELD.width / 2, 470);
  }

  // A red flash when the core is breached.
  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,93,115,${(world.flash * 0.7).toFixed(3)})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}

export function drawPaused(ctx, canvasW, canvasH) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(7,10,24,0.6)';
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `800 48px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', canvasW / 2, canvasH / 2);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('P to resume', canvasW / 2, canvasH / 2 + 44);
}
