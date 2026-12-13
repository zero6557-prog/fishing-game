// autopilot.js — an AI angler that plays by the same rules through the
// same input functions a human uses. It powers the title-screen demo
// (?demo=1) and the headless verification runs: if the autopilot can
// fish whole days, sell, shop and start the next day without wedging,
// the loop is sound.

import {
  beginCharge, releaseCast, pressAction, setReeling, reelIn,
  switchSpot, switchLure, sellCreel, buyItem, buyWorms, nextDay, creelValue,
} from './fishing.js';
import { LURES, RODS, LINES } from './gear.js';

export function makeAutopilot() {
  return { wait: 0, castsAtSpot: 0, decided: false };
}

// Choose where and with what, by the clock: flies at dawn, spinners
// through the day, the glow jig on the deep water at last light.
function plan(g) {
  const h = g.lake.hours;
  const owned = (id) => g.kit.lures.includes(id);
  if (h >= 17.6 && owned('jig')) return { spot: 'deep', lure: 'jig' };
  if (h < 9.5 && owned('fly')) return { spot: 'shallows', lure: 'fly' };
  if (h >= 16 && owned('jig')) return { spot: 'deep', lure: 'jig' };
  if (owned('spinner')) return { spot: h < 12 ? 'shallows' : 'cove', lure: 'spinner' };
  return { spot: 'cove', lure: 'worm' };
}

function shop(g) {
  sellCreel(g);
  if (g.kit.worms < 6 && g.coins >= 15) buyWorms(g);
  // Buy in the order that changes the fishing most, until the
  // counter is bare or the coins run out.
  let bought = true;
  while (bought) {
    bought = false;
    for (const lure of LURES) if (buyItem(g, 'lure', lure)) { bought = true; break; }
    if (bought) continue;
    for (const line of LINES) if (buyItem(g, 'line', line)) { bought = true; break; }
    if (bought) continue;
    for (const rod of RODS) if (buyItem(g, 'rod', rod)) { bought = true; break; }
  }
}

// One decision tick. dt is real seconds; the caller steps the game.
export function autopilotStep(g, bot, dt) {
  bot.wait -= dt;
  switch (g.phase) {
    case 'title':
      g.phase = 'idle';
      break;
    case 'idle': {
      if (bot.wait > 0) break;
      const want = plan(g);
      if (g.lake.spot !== want.spot) switchSpot(g, want.spot);
      if (g.kit.lure !== want.lure) switchLure(g, want.lure);
      if (g.kit.lure === 'worm' && g.kit.worms === 0) shop(g);
      beginCharge(g);
      bot.targetPower = 0.55 + g.rng.next() * 0.45;
      break;
    }
    case 'charging':
      if (g.power >= (bot.targetPower ?? 0.8) && g.powerDir > 0) releaseCast(g);
      else if (g.powerDir < 0 && g.power <= 0.9) releaseCast(g);
      break;
    case 'waiting': {
      if (g.bite && g.bite.stage === 'bite') {
        // Strike fast, but not frame-perfect: a human beat of delay.
        if (g.bite.timer < 0.55) pressAction(g);
      } else if (!g.bite && bot.wait <= 0) {
        pressAction(g); // twitch
        bot.wait = 1.6 + g.rng.next() * 2.2;
        bot.waited = (bot.waited ?? 0) + 1;
        if (bot.waited > 14) { reelIn(g); bot.waited = 0; bot.wait = 0.4; }
      }
      break;
    }
    case 'fight': {
      const f = g.fight;
      // Reel when safe, give line on the surge, never go slack on a jump.
      // Respect the line actually on the reel, not a fixed number.
      const limit = { twine: 0.62, mono: 0.8, braid: 1.0 }[g.kit.line] ?? 0.8;
      const danger = f.tension > limit * 0.72 || f.pattern === 'surge';
      setReeling(g, !danger || f.pattern === 'jump');
      break;
    }
    case 'catch':
    case 'victory':
      if (bot.wait <= 0) { pressAction(g); bot.wait = 0.5; }
      break;
    case 'summary':
      shop(g);
      nextDay(g);
      bot.wait = 0.5;
      break;
    default:
      break;
  }
  if (g.phase !== 'waiting') bot.waited = 0;
  void creelValue;
}
