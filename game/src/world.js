// The game's rules and state, with no drawing and no browser in it: the garden beds, the
// gardener's tools, the seed and harvest inventories, the coins, the day and season clock,
// the weather and the weeds. Actions return what happened as bit flags, so the caller can
// react (particles, toasts, announcements) without the world knowing about screens.
import {
  CROPS, DAYS_PER_SEASON, FALLOW_RECOVER_DAYS, FERTILITY_MAX, GRID, MOISTURE_MAX,
  RAIN_ADD, RAIN_CHANCE, SEASONS, SEASON_COUNT, START_COINS, TOOL_HARVEST, TOOL_PLANT,
  TOOL_WATER, TOTAL_DAYS, WATER_ADD, WEED_DAILY_CHANCE, WEED_MAX, seasonOf,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_WEED = 8;
export const EVENT_BUY = 16;
export const EVENT_DAY = 32;
export const EVENT_OVER = 64;
export const EVENT_ERROR = 128;

const WEATHERS = ['sunny', 'sunny', 'sunny', 'cloudy', 'cloudy', 'rainy'];
const SEASON_NAMES = SEASONS.map((season) => season.name);

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < GRID.cols * GRID.rows; index += 1) {
    plots.push({ crop: null, moisture: 1, fertility: FERTILITY_MAX, weed: false, fallow: 0 });
  }
  const state = {
    plots,
    cursor: { col: 2, row: 1 },
    tool: TOOL_PLANT,
    seed: 0,
    coins: START_COINS,
    seeds: [3, 2, 1, 0],
    harvested: [0, 0, 0, 0],
    day: 1,
    weather: 'sunny',
    toast: '',
    lastGain: null,
    over: false,
    stats: { planted: 0, watered: 0, harvested: 0, weedsCleared: 0, earned: 0 },
  };

  function plotAt(col, row) {
    return plots[row * GRID.cols + col];
  }

  function reset() {
    for (const plot of plots) {
      plot.crop = null;
      plot.moisture = 1;
      plot.fertility = FERTILITY_MAX;
      plot.weed = false;
      plot.fallow = 0;
    }
    state.cursor = { col: 2, row: 1 };
    state.tool = TOOL_PLANT;
    state.seed = 0;
    state.coins = START_COINS;
    state.seeds = [3, 2, 1, 0];
    state.harvested = [0, 0, 0, 0];
    state.day = 1;
    state.weather = WEATHERS[Math.floor(random() * WEATHERS.length)];
    state.toast = '';
    state.lastGain = null;
    state.over = false;
    state.stats = { planted: 0, watered: 0, harvested: 0, weedsCleared: 0, earned: 0 };
  }

  function moveCursor(dx, dy) {
    state.cursor.col = Math.min(GRID.cols - 1, Math.max(0, state.cursor.col + dx));
    state.cursor.row = Math.min(GRID.rows - 1, Math.max(0, state.cursor.row + dy));
  }

  function selectTool(tool) {
    state.tool = tool;
  }

  function selectSeed(index) {
    state.seed = index;
    state.tool = TOOL_PLANT;
  }

  /** Price a crop sells for today: double in its favourite season. */
  function sellPrice(cropIndex) {
    const crop = CROPS[cropIndex];
    return seasonOf(state.day) === crop.favSeason ? crop.sellPrice * 2 : crop.sellPrice;
  }

  function isMature(plot) {
    return plot.crop !== null && plot.crop.stage >= CROPS[plot.crop.type].days;
  }

  function plantAt(col, row) {
    const plot = plotAt(col, row);
    if (plot.weed) {
      state.toast = 'Clear the weed first!';
      return EVENT_ERROR;
    }
    if (plot.crop !== null) {
      state.toast = 'Something already grows here.';
      return EVENT_ERROR;
    }
    if (state.seeds[state.seed] <= 0) {
      state.toast = `No ${CROPS[state.seed].name} seeds left — buy more!`;
      return EVENT_ERROR;
    }
    state.seeds[state.seed] -= 1;
    plot.crop = { type: state.seed, stage: 0, half: false };
    plot.fallow = 0;
    state.stats.planted += 1;
    state.toast = '';
    return EVENT_PLANT;
  }

  function waterAt(col, row) {
    const plot = plotAt(col, row);
    if (plot.moisture >= MOISTURE_MAX) {
      state.toast = 'This bed is already soaked.';
      return EVENT_ERROR;
    }
    plot.moisture = Math.min(MOISTURE_MAX, plot.moisture + WATER_ADD);
    state.stats.watered += 1;
    state.toast = '';
    return EVENT_WATER;
  }

  function harvestAt(col, row) {
    const plot = plotAt(col, row);
    if (plot.weed) {
      plot.weed = false;
      state.stats.weedsCleared += 1;
      state.toast = 'Weed cleared!';
      return EVENT_WEED;
    }
    if (plot.crop === null) {
      state.toast = 'Nothing to harvest here.';
      return EVENT_ERROR;
    }
    if (!isMature(plot)) {
      state.toast = 'Not ripe yet — give it another day.';
      return EVENT_ERROR;
    }
    const cropIndex = plot.crop.type;
    const value = sellPrice(cropIndex);
    state.coins += value;
    state.harvested[cropIndex] += 1;
    state.stats.harvested += 1;
    state.stats.earned += value;
    state.lastGain = { amount: value, col, row, crop: cropIndex };
    plot.crop = null;
    plot.fertility = Math.max(0, plot.fertility - CROPS[cropIndex].feed);
    plot.fallow = 0;
    state.toast = `${CROPS[cropIndex].name} sold for $${value}!`;
    return EVENT_HARVEST;
  }

  /** Use the gardener's current tool on the cursor's plot. */
  function useTool() {
    const { col, row } = state.cursor;
    if (state.tool === TOOL_WATER) return waterAt(col, row);
    if (state.tool === TOOL_HARVEST) return harvestAt(col, row);
    return plantAt(col, row);
  }

  /** Buy one seed of a crop, if the coins cover it. */
  function buySeed(cropIndex) {
    const price = CROPS[cropIndex].seedPrice;
    if (state.coins < price) {
      state.toast = `Not enough coins for ${CROPS[cropIndex].name} seeds.`;
      return EVENT_ERROR;
    }
    state.coins -= price;
    state.seeds[cropIndex] += 1;
    state.toast = `Bought a ${CROPS[cropIndex].name} seed for $${price}.`;
    return EVENT_BUY;
  }

  /** One night passes: the crops drink and grow, weeds may sprout, fallow beds recover. */
  function growOvernight() {
    for (const plot of plots) {
      if (plot.crop === null) {
        plot.fallow += 1;
        if (plot.fallow >= FALLOW_RECOVER_DAYS && plot.fertility < FERTILITY_MAX) {
          plot.fertility += 1;
          plot.fallow = 0;
        }
        continue;
      }
      if (plot.weed) continue;
      const crop = CROPS[plot.crop.type];
      if (plot.moisture < crop.waterNeed) continue;
      plot.moisture = Math.max(0, plot.moisture - crop.waterNeed);
      if (plot.fertility > 0) {
        plot.crop.stage = Math.min(crop.days, plot.crop.stage + 1);
      } else if (plot.crop.half) {
        plot.crop.stage = Math.min(crop.days, plot.crop.stage + 1);
        plot.crop.half = false;
      } else {
        plot.crop.half = true;
      }
    }
  }

  /** A weed sprouts on a random bed, up to the standing cap. */
  function sproutWeed() {
    let standing = 0;
    for (const plot of plots) if (plot.weed) standing += 1;
    if (standing >= WEED_MAX || random() >= WEED_DAILY_CHANCE) return;
    const clear = [];
    for (let index = 0; index < plots.length; index += 1) if (!plots[index].weed) clear.push(index);
    if (clear.length === 0) return;
    plots[clear[Math.floor(random() * clear.length)]].weed = true;
  }

  /** Roll the next day's weather; rain waters every bed at once. */
  function rollWeather() {
    const rainy = random() < RAIN_CHANCE;
    state.weather = rainy ? 'rainy' : WEATHERS[Math.floor(random() * (WEATHERS.length - 1))];
    if (state.weather === 'rainy') {
      for (const plot of plots) plot.moisture = Math.min(MOISTURE_MAX, plot.moisture + RAIN_ADD);
    }
    return state.weather === 'rainy';
  }

  /**
   * End the day: the night's growth, a possible weed, the next day's weather, and the
   * season turning over. Returns EVENT_DAY, plus EVENT_OVER when the last day has passed.
   */
  function endDay() {
    if (state.over) return EVENT_OVER;
    growOvernight();
    sproutWeed();
    state.day += 1;
    if (state.day > TOTAL_DAYS) {
      state.day = TOTAL_DAYS;
      state.over = true;
      state.toast = '';
      return EVENT_DAY | EVENT_OVER;
    }
    const rained = rollWeather();
    state.toast = rained ? `Day ${state.day} — rain watered every bed!` : `Day ${state.day} — ${SEASON_NAMES[seasonOf(state.day)]}.`;
    return EVENT_DAY;
  }

  reset();
  return {
    state, reset, moveCursor, selectTool, selectSeed, buySeed, useTool,
    plantAt, waterAt, harvestAt, endDay, sellPrice, isMature, plotAt,
  };
}
