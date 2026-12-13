// species.js — the fish of the lake: what they look like, where and when
// they feed, what they will take, and how they fight once hooked.
// Render reads the shape/colour fields; the lake simulation reads the
// habitat fields; the fight reads strength, stamina and temperament.

export const RARITY = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_STARS = ['★', '★★', '★★★', '★★★★', '★★★★★'];

// depth: preferred band as a fraction of the water column (0 surface, 1 bed)
// hours: feeding window in lake-clock hours; outside it the fish is sluggish
// lures: appetite multiplier per lure id (missing = 0.25, it might still bite)
// fight: temperament — 'steady' pulls, 'dasher' surges, 'shaker' head-shakes
//        and jumps, 'diver' sounds for the bed, 'legend' does all of it
export const SPECIES = [
  {
    id: 'sunfish', name: 'Bluegill Sunfish', rarity: 0,
    len: [14, 24], weightPerCm: 0.016, value: 3,
    spots: { shallows: 10, cove: 8, deep: 1 }, depth: [0.08, 0.35], hours: [7, 18],
    lures: { worm: 1.4, fly: 1.2 }, strength: 0.35, stamina: 0.5, fight: 'steady',
    body: { deep: 0.62, tail: 'round', snout: 0.5 },
    colours: { back: '#3d6e8f', flank: '#7fb069', belly: '#e8d98a', fin: '#e07a3f', mark: '#274b63' },
    pattern: 'bars', blurb: 'A panfish with a sunset on its belly. First catch of every kid on this dock.',
  },
  {
    id: 'perch', name: 'Yellow Perch', rarity: 0,
    len: [18, 32], weightPerCm: 0.011, value: 5,
    spots: { shallows: 8, cove: 6, deep: 4 }, depth: [0.2, 0.55], hours: [6.5, 19],
    lures: { worm: 1.3, spinner: 0.9 }, strength: 0.45, stamina: 0.6, fight: 'steady',
    body: { deep: 0.42, tail: 'fork', snout: 0.55 },
    colours: { back: '#5a7247', flank: '#d9b84a', belly: '#f2e3ac', fin: '#d95f33', mark: '#3c4f30' },
    pattern: 'bars', blurb: 'Tiger stripes and orange fins. Travels in gangs, bites like it means it.',
  },
  {
    id: 'shad', name: 'Silver Shad', rarity: 0,
    len: [16, 28], weightPerCm: 0.007, value: 3,
    spots: { shallows: 6, cove: 10, deep: 2 }, depth: [0.05, 0.3], hours: [6, 20],
    lures: { fly: 1.3, spinner: 0.8 }, strength: 0.3, stamina: 0.4, fight: 'shaker',
    body: { deep: 0.36, tail: 'fork', snout: 0.45 },
    colours: { back: '#5f7d8c', flank: '#c9d8dd', belly: '#f4f8f8', fin: '#9db8c2', mark: '#47616e' },
    pattern: 'shine', blurb: 'A living coin. Whole schools turn at once and flash like one fish.',
  },
  {
    id: 'crappie', name: 'Black Crappie', rarity: 1,
    len: [22, 38], weightPerCm: 0.012, value: 9,
    spots: { shallows: 5, cove: 9, deep: 3 }, depth: [0.25, 0.6], hours: [6, 10.5],
    lures: { worm: 1.1, jig: 1.2 }, strength: 0.55, stamina: 0.7, fight: 'steady',
    body: { deep: 0.55, tail: 'round', snout: 0.5 },
    colours: { back: '#42584f', flank: '#9db5a4', belly: '#e6ecdd', fin: '#5d7a68', mark: '#2c3d35' },
    pattern: 'speckle', blurb: 'Paper mouth, iron appetite. Dawn over the lily pads is crappie o\u2019clock.',
  },
  {
    id: 'trout', name: 'Rainbow Trout', rarity: 1,
    len: [26, 48], weightPerCm: 0.013, value: 13,
    spots: { shallows: 7, cove: 3, deep: 5 }, depth: [0.15, 0.45], hours: [6, 9.5],
    lures: { fly: 1.5, spinner: 1.1 }, strength: 0.8, stamina: 0.9, fight: 'shaker',
    body: { deep: 0.34, tail: 'square', snout: 0.6 },
    colours: { back: '#4a6b5e', flank: '#c8b8a2', belly: '#f0e6d4', fin: '#8a6f52', mark: '#c25e7a' },
    pattern: 'rainbow', blurb: 'A pink stripe down a silver flank. Jumps twice before it believes the hook.',
  },
  {
    id: 'bass', name: 'Largemouth Bass', rarity: 1,
    len: [30, 55], weightPerCm: 0.018, value: 16,
    spots: { shallows: 9, cove: 7, deep: 2 }, depth: [0.2, 0.5], hours: [7, 19.5],
    lures: { spinner: 1.4, worm: 1.0, jig: 1.0 }, strength: 1.0, stamina: 1.1, fight: 'shaker',
    body: { deep: 0.44, tail: 'round', snout: 0.75 },
    colours: { back: '#3f5c3a', flank: '#7d9b5e', belly: '#e9e4c4', fin: '#5c7a4a', mark: '#2e4429' },
    pattern: 'stripe', blurb: 'Ambush in the reeds. The first run is a head-shake you feel in your teeth.',
  },
  {
    id: 'walleye', name: 'Walleye', rarity: 2,
    len: [38, 68], weightPerCm: 0.014, value: 26,
    spots: { shallows: 1, cove: 3, deep: 9 }, depth: [0.55, 0.85], hours: [17.5, 20.5],
    lures: { jig: 1.5, worm: 0.9 }, strength: 1.1, stamina: 1.2, fight: 'diver',
    body: { deep: 0.32, tail: 'fork', snout: 0.7 },
    colours: { back: '#5c5a3c', flank: '#b3a05e', belly: '#ece0b8', fin: '#7a6f45', mark: '#45422c' },
    pattern: 'mottle', blurb: 'Glass eyes built for last light. It only wakes when the sun gives up.',
  },
  {
    id: 'pike', name: 'Northern Pike', rarity: 2,
    len: [45, 85], weightPerCm: 0.011, value: 30,
    spots: { shallows: 6, cove: 5, deep: 4 }, depth: [0.2, 0.55], hours: [8, 18],
    lures: { spinner: 1.6, jig: 0.9 }, strength: 1.4, stamina: 1.0, fight: 'dasher',
    body: { deep: 0.24, tail: 'fork', snout: 1.0 },
    colours: { back: '#43563c', flank: '#7e9668', belly: '#e3e8c8', fin: '#c46a3a', mark: '#dfe6c0' },
    pattern: 'beans', blurb: 'A torpedo with teeth. Hits a spinner like it owes the lure money.',
  },
  {
    id: 'catfish', name: 'Channel Catfish', rarity: 2,
    len: [40, 80], weightPerCm: 0.022, value: 29,
    spots: { shallows: 2, cove: 4, deep: 10 }, depth: [0.7, 0.95], hours: [16, 20.5],
    lures: { worm: 1.5, jig: 1.0 }, strength: 1.3, stamina: 1.6, fight: 'diver',
    body: { deep: 0.36, tail: 'fork', snout: 0.8 },
    colours: { back: '#4c5a63', flank: '#7d8f96', belly: '#d8dee0', fin: '#5d6d74', mark: '#39464d' },
    pattern: 'plain', blurb: 'Whiskers tasting the dark. Hooks itself and then simply refuses to move.',
  },
  {
    id: 'carp', name: 'Golden Carp', rarity: 3,
    len: [45, 78], weightPerCm: 0.026, value: 66,
    spots: { shallows: 3, cove: 6, deep: 3 }, depth: [0.45, 0.8], hours: [10, 16],
    lures: { worm: 1.2, fly: 0.7 }, strength: 1.2, stamina: 1.9, fight: 'steady',
    body: { deep: 0.46, tail: 'fork', snout: 0.55 },
    colours: { back: '#9a6b2f', flank: '#d9a84e', belly: '#f4dfa8', fin: '#b57f36', mark: '#7c5524' },
    pattern: 'scales', blurb: 'Old, gold, and patient. A midday ghost that bends rods double.',
  },
  {
    id: 'musky', name: 'Muskellunge', rarity: 3,
    len: [70, 120], weightPerCm: 0.013, value: 99,
    spots: { shallows: 2, cove: 3, deep: 6 }, depth: [0.3, 0.65], hours: [7.5, 19],
    lures: { spinner: 1.5, jig: 1.1 }, strength: 1.9, stamina: 1.5, fight: 'dasher',
    body: { deep: 0.26, tail: 'fork', snout: 0.95 },
    colours: { back: '#4e5d43', flank: '#93a678', belly: '#e8ecd2', fin: '#a34d38', mark: '#3a4832' },
    pattern: 'bars', blurb: 'The fish of ten thousand casts. Every one of them is worth it.',
  },
  {
    id: 'lantern', name: 'Old Lantern', rarity: 4,
    len: [88, 112], weightPerCm: 0.024, value: 549,
    spots: { shallows: 0, cove: 0, deep: 1 }, depth: [0.6, 0.9], hours: [18.4, 20.6],
    lures: { jig: 1.6 }, strength: 2.2, stamina: 2.6, fight: 'legend',
    body: { deep: 0.42, tail: 'veil', snout: 0.6 },
    colours: { back: '#b85c2e', flank: '#f0a04b', belly: '#ffe9b8', fin: '#e88a4a', mark: '#fff3c4' },
    pattern: 'glow', blurb: 'A koi older than the dock, lit from inside. It rises only at last light, only for a glow jig, and only once in a story.',
  },
];

export const SPECIES_BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

// A landed fish: length rolled on a bell curve, weight from length,
// value scaled by size so a trophy is worth more than a tiddler.
export function rollCatch(rng, species) {
  const t = rng.bell();
  const length = Math.round((species.len[0] + t * (species.len[1] - species.len[0])) * 10) / 10;
  const weight = Math.round(species.weightPerCm * length ** 3 / 10) / 100; // kg
  const sizeFactor = 0.55 + t * 1.15;
  const value = Math.max(1, Math.round(species.value * sizeFactor));
  return { speciesId: species.id, length, weight, value, trophy: t > 0.86 };
}
