// hud.js — everything the angler reads: the day clock and creel count
// along the top, spot and lure tabs, power and tension meters, and the
// cards — title, catch, journal, tackle shop, day summary, victory.
// All canvas-drawn so a screenshot shows the whole game; drawHud
// returns the button rectangles main.js hit-tests.

import { FRAME, SPOTS, clockLabel, dayPhase } from './lake.js';
import { SPECIES, SPECIES_BY_ID, RARITY, RARITY_STARS } from './species.js';
import { LURES, shopShelves } from './gear.js';
import { creelValue, creelWeight, lineOf, score } from './fishing.js';
import { drawFish } from './render.js';
import { clamp } from './random.js';

const W = FRAME.w;
const INK = '#f4ead2';
const INK_DIM = 'rgba(244,234,210,0.72)';
const PANEL = 'rgba(16,32,40,0.92)';
const GOLD = '#e8b34b';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(232,179,75,0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, { size = 17, colour = INK, align = 'left', weight = '', font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function button(ctx, buttons, id, x, y, w, h, label, { active = false, disabled = false, size = 16 } = {}) {
  ctx.fillStyle = disabled ? 'rgba(70,84,90,0.55)' : active ? 'rgba(232,179,75,0.92)' : 'rgba(30,54,66,0.92)';
  ctx.strokeStyle = active ? GOLD : 'rgba(244,234,210,0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 9);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, {
    size, align: 'center', weight: 'bold',
    colour: disabled ? 'rgba(244,234,210,0.4)' : active ? '#2a1f0e' : INK,
  });
  if (!disabled) buttons.push({ id, x, y, w, h });
}

function drawTopBar(ctx, g, buttons) {
  ctx.fillStyle = 'rgba(8,22,30,0.72)';
  ctx.fillRect(0, 0, W, 52);
  ctx.fillStyle = 'rgba(232,179,75,0.5)';
  ctx.fillRect(0, 52, W, 1.6);

  text(ctx, 'LAST LIGHT TACKLE', 18, 34, { size: 19, weight: 'bold', colour: GOLD });
  const phase = dayPhase(g.lake.hours);
  text(ctx, `Day ${g.day} · ${clockLabel(g.lake.hours)} · ${phase}`, 252, 34, { size: 17 });

  // Sun-arc: where the day stands, dawn to dusk.
  const arcX = 458;
  const arcW = 92;
  ctx.strokeStyle = 'rgba(244,234,210,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(arcX + arcW / 2, 48, arcW / 2 - 6, Math.PI, 0);
  ctx.stroke();
  const dayT = clamp((g.lake.hours - 6) / 14.5, 0, 1);
  const a = Math.PI + dayT * Math.PI;
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(arcX + arcW / 2 + Math.cos(a) * (arcW / 2 - 6), 48 + Math.sin(a) * (arcW / 2 - 6), 5, 0, Math.PI * 2);
  ctx.fill();

  const creel = `${g.creel.length} fish · ${creelWeight(g).toFixed(1)} kg · ${creelValue(g)}c in the creel`;
  text(ctx, creel, 580, 34, { size: 16, colour: INK_DIM });
  text(ctx, `${g.coins} coins`, 1010, 34, { size: 17, weight: 'bold', colour: GOLD });
  button(ctx, buttons, 'journal', 1108, 9, 78, 34, 'Journal', { size: 15 });
  button(ctx, buttons, 'shop', 1194, 9, 68, 34, 'Shop', { size: 15 });
}

function drawSpotAndLureTabs(ctx, g, buttons) {
  if (!['idle', 'charging'].includes(g.phase)) return;
  let x = 18;
  for (const spot of SPOTS) {
    const w = 168;
    button(ctx, buttons, `spot:${spot.id}`, x, 64, w, 36, `${spot.key} · ${spot.name}`,
      { active: g.lake.spot === spot.id, size: 15 });
    x += w + 10;
  }
  const spot = SPOTS.find((s) => s.id === g.lake.spot);
  text(ctx, spot.note, 18, 122, { size: 14.5, colour: INK_DIM });

  // Lure tray, bottom left over the dock.
  let lx = 18;
  text(ctx, 'LURE', lx, 646, { size: 12, colour: INK_DIM, weight: 'bold' });
  for (const lure of LURES) {
    const owned = g.kit.lures.includes(lure.id);
    const label = lure.id === 'worm' ? `Worm ×${g.kit.worms}` : lure.name;
    const w = lure.id === 'worm' ? 104 : 132;
    button(ctx, buttons, `lure:${lure.id}`, lx, 656, w, 38, owned ? label : `${label} · ${lure.price}c`,
      { active: g.kit.lure === lure.id, disabled: !owned, size: 14.5 });
    lx += w + 9;
  }
}

