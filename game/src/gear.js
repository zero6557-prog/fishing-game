// gear.js — lures, rods and lines: what you cast with, and what the
// tackle shop sells. Gear changes the cast (distance, depth, flash),
// the fight (reel speed, line strength) and which fish come looking.

// depth: where the lure fishes, as a fraction of the water column.
// twitch: how much a twitch excites predators vs. scares the shy.
// bait: true if a missed bite can steal it (worms get eaten).
export const LURES = [
  {
    id: 'worm', name: 'Garden Worm', price: 0, depth: 0.45, twitch: 0.3, bait: true,
    colour: '#c96f5e', blurb: 'Free from the garden. Everything eats worms; some just steal them.',
  },
  {
    id: 'fly', name: 'Dawn Fly', price: 40, depth: 0.12, twitch: 0.5, bait: false,
    colour: '#e8e3d0', blurb: 'Rides the surface film. Trout and shad cannot leave it alone at first light.',
  },
  {
    id: 'spinner', name: 'Copper Spinner', price: 90, depth: 0.35, twitch: 1.0, bait: false,
    colour: '#d98a3d', blurb: 'Flash and thump. Pike and bass hit it out of pure temper.',
  },
  {
    id: 'jig', name: 'Glow Jig', price: 160, depth: 0.8, twitch: 0.7, bait: false,
    colour: '#ffe27a', blurb: 'Sinks to the dark and glows there. Walleye, catfish — and older things — find it.',
  },
];

// cast: how far a full-power cast carries. reel: line recovered per second
// while cranking. bend: how much the rod gives before tension spikes.
export const RODS = [
  { id: 'cane', name: 'Cane Pole', price: 0, cast: 0.72, reel: 58, bend: 0.8,
    blurb: 'Grandad\u2019s cane pole. Honest, short, and already paid for.' },
  { id: 'glass', name: 'Glass Rod', price: 140, cast: 0.88, reel: 76, bend: 1.0,
    blurb: 'Casts past the reeds and forgives a heavy hand on the reel.' },
  { id: 'carbon', name: 'Carbon Rod', price: 340, cast: 1.0, reel: 98, bend: 1.25,
    blurb: 'Light as a rumour, strong as a fence post. The far water is yours.' },
];

// strength: tension the line survives. Above it, the line parts.
export const LINES = [
  { id: 'twine', name: 'Cotton Twine', price: 0, strength: 0.62,
    blurb: 'Fine for sunfish. A pike will sign its name through it.' },
  { id: 'mono', name: 'Mono 8 lb', price: 80, strength: 0.8,
    blurb: 'The lake standard. Stretchy, forgiving, mostly honest.' },
  { id: 'braid', name: 'Braid 20 lb', price: 220, strength: 1.0,
    blurb: 'No stretch, no mercy. If something breaks, it will not be the line.' },
];

export const LURE_BY_ID = Object.fromEntries(LURES.map((l) => [l.id, l]));
export const ROD_BY_ID = Object.fromEntries(RODS.map((r) => [r.id, r]));
export const LINE_BY_ID = Object.fromEntries(LINES.map((l) => [l.id, l]));

// Everything the shop counter holds, in shelf order.
export function shopShelves() {
  return [
    ...LURES.filter((l) => l.price > 0).map((item) => ({ kind: 'lure', item })),
    ...RODS.filter((r) => r.price > 0).map((item) => ({ kind: 'rod', item })),
    ...LINES.filter((l) => l.price > 0).map((item) => ({ kind: 'line', item })),
  ];
}

export function startingKit() {
  return { lures: ['worm'], lure: 'worm', rod: 'cane', line: 'twine', worms: 12 };
}
