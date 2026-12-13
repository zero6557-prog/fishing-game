// main.js — boot, input and the frame loop for Last Light Tackle.
// Owns the game state, translates mouse and keys into the fishing
// state machine's input edges, plays the events it emits through the
// audio synth, and sets up the deterministic screenshot states
// (?shot=cover|title|journal|shop|catch) and the autopilot demo
// (?demo=1) that the verification runs use.

import { makeRng, seedFromUrl, clamp } from './random.js';
import {
  newGame, startDay, beginCharge, releaseCast, pressAction, setReeling,
  reelIn, switchSpot, switchLure, stepFishing, sellCreel, buyItem,
  buyWorms, nextDay,
} from './fishing.js';
import { changeSpot, stockLake } from './lake.js';
import { SPECIES_BY_ID, rollCatch } from './species.js';
import { LURES, ROD_BY_ID, LINE_BY_ID } from './gear.js';
import { drawScene, makeParticles, spawnSplash } from './render.js';
import { drawHud } from './hud.js';
import { makeAudio } from './audio.js';
import { makeAutopilot, autopilotStep } from './autopilot.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
document.body.classList.add('playing');

const params = new URLSearchParams(location.search);
const rng = makeRng(seedFromUrl());
const g = newGame(rng);
const audio = makeAudio();
const particles = makeParticles();
const ui = { panel: null, shopReturn: 'idle' };
const bot = makeAutopilot();
let demo = params.has('demo');
let buttons = [];
let reelClickTimer = 0;
let frozen = false;

function handleEvents(events) {
  for (const event of events) {
    audio.play(event, g);
    if (event.type === 'splash') spawnSplash(particles, event.x, 1);
    if (event.type === 'jumpSplash' && g.fight) spawnSplash(particles, 292 + g.fight.dist, 1.3);
    if (event.type === 'landed') spawnSplash(particles, 360, 1.2);
    if (event.type === 'bite' && g.lure) spawnSplash(particles, g.lure.x, 0.7);
  }
}

function press() {
  audio.unlock();
  if (demo) { demo = false; return; }
  if (ui.panel) return;
  if (g.phase === 'title') { startDay(g); audio.uiClick(); return; }
  if (g.phase === 'idle') beginCharge(g);
  else if (g.phase === 'waiting' || g.phase === 'catch' || g.phase === 'victory') {
    handleEvents(pressAction(g));
  } else if (g.phase === 'fight') setReeling(g, true);
}

function release() {
  if (g.phase === 'charging') handleEvents(releaseCast(g));
  if (g.phase === 'fight') setReeling(g, false);
}

function cycleLure(dir) {
  const owned = LURES.filter((l) => g.kit.lures.includes(l.id));
  const i = owned.findIndex((l) => l.id === g.kit.lure);
  const next = owned[(i + dir + owned.length) % owned.length];
  if (next && switchLure(g, next.id)) audio.uiClick();
}

function doButton(id) {
  audio.unlock();
  audio.uiClick();
  if (id === 'start') { startDay(g); return; }
  if (id === 'dismiss') { handleEvents(pressAction(g)); return; }
  if (id === 'journal') { ui.panel = ui.panel === 'journal' ? null : 'journal'; return; }
  if (id === 'shop') {
    ui.panel = ui.panel === 'shop' ? null : 'shop';
    ui.shopReturn = g.phase === 'summary' ? 'summary' : 'idle';
    return;
  }
  if (id === 'shopFromSummary') { ui.panel = 'shop'; ui.shopReturn = 'summary'; return; }
  if (id === 'closePanel') { ui.panel = null; return; }
  if (id === 'sell') { if (sellCreel(g) > 0) audio.coin(); return; }
  if (id === 'worms') { if (buyWorms(g)) audio.coin(); return; }
  if (id === 'nextDay') { ui.panel = null; nextDay(g); return; }
  if (id.startsWith('spot:')) { switchSpot(g, id.slice(5)); return; }
  if (id.startsWith('lure:')) { switchLure(g, id.slice(5)); return; }
  if (id.startsWith('buy:')) {
    const [, kind, itemId] = id.split(':');
    const item = kind === 'lure' ? LURES.find((l) => l.id === itemId)
      : kind === 'rod' ? ROD_BY_ID[itemId] : LINE_BY_ID[itemId];
    if (item && buyItem(g, kind, item)) audio.coin();
  }
}

function pointerPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * 1280,
    y: (event.clientY - rect.top) / rect.height * 720,
  };
}

canvas.addEventListener('pointerdown', (event) => {
  const p = pointerPos(event);
  const hit = buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { doButton(hit.id); return; }
  press();
});
window.addEventListener('pointerup', release);
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  if (key === ' ') { event.preventDefault(); press(); }
  else if (key === 'enter') press();
  else if (key === '1') switchSpot(g, 'shallows');
  else if (key === '2') switchSpot(g, 'cove');
  else if (key === '3') switchSpot(g, 'deep');
  else if (key === 'q') cycleLure(-1);
  else if (key === 'e') cycleLure(1);
  else if (key === 'r') handleEvents(reelIn(g));
  else if (key === 'j') doButton('journal');
  else if (key === 'b') doButton('shop');
  else if (key === 'p') g.paused = !g.paused;
  else if (key === 'm') { g.muted = !g.muted; audio.setMuted(g.muted); }
  else if (key === 'escape') ui.panel = null;
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') release();
});

