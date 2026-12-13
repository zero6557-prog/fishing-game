// lake.js — the water itself: three spots, the day clock, and the fish
// swimming under the dock. Pure simulation, no DOM: the same code the
// browser plays is stepped headlessly by the autopilot checks.
//
// Coordinates are the game's logical frame, 1280x720. The waterline sits
// at y=300 and the bed at y=700; a fish's depth is a fraction of that
// column so species bands read the same at every spot.

import { SPECIES, SPECIES_BY_ID } from './species.js';
import { clamp, lerp } from './random.js';

export const FRAME = { w: 1280, h: 720, surface: 300, bed: 700 };
export const depthY = (frac) => FRAME.surface + frac * (FRAME.bed - FRAME.surface);

export const SPOTS = [
  {
    id: 'shallows', name: 'Reed Shallows', key: '1',
    note: 'Sunfish and bass among the reeds. Short casts, quick bites.',
    depthScale: 0.72, clarity: 0.9,
  },
  {
    id: 'cove', name: 'Lily Cove', key: '2',
    note: 'Crappie and carp under the pads. Best at dawn and midday.',
    depthScale: 0.88, clarity: 0.8,
  },
  {
    id: 'deep', name: 'Old Pier Deep', key: '3',
    note: 'The drop-off. Catfish, walleye — and something older at dusk.',
    depthScale: 1.0, clarity: 0.62,
  },
];
export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s]));

export const DAY_START = 6.0;   // 06:00, first light
export const DAY_END = 20.5;    // 20:30, last light gone

