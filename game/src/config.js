// Every tuning number, crop, season and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The garden bed grid: 6 columns by 3 rows of plots. */
export const GRID = { cols: 6, rows: 3, x: 24, y: 84, width: 856, height: 520 };

/** The right-hand panel: tools, seed shop, harvest basket and the End Day button. */
export const PANEL = { x: 904, y: 84, width: 352, height: 520 };

/** A season lasts this many days; the game runs all four seasons, then ends. */
export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASON_COUNT;

/** Moisture: a plot holds 0..3 drops. Watering adds 2, rain adds 2, a crop drinks its need a night. */
export const MOISTURE_MAX = 3;
export const WATER_ADD = 2;
export const RAIN_ADD = 2;

/** Fertility: a plot holds 0..2. Heavy feeders spend 1 on harvest; an empty plot regrows 1 a night. */
export const FERTILITY_MAX = 2;
export const FALLOW_RECOVER_DAYS = 1;

/** Each day at most this many weeds may sprout, and at most this many may stand at once. */
export const WEED_DAILY_CHANCE = 0.28;
export const WEED_MAX = 3;

/** Rain chance each night; rain waters every plot and the crops drink free that night. */
export const RAIN_CHANCE = 0.18;

/** Coins the gardener starts with: enough to fill most beds on day one. */
export const START_COINS = 30;

/**
 * The four crops. `days` is nights to mature. `waterNeed` is the moisture a crop must have
 * to grow a stage overnight. `favSeason` pays double at harvest in that season. `feed` is
 * the fertility a harvest spends: light feeders (radish, lettuce) spend none, heavy feeders
 * (tomato, pumpkin) spend one, so the dear crops need the beds rotated.
 */
export const CROPS = [
  { id: 'radish', name: 'Radish', days: 2, seedPrice: 2, sellPrice: 5, waterNeed: 1, favSeason: 3, feed: 0, leaf: '#4e9a51', fruit: '#e2574c' },
  { id: 'lettuce', name: 'Lettuce', days: 3, seedPrice: 3, sellPrice: 8, waterNeed: 1, favSeason: 0, feed: 0, leaf: '#8fce62', fruit: '#c9e89a' },
  { id: 'tomato', name: 'Tomato', days: 4, seedPrice: 4, sellPrice: 12, waterNeed: 2, favSeason: 1, feed: 1, leaf: '#2f7d32', fruit: '#e63946' },
  { id: 'pumpkin', name: 'Pumpkin', days: 5, seedPrice: 6, sellPrice: 20, waterNeed: 2, favSeason: 2, feed: 1, leaf: '#3e7d32', fruit: '#f4841f' },
];

/** The four seasons, in order, with the palette each one paints the garden in. */
export const SEASONS = [
  { name: 'Spring', chip: '#7fbf5a', sky: '#fdeecf', grass: '#a8d98a' },
  { name: 'Summer', chip: '#f2b705', sky: '#fdf3c4', grass: '#8fca6d' },
  { name: 'Autumn', chip: '#e07b39', sky: '#fbe3c2', grass: '#c9a85e' },
  { name: 'Winter', chip: '#7fb3d5', sky: '#e8eef2', grass: '#a9c4a4' },
];

/** Tools the gardener carries. Planting also picks which seed (keys 1-4). */
export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

export const PALETTE = {
  backdrop: '#f3e9d2',
  bar: '#fff8e7',
  barEdge: '#d9c39a',
  soilDry: '#a9805e',
  soil: '#8a5a3b',
  soilWet: '#6b4226',
  soilRich: '#5d3a22',
  bedEdge: '#7a4a2b',
  panel: '#fffdf5',
  panelEdge: '#c9a86a',
  text: '#3d2b1f',
  muted: '#7a6a55',
  accent: '#2f7d32',
  gold: '#b8860b',
  danger: '#c0392b',
  button: '#4a90d9',
  buttonEdge: '#2f6db3',
  endDay: '#e07b39',
  endDayEdge: '#b25a1e',
  gardenerHat: '#f2c94c',
  gardenerShirt: '#4a90d9',
  gardenerSkin: '#f2c19b',
  can: '#7d9bb5',
  droplet: '#4fc3f7',
  weed: '#2e6b34',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best final-coins total is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-garden.best';

/** Plot rectangle for a column/row, in logical pixels. */
export function plotRect(col, row) {
  const cellW = GRID.width / GRID.cols;
  const cellH = GRID.height / GRID.rows;
  return {
    x: GRID.x + col * cellW + 7,
    y: GRID.y + row * cellH + 8,
    width: cellW - 14,
    height: cellH - 16,
  };
}

/** Season index (0..3) and day inside the season (1..7) for an absolute day (1..28). */
export function seasonOf(day) {
  return Math.min(SEASON_COUNT - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}
