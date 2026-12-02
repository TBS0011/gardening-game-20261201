// Boot and the one loop: input is read every frame, the world answers in actions, and the
// renderer paints what is there. The game moves between four screens: title, play, paused
// and game over. Particles (floating gains, water drops, harvest sparkles) are the loop's
// own feedback; the world never draws.
//
// ?seed=N fixes the weather, the weeds and the growth. ?shot=cover|sprout|harvest|autumn|start
// (with &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, TOOL_HARVEST, TOOL_WATER } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BUY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT,
  EVENT_WATER, createWorld,
} from './world.js';
import {
  ACTION_BUY, ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { plotRect } from './config.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

/** Test and debugging hook: the world, its state and the loop's screen, for headless play-tests. */
window.__garden = { world, state: world.state, screen: SCREEN_TITLE, version: 1 };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 1.2, [], scene.watering);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let last = performance.now();
  let lastWaterAt = -10;
  let toastSince = 0;
  const particles = [];
  window.__garden.screen = screen;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function plotCenter(col, row) {
    const rect = plotRect(col, row);
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  }

  function spawnGain(col, row, amount) {
    const at = plotCenter(col, row);
    particles.push({ kind: 'gain', x: at.x, y: at.y - 20, vy: -34, life: 1, text: `+$${amount}` });
    for (let i = 0; i < 6; i += 1) {
      particles.push({ kind: 'spark', x: at.x + (i - 2.5) * 12, y: at.y - 10 - (i % 3) * 8, vy: -18, life: 1 });
    }
  }

  function spawnDrops(col, row) {
    const at = plotCenter(col, row);
    for (let i = 0; i < 5; i += 1) {
      particles.push({ kind: 'drop', x: at.x - 20 + i * 10, y: at.y - 30, vy: 90, life: 1 });
    }
  }

  function startGame() {
    world.reset();
    particles.length = 0;
    screen = SCREEN_PLAY;
    window.__garden.screen = screen;
    announce('Playing. Plant, water and harvest through 4 seasons.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    window.__garden.screen = screen;
    if (world.state.coins > best) {
      best = world.state.coins;
      saveBest(best);
    }
    announce(`Season's end. Final coins ${world.state.coins}. Best ${best}.`);
  }

  function handleToolResult(events) {
    const { col, row } = world.state.cursor;
    if (events & EVENT_WATER) {
      lastWaterAt = performance.now() / 1000;
      spawnDrops(col, row);
    } else if (events & EVENT_HARVEST) {
      const gain = world.state.lastGain;
      if (gain !== null) spawnGain(gain.col, gain.row, gain.amount);
    } else if (events & EVENT_PLANT) {
      const at = plotCenter(col, row);
      particles.push({ kind: 'spark', x: at.x, y: at.y - 10, vy: -12, life: 1 });
    }
    if (events & (EVENT_ERROR | EVENT_BUY | EVENT_HARVEST | EVENT_PLANT | EVENT_WATER)) toastSince = performance.now() / 1000;
  }

  function handlePointer() {
    const pointer = input.takePointer();
    if (pointer === null) return;
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const hit = renderer.hitTest(pointer.x, pointer.y);
    if (hit === null) return;
    if (hit.kind === 'plot') {
      world.state.cursor = { col: hit.col, row: hit.row };
      handleToolResult(world.useTool());
    } else if (hit.kind === 'tool') {
      world.selectTool(hit.tool);
    } else if (hit.kind === 'seed') {
      world.selectSeed(hit.crop);
    } else if (hit.kind === 'buy') {
      if (world.buySeed(hit.crop) & EVENT_BUY) toastSince = performance.now() / 1000;
    } else if (hit.kind === 'endday') {
      const events = world.endDay();
      if (events & EVENT_OVER) endGame();
      else toastSince = performance.now() / 1000;
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) handleToolResult(world.useTool());
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        window.__garden.screen = screen;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        window.__garden.screen = screen;
        announce('Playing.');
      }
    } else if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      const events = world.endDay();
      if (events & EVENT_OVER) endGame();
      else toastSince = performance.now() / 1000;
    } else if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      if (world.buySeed(world.state.seed) & EVENT_BUY) toastSince = performance.now() / 1000;
    }
  }

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const now = nowMs / 1000;
    const dt = Math.min((nowMs - last) / 1000, 0.25);
    last = nowMs;
    if (screen === SCREEN_PLAY) {
      for (const [dx, dy] of input.takeMoves()) world.moveCursor(dx, dy);
      const toolPick = input.takeToolPick();
      if (toolPick === TOOL_WATER) world.selectTool(TOOL_WATER);
      else if (toolPick === TOOL_HARVEST) world.selectTool(TOOL_HARVEST);
      const seedPick = input.takeSeedPick();
      if (seedPick !== null) world.selectSeed(seedPick);
    } else {
      input.takeMoves();
      input.takeToolPick();
      input.takeSeedPick();
    }
    handleActions();
    handlePointer();
    // Particles rise and fade; the toast clears after a short while.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const particle = particles[i];
      particle.y += particle.vy * dt;
      particle.life -= dt * 0.7;
      if (particle.life <= 0) particles.splice(i, 1);
    }
    if (world.state.toast !== '' && now - toastSince > 2.5) world.state.toast = '';
    const watering = now - lastWaterAt < 0.7;
    renderer.draw(world.state, screen, best, now, particles, watering);
  }

  // Leaving the tab pauses a running game rather than letting a day sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__garden.screen = screen;
      announce('Paused.');
    }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
