// NOVA RING — the entry point. It owns the canvas, the fixed-step loop, the
// screen state (title, play, pause, game over) and the best score in this
// browser. The rules live in world.js, the drawing in render.js; this file
// only wires them together and keeps the loop honest: input is taken once per
// frame, the world advances in fixed steps, and the frame is drawn once.

import { BEST_KEY, FIELD, STEP } from './config.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { drawPaused, render } from './render.js';
import { stageShot } from './shots.js';
import { PHASE_OVER, PHASE_PLAY, PHASE_TITLE, createWorld, seedStars, startGame, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const audio = createAudio();
const input = createInput(canvas);

function fitCanvas() {
  canvas.width = window.innerWidth * window.devicePixelRatio;
  canvas.height = window.innerHeight * window.devicePixelRatio;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode or no storage: the best score just does not persist.
  }
}

let world;
let paused = false;
let announced = '';

function announce(text) {
  if (text === announced) return;
  announced = text;
  status.textContent = text;
}

// Screenshot mode: ?shot=title|play|over&seed=N stages a fixed scene and
// draws one frame, so a headless browser can capture the real game.
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '7');
  world = stageShot(shot, seed);
  world.best = readBest();
  fitCanvas();
  render(ctx, world, canvas.width, canvas.height);
  document.title = `NOVA RING — ${shot}`;
} else {
  world = createWorld((Date.now() % 2147483647) || 1);
  seedStars(world);
  world.best = readBest();

  let last = performance.now();
  let accumulator = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let delta = (now - last) / 1000;
    last = now;
    if (delta > 0.25) delta = 0.25;
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off' : 'Sound on');
    }
    if (actions & ACTION_PAUSE && world.phase === PHASE_PLAY) {
      paused = !paused;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (world.phase === PHASE_TITLE || world.phase === PHASE_OVER) {
        if (world.phase === PHASE_OVER && world.score > world.best) {
          world.best = world.score;
          saveBest(world.best);
        }
        startGame(world, audio);
        paused = false;
        announce('Game started');
      }
    }
    if (!paused && world.phase === PHASE_PLAY) {
      accumulator += delta;
      while (accumulator >= STEP) {
        stepWorld(world, input, audio, actions);
        accumulator -= STEP;
      }
    } else if (world.phase !== PHASE_PLAY) {
      // The title and game-over screens still tick the clock for their
      // blinking prompts and the twinkling starfield.
      world.time += delta;
    }
    render(ctx, world, canvas.width, canvas.height);
    if (paused && world.phase === PHASE_PLAY) drawPaused(ctx, canvas.width, canvas.height);
    if (world.phase === PHASE_PLAY) {
      announce(`Score ${world.score}, wave ${world.wave}, shields ${world.shields}`);
    } else if (world.phase === PHASE_OVER) {
      announce(`Game over. Final score ${world.score}.`);
    }
  }
  requestAnimationFrame(frame);
}