// ---- screenshot states ----------------------------------------------------
// Each state is arranged through the game's own state and functions,
// then frozen: real fish, real fight, real panels, rendered once.

function grantCatch(speciesId, length) {
  const sp = SPECIES_BY_ID[speciesId];
  const c = rollCatch(g.rng, sp);
  c.length = length;
  c.weight = Math.round(sp.weightPerCm * length ** 3 / 10) / 100;
  c.hour = g.lake.hours;
  c.spot = g.lake.spot;
  g.creel.push(c);
  g.dayLog.push(c);
  const entry = g.journal[speciesId] ?? { count: 0, best: 0 };
  entry.count += 1;
  entry.best = Math.max(entry.best, length);
  g.journal[speciesId] = entry;
  g.totals.caught += 1;
  return c;
}

function setupShot(name) {
  frozen = true;
  if (name === 'title') {
    g.lake.hours = 6.4;
    stockLake(g.lake);
    return;
  }
  startDay(g);
  g.messageTime = 0;
  if (name === 'cover') {
    // Golden hour on the deep water: the Old Lantern airborne on a
    // glow jig, creel counted, journal filling.
    g.day = 3;
    g.coins = 412;
    g.kit = { lures: ['worm', 'fly', 'spinner', 'jig'], lure: 'jig', rod: 'carbon', line: 'braid', worms: 9 };
    changeSpot(g.lake, 'deep');
    g.lake.hours = 18.95;
    grantCatch('sunfish', 21);
    grantCatch('perch', 29);
    grantCatch('bass', 47);
    grantCatch('walleye', 58);
    grantCatch('catfish', 66);
    grantCatch('pike', 74);
    const lantern = {
      id: 9999, species: SPECIES_BY_ID.lantern, length: 104,
      x: 760, depth: 0.2, dir: 1, speed: 13, phase: 1.2,
      state: 'hooked', interest: 0, stateTime: 0, wander: 9,
    };
    g.lake.fish.push(lantern);
    g.phase = 'fight';
    g.fight = {
      fish: lantern, dist: 468, depth: 0.16, tension: 0.74, stamina: 0.42,
      pattern: 'jump', patternTime: 1, overTime: 0, slackTime: 0,
      reeling: true, jump: 0.52, splashed: false,
    };
    g.message = 'Old Lantern — hold on!';
    g.messageTime = 99;
    spawnSplash(particles, 760, 1.5);
    return;
  }
  if (name === 'journal') {
    g.day = 2;
    g.coins = 238;
    changeSpot(g.lake, 'cove');
    g.lake.hours = 8.2;
    grantCatch('sunfish', 22);
    grantCatch('perch', 30);
    grantCatch('shad', 25);
    grantCatch('crappie', 34);
    grantCatch('trout', 41);
    grantCatch('bass', 49);
    grantCatch('pike', 71);
    grantCatch('carp', 63);
    ui.panel = 'journal';
    return;
  }
  if (name === 'shop') {
    g.day = 2;
    g.coins = 186;
    g.kit.lures = ['worm', 'fly', 'spinner'];
    g.kit.lure = 'spinner';
    changeSpot(g.lake, 'shallows');
    g.lake.hours = 17.4;
    grantCatch('bass', 52);
    grantCatch('perch', 28);
    grantCatch('crappie', 36);
    grantCatch('trout', 44);
    grantCatch('sunfish', 20);
    grantCatch('pike', 79);
    ui.panel = 'shop';
    ui.shopReturn = 'idle';
    return;
  }
  if (name === 'catch') {
    g.coins = 96;
    changeSpot(g.lake, 'cove');
    g.lake.hours = 12.6;
    const c = grantCatch('carp', 72);
    c.trophy = true;
    c.isNew = true;
    c.isBest = true;
    g.lastCatch = c;
    g.phase = 'catch';
  }
}

const shot = params.get('shot');
if (shot) setupShot(shot);

// ---- the loop ---------------------------------------------------------------

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (!frozen && !g.paused) {
    if (demo) autopilotStep(g, bot, dt);
    if (ui.panel) {
      // Panels freeze the fishing; the lake keeps breathing behind them.
      g.time += dt;
    } else {
      handleEvents(stepFishing(g, dt));
    }
    audio.ambience(dt, g.lake.hours);
    if (g.phase === 'fight' && g.fight?.reeling) {
      reelClickTimer -= dt;
      if (reelClickTimer <= 0) {
        audio.reelClick(g.fight.tension);
        if (g.fight.tension > 0.66) audio.creak(g.fight.tension);
        reelClickTimer = 0.16 - g.fight.tension * 0.09;
      }
    }
  }
  drawScene(ctx, g, particles, frozen ? 0 : dt);
  buttons = drawHud(ctx, g, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
