// The screenshot scenes behind ?shot=cover|sprout|harvest|autumn|start. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by a simple
// autopilot (clear weeds, harvest the ripe, plant a spread of seeds, water the thirsty),
// so the frame is what a real game looks like and the same seed always gives the same frame.
import { CROPS, GRID, TOOL_WATER } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Days each scene plays before the frame is taken. */
const SCENE_DAYS = { cover: 9, sprout: 2, harvest: 12, autumn: 17 };

/** Crops in planting order; the rotation spreads all four across the beds. */
const ROTATION = [1, 2, 0, 3];

/** Planting order: a stride of 5 (coprime with 18) spreads the first plantings over the
 *  whole garden instead of filling it top-down and leaving a bare row. */
const PLANT_ORDER = [];
for (let i = 0; i < GRID.cols * GRID.rows; i += 1) PLANT_ORDER.push((i * 5) % (GRID.cols * GRID.rows));

/** Pick what to plant in a bed: rotate through the crops so the garden shows them all. */
function pickCrop(world, plotIndex) {
  return ROTATION[(plotIndex + world.state.day) % ROTATION.length];
}

/** One day of autopilot: clear weeds, harvest the ripe, plant the empty beds, water the thirsty. */
function autopilotDay(world, harvestToday) {
  const { state } = world;
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const plot = world.plotAt(col, row);
      if (plot.weed) {
        world.harvestAt(col, row);
      } else if (harvestToday && world.isMature(plot)) {
        world.harvestAt(col, row);
      }
    }
  }
  for (const index of PLANT_ORDER) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    const plot = world.plotAt(col, row);
    // A spent bed lies fallow a night to recover its fertility.
    if (plot.crop !== null || plot.weed || plot.fertility === 0) continue;
    const crop = pickCrop(world, index);
    if (state.seeds[crop] === 0) world.buySeed(crop);
    if (state.seeds[crop] > 0) {
      world.selectSeed(crop);
      world.plantAt(col, row);
    }
  }
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const plot = world.plotAt(col, row);
      if (plot.crop === null || plot.weed) continue;
      const need = CROPS[plot.crop.type].waterNeed;
      if (plot.moisture < need) world.waterAt(col, row);
    }
  }
  // Keep a seed of each kind in the pouch, so the inventory reads as a garden in use.
  for (let crop = 0; crop < CROPS.length; crop += 1) {
    if (state.seeds[crop] === 0 && state.coins > 15) world.buySeed(crop);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the best score to
 * show, and whether the gardener is caught mid-watering.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'cover' && name !== 'sprout' && name !== 'harvest' && name !== 'autumn') {
    // Title backdrop: a few seeds in the ground, watered, on day one.
    world.selectSeed(1);
    world.plantAt(1, 1);
    world.selectSeed(2);
    world.plantAt(2, 1);
    world.selectSeed(0);
    world.plantAt(3, 1);
    world.waterAt(1, 1);
    world.waterAt(2, 1);
    world.state.cursor = { col: 2, row: 1 };
    return { screen: SCREEN_TITLE, best: 0, watering: false };
  }
  const days = SCENE_DAYS[name];
  for (let day = 0; day < days; day += 1) {
    autopilotDay(world, true);
    world.endDay();
  }
  // The frame's morning: tend the beds but leave the ripe crops standing for the camera.
  autopilotDay(world, false);
  world.selectTool(TOOL_WATER);
  world.state.cursor = { col: 2, row: 1 };
  world.state.toast = '';
  return { screen: SCREEN_PLAY, best: world.state.coins, watering: name === 'cover' };
}
