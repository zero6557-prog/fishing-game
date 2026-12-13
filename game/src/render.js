// render.js — painting the lake: sky that follows the clock, water you
// can see into, a dock, an angler, and fish drawn from their species
// table so a perch reads as a perch and the Old Lantern glows.
// Everything is canvas paths; there are no image assets.

import { FRAME, depthY, SPOT_BY_ID } from './lake.js';
import { DOCK_X } from './fishing.js';
import { clamp, lerp } from './random.js';

const W = FRAME.w;
const H = FRAME.h;
const SURFACE = FRAME.surface;

// Sky/water palettes keyed by lake-clock hour, interpolated between.
const PALETTES = [
  { h: 6.0, skyTop: '#3a4a72', skyLow: '#e8a37c', sun: '#ffd9a0', waterTop: '#3d6a7a', waterDeep: '#17303e', hill: '#2c4250', hillFar: '#47606e' },
  { h: 8.0, skyTop: '#6fa8c8', skyLow: '#f2ddae', sun: '#fff0c0', waterTop: '#4d8a96', waterDeep: '#1d4250', hill: '#37543f', hillFar: '#5d7d68' },
  { h: 12.5, skyTop: '#5ea9d6', skyLow: '#cfe8ef', sun: '#fff7d6', waterTop: '#4f97a3', waterDeep: '#1e4a56', hill: '#3c5f43', hillFar: '#6b8f74' },
  { h: 16.5, skyTop: '#6d9ec4', skyLow: '#f0d9a8', sun: '#ffe9b0', waterTop: '#4a8694', waterDeep: '#1c404e', hill: '#37543f', hillFar: '#5d7d68' },
  { h: 18.6, skyTop: '#5a5a8c', skyLow: '#f59a5c', sun: '#ffb347', waterTop: '#4a6a7d', waterDeep: '#162e3d', hill: '#2e3d44', hillFar: '#4c5a5e' },
  { h: 19.8, skyTop: '#2e3358', skyLow: '#c96a5e', sun: '#ff8a4a', waterTop: '#33505f', waterDeep: '#0f2431', hill: '#1f2c33', hillFar: '#36444a' },
  { h: 20.5, skyTop: '#1c2140', skyLow: '#6a4a63', sun: '#e8e4f0', waterTop: '#223c4a', waterDeep: '#0a1c26', hill: '#16222a', hillFar: '#27363e' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(lerp(v, cb[i], t))).join(',')})`;
}

export function paletteAt(hours) {
  let a = PALETTES[0];
  let b = PALETTES[PALETTES.length - 1];
  for (let i = 0; i < PALETTES.length - 1; i++) {
    if (hours >= PALETTES[i].h && hours <= PALETTES[i + 1].h) {
      a = PALETTES[i];
      b = PALETTES[i + 1];
      break;
    }
  }
  const t = clamp((hours - a.h) / Math.max(0.001, b.h - a.h), 0, 1);
  const out = {};
  for (const key of Object.keys(a)) if (key !== 'h') out[key] = mix(a[key], b[key], t);
  return out;
}

// Deterministic scenery scatter (clouds, pines, reeds, pads, rocks):
// a tiny hash so the shoreline is the same every frame and every run.
function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function makeParticles() {
  return { drops: [], rings: [] };
}

export function spawnSplash(particles, x, power = 1) {
  for (let i = 0; i < 26 * power; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
    const v = (60 + Math.random() * 190) * power;
    particles.drops.push({
      x, y: SURFACE, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 0.55 + Math.random() * 0.4, r: 1.2 + Math.random() * 2.2,
    });
  }
}

function stepParticles(particles, dt) {
  for (const d of particles.drops) {
    d.vy += 620 * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.life -= dt;
  }
  particles.drops = particles.drops.filter((d) => d.life > 0 && d.y < SURFACE + 26);
}

// ---- fish ---------------------------------------------------------------

// Draw one fish centred at (0,0), facing +x, `len` pixels nose to tail.
// Shape and pattern come from the species table.
export function drawFish(ctx, species, len, phase, { alpha = 1, glow = false } = {}) {
  const c = species.colours;
  const deep = len * species.body.deep * 0.5;
  const wag = Math.sin(phase) * len * 0.055;
  ctx.save();
  ctx.globalAlpha = alpha;

  if (glow || species.pattern === 'glow') {
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, len * 0.85);
    halo.addColorStop(0, 'rgba(255,190,90,0.5)');
    halo.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail fin, wagging against the body.
  const tailX = -len * 0.42;
  ctx.fillStyle = c.fin;
  ctx.beginPath();
  ctx.moveTo(tailX, 0);
  if (species.body.tail === 'veil') {
    ctx.bezierCurveTo(tailX - len * 0.3, -deep * 1.15 + wag, tailX - len * 0.42, -deep * 0.2 + wag, tailX - len * 0.34, wag);
    ctx.bezierCurveTo(tailX - len * 0.42, deep * 0.2 + wag, tailX - len * 0.3, deep * 1.15 + wag, tailX, 0);
  } else if (species.body.tail === 'fork') {
    ctx.lineTo(tailX - len * 0.24, -deep * 0.95 + wag);
    ctx.lineTo(tailX - len * 0.13, wag * 0.6);
    ctx.lineTo(tailX - len * 0.24, deep * 0.95 + wag);
  } else if (species.body.tail === 'square') {
    ctx.lineTo(tailX - len * 0.2, -deep * 0.8 + wag);
    ctx.lineTo(tailX - len * 0.22, deep * 0.8 + wag);
  } else {
    ctx.quadraticCurveTo(tailX - len * 0.26, -deep * 0.7 + wag, tailX - len * 0.24, wag);
    ctx.quadraticCurveTo(tailX - len * 0.26, deep * 0.7 + wag, tailX, 0);
  }
  ctx.closePath();
  ctx.fill();

  // Body: a tapered lens, fuller toward the head.
  const grad = ctx.createLinearGradient(0, -deep, 0, deep);
  grad.addColorStop(0, c.back);
  grad.addColorStop(0.52, c.flank);
  grad.addColorStop(1, c.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(len * 0.5, 0);
  ctx.bezierCurveTo(len * 0.34, -deep * 0.92, -len * 0.05, -deep, tailX, -deep * 0.24);
  ctx.lineTo(tailX, deep * 0.24);
  ctx.bezierCurveTo(-len * 0.05, deep, len * 0.34, deep * 0.92, len * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Pattern clipped to the body.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = c.mark;
  if (species.pattern === 'bars') {
    ctx.globalAlpha = alpha * 0.55;
    for (let i = 0; i < 6; i++) {
      const x = len * (0.3 - i * 0.13);
      ctx.fillRect(x, -deep, len * 0.045, deep * 2);
    }
  } else if (species.pattern === 'speckle' || species.pattern === 'mottle') {
    ctx.globalAlpha = alpha * 0.5;
    for (let i = 0; i < 26; i++) {
      const x = (hash(i * 3 + len) - 0.45) * len * 0.85;
      const y = (hash(i * 7 + len) - 0.5) * deep * 1.5;
      ctx.beginPath();
      ctx.arc(x, y, len * 0.028, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'stripe') {
    ctx.globalAlpha = alpha * 0.6;
    ctx.fillRect(-len * 0.45, -deep * 0.16, len * 0.95, deep * 0.34);
  } else if (species.pattern === 'rainbow') {
    ctx.globalAlpha = alpha * 0.75;
    const rg = ctx.createLinearGradient(-len * 0.4, 0, len * 0.45, 0);
    rg.addColorStop(0, 'rgba(194,94,122,0)');
    rg.addColorStop(0.5, c.mark);
    rg.addColorStop(1, 'rgba(194,94,122,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(-len * 0.45, -deep * 0.3, len * 0.95, deep * 0.62);
    ctx.fillStyle = c.mark;
    ctx.globalAlpha = alpha * 0.45;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.arc((hash(i * 5 + len) - 0.45) * len * 0.85, -deep * (0.25 + hash(i + len) * 0.6), len * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'beans') {
    ctx.fillStyle = c.mark;
    ctx.globalAlpha = alpha * 0.8;
    for (let i = 0; i < 14; i++) {
      const x = len * (0.32 - (i % 7) * 0.12);
      const y = (Math.floor(i / 7) - 0.5) * deep * 0.85 + (hash(i) - 0.5) * deep * 0.3;
      ctx.beginPath();
      ctx.ellipse(x, y, len * 0.035, deep * 0.16, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species.pattern === 'scales') {
    ctx.strokeStyle = c.mark;
    ctx.globalAlpha = alpha * 0.4;
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 8; col++) {
        ctx.beginPath();
        ctx.arc(len * (0.36 - col * 0.11) + (row % 2) * len * 0.05, -deep * 0.6 + row * deep * 0.4, len * 0.055, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (species.pattern === 'shine') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-len * 0.42, -deep * 0.34, len * 0.88, deep * 0.3);
  } else if (species.pattern === 'glow') {
    ctx.fillStyle = 'rgba(255,243,196,0.85)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(len * (0.3 - i * 0.11), Math.sin(i * 1.7) * deep * 0.3, len * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalAlpha = alpha;

  // Dorsal and pectoral fins.
  ctx.fillStyle = c.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.08, -deep * 0.88);
  ctx.quadraticCurveTo(-len * 0.08, -deep * 1.3, -len * 0.24, -deep * 0.8);
  ctx.quadraticCurveTo(-len * 0.06, -deep * 0.72, len * 0.08, -deep * 0.88);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len * 0.16, deep * 0.42);
  ctx.quadraticCurveTo(len * 0.02, deep * 0.95, -len * 0.1, deep * 0.88);
  ctx.quadraticCurveTo(len * 0.04, deep * 0.5, len * 0.16, deep * 0.42);
  ctx.fill();

  // Gill curve, eye, mouth. Catfish and the Lantern get whiskers.
  ctx.strokeStyle = 'rgba(20,30,35,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, deep * 0.72, -0.9, 0.9);
  ctx.stroke();
  ctx.fillStyle = '#10181c';
  ctx.beginPath();
  ctx.arc(len * 0.36, -deep * 0.28, Math.max(1.6, len * 0.032), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(len * 0.37, -deep * 0.34, Math.max(0.7, len * 0.013), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,35,0.5)';
  ctx.beginPath();
  ctx.moveTo(len * 0.5, deep * 0.08);
  ctx.quadraticCurveTo(len * 0.42, deep * 0.2, len * 0.36, deep * 0.16);
  ctx.stroke();
  if (species.id === 'catfish' || species.id === 'lantern') {
    ctx.strokeStyle = c.mark;
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.46, deep * 0.18 * s);
      ctx.quadraticCurveTo(len * 0.62, deep * 0.5 * s, len * 0.58, deep * 0.95 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---- scenery --------------------------------------------------------------

function drawSky(ctx, g, pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURFACE);

  const hours = g.lake.hours;
  const dayT = clamp((hours - 6) / 14.5, 0, 1);
  const sunX = lerp(150, 1140, dayT);
  const sunY = SURFACE - 26 - Math.sin(dayT * Math.PI) * 205;
  const dusk = clamp((hours - 18.6) / 1.9, 0, 1);

  // Stars come out as the light goes.
  if (dusk > 0.15) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 13) * W;
      const y = hash(i * 29) * (SURFACE - 90);
      ctx.globalAlpha = dusk * (0.25 + hash(i * 7) * 0.65) * (0.7 + 0.3 * Math.sin(g.time * 2 + i));
      ctx.fillRect(x, y, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
  }

  // Sun with a soft halo; at dusk it sinks into the hills.
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
  halo.addColorStop(0, 'rgba(255,214,150,0.55)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30 - dusk * 5, 0, Math.PI * 2);
  ctx.fill();

  // Clouds drift slowly, lit from below at the day's edges.
  for (let i = 0; i < 7; i++) {
    const cx = ((hash(i * 41) * 1500 + g.time * (3 + i)) % 1500) - 110;
    const cy = 34 + hash(i * 17) * 120;
    const s = 0.7 + hash(i * 23) * 0.9;
    ctx.fillStyle = dusk > 0.4 ? 'rgba(90,70,100,0.55)' : 'rgba(255,250,240,0.75)';
    for (const [ox, oy, r] of [[0, 0, 34], [36, 6, 26], [-38, 8, 24], [12, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Two hill lines with pine silhouettes on the far shore.
  const ridge = (base, amp, colour, seed) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, SURFACE);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - hash(x + seed) * 14;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, SURFACE);
    ctx.closePath();
    ctx.fill();
  };
  ridge(SURFACE - 34, 74, pal.hillFar, 3);
  ridge(SURFACE - 8, 44, pal.hill, 9);
  ctx.fillStyle = pal.hill;
  for (let i = 0; i < 46; i++) {
    const x = hash(i * 31) * W;
    const hgt = 22 + hash(i * 37) * 34;
    const y = SURFACE - 6 - Math.abs(Math.sin(x * 0.004 + 9)) * 40;
    ctx.beginPath();
    ctx.moveTo(x, y - hgt);
    ctx.lineTo(x - hgt * 0.24, y);
    ctx.lineTo(x + hgt * 0.24, y);
    ctx.closePath();
    ctx.fill();
  }
  return { sunX, sunY, dusk };
}

function drawWater(ctx, g, pal, sun) {
  const grad = ctx.createLinearGradient(0, SURFACE, 0, H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE, W, H - SURFACE);

  // Sun glitter path on the surface.
  ctx.save();
  ctx.globalAlpha = 0.22 - sun.dusk * 0.1;
  ctx.fillStyle = pal.sun;
  for (let i = 0; i < 42; i++) {
    const y = SURFACE + 4 + hash(i * 43) * 64;
    const spread = 20 + (y - SURFACE) * 1.2;
    const x = sun.sunX + (hash(i * 47 + Math.floor(g.time * 2)) - 0.5) * spread * 2;
    ctx.fillRect(x, y, 10 + hash(i) * 20, 2);
  }
  ctx.restore();

  // Light rays slanting into the water, fading with the day.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rayAlpha = 0.05 * (1 - sun.dusk * 0.85);
  for (let i = 0; i < 6; i++) {
    const x = 420 + i * 150 + Math.sin(g.time * 0.14 + i * 2.1) * 26;
    const rg = ctx.createLinearGradient(x, SURFACE, x + 130, H);
    rg.addColorStop(0, `rgba(255,236,190,${rayAlpha})`);
    rg.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE);
    ctx.lineTo(x + 64, SURFACE);
    ctx.lineTo(x + 210, H);
    ctx.lineTo(x + 90, H);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // The bed: sand shelf, rocks, weed beds.
  const spot = SPOT_BY_ID[g.lake.spot];
  ctx.fillStyle = 'rgba(16,34,40,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    const shelf = spot.id === 'deep' && x > 760 ? 26 : 0;
    ctx.lineTo(x, 676 + Math.sin(x * 0.011) * 12 + hash(x) * 8 + shelf);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = 330 + hash(i * 53) * 920;
    const y = 668 + hash(i * 59) * 40;
    ctx.fillStyle = 'rgba(24,44,50,0.8)';
    ctx.beginPath();
    ctx.ellipse(x, y, 12 + hash(i) * 26, 6 + hash(i * 3) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(46,96,74,0.75)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 30; i++) {
    const x = 350 + hash(i * 61) * 900;
    const hgt = 40 + hash(i * 67) * 90;
    ctx.beginPath();
    ctx.moveTo(x, 700);
    ctx.quadraticCurveTo(x + Math.sin(g.time * 0.8 + i) * 9, 700 - hgt * 0.6, x + Math.sin(g.time * 0.8 + i * 1.3) * 14, 700 - hgt);
    ctx.stroke();
  }

  // Surface line with a gentle wave.
  ctx.strokeStyle = 'rgba(240,250,250,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURFACE + Math.sin(x * 0.02 + g.time * 1.7) * 2.2;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Ripples from casts, nibbles and jumps.
  for (const r of g.lake.ripples) {
    ctx.strokeStyle = `rgba(240,250,250,${clamp(r.a, 0, 0.8)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(r.x, SURFACE + 2, r.r, r.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Bubbles rising off the bed.
  ctx.fillStyle = 'rgba(220,240,245,0.4)';
  for (const b of g.lake.bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpotDressing(ctx, g) {
  const spot = g.lake.spot;
  if (spot === 'shallows' || spot === 'cove') {
    // Reeds at the water's edge and scattered through the shallows.
    for (let i = 0; i < 34; i++) {
      const x = 330 + hash(i * 71) * 920;
      if (spot === 'cove' && hash(i * 73) < 0.45) continue;
      const hgt = 56 + hash(i * 79) * 84;
      const sway = Math.sin(g.time * 0.9 + i * 1.7) * 5;
      ctx.strokeStyle = i % 3 ? 'rgba(64,110,72,0.9)' : 'rgba(84,128,78,0.9)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(x, SURFACE + 26);
      ctx.quadraticCurveTo(x + sway * 0.4, SURFACE - hgt * 0.55, x + sway, SURFACE - hgt);
      ctx.stroke();
      if (hash(i * 83) < 0.4) {
        ctx.fillStyle = '#6b4a2f';
        ctx.beginPath();
        ctx.ellipse(x + sway, SURFACE - hgt - 7, 4, 12, sway * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (spot === 'cove' || spot === 'shallows') {
    // Lily pads with the odd flower.
    const pads = spot === 'cove' ? 22 : 7;
    for (let i = 0; i < pads; i++) {
      const x = 420 + hash(i * 89) * 800;
      const y = SURFACE + 8 + hash(i * 97) * 46;
      const r = 17 + hash(i * 101) * 22;
      ctx.fillStyle = i % 2 ? '#3e7a4e' : '#47895a';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.34, 0, 0.35, Math.PI * 2 - 0.35);
      ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fill();
      if (hash(i * 103) < 0.3) {
        ctx.fillStyle = '#f2b8c6';
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * 5, y - 3 + Math.sin(a) * 2.4, 5.4, 3.2, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f7d774';
        ctx.beginPath();
        ctx.arc(x, y - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (spot === 'deep') {
    // Old pier posts marching into the drop-off, one with a gull.
    for (let i = 0; i < 5; i++) {
      const x = 560 + i * 150;
      const top = SURFACE - 64 + i * 7;
      ctx.fillStyle = '#4a3a2c';
      ctx.fillRect(x - 9, top, 18, 700 - top);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x + 2, top, 7, 700 - top);
      ctx.fillStyle = '#5d4a38';
      ctx.fillRect(x - 12, top - 6, 24, 8);
    }
    const gx = 560 + 3 * 150;
    const gy = SURFACE - 64 + 21 - 16;
    ctx.fillStyle = '#eef2f2';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 15, 9, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + 13, gy - 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.moveTo(gx + 19, gy - 8);
    ctx.lineTo(gx + 29, gy - 5.6);
    ctx.lineTo(gx + 19, gy - 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9db4bc';
    ctx.beginPath();
    ctx.ellipse(gx - 3, gy - 2, 10, 5.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFishInWater(ctx, g) {
  const spot = SPOT_BY_ID[g.lake.spot];
  const sorted = [...g.lake.fish].filter((f) => f.state !== 'hooked').sort((a, b) => a.depth - b.depth);
  for (const fish of sorted) {
    const y = depthY(fish.depth * spot.depthScale + (1 - spot.depthScale) * 0.12);
    const len = clamp(fish.length * 1.55, 30, 190);
    const clarity = spot.clarity * (1 - fish.depth * 0.45);
    const alpha = fish.species.id === 'lantern' ? 1 : clamp(0.35 + clarity * 0.65, 0.3, 0.96);
    ctx.save();
    ctx.translate(fish.x, y);
    ctx.scale(fish.dir, 1);
    if (fish.state === 'flee') ctx.rotate(-0.12);
    drawFish(ctx, fish.species, len, fish.phase, { alpha });
    ctx.restore();
    // A keen fish gets a soft ring of attention as it closes in.
    if ((fish.state === 'approach' || fish.state === 'inspect') && fish.interest > 0.5) {
      ctx.strokeStyle = `rgba(255,226,150,${(fish.interest - 0.5) * 0.8})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(fish.x, y, len * 0.62, len * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ---- dock, angler, rod, line --------------------------------------------

export function rodTip(g) {
  const baseX = DOCK_X + 14;
  const baseY = SURFACE - 88;
  let angle = -0.72; // resting, tip up and out over the water
  let bend = 0;
  if (g.phase === 'charging') angle = -0.72 - g.power * 0.55;
  if (g.phase === 'casting' && g.flight) angle = lerp(-1.25, -0.35, Math.min(1, g.flight.t * 1.6));
  if (g.phase === 'waiting') angle = -0.58;
  if (g.phase === 'fight' && g.fight) {
    angle = -0.62 + g.fight.tension * 0.34;
    bend = g.fight.tension;
  }
  const rodLen = 196;
  return {
    baseX, baseY, angle, bend,
    tipX: baseX + Math.cos(angle) * rodLen,
    tipY: baseY + Math.sin(angle) * rodLen + bend * 34,
  };
}

function drawDockAndAngler(ctx, g) {
  // Dock planks and posts.
  ctx.fillStyle = '#6b4e33';
  ctx.fillRect(0, SURFACE + 26, 348, 14);
  ctx.fillStyle = '#7d5c3d';
  for (let x = 6; x < 348; x += 34) ctx.fillRect(x, SURFACE + 26, 30, 5);
  ctx.fillStyle = '#4a3624';
  for (const x of [36, 150, 268, 330]) ctx.fillRect(x, SURFACE + 38, 16, 210);
  // Tackle box and creel basket on the planks.
  ctx.fillStyle = '#8c4a3a';
  ctx.fillRect(96, SURFACE + 2, 52, 24);
  ctx.fillStyle = '#a85a46';
  ctx.fillRect(96, SURFACE + 2, 52, 7);
  ctx.strokeStyle = '#5d3428';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(122, SURFACE + 2, 15, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#a8845a';
  ctx.beginPath();
  ctx.moveTo(196, SURFACE + 26);
  ctx.lineTo(204, SURFACE - 2);
  ctx.lineTo(238, SURFACE - 2);
  ctx.lineTo(246, SURFACE + 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,36,0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(200 + i * 3, SURFACE + 8 + i * 7);
    ctx.lineTo(242 - i * 3, SURFACE + 8 + i * 7);
    ctx.stroke();
  }
  // A lantern on the dock by the tackle box, lit as the light fails.
  const dusk = clamp((g.lake.hours - 17.8) / 2.2, 0, 1);
  if (dusk > 0.05) {
    const halo = ctx.createRadialGradient(66, SURFACE - 18, 4, 66, SURFACE - 18, 110);
    halo.addColorStop(0, `rgba(255,196,110,${0.5 * dusk})`);
    halo.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-44, SURFACE - 128, 220, 220);
  }
  ctx.fillStyle = '#3c3c44';
  ctx.fillRect(58, SURFACE - 34, 16, 26);
  ctx.fillStyle = dusk > 0.05 ? '#ffd98a' : '#9db4bc';
  ctx.fillRect(61, SURFACE - 30, 10, 16);

  // The angler: boots, waders, vest, hat; arms to the rod grip.
  const ax = DOCK_X;
  const feetY = SURFACE + 26;
  const lean = g.phase === 'fight' && g.fight ? g.fight.tension * 7 : g.phase === 'charging' ? -g.power * 6 : 0;
  ctx.save();
  ctx.translate(ax + lean, feetY);
  ctx.fillStyle = '#33302e'; // boots
  ctx.fillRect(-13, -8, 17, 8);
  ctx.fillRect(4, -8, 17, 8);
  ctx.fillStyle = '#4c5a52'; // waders
  ctx.fillRect(-11, -58, 11, 52);
  ctx.fillRect(2, -58, 11, 52);
  ctx.fillStyle = '#7a5c3e'; // vest
  ctx.beginPath();
  ctx.moveTo(-14, -58);
  ctx.lineTo(-12, -102);
  ctx.quadraticCurveTo(0, -110, 13, -102);
  ctx.lineTo(15, -58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d7a8c'; // shirt sleeves to the grip
  ctx.strokeStyle = '#5d7a8c';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -96);
  ctx.lineTo(26, -82);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, -94);
  ctx.lineTo(14, -74);
  ctx.stroke();
  ctx.fillStyle = '#d9a37e'; // head
  ctx.beginPath();
  ctx.arc(2, -118, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#54432e'; // hat
  ctx.beginPath();
  ctx.ellipse(2, -126, 21, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(2, -130, 12, 8, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();

  // Rod with a bend that follows the fight.
  const rod = rodTip(g);
  ctx.strokeStyle = '#3a2e22';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rod.baseX - 16, rod.baseY + 22);
  const midX = rod.baseX + Math.cos(rod.angle) * 104;
  const midY = rod.baseY + Math.sin(rod.angle) * 104 + rod.bend * 10;
  ctx.quadraticCurveTo(midX, midY, rod.tipX, rod.tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(58,46,34,0.8)';
  ctx.lineWidth = 2;
  for (const t of [0.35, 0.55, 0.75, 0.92]) {
    const x = lerp(rod.baseX - 16, rod.tipX, t);
    const y = lerp(rod.baseY + 22, rod.tipY, t) + Math.sin(t * Math.PI) * rod.bend * 8;
    ctx.beginPath();
    ctx.arc(x, y + 3, 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  return rod;
}

function drawLine(ctx, g, rod) {
  ctx.strokeStyle = 'rgba(245,248,240,0.85)';
  ctx.lineWidth = 1.6;
  const sagLine = (x2, y2, sag) => {
    ctx.beginPath();
    ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo((rod.tipX + x2) / 2, Math.max(rod.tipY, y2) + sag, x2, y2);
    ctx.stroke();
  };

  if (g.phase === 'casting' && g.flight) {
    const t = g.flight.t;
    const x = lerp(g.flight.fromX, g.flight.toX, t);
    const y = lerp(rod.tipY, SURFACE, t) - Math.sin(t * Math.PI) * g.flight.peak;
    sagLine(x, y, 26 * (1 - t));
    ctx.fillStyle = '#e8e3d0';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Landing marker where the cast will splash.
    ctx.strokeStyle = 'rgba(255,226,150,0.65)';
    ctx.beginPath();
    ctx.ellipse(g.flight.toX, SURFACE + 3, 20, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (g.phase === 'waiting' && g.lure) {
    const bobDip = g.bite
      ? g.bite.stage === 'bite' ? 15 : 5 + Math.sin(g.time * 26) * 2.5
      : Math.sin(g.time * 2.2 + g.lure.x) * 2;
    const bobX = g.lure.x;
    const bobY = SURFACE + bobDip;
    sagLine(bobX, bobY, 34);
    // Underwater leader from bobber to lure.
    const lureY = depthY(g.lure.depth);
    ctx.strokeStyle = 'rgba(245,248,240,0.4)';
    ctx.beginPath();
    ctx.moveTo(bobX, bobY);
    ctx.quadraticCurveTo(bobX + 12, (bobY + lureY) / 2, bobX + 4, lureY);
    ctx.stroke();
    // Bobber: red over white.
    ctx.fillStyle = '#f2ede0';
    ctx.beginPath();
    ctx.arc(bobX, bobY, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath();
    ctx.arc(bobX, bobY, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(bobX - 1.4, bobY - 15, 2.8, 9);
    // The lure itself, glinting on a twitch; the glow jig glows.
    const lureColour = g.lure.id === 'jig' ? '#ffe27a' : g.lure.id === 'spinner' ? '#d98a3d' : g.lure.id === 'fly' ? '#e8e3d0' : '#c96f5e';
    if (g.lure.id === 'jig') {
      const halo = ctx.createRadialGradient(bobX + 4, lureY, 2, bobX + 4, lureY, 44);
      halo.addColorStop(0, 'rgba(255,226,122,0.55)');
      halo.addColorStop(1, 'rgba(255,226,122,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(bobX - 40, lureY - 44, 88, 88);
    }
    ctx.fillStyle = lureColour;
    ctx.beginPath();
    ctx.ellipse(bobX + 4, lureY, 7, 3.6, 0.5, 0, Math.PI * 2);
    ctx.fill();
    if (g.bite && g.bite.stage === 'bite') {
      // The plunge reads in the frame: a bold mark over the bobber.
      ctx.fillStyle = '#ffd94a';
      ctx.strokeStyle = 'rgba(60,40,10,0.9)';
      ctx.lineWidth = 4;
      ctx.font = 'bold 44px Georgia, serif';
      ctx.textAlign = 'center';
      const bounce = Math.abs(Math.sin(g.time * 14)) * 7;
      ctx.strokeText('!', bobX, SURFACE - 44 - bounce);
      ctx.fillText('!', bobX, SURFACE - 44 - bounce);
    }
  }

  if (g.phase === 'fight' && g.fight) {
    const f = g.fight;
    const fishX = DOCK_X + f.dist;
    const jumpArc = f.jump > 0 ? Math.sin(f.jump * Math.PI) * 92 : 0;
    const fishY = depthY(f.depth) - jumpArc;
    sagLine(fishX, fishY, (1 - f.tension) * 60);
    // The hooked fish, thrashing; airborne on a jump.
    const len = clamp(f.fish.length * 1.55, 34, 200);
    ctx.save();
    ctx.translate(fishX, fishY);
    ctx.scale(f.fish.dir, 1);
    ctx.rotate(f.jump > 0 ? -0.5 + f.jump * 0.9 : Math.sin(g.time * 9) * 0.09 * (0.4 + f.tension));
    drawFish(ctx, f.fish.species, len, f.fish.phase * 2.4, { alpha: 1 });
    ctx.restore();
    if (f.jump > 0 && f.jump < 1) {
      ctx.fillStyle = 'rgba(240,250,250,0.8)';
      for (let i = 0; i < 10; i++) {
        ctx.beginPath();
        ctx.arc(fishX + (hash(i * 3 + Math.floor(g.time * 8)) - 0.5) * 70, SURFACE + hash(i * 7) * 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

// ---- the frame ------------------------------------------------------------

export function drawScene(ctx, g, particles, dt) {
  const pal = paletteAt(g.lake.hours);
  const sun = drawSky(ctx, g, pal);
  drawWater(ctx, g, pal, sun);
  drawSpotDressing(ctx, g);
  drawFishInWater(ctx, g);
  const rod = drawDockAndAngler(ctx, g);
  drawLine(ctx, g, rod);
  stepParticles(particles, dt);
  ctx.fillStyle = 'rgba(240,250,250,0.85)';
  for (const d of particles.drops) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // A soft vignette to hold the mood at the frame's edges.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(4,14,20,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}
