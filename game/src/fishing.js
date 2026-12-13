// fishing.js — the angler's side of the game: charging a cast, reading
// a bite, and fighting a fish on tension. Pure state machine, no DOM:
// main.js feeds it input edges and renders what it leaves behind, and
// the autopilot drives the very same functions to prove the loop.

import { LURE_BY_ID, ROD_BY_ID, LINE_BY_ID, startingKit } from './gear.js';
import { rollCatch } from './species.js';
import {
  makeLake, stockLake, changeSpot, stepLake, addRipple, scareFish,
  removeFish, restockOne, maybeSummonLantern, DAY_START, DAY_END,
} from './lake.js';
import { clamp, lerp } from './random.js';

export const DOCK_X = 292;        // where the angler stands
export const CAST_MIN_X = 392;    // shortest cast lands here
export const CAST_SPAN = 856;     // a full-power carbon cast reaches 1248

export function newGame(rng) {
  const lake = makeLake(rng);
  stockLake(lake);
  return {
    rng, lake,
    phase: 'title',           // title|idle|charging|casting|waiting|fight|catch|shop|summary|victory
    day: 1, coins: 60,
    kit: startingKit(),
    creel: [],                // landed fish, sold at the shop
    journal: {},              // speciesId -> {count, best}
    totals: { caught: 0, escaped: 0, snapped: 0, bestValue: 0 },
    power: 0, powerDir: 1,
    lure: null,               // {x, depth, sink, twitch, cooldown}
    flight: null,             // cast in the air {t, dur, fromX, toX, peak}
    bite: null,               // {fish, stage:'nibble'|'bite', timer, nibbles}
    fight: null,              // see hookFish
    lastCatch: null,
    message: '', messageTime: 0,
    dayLog: [],               // catches today, for the summary
    legendCaught: false,
    paused: false, muted: false,
    time: 0,
  };
}

export function rodOf(g) { return ROD_BY_ID[g.kit.rod]; }
export function lineOf(g) { return LINE_BY_ID[g.kit.line]; }
export function lureOf(g) { return LURE_BY_ID[g.kit.lure]; }

function say(g, text) { g.message = text; g.messageTime = 3.2; }

export function startDay(g) {
  g.lake.hours = DAY_START;
  g.dayLog = [];
  stockLake(g.lake);
  g.phase = 'idle';
  say(g, `Day ${g.day} — first light on the lake.`);
}

export function switchSpot(g, spotId) {
  if (g.phase !== 'idle') return false;
  changeSpot(g.lake, spotId);
  return true;
}

export function switchLure(g, lureId) {
  if (g.phase !== 'idle' || !g.kit.lures.includes(lureId)) return false;
  g.kit.lure = lureId;
  return true;
}

// ---- casting ----------------------------------------------------------

export function beginCharge(g) {
  if (g.phase !== 'idle') return false;
  g.phase = 'charging';
  g.power = 0;
  g.powerDir = 1;
  return true;
}

export function releaseCast(g) {
  if (g.phase !== 'charging') return [];
  const rod = rodOf(g);
  const toX = CAST_MIN_X + g.power * rod.cast * CAST_SPAN;
  g.flight = { t: 0, dur: 0.55 + g.power * 0.75, fromX: DOCK_X + 26, toX, peak: 120 + g.power * 150 };
  g.phase = 'casting';
  g.lake.hours += 0.3; // every cast costs half an hour of daylight
  return [{ type: 'cast', power: g.power }];
}

function landLure(g) {
  const lure = lureOf(g);
  g.lure = { x: g.flight.toX, depth: 0.02, targetDepth: lure.depth, twitch: 0, cooldown: 0, id: lure.id };
  g.flight = null;
  g.phase = 'waiting';
  g.bite = null;
  addRipple(g.lake, g.lure.x, 1);
  scareFish(g.lake, g.lure.x, 90); // the splash puts the nearest fish off
  return [{ type: 'splash', x: g.lure.x }];
}

export function reelIn(g) {
  if (g.phase !== 'waiting') return [];
  g.lure = null;
  g.bite = null;
  g.phase = 'idle';
  return [{ type: 'reelin' }];
}

// ---- the bite ---------------------------------------------------------

function startNibble(g, fish) {
  g.bite = { fish, stage: 'nibble', timer: g.rng.range(0.5, 1.1), nibbles: g.rng.int(1, 3) };
  return [{ type: 'nibble', fish }];
}

function startBite(g) {
  const sp = g.bite.fish.species;
  const window = sp.fight === 'dasher' || sp.fight === 'legend' ? 0.62 : 0.85;
  g.bite.stage = 'bite';
  g.bite.timer = window;
  addRipple(g.lake, g.lure.x, 1.2);
  return [{ type: 'bite', fish: g.bite.fish }];
}