export function clockLabel(hours) {
  const h = Math.floor(hours);
  const m = Math.floor((hours - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function dayPhase(hours) {
  if (hours < 7.5) return 'dawn';
  if (hours < 11) return 'morning';
  if (hours < 15.5) return 'midday';
  if (hours < 18) return 'afternoon';
  if (hours < 19.6) return 'golden';
  return 'dusk';
}

// How keenly a species feeds at this hour: full inside its window,
// half on the shoulders, a nibble of interest outside it.
export function appetiteAtHour(species, hours) {
  const [a, b] = species.hours;
  if (hours >= a && hours <= b) return 1;
  const shoulder = Math.min(Math.abs(hours - a), Math.abs(hours - b));
  return shoulder < 1.2 ? 0.5 : 0.14;
}

// Overall appetite for a lure at a depth: lure match, hour, and how
// close the lure fishes to the band the species lives in.
export function appetite(species, lure, hours, lureDepth) {
  const lureMatch = species.lures[lure.id] ?? 0.22;
  const [lo, hi] = species.depth;
  const mid = (lo + hi) / 2;
  const depthMatch = clamp(1.25 - Math.abs(lureDepth - mid) * 1.9, 0.12, 1.15);
  return lureMatch * appetiteAtHour(species, hours) * depthMatch;
}

let nextFishId = 1;

function spawnFish(rng, spotId, hours) {
  const pairs = SPECIES
    .filter((s) => (s.spots[spotId] ?? 0) > 0)
    .map((s) => [s, s.spots[spotId] * (0.35 + appetiteAtHour(s, hours)) / (1 + s.rarity * 1.6)]);
  const species = rng.weighted(pairs);
  const t = rng.bell();
  return {
    id: nextFishId++,
    species,
    length: species.len[0] + t * (species.len[1] - species.len[0]),
    x: rng.range(380, 1240),
    depth: rng.range(species.depth[0], species.depth[1]),
    dir: rng.chance(0.5) ? 1 : -1,
    speed: rng.range(9, 26) * (0.7 + species.strength * 0.35),
    phase: rng.range(0, Math.PI * 2),
    state: 'cruise',       // cruise | approach | inspect | flee | hooked
    interest: 0,           // 0..1, builds while the lure is near and tasty
    stateTime: 0,
    wander: rng.range(2, 7),
  };
}

export function makeLake(rng) {
  return {
    spot: 'shallows',
    hours: DAY_START,
    fish: [],
    ripples: [],
    bubbles: [],
    lanternSeen: false,
    rng,
  };
}

export function stockLake(lake, count = 16) {
  lake.fish = [];
  for (let i = 0; i < count; i++) lake.fish.push(spawnFish(lake.rng, lake.spot, lake.hours));
  return lake;
}

export function changeSpot(lake, spotId) {
  lake.spot = spotId;
  stockLake(lake);
  lake.ripples.length = 0;
}

// The legendary Old Lantern: one fish, deep water, last light only.
// It drifts in rarely once the clock passes 18:24; a glow jig in the
// water roughly triples the odds it shows itself.
export function maybeSummonLantern(lake, lureId, dt) {
  if (lake.spot !== 'deep' || lake.hours < 18.4) return;
  if (lake.fish.some((f) => f.species.id === 'lantern')) return;
  const rate = lureId === 'jig' ? 0.010 : 0.0035; // per second
  if (!lake.rng.chance(rate * dt)) return;
  const species = SPECIES_BY_ID.lantern;
  lake.fish.push({
    id: nextFishId++, species, length: 104,
    x: 1180, depth: 0.72, dir: -1, speed: 13,
    phase: 0, state: 'cruise', interest: 0, stateTime: 0, wander: 9,
  });
  lake.lanternSeen = true;
}

// Step every fish. `lure` is null or {x, depth, id, twitch} — the thing
// in the water they may come and look at. Returns nothing; the fishing
// state machine reads fish.state and fish.interest.
export function stepLake(lake, dt, lure) {
  const rng = lake.rng;
  for (const fish of lake.fish) {
    fish.phase += dt * (2.2 + fish.speed * 0.09);
    fish.stateTime += dt;
    const sp = fish.species;

    if (fish.state === 'hooked') continue; // the fight moves it

    if (fish.state === 'flee') {
      fish.x += fish.dir * dt * 260;
      fish.depth = clamp(fish.depth + dt * 0.25, 0.05, 0.96);
      if (fish.stateTime > 1.6) { fish.state = 'cruise'; fish.interest = 0; }
    } else if (lure && fish.state !== 'cruise') {
      // Approach / inspect: swim to a hover point beside the lure.
      const hoverX = lure.x + (fish.dir > 0 ? -46 : 46);
      const dx = hoverX - fish.x;
      const dd = lure.depth - fish.depth;
      fish.dir = dx >= 0 ? 1 : -1;
      const urgency = fish.state === 'inspect' ? 0.55 : 1;
      fish.x += clamp(dx, -1, 1) * dt * (52 + sp.strength * 38) * urgency;
      fish.depth += clamp(dd, -1, 1) * dt * 0.22 * urgency;
      if (Math.abs(dx) < 14 && Math.abs(dd) < 0.05 && fish.state === 'approach') {
        fish.state = 'inspect';
        fish.stateTime = 0;
      }
    } else {
      // Cruise: wander the spot, turning at the edges, holding depth band.
      fish.wander -= dt;
      if (fish.wander <= 0) {
        fish.wander = rng.range(2.5, 8);
        if (rng.chance(0.55)) fish.dir *= -1;
        fish.homeDepth = rng.range(sp.depth[0], sp.depth[1]);
      }
      const home = fish.homeDepth ?? (sp.depth[0] + sp.depth[1]) / 2;
      fish.depth += clamp(home - fish.depth, -1, 1) * dt * 0.05;
      fish.x += fish.dir * fish.speed * dt;
      if (fish.x < 350) { fish.x = 350; fish.dir = 1; }
      if (fish.x > 1252) { fish.x = 1252; fish.dir = -1; }
    }

    // Interest in the lure: builds when close, tasty and well-timed;
    // a twitch excites predators and puts the shy ones off.
    if (lure && fish.state !== 'flee') {
      const dist = Math.abs(fish.x - lure.x) / 420 + Math.abs(fish.depth - lure.depth) * 1.6;
      const near = clamp(1.15 - dist, 0, 1);
      let gain = appetite(sp, lure, lake.hours, lure.depth) * near;
      if (lure.twitch > 0) {
        gain *= sp.fight === 'dasher' || sp.fight === 'legend' ? 1 + lure.twitch * 1.6 : 1 - lure.twitch * 0.35;
      }
      fish.interest = clamp(fish.interest + (gain * 0.75 - 0.06) * dt, 0, 1);
      if (fish.state === 'cruise' && fish.interest > 0.34) {
        fish.state = 'approach';
        fish.stateTime = 0;
      }
      if (fish.state !== 'cruise' && fish.interest < 0.12) {
        fish.state = 'cruise';
        fish.stateTime = 0;
      }
    } else if (fish.state !== 'flee') {
      fish.interest = clamp(fish.interest - dt * 0.25, 0, 1);
      if (fish.state === 'approach' || fish.state === 'inspect') fish.state = 'cruise';
    }
  }

  // Ripples and bubbles are pure dressing, stepped here so every
  // renderer (and screenshot) sees the same water.
  for (const r of lake.ripples) { r.r += dt * 46; r.a -= dt * 0.55; }
  lake.ripples = lake.ripples.filter((r) => r.a > 0);
  for (const b of lake.bubbles) { b.y -= dt * b.v; b.x += Math.sin(b.y * 0.08 + b.p) * dt * 6; }
  lake.bubbles = lake.bubbles.filter((b) => b.y > FRAME.surface + 6);
  if (rng.chance(dt * 1.4)) {
    lake.bubbles.push({ x: rng.range(360, 1240), y: rng.range(560, 690), v: rng.range(14, 30), p: rng.range(0, 9), r: rng.range(1.4, 3.4) });
  }
}

export function addRipple(lake, x, strength = 1) {
  lake.ripples.push({ x, r: 4, a: 0.75 * strength });
  if (strength > 0.7) lake.ripples.push({ x, r: 1, a: 0.5 * strength });
}

export function scareFish(lake, x, radius = 190) {
  for (const fish of lake.fish) {
    if (fish.state === 'hooked') continue;
    if (Math.abs(fish.x - x) < radius) {
      fish.state = 'flee';
      fish.stateTime = 0;
      fish.dir = fish.x < x ? -1 : 1;
      fish.interest = 0;
    }
  }
}

// Replace a caught or departed fish so the lake never empties.
export function restockOne(lake) {
  lake.fish.push(spawnFish(lake.rng, lake.spot, lake.hours));
}

export function removeFish(lake, fish) {
  const i = lake.fish.indexOf(fish);
  if (i >= 0) lake.fish.splice(i, 1);
}

export { lerp };
