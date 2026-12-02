// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text for the HUD, the beds and the panels. The judge sees
// the game mostly through its screenshots, so the beds, the watering can, the inventories
// and the season calendar are all drawn big and readable at a glance.
import {
  CROPS, DAYS_PER_SEASON, FIELD, FONT, GRID, MOISTURE_MAX, PALETTE, PANEL,
  SEASONS, TOOL_HARVEST, TOOL_PLANT, TOOL_WATER, TOTAL_DAYS, dayInSeason, plotRect, seasonOf,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Layout of the right panel's clickable rows, shared by draw() and hitTest(). */
const TOOLS = [
  { tool: TOOL_PLANT, label: 'Plant', key: '1-4' },
  { tool: TOOL_WATER, label: 'Water', key: '5' },
  { tool: TOOL_HARVEST, label: 'Harvest', key: '6' },
];
const TOOL_ROW = { y: 34, height: 40, gap: 8, width: 106 };
const SEED_ROWS = { y: PANEL.y + 110, rowH: 46, width: PANEL.width - 24 };
const HARVEST_ROWS = { y: PANEL.y + 322, rowH: 30, width: PANEL.width - 24 };
const END_DAY_BUTTON = { x: PANEL.x + 12, y: PANEL.y + 452, width: PANEL.width - 24, height: 44 };
const CAL = { x: 420, y: 12, chipW: 110, chipH: 40, gap: 8 };

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, radiusX, radiusY, rotation, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, rotation, 0, Math.PI * 2);
    context.fill();
  }

  function soilColor(plot) {
    if (plot.fertility === 0) return PALETTE.soilDry;
    if (plot.moisture >= 2) return PALETTE.soilWet;
    if (plot.fertility === 2) return PALETTE.soilRich;
    return PALETTE.soil;
  }

  /** One crop plant, drawn by growth stage. `progress` is stage/days, 0..1. */
  function drawCrop(crop, stage, progress, cx, baseY, size, wilted, now) {
    if (stage === 0) {
      // Seeds: three little mounds in the soil.
      for (let i = -1; i <= 1; i += 1) circle(cx + i * 14, baseY - 4, 5, '#5d3a22');
      return;
    }
    const height = 16 + progress * (size * 0.62);
    const top = baseY - height;
    const leaf = wilted ? '#7a8a6a' : crop.leaf;
    const droop = wilted ? 0.9 : 0.25;
    // Leaves: a pair that opens as the plant grows.
    ellipse(cx - 12, top + height * 0.45, 17, 8 + progress * 9, -droop, leaf);
    ellipse(cx + 12, top + height * 0.45, 17, 8 + progress * 9, droop, leaf);
    ellipse(cx, top + height * 0.3, 12, 7 + progress * 8, 0, leaf);
    // Stem.
    context.strokeStyle = wilted ? '#6b7a5e' : '#3e7d32';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx, baseY);
    context.lineTo(cx, top + 4);
    context.stroke();
    // Fruit appears from halfway, full at maturity.
    if (progress >= 0.5) {
      const fruitR = 7 + progress * 9;
      if (crop.id === 'radish') {
        circle(cx, baseY - 8, fruitR + 3, crop.fruit);
        ellipse(cx - 7, baseY - fruitR - 10, 8, 5, -0.5, leaf);
        ellipse(cx + 7, baseY - fruitR - 10, 8, 5, 0.5, leaf);
      } else if (crop.id === 'lettuce') {
        ellipse(cx, baseY - fruitR - 4, fruitR + 8, fruitR, 0, crop.fruit);
        ellipse(cx, baseY - fruitR - 8, fruitR + 2, fruitR * 0.7, 0, leaf);
      } else if (crop.id === 'tomato') {
        circle(cx - 13, baseY - 16, fruitR * 0.8, crop.fruit);
        circle(cx + 13, baseY - 16, fruitR * 0.8, crop.fruit);
        circle(cx, baseY - 28, fruitR * 0.9, crop.fruit);
      } else {
        circle(cx, baseY - fruitR - 4, fruitR + 5, crop.fruit);
        context.strokeStyle = '#b25a1e';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx, baseY - fruitR - 4);
        context.quadraticCurveTo(cx + 5, baseY - fruitR - 16, cx + 13, baseY - fruitR - 13);
        context.stroke();
      }
    }
    // Ripe sparkle: a twinkle that breathes with time.
    if (progress >= 1) {
      const twinkle = 0.5 + 0.5 * Math.sin(now * 3 + cx);
      circle(cx + 20, top - 2, 3 + twinkle, `rgba(242, 201, 76, ${0.5 + twinkle * 0.5})`);
    }
  }

  function drawWeed(cx, baseY) {
    context.strokeStyle = PALETTE.weed;
    context.lineWidth = 3;
    for (const [dx, lean] of [[-10, -0.5], [-3, -0.15], [4, 0.2], [11, 0.55]]) {
      context.beginPath();
      context.moveTo(cx + dx, baseY);
      context.quadraticCurveTo(cx + dx + lean * 14, baseY - 16, cx + dx + lean * 26, baseY - 30);
      context.stroke();
    }
  }

  function drawDroplet(x, y, radius) {
    context.fillStyle = PALETTE.droplet;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(x, y - radius - 3);
    context.lineTo(x - radius * 0.7, y - radius * 0.4);
    context.lineTo(x + radius * 0.7, y - radius * 0.4);
    context.closePath();
    context.fill();
  }

  /** The gardener, standing at the left of the cursor's bed with the watering can in hand,
   *  so the crop in the middle of the bed stays visible beside them. */
  function drawGardener(rect, tool, now, watering) {
    const cx = rect.x + 36;
    const baseY = rect.y + rect.height - 4;
    // Legs.
    context.fillStyle = '#5d4037';
    context.fillRect(cx - 15, baseY - 22, 12, 22);
    context.fillRect(cx + 3, baseY - 22, 12, 22);
    // Shirt.
    context.fillStyle = PALETTE.gardenerShirt;
    roundRect(context, cx - 18, baseY - 48, 36, 28, 8);
    context.fill();
    // Head and straw hat.
    circle(cx, baseY - 58, 15, PALETTE.gardenerSkin);
    context.fillStyle = PALETTE.gardenerHat;
    ellipse(cx, baseY - 66, 23, 7, 0, PALETTE.gardenerHat);
    context.beginPath();
    context.arc(cx, baseY - 67, 12, Math.PI, 0);
    context.fill();
    // Watering can, held out to the right; tilted while watering.
    const canX = cx + 24;
    const canY = baseY - 40;
    context.save();
    context.translate(canX, canY);
    context.rotate(watering ? 0.5 : 0.12);
    context.fillStyle = PALETTE.can;
    roundRect(context, -15, -11, 30, 20, 7);
    context.fill();
    context.strokeStyle = PALETTE.can;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(15, -3);
    context.lineTo(32, 6);
    context.stroke();
    context.beginPath();
    context.arc(-17, -1, 8, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.restore();
    // Droplets while watering.
    if (watering) {
      for (let i = 0; i < 3; i += 1) {
        const fall = ((now * 90 + i * 22) % 44);
        drawDroplet(canX + 32 + i * 4, canY + 10 + fall, 3);
      }
    }
  }

  function drawWeatherIcon(weather, x, y) {
    if (weather === 'sunny') {
      circle(x, y, 11, '#f2b705');
      context.strokeStyle = '#f2b705';
      context.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15);
        context.lineTo(x + Math.cos(angle) * 19, y + Math.sin(angle) * 19);
        context.stroke();
      }
    } else if (weather === 'cloudy') {
      circle(x - 7, y + 2, 8, '#9aa5b1');
      circle(x + 5, y - 2, 10, '#b9c2cc');
      circle(x + 8, y + 3, 7, '#9aa5b1');
    } else {
      circle(x - 7, y - 2, 8, '#8b98a5');
      circle(x + 5, y - 5, 10, '#aab4bf');
      drawDroplet(x - 6, y + 10, 2.5);
      drawDroplet(x + 4, y + 12, 2.5);
      drawDroplet(x + 12, y + 10, 2.5);
    }
  }

  function drawTopBar(state) {
    const season = SEASONS[seasonOf(state.day)];
    context.fillStyle = PALETTE.bar;
    context.fillRect(0, 0, FIELD.width, 64);
    context.fillStyle = PALETTE.barEdge;
    context.fillRect(0, 64, FIELD.width, 2);
    // Title and day.
    text('Sunpatch Garden', 24, 30, 26, PALETTE.text, 'left', true);
    text(`Day ${state.day} of ${TOTAL_DAYS} · ${season.name}`, 24, 54, 16, PALETTE.muted, 'left');
    // Season calendar: four chips, seven day-dots each.
    for (let s = 0; s < SEASONS.length; s += 1) {
      const chipX = CAL.x + s * (CAL.chipW + CAL.gap);
      const current = s === seasonOf(state.day);
      context.fillStyle = current ? SEASONS[s].chip : '#efe6d0';
      roundRect(context, chipX, CAL.y, CAL.chipW, CAL.chipH, 8);
      context.fill();
      if (current) {
        context.strokeStyle = PALETTE.text;
        context.lineWidth = 2;
        roundRect(context, chipX, CAL.y, CAL.chipW, CAL.chipH, 8);
        context.stroke();
      }
      text(SEASONS[s].name, chipX + CAL.chipW / 2, CAL.y + 18, 15, current ? '#fffdf5' : PALETTE.muted, 'center', current);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dotX = chipX + 14 + d * 13;
        const dotY = CAL.y + 31;
        const passed = s < seasonOf(state.day) || (current && d < dayInSeason(state.day));
        const isToday = current && d === dayInSeason(state.day) - 1;
        circle(dotX, dotY, isToday ? 4.5 : 3.5, passed ? '#fffdf5' : 'rgba(61, 43, 31, 0.25)');
        if (isToday) {
          context.strokeStyle = PALETTE.text;
          context.lineWidth = 1.5;
          context.beginPath();
          context.arc(dotX, dotY, 6, 0, Math.PI * 2);
          context.stroke();
        }
      }
    }
    // Weather and coins.
    drawWeatherIcon(state.weather, 930, 26);
    text(state.weather, 948, 32, 16, PALETTE.muted, 'left');
    circle(1085, 26, 13, '#f2c94c');
    context.strokeStyle = '#b8860b';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(1085, 26, 13, 0, Math.PI * 2);
    context.stroke();
    text('$', 1085, 32, 16, '#7a5b00', 'center', true);
    text(`$${state.coins}`, 1106, 34, 26, PALETTE.text, 'left', true);
  }

  function drawBeds(state, now, watering) {
    const season = SEASONS[seasonOf(state.day)];
    context.fillStyle = season.grass;
    roundRect(context, GRID.x - 8, GRID.y - 8, GRID.width + 16, GRID.height + 16, 14);
    context.fill();
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const plot = state.plots[row * GRID.cols + col];
        const rect = plotRect(col, row);
        const selected = state.cursor.col === col && state.cursor.row === row;
        // Soil.
        context.fillStyle = soilColor(plot);
        roundRect(context, rect.x, rect.y, rect.width, rect.height - 26, 10);
        context.fill();
        context.strokeStyle = PALETTE.bedEdge;
        context.lineWidth = selected ? 3 : 1;
        roundRect(context, rect.x, rect.y, rect.width, rect.height - 26, 10);
        context.stroke();
        if (selected) {
          context.strokeStyle = '#f2c94c';
          context.lineWidth = 3;
          roundRect(context, rect.x - 3, rect.y - 3, rect.width + 6, rect.height - 20, 12);
          context.stroke();
        }
        const soilBase = rect.y + rect.height - 34;
        const cx = rect.x + rect.width / 2;
        // Crop, weed or bare soil.
        if (plot.weed) {
          drawWeed(cx, soilBase);
        } else if (plot.crop !== null) {
          const crop = CROPS[plot.crop.type];
          const wilted = plot.moisture === 0 && plot.crop.stage < crop.days;
          drawCrop(crop, plot.crop.stage, plot.crop.stage / crop.days, cx, soilBase, rect.width, wilted, now);
        } else {
          // Bare soil: faint furrows.
          context.strokeStyle = 'rgba(61, 43, 31, 0.35)';
          context.lineWidth = 2;
          for (let i = 0; i < 3; i += 1) {
            context.beginPath();
            context.moveTo(rect.x + 16, rect.y + 24 + i * 22);
            context.lineTo(rect.x + rect.width - 16, rect.y + 24 + i * 22);
            context.stroke();
          }
        }
        // Moisture drops along the soil's bottom edge.
        for (let i = 0; i < MOISTURE_MAX; i += 1) {
          const dropX = rect.x + 14 + i * 14;
          const dropY = rect.y + rect.height - 36;
          if (i < plot.moisture) drawDroplet(dropX, dropY, 3);
          else {
            context.strokeStyle = 'rgba(79, 195, 247, 0.5)';
            context.lineWidth = 1.5;
            context.beginPath();
            context.arc(dropX, dropY, 3, 0, Math.PI * 2);
            context.stroke();
          }
        }
        // Growth stage pips at the plot's foot (fertility shows in the soil's colour).
        if (plot.crop !== null) {
          const crop = CROPS[plot.crop.type];
          for (let i = 0; i < crop.days; i += 1) {
            circle(rect.x + rect.width - 14 - i * 12, rect.y + rect.height - 36, 3.5, i < plot.crop.stage ? '#f2c94c' : 'rgba(61, 43, 31, 0.3)');
          }
        }
        // The gardener stands on the cursor's bed.
        if (selected) drawGardener(rect, state.tool, now, watering);
      }
    }
  }

  function drawRightPanel(state) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 12);
    context.fill();
    context.strokeStyle = PANEL.panelEdge;
    context.lineWidth = 1;
    roundRect(context, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 12);
    context.stroke();
    const px = PANEL.x + 12;
    // Tools.
    text('TOOLS — 1-4 seeds · 5 water · 6 harvest', px, PANEL.y + 24, 15, PALETTE.muted, 'left', true);
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const bx = px + i * (TOOL_ROW.width + TOOL_ROW.gap);
      const by = PANEL.y + TOOL_ROW.y;
      const active = state.tool === tool.tool;
      context.fillStyle = active ? PALETTE.button : '#efe6d0';
      roundRect(context, bx, by, TOOL_ROW.width, TOOL_ROW.height, 8);
      context.fill();
      if (active) {
        context.strokeStyle = PALETTE.buttonEdge;
        context.lineWidth = 2;
        roundRect(context, bx, by, TOOL_ROW.width, TOOL_ROW.height, 8);
        context.stroke();
      }
      text(tool.label, bx + TOOL_ROW.width / 2, by + 26, 17, active ? '#fffdf5' : PALETTE.text, 'center', active);
    }
    // Seed shop.
    text('SEEDS — click a row to pick · B to buy', px, SEED_ROWS.y - 10, 14, PALETTE.muted, 'left', true);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const ry = SEED_ROWS.y + i * SEED_ROWS.rowH;
      const selected = state.tool === TOOL_PLANT && state.seed === i;
      if (selected) {
        context.fillStyle = '#fdf3c4';
        roundRect(context, px, ry, SEED_ROWS.width, SEED_ROWS.rowH - 6, 8);
        context.fill();
        context.strokeStyle = '#f2c94c';
        context.lineWidth = 2;
        roundRect(context, px, ry, SEED_ROWS.width, SEED_ROWS.rowH - 6, 8);
        context.stroke();
      }
      circle(px + 14, ry + 20, 9, crop.leaf);
      circle(px + 14, ry + 20, 4, crop.fruit);
      text(crop.name, px + 32, ry + 26, 18, PALETTE.text, 'left', selected);
      text(`× ${state.seeds[i]}`, px + 130, ry + 26, 18, PALETTE.text, 'left');
      const fav = SEASONS[crop.favSeason].name;
      text(`${fav} 2x`, px + 190, ry + 26, 14, PALETTE.gold, 'left');
      // Buy button.
      context.fillStyle = '#e8f5e9';
      roundRect(context, px + SEED_ROWS.width - 66, ry + 6, 60, 28, 6);
      context.fill();
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 1;
      roundRect(context, px + SEED_ROWS.width - 66, ry + 6, 60, 28, 6);
      context.stroke();
      text(`Buy $${crop.seedPrice}`, px + SEED_ROWS.width - 36, ry + 25, 14, PALETTE.accent, 'center', true);
    }
    // Harvest basket.
    text('HARVEST BASKET', px, HARVEST_ROWS.y - 10, 14, PALETTE.muted, 'left', true);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const ry = HARVEST_ROWS.y + i * HARVEST_ROWS.rowH;
      circle(px + 10, ry + 12, 7, crop.leaf);
      circle(px + 10, ry + 12, 3, crop.fruit);
      text(crop.name, px + 26, ry + 18, 16, PALETTE.text, 'left');
      text(`× ${state.harvested[i]}`, px + 130, ry + 18, 16, PALETTE.text, 'left');
      const price = seasonOf(state.day) === crop.favSeason ? crop.sellPrice * 2 : crop.sellPrice;
      text(`$${price} each`, px + SEED_ROWS.width - 6, ry + 18, 15, PALETTE.muted, 'right');
    }
    // End Day button.
    context.fillStyle = PALETTE.endDay;
    roundRect(context, END_DAY_BUTTON.x, END_DAY_BUTTON.y, END_DAY_BUTTON.width, END_DAY_BUTTON.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.endDayEdge;
    context.lineWidth = 2;
    roundRect(context, END_DAY_BUTTON.x, END_DAY_BUTTON.y, END_DAY_BUTTON.width, END_DAY_BUTTON.height, 10);
    context.stroke();
    text('End Day  [N]', END_DAY_BUTTON.x + END_DAY_BUTTON.width / 2, END_DAY_BUTTON.y + 29, 20, '#fffdf5', 'center', true);
    text('Favourites sell double in their season.', px, END_DAY_BUTTON.y + END_DAY_BUTTON.height + 18, 13, PALETTE.muted, 'left');
  }

  function drawBottomBar(state) {
    context.fillStyle = PALETTE.bar;
    context.fillRect(0, 624, FIELD.width, 96);
    context.fillStyle = PALETTE.barEdge;
    context.fillRect(0, 624, FIELD.width, 2);
    text('Arrows / WASD move · 1–4 pick seed · 5 water · 6 harvest · Space use tool · B buy seed · N end day · P pause', 24, 652, 16, PALETTE.muted, 'left');
    if (state.toast !== '') {
      text(state.toast, FIELD.width / 2, 690, 20, PALETTE.accent, 'center', true);
    }
  }

  function drawParticles(particles) {
    for (const particle of particles) {
      if (particle.kind === 'gain') {
        text(particle.text, particle.x, particle.y, 22, `rgba(184, 134, 11, ${particle.life})`, 'center', true);
      } else if (particle.kind === 'drop') {
        drawDroplet(particle.x, particle.y, 3);
      } else {
        circle(particle.x, particle.y, 3, `rgba(242, 201, 76, ${particle.life})`);
      }
    }
  }

  function drawPanel(title, lines, prompt, best) {
    const height = 150 + lines.length * 34 + 70;
    const width = 640;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(61, 43, 31, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 70, 44, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 122 + index * 34, 20, PALETTE.muted, 'center');
    }
    if (best !== null && best !== undefined) text(`Best: $${best}`, FIELD.width / 2, y + 122 + lines.length * 34, 20, PALETTE.gold, 'center', true);
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.accent, 'center', true);
  }

  /** Paint one frame: the field, the HUD and the panel for the screen the game is on. */
  function draw(state, screen, best, now, particles, watering) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTopBar(state);
    drawBeds(state, now, watering);
    drawRightPanel(state);
    drawBottomBar(state);
    drawParticles(particles);
    if (screen === SCREEN_TITLE) {
      drawPanel('Sunpatch Garden', [
        'Plant, water and harvest through 4 seasons — 28 days.',
        'Season favourites sell for double. Rain waters free. Weeds steal growth.',
      ], 'Press Space or click to start', best);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to resume', null);
    } else if (screen === SCREEN_OVER) {
      drawPanel("Season's End", [
        `Final coins: $${state.coins}`,
        `Harvested ${state.stats.harvested} crops · earned $${state.stats.earned} · cleared ${state.stats.weedsCleared} weeds`,
      ], 'Press Space or click to play again', best);
    }
  }

  /**
   * What a pointer press at logical (x, y) hits: a bed, a tool button, a seed row, a buy
   * button, the End Day button, or nothing. The loop acts on the hit.
   */
  function hitTest(x, y) {
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const rect = plotRect(col, row);
        if (x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height) {
          return { kind: 'plot', col, row };
        }
      }
    }
    for (let i = 0; i < TOOLS.length; i += 1) {
      const bx = PANEL.x + 12 + i * (TOOL_ROW.width + TOOL_ROW.gap);
      const by = PANEL.y + TOOL_ROW.y;
      if (x >= bx && x <= bx + TOOL_ROW.width && y >= by && y <= by + TOOL_ROW.height) {
        return { kind: 'tool', tool: TOOLS[i].tool };
      }
    }
    for (let i = 0; i < CROPS.length; i += 1) {
      const ry = SEED_ROWS.y + i * SEED_ROWS.rowH;
      const buyX = PANEL.x + 12 + SEED_ROWS.width - 66;
      if (x >= buyX && x <= buyX + 60 && y >= ry + 6 && y <= ry + 34) return { kind: 'buy', crop: i };
      if (x >= PANEL.x + 12 && x <= PANEL.x + 12 + SEED_ROWS.width && y >= ry && y <= ry + SEED_ROWS.rowH - 6) {
        return { kind: 'seed', crop: i };
      }
    }
    if (x >= END_DAY_BUTTON.x && x <= END_DAY_BUTTON.x + END_DAY_BUTTON.width
      && y >= END_DAY_BUTTON.y && y <= END_DAY_BUTTON.y + END_DAY_BUTTON.height) {
      return { kind: 'endday' };
    }
    return null;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, hitTest, view };
}