function missBite(g) {
  const fish = g.bite.fish;
  const events = [{ type: 'missed', fish }];
  fish.state = 'flee';
  fish.stateTime = 0;
  fish.interest = 0;
  if (lureOf(g).bait && g.kit.worms > 0) {
    g.kit.worms -= 1;
    events.push({ type: 'stolen', worms: g.kit.worms });
    say(g, g.kit.worms > 0 ? 'It took the worm clean off.' : 'Last worm gone — the shop refills the tin.');
  } else {
    say(g, 'Gone. It felt the hook and left.');
  }
  g.bite = null;
  return events;
}

// One button does everything with the lure in the water: twitch it,
// or strike when the bobber plunges. Striking at a nibble is a gamble.
export function pressAction(g) {
  if (g.phase === 'catch' || g.phase === 'victory') { g.phase = 'idle'; return [{ type: 'dismiss' }]; }
  if (g.phase !== 'waiting' || !g.lure) return [];

  if (g.bite && g.bite.stage === 'bite') return hookFish(g, g.bite.fish);

  if (g.bite && g.bite.stage === 'nibble') {
    // Struck too soon: mostly you scare it, sometimes you snag it anyway.
    if (g.rng.chance(0.3)) return hookFish(g, g.bite.fish);
    const fish = g.bite.fish;
    fish.state = 'flee';
    fish.stateTime = 0;
    fish.interest = 0;
    g.bite = null;
    scareFish(g.lake, g.lure.x, 150);
    say(g, 'Too soon — you pulled it out of its mouth.');
    return [{ type: 'scared', fish }];
  }

  if (g.lure.cooldown > 0) return [];
  g.lure.cooldown = 0.85;
  g.lure.twitch = 1;
  g.lure.depth = clamp(g.lure.depth - 0.1, 0.04, 0.95);
  addRipple(g.lake, g.lure.x, 0.45);
  return [{ type: 'twitch' }];
}

// ---- the fight --------------------------------------------------------

function hookFish(g, fish) {
  fish.state = 'hooked';
  fish.interest = 0;
  g.bite = null;
  const sp = fish.species;
  g.fight = {
    fish,
    dist: Math.max(120, g.lure.x - DOCK_X),
    depth: fish.depth,
    tension: 0.35,
    stamina: 1,
    pattern: 'run',
    patternTime: g.rng.range(0.8, 1.6),
    overTime: 0,      // seconds spent above the line's strength
    slackTime: 0,     // seconds spent dangerously slack
    reeling: false,
    jump: 0,          // 0..1 arc while the fish is airborne
    splashed: false,
  };
  g.lure = null;
  g.phase = 'fight';
  scareFish(g.lake, fish.x, 240);
  say(g, sp.rarity >= 3 ? `Something huge — ${sp.name}!` : `Hooked: ${sp.name}!`);
  return [{ type: 'hooked', fish }];
}

const PATTERNS = {
  steady: ['run', 'rest', 'run', 'rest'],
  dasher: ['surge', 'rest', 'surge', 'run'],
  shaker: ['shake', 'jump', 'run', 'shake'],
  diver: ['dive', 'run', 'dive', 'rest'],
  legend: ['surge', 'dive', 'jump', 'shake', 'surge'],
};

function nextPattern(g, fight) {
  const list = PATTERNS[fight.fish.species.fight];
  fight.pattern = g.rng.pick(list);
  fight.patternTime = g.rng.range(0.9, 2.0);
  if (fight.pattern === 'jump') { fight.jump = 0.0001; fight.splashed = false; }
  return { type: 'pattern', pattern: fight.pattern, fish: fight.fish };
}

export function setReeling(g, on) {
  if (g.fight) g.fight.reeling = on;
}