function drawMeters(ctx, g) {
  if (g.phase === 'charging') {
    const x = 356;
    const y = 210;
    const h = 210;
    panel(ctx, x - 14, y - 34, 62, h + 66, 12);
    text(ctx, 'POWER', x + 17, y - 12, { size: 12, align: 'center', weight: 'bold', colour: INK_DIM });
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, 34, h);
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, '#7fb069');
    grad.addColorStop(0.7, '#e8b34b');
    grad.addColorStop(1, '#d94f3d');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y + h * (1 - g.power), 34, h * g.power);
    ctx.strokeStyle = 'rgba(244,234,210,0.6)';
    ctx.strokeRect(x, y, 34, h);
    text(ctx, 'release!', x + 17, y + h + 24, { size: 13, align: 'center', colour: GOLD });
  }

  if (g.phase === 'fight' && g.fight) {
    const f = g.fight;
    const x = 440;
    const y = 66;
    const w = 400;
    panel(ctx, x - 16, y - 8, w + 32, 86, 12);
    text(ctx, `${f.fish.species.name} · ${Math.round(f.fish.length)} cm`, x, y + 18, { size: 17, weight: 'bold' });
    text(ctx, f.pattern === 'surge' ? 'IT RUNS — give line!' : f.pattern === 'jump' ? 'Airborne — keep tension on!' : f.pattern === 'shake' ? 'Head-shaking — steady…' : f.pattern === 'dive' ? 'Sounding deep…' : f.reeling ? 'Reeling…' : 'Hold to reel',
      x + w, y + 18, { size: 14.5, align: 'right', colour: f.pattern === 'surge' ? '#ff9a7a' : INK_DIM });
    // Tension bar with the line's breaking point marked.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y + 28, w, 16);
    const strength = lineOf(g).strength;
    const t = clamp(f.tension, 0, 1);
    ctx.fillStyle = f.tension > strength ? '#d94f3d' : f.tension > strength * 0.78 ? '#e8b34b' : '#7fb069';
    ctx.fillRect(x, y + 28, w * t, 16);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + w * strength - 1.5, y + 24, 3, 24);
    text(ctx, 'LINE', x + w * strength, y + 60, { size: 10.5, align: 'center', colour: INK_DIM });
    text(ctx, 'TENSION', x, y + 60, { size: 10.5, colour: INK_DIM });
    // Fish stamina.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 120, y + 50, w - 120, 8);
    ctx.fillStyle = '#6fb3c9';
    ctx.fillRect(x + 120, y + 50, (w - 120) * f.stamina, 8);
    text(ctx, 'FISH', x + 86, y + 60, { size: 10.5, colour: INK_DIM });
  }
}

function drawHint(ctx, g, ui) {
  const hints = {
    idle: 'Hold mouse or Space to charge a cast · 1/2/3 spots · Q/E lures · J journal · B shop',
    charging: 'Release to cast — farther reaches deeper, warier fish',
    waiting: g.bite?.stage === 'bite' ? 'STRIKE! Click or Space, now!' : 'Click or Space to twitch · R to reel in · wait for the plunge',
    fight: 'Hold to reel · release when it surges · never let the line go slack on a jump',
    catch: 'Click to keep fishing',
  };
  const hint = hints[g.phase];
  if (hint) {
    ctx.fillStyle = 'rgba(8,22,30,0.55)';
    const w = ctx.measureText(hint).width;
    void w;
    text(ctx, hint, W / 2, 706, { size: 15, align: 'center', colour: INK_DIM });
  }
  if (g.messageTime > 0 && g.message && !ui.panel && g.phase !== 'catch' && g.phase !== 'victory') {
    ctx.font = 'italic 20px Georgia, serif';
    const w = ctx.measureText(g.message).width + 44;
    const my = g.phase === 'fight' ? 160 : 128;
    panel(ctx, W / 2 - w / 2, my, w, 44, 22);
    text(ctx, g.message, W / 2, my + 29, { size: 20, align: 'center' });
    ctx.font = 'italic 20px Georgia, serif';
  }
}

