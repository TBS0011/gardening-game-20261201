// Keyboard and pointer input. The cursor moves one bed per key press, so a held arrow
// repeats through the grid; one-shot presses (use tool, end day, buy, pause) are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost and
// never counted twice. Pointer presses are reported as logical coordinates for hit-testing.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_BUY = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyN']);
const BUY = new Set(['KeyB']);
const SEED_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };
const WATER_KEYS = new Set(['Digit5', 'KeyQ']);
const HARVEST_KEYS = new Set(['Digit6', 'KeyH']);

export function createInput(target) {
  let actions = 0;
  const moves = [];
  let toolPick = null;
  let seedPick = null;
  let pointer = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) moves.push([0, -1]);
    else if (DOWN.has(event.code)) moves.push([0, 1]);
    else if (LEFT.has(event.code)) moves.push([-1, 0]);
    else if (RIGHT.has(event.code)) moves.push([1, 0]);
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (BUY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUY;
    } else if (event.code in SEED_KEYS) {
      seedPick = SEED_KEYS[event.code];
    } else if (WATER_KEYS.has(event.code)) {
      toolPick = 'water';
    } else if (HARVEST_KEYS.has(event.code)) {
      toolPick = 'harvest';
    } else return;
    event.preventDefault();
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    pointer = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  });

  return {
    /** Queued cursor steps since the last call, each [dx, dy]. */
    takeMoves() {
      return moves.splice(0, moves.length);
    },
    /** The latest tool pick since the last call ('water' | 'harvest'), or null. */
    takeToolPick() {
      const taken = toolPick;
      toolPick = null;
      return taken;
    },
    /** The latest seed pick since the last call (0..3), or null. */
    takeSeedPick() {
      const taken = seedPick;
      seedPick = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The latest pointer press in logical coordinates, or null. */
    takePointer() {
      const taken = pointer;
      pointer = null;
      return taken;
    },
  };
}