function stepFight(g, dt) {
  const f = g.fight;
  const sp = f.fish.species;
  const rod = rodOf(g);
  const events = [];
  f.patternTime -= dt;
  if (f.patternTime <= 0) events.push(nextPattern(g, f));

  const tired = 1 - f.stamina;                    // 0 fresh, 1 spent
  const sizePull = 0.55 + f.fish.length / 90;     // big fish pull harder
  let pull = sp.strength * sizePull * (1 - tired * 0.7);
  if (f.stamina < 0.15) pull *= 0.35; // spent: it rolls over and comes
  let runSpeed = 0;
  if (f.pattern === 'run') { pull *= 0.85; runSpeed = 20; }
  if (f.pattern === 'surge') { pull *= 1.55; runSpeed = 62; }
  if (f.pattern === 'dive') { pull *= 1.15; f.depth = clamp(f.depth + dt * 0.3, 0.1, 0.96); }
  if (f.pattern === 'shake') { pull *= 0.7 + Math.sin(g.time * 22) * 0.45; }
  if (f.pattern === 'rest') { pull *= 0.3; f.depth = clamp(f.depth - dt * 0.12, 0.08, 0.96); }
  if (f.pattern === 'jump') {
    pull *= 0.45;
    f.jump = clamp(f.jump + dt * 1.5, 0, 1);
    f.depth = clamp(f.depth - dt * 0.9, 0.03, 0.96);
    if (f.jump >= 1 && !f.splashed) {
      f.splashed = true;
      addRipple(g.lake, DOCK_X + f.dist, 1.3);
      events.push({ type: 'jumpSplash', fish: f.fish });
    }
  } else if (f.jump > 0) {
    f.jump = clamp(f.jump - dt * 2.2, 0, 1);
  }

  // Reel in against the pull, or give line and let the tension fall.
  // Either way the fish tires: a fight is a minute, not an afternoon.
  f.stamina -= dt * 0.02;
  if (f.reeling) {
    const gain = rod.reel * clamp(1.15 - pull * 0.32, 0.18, 1);
    f.dist -= gain * dt;
    f.tension += dt * (0.26 + pull * 0.38) / rod.bend;
    f.stamina -= dt * 0.11 * (0.6 + pull);
  } else {
    f.dist += runSpeed * (0.4 + f.stamina) * dt;
    f.tension -= dt * 1.5;
    f.stamina -= dt * (f.pattern === 'surge' || f.pattern === 'run' ? 0.11 : 0.012);
    f.stamina += dt * (f.pattern === 'rest' ? 0.012 : 0);
  }
  f.dist = clamp(f.dist, 24, 980);
  f.tension = clamp(f.tension, 0, 1.2);
  f.stamina = clamp(f.stamina, 0, 1);
  f.fish.x = DOCK_X + f.dist;
  f.fish.depth = f.depth;
  f.fish.dir = f.reeling && f.tension > 0.4 ? -1 : 1;

  // The two ways to lose it: snap the line, or throw the hook slack.
  const strength = lineOf(g).strength;
  f.overTime = f.tension > strength ? f.overTime + dt : Math.max(0, f.overTime - dt * 2);
  const slackDanger = f.tension < 0.1 && (f.pattern === 'shake' || f.pattern === 'jump');
  f.slackTime = slackDanger ? f.slackTime + dt : Math.max(0, f.slackTime - dt * 2);

  if (f.overTime > 0.5) {
    g.totals.snapped += 1;
    removeFish(g.lake, f.fish);
    restockOne(g.lake);
    g.fight = null;
    g.phase = 'idle';
    say(g, 'The line parted with a sound like a guitar string.');
    events.push({ type: 'snap', fish: f.fish });
    return events;
  }
  if (f.slackTime > 0.85) {
    g.totals.escaped += 1;
    f.fish.state = 'flee';
    f.fish.stateTime = 0;
    g.fight = null;
    g.phase = 'idle';
    say(g, 'Slack line — it shook the hook free.');
    events.push({ type: 'escaped', fish: f.fish });
    return events;
  }
  if (f.dist <= 46) return landFish(g, events);
  return events;
}

function landFish(g, events) {
  const f = g.fight;
  const sp = f.fish.species;
  const caught = rollCatch(g.rng, sp);
  caught.length = Math.round(f.fish.length * 10) / 10;
  caught.weight = Math.round(sp.weightPerCm * caught.length ** 3 / 10) / 100;
  caught.trophy = caught.length > sp.len[0] + (sp.len[1] - sp.len[0]) * 0.82;
  caught.hour = g.lake.hours;
  caught.spot = g.lake.spot;
  g.creel.push(caught);
  g.dayLog.push(caught);
  g.totals.caught += 1;
  g.totals.bestValue = Math.max(g.totals.bestValue, caught.value);
  const entry = g.journal[sp.id] ?? { count: 0, best: 0 };
  caught.isNew = entry.count === 0;
  caught.isBest = caught.length > entry.best;
  entry.count += 1;
  entry.best = Math.max(entry.best, caught.length);
  g.journal[sp.id] = entry;
  removeFish(g.lake, f.fish);
  restockOne(g.lake);
  g.lastCatch = caught;
  g.fight = null;
  g.phase = sp.id === 'lantern' && !g.legendCaught ? 'victory' : 'catch';
  if (sp.id === 'lantern') g.legendCaught = true;
  addRipple(g.lake, DOCK_X + 60, 1.4);
  events.push({ type: 'landed', catch: caught });
  return events;
}