function drawTitle(ctx, g, buttons) {
  ctx.fillStyle = 'rgba(6,18,26,0.38)';
  ctx.fillRect(0, 0, W, FRAME.h);
  text(ctx, 'LAST LIGHT', W / 2, 196, { size: 92, align: 'center', weight: 'bold', colour: '#ffe9b8' });
  text(ctx, 'T A C K L E', W / 2, 262, { size: 54, align: 'center', weight: 'bold', colour: GOLD });
  text(ctx, 'One dock. One lake. A legend that rises only at dusk.', W / 2, 306, { size: 21, align: 'center', colour: INK });
  panel(ctx, W / 2 - 330, 336, 660, 196, 16);
  const lines = [
    'Hold to charge a cast, release to throw. Twitch the lure,',
    'watch the bobber, and strike when it plunges — not before.',
    'Fight on tension: reel when it rests, give line when it runs.',
    'Three spots, four lures, twelve species. Sell the creel,',
    'buy better gear, and be on the deep water at last light:',
    'Old Lantern, the glowing koi, feeds there — for a glow jig.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 372 + i * 27, { size: 17.5, align: 'center', colour: INK_DIM }));
  button(ctx, buttons, 'start', W / 2 - 150, 556, 300, 54, 'Cast your first line', { active: true, size: 20 });
  text(ctx, 'Mouse + keyboard · sound on for the bite alarm · M mutes', W / 2, 646, { size: 14, align: 'center', colour: INK_DIM });
  void g;
}

function drawCatchCard(ctx, g, buttons, victory = false) {
  const c = g.lastCatch;
  if (!c) return;
  const sp = SPECIES_BY_ID[c.speciesId];
  ctx.fillStyle = 'rgba(6,18,26,0.45)';
  ctx.fillRect(0, 0, W, FRAME.h);
  const x = W / 2 - 300;
  const y = 128;
  panel(ctx, x, y, 600, 430, 18);
  text(ctx, victory ? 'THE LEGEND, LANDED' : c.trophy ? 'A TROPHY!' : 'LANDED', W / 2, y + 52,
    { size: 30, align: 'center', weight: 'bold', colour: GOLD });
  ctx.save();
  ctx.translate(W / 2, y + 168);
  drawFish(ctx, sp, victory ? 380 : 330, g.time * 3, { alpha: 1, glow: sp.id === 'lantern' });
  ctx.restore();
  text(ctx, sp.name, W / 2, y + 268, { size: 34, align: 'center', weight: 'bold' });
  text(ctx, `${RARITY_STARS[sp.rarity]} ${RARITY[sp.rarity]}`, W / 2, y + 298,
    { size: 17, align: 'center', colour: sp.rarity >= 3 ? GOLD : INK_DIM });
  text(ctx, `${c.length.toFixed(1)} cm · ${c.weight.toFixed(2)} kg · worth ${c.value} coins`,
    W / 2, y + 332, { size: 19, align: 'center' });
  const stamps = [c.isNew ? 'NEW SPECIES for the journal' : '', c.isBest && !c.isNew ? 'Your best yet' : ''].filter(Boolean);
  if (stamps.length) text(ctx, stamps.join(' · '), W / 2, y + 362, { size: 16, align: 'center', colour: '#9fd49a' });
  if (victory) {
    text(ctx, `Score ${score(g)} · ${g.totals.caught} fish landed · day ${g.day}`, W / 2, y + 392, { size: 16, align: 'center', colour: INK_DIM });
  }
  button(ctx, buttons, 'dismiss', W / 2 - 130, y + 368 + (victory ? 34 : 0), 260, 46,
    victory ? 'Keep fishing' : 'Into the creel', { active: true, size: 18 });
}

function drawJournal(ctx, g, buttons) {
  ctx.fillStyle = 'rgba(6,18,26,0.55)';
  ctx.fillRect(0, 0, W, FRAME.h);
  const x = 110;
  const y = 60;
  panel(ctx, x, y, W - 220, 600, 18);
  const found = Object.keys(g.journal).length;
  text(ctx, 'THE JOURNAL', x + 34, y + 48, { size: 30, weight: 'bold', colour: GOLD });
  text(ctx, `${found} of ${SPECIES.length} species · ${g.totals.caught} landed · ${g.totals.escaped} escaped · ${g.totals.snapped} lines parted`,
    x + 34, y + 76, { size: 16, colour: INK_DIM });
  button(ctx, buttons, 'closePanel', x + W - 220 - 144, y + 22, 110, 40, 'Close', { size: 16 });
  const cols = 4;
  const cellW = (W - 220 - 68) / cols;
  const cellH = 160;
  SPECIES.forEach((sp, i) => {
    const cx = x + 34 + (i % cols) * cellW;
    const cy = y + 94 + Math.floor(i / cols) * cellH;
    const entry = g.journal[sp.id];
    ctx.strokeStyle = 'rgba(244,234,210,0.16)';
    ctx.strokeRect(cx + 6, cy, cellW - 12, cellH - 12);
    ctx.save();
    ctx.translate(cx + cellW / 2, cy + 50);
    if (entry) {
      drawFish(ctx, sp, 138, g.time * 2 + i, { alpha: 1 });
    } else {
      ctx.globalAlpha = 0.32;
      drawFish(ctx, { ...sp, colours: { back: '#22333c', flank: '#22333c', belly: '#22333c', fin: '#22333c', mark: '#22333c' } }, 138, 0, { alpha: 0.5 });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    text(ctx, entry ? sp.name : '???', cx + cellW / 2, cy + 102, { size: 16.5, align: 'center', weight: 'bold', colour: entry ? INK : INK_DIM });
    text(ctx, entry ? `${RARITY_STARS[sp.rarity]} · ×${entry.count} · best ${entry.best.toFixed(0)} cm` : `${RARITY_STARS[sp.rarity]} · not yet caught`,
      cx + cellW / 2, cy + 124, { size: 13.5, align: 'center', colour: INK_DIM });
    if (entry) {
      // Two wrapped lines of blurb, measured so nothing clips.
      ctx.font = '12px Georgia, serif';
      const words = sp.blurb.split(' ');
      const lines = [''];
      for (const word of words) {
        const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
        if (ctx.measureText(trial).width > cellW - 36 && lines.length < 2) lines.push(word);
        else lines[lines.length - 1] = trial;
      }
      lines.forEach((line, li) => {
        text(ctx, line, cx + cellW / 2, cy + 142 + li * 15, { size: 12, align: 'center', colour: INK_DIM });
      });
    }
  });
}

function drawShop(ctx, g, buttons, ui) {
  ctx.fillStyle = 'rgba(6,18,26,0.55)';
  ctx.fillRect(0, 0, W, FRAME.h);
  const x = 190;
  const y = 60;
  const w = W - 380;
  panel(ctx, x, y, w, 600, 18);
  text(ctx, 'TACKLE SHOP', x + 34, y + 48, { size: 30, weight: 'bold', colour: GOLD });
  text(ctx, `${g.coins} coins`, x + w - 34, y + 48, { size: 20, align: 'right', weight: 'bold', colour: GOLD });

  // The creel: what the day was worth, itemised.
  text(ctx, `CREEL — ${g.creel.length} fish, ${creelWeight(g).toFixed(1)} kg`, x + 34, y + 84, { size: 15, weight: 'bold', colour: INK_DIM });
  if (g.creel.length === 0) {
    text(ctx, 'Empty. The lake is waiting.', x + 34, y + 110, { size: 15.5, colour: INK_DIM });
  } else {
    const shown = g.creel.slice(-6);
    shown.forEach((c, i) => {
      const sp = SPECIES_BY_ID[c.speciesId];
      text(ctx, `${sp.name} · ${c.length.toFixed(0)} cm · ${c.weight.toFixed(2)} kg`, x + 34, y + 110 + i * 21, { size: 15.5 });
      text(ctx, `${c.value}c`, x + 430, y + 110 + i * 21, { size: 15.5, align: 'right', colour: GOLD });
    });
    if (g.creel.length > 6) text(ctx, `…and ${g.creel.length - 6} more`, x + 34, y + 110 + 6 * 21, { size: 14, colour: INK_DIM });
  }
  button(ctx, buttons, 'sell', x + 34, y + 244, 210, 40, `Sell creel · ${creelValue(g)}c`,
    { active: g.creel.length > 0, disabled: g.creel.length === 0, size: 16 });
  button(ctx, buttons, 'worms', x + 258, y + 244, 210, 40, `Worms ×12 · 15c (have ${g.kit.worms})`,
    { disabled: g.coins < 15, size: 15 });

  // Shelves.
  text(ctx, 'SHELVES', x + 34, y + 318, { size: 15, weight: 'bold', colour: INK_DIM });
  shopShelves().forEach(({ kind, item }, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = x + 34 + col * ((w - 68) / 2 + 8);
    const by = y + 332 + row * 54;
    const bw = (w - 68) / 2 - 8;
    const owned = kind === 'lure' ? g.kit.lures.includes(item.id)
      : kind === 'rod' ? g.kit.rod === item.id : g.kit.line === item.id;
    const label = owned ? `${item.name} · yours` : `${item.name} · ${item.price}c`;
    button(ctx, buttons, `buy:${kind}:${item.id}`, bx, by, bw, 46, label,
      { active: owned, disabled: owned || g.coins < item.price, size: 15.5 });
  });

  if (ui.shopReturn === 'summary') {
    button(ctx, buttons, 'nextDay', W / 2 - 130, y + 600 - 56, 260, 44, `Start day ${g.day + 1}`, { active: true, size: 17 });
  } else {
    button(ctx, buttons, 'closePanel', W / 2 - 90, y + 600 - 56, 180, 42, 'Close', { size: 16 });
  }
}

function drawSummary(ctx, g, buttons) {
  ctx.fillStyle = 'rgba(6,18,26,0.5)';
  ctx.fillRect(0, 0, W, FRAME.h);
  const x = W / 2 - 320;
  const y = 96;
  panel(ctx, x, y, 640, 500, 18);
  text(ctx, `DAY ${g.day} — WHAT IT WAS WORTH`, W / 2, y + 56, { size: 28, align: 'center', weight: 'bold', colour: GOLD });
  const log = g.dayLog;
  if (log.length === 0) {
    text(ctx, 'No fish. Some days the lake just keeps its secrets.', W / 2, y + 130, { size: 17, align: 'center', colour: INK_DIM });
  } else {
    const shown = log.slice(-9);
    shown.forEach((c, i) => {
      const sp = SPECIES_BY_ID[c.speciesId];
      text(ctx, `${sp.name}`, x + 60, y + 116 + i * 30, { size: 17 });
      text(ctx, `${c.length.toFixed(0)} cm · ${c.weight.toFixed(2)} kg`, x + 360, y + 116 + i * 30, { size: 15.5, colour: INK_DIM });
      text(ctx, `${c.value}c`, x + 580, y + 116 + i * 30, { size: 17, align: 'right', colour: GOLD });
    });
    if (log.length > 9) text(ctx, `…and ${log.length - 9} more in the creel`, x + 60, y + 116 + 9 * 30, { size: 14.5, colour: INK_DIM });
  }
  const totalKg = log.reduce((s, c) => s + c.weight, 0);
  const totalVal = log.reduce((s, c) => s + c.value, 0);
  ctx.strokeStyle = 'rgba(232,179,75,0.45)';
  ctx.beginPath();
  ctx.moveTo(x + 50, y + 404);
  ctx.lineTo(x + 590, y + 404);
  ctx.stroke();
  text(ctx, `${log.length} fish · ${totalKg.toFixed(1)} kg · ${totalVal} coins of fish`, W / 2, y + 436,
    { size: 19, align: 'center', weight: 'bold' });
  text(ctx, `Journal ${Object.keys(g.journal).length}/${SPECIES.length} species · score ${score(g)}`, W / 2, y + 464,
    { size: 15, align: 'center', colour: INK_DIM });
  button(ctx, buttons, 'shopFromSummary', W / 2 - 272, y + 500 - 64, 262, 48, 'Tackle shop', { size: 17 });
  button(ctx, buttons, 'nextDay', W / 2 + 10, y + 500 - 64, 262, 48, `Start day ${g.day + 1}`, { active: true, size: 17 });
}

// ui: {panel: null|'journal'|'shop', shopReturn: 'idle'|'summary'}
export function drawHud(ctx, g, ui) {
  const buttons = [];
  if (g.phase === 'title') {
    drawTitle(ctx, g, buttons);
    return buttons;
  }
  drawTopBar(ctx, g, buttons);
  drawSpotAndLureTabs(ctx, g, buttons);
  drawMeters(ctx, g);
  drawHint(ctx, g, ui);
  if (g.phase === 'catch') drawCatchCard(ctx, g, buttons);
  if (g.phase === 'victory') drawCatchCard(ctx, g, buttons, true);
  if (g.phase === 'summary' && ui.panel !== 'shop') drawSummary(ctx, g, buttons);
  if (ui.panel === 'journal') drawJournal(ctx, g, buttons);
  if (ui.panel === 'shop') drawShop(ctx, g, buttons, ui);
  if (g.paused) {
    ctx.fillStyle = 'rgba(6,18,26,0.55)';
    ctx.fillRect(0, 0, W, FRAME.h);
    text(ctx, 'PAUSED', W / 2, FRAME.h / 2, { size: 44, align: 'center', weight: 'bold', colour: GOLD });
    text(ctx, 'P to resume', W / 2, FRAME.h / 2 + 40, { size: 17, align: 'center', colour: INK_DIM });
  }
  return buttons;
}