// ---- the step ---------------------------------------------------------

export function stepFishing(g, dt) {
  const events = [];
  g.time += dt;
  if (g.messageTime > 0) g.messageTime -= dt;

  // Daylight drains slowly in real time on top of the per-cast cost.
  if (['idle', 'charging', 'waiting', 'fight'].includes(g.phase)) {
    g.lake.hours += dt / 170;
  }
  maybeSummonLantern(g.lake, g.kit.lure, dt);

  if (g.phase === 'charging') {
    g.power += g.powerDir * dt / 1.05;
    if (g.power >= 1) { g.power = 1; g.powerDir = -1; }
    if (g.power <= 0) { g.power = 0; g.powerDir = 1; }
  }

  if (g.phase === 'casting' && g.flight) {
    g.flight.t += dt / g.flight.dur;
    if (g.flight.t >= 1) events.push(...landLure(g));
  }

  if (g.phase === 'waiting' && g.lure) {
    g.lure.depth = lerp(g.lure.depth, g.lure.targetDepth, clamp(dt * 1.6, 0, 1));
    g.lure.twitch = Math.max(0, g.lure.twitch - dt * 2.4);
    g.lure.cooldown = Math.max(0, g.lure.cooldown - dt);

    if (!g.bite) {
      const keen = g.lake.fish
        .filter((f) => f.state === 'inspect' && f.interest > 0.72)
        .sort((a, b) => b.interest - a.interest)[0];
      if (keen) events.push(...startNibble(g, keen));
    } else if (g.bite.stage === 'nibble') {
      g.bite.timer -= dt;
      if (g.bite.timer <= 0) {
        g.bite.nibbles -= 1;
        addRipple(g.lake, g.lure.x, 0.6);
        if (g.bite.nibbles > 0) {
          g.bite.timer = g.rng.range(0.45, 1.0);
          events.push({ type: 'nibble', fish: g.bite.fish });
        } else {
          events.push(...startBite(g));
        }
      }
    } else if (g.bite.stage === 'bite') {
      g.bite.timer -= dt;
      if (g.bite.timer <= 0) events.push(...missBite(g));
    }
  }

  if (g.phase === 'fight' && g.fight) events.push(...stepFight(g, dt));

  const lureForLake = g.lure
    ? { x: g.lure.x, depth: g.lure.depth, id: g.lure.id, twitch: g.lure.twitch }
    : null;
  stepLake(g.lake, dt, lureForLake);

  // Last light: the day ends once your hands are free.
  if (g.lake.hours >= DAY_END && ['idle', 'waiting'].includes(g.phase)) {
    g.lure = null;
    g.bite = null;
    g.phase = 'summary';
    events.push({ type: 'dayend', day: g.day });
  }
  return events;
}

// ---- money and the shop ----------------------------------------------

export function creelValue(g) {
  return g.creel.reduce((sum, c) => sum + c.value, 0);
}

export function creelWeight(g) {
  return Math.round(g.creel.reduce((sum, c) => sum + c.weight, 0) * 10) / 10;
}

export function sellCreel(g) {
  const value = creelValue(g);
  g.coins += value;
  g.creel = [];
  return value;
}

export function buyItem(g, kind, item) {
  if (g.coins < item.price) return false;
  if (kind === 'lure' && g.kit.lures.includes(item.id)) return false;
  // Rods and lines only ever trade up: the starter gear is not for
  // sale twice, and there is no downgrading at the counter.
  const rodOrder = ['cane', 'glass', 'carbon'];
  const lineOrder = ['twine', 'mono', 'braid'];
  if (kind === 'rod' && rodOrder.indexOf(item.id) <= rodOrder.indexOf(g.kit.rod)) return false;
  if (kind === 'line' && lineOrder.indexOf(item.id) <= lineOrder.indexOf(g.kit.line)) return false;
  g.coins -= item.price;
  if (kind === 'lure') { g.kit.lures.push(item.id); g.kit.lure = item.id; }
  if (kind === 'rod') g.kit.rod = item.id;
  if (kind === 'line') g.kit.line = item.id;
  return true;
}

export function buyWorms(g) {
  const price = 15;
  if (g.coins < price) return false;
  g.coins -= price;
  g.kit.worms += 12;
  return true;
}

export function nextDay(g) {
  sellCreel(g);
  g.day += 1;
  if (g.kit.worms < 4) g.kit.worms = 4; // the garden always provides
  startDay(g);
}

export function score(g) {
  const species = Object.keys(g.journal).length;
  return g.coins + creelValue(g) + species * 60 + (g.legendCaught ? 1000 : 0);
}
