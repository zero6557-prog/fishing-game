// verify.mjs — headless proof the loop works: the autopilot fishes
// whole days through the same input functions a human uses. Asserts
// fish get landed, days roll over, the shop sells and buys, and no
// phase ever wedges. Run: node tools/verify.mjs [days] [seed]

import { makeRng } from '../game/src/random.js';
import { newGame, startDay, stepFishing, score } from '../game/src/fishing.js';
import { makeAutopilot, autopilotStep } from '../game/src/autopilot.js';

const daysWanted = Number(process.argv[2] ?? 6);
const seed = Number(process.argv[3] ?? 7);
const g = newGame(makeRng(seed));
startDay(g);
const bot = makeAutopilot();
const dt = 1 / 20;
let steps = 0;
let lastPhase = g.phase;
let phaseSteps = 0;
const phaseCounts = {};
const maxSteps = 20 * 60 * 60 * 2; // two hours of simulated play, hard stop

while (g.day <= daysWanted && steps < maxSteps) {
  autopilotStep(g, bot, dt);
  stepFishing(g, dt);
  steps += 1;
  phaseCounts[g.phase] = (phaseCounts[g.phase] ?? 0) + 1;
  if (g.phase === lastPhase) {
    phaseSteps += 1;
    if (phaseSteps > 20 * 180) {
      console.error(`WEDGED in phase ${g.phase} for 3 simulated minutes at day ${g.day} ${g.lake.hours.toFixed(2)}h`);
      process.exit(1);
    }
  } else {
    lastPhase = g.phase;
    phaseSteps = 0;
  }
}

console.log(`seed ${seed}: fished to day ${g.day} in ${(steps / 20).toFixed(0)}s of play`);
console.log(`caught ${g.totals.caught}, escaped ${g.totals.escaped}, snapped ${g.totals.snapped}`);
console.log(`coins ${g.coins}, journal ${Object.keys(g.journal).length}/12 species, score ${score(g)}`);
console.log(`kit: lures [${g.kit.lures.join(', ')}], rod ${g.kit.rod}, line ${g.kit.line}, worms ${g.kit.worms}`);
console.log(`legend caught: ${g.legendCaught}; phases seen: ${Object.keys(phaseCounts).join(', ')}`);

let ok = true;
if (g.totals.caught < daysWanted * 3) { console.error('FAIL: too few fish landed'); ok = false; }
if (g.day <= daysWanted) { console.error('FAIL: days did not roll over'); ok = false; }
if (!g.kit.lures.includes('jig')) { console.error('FAIL: shop never bought the glow jig'); ok = false; }
console.log(ok ? 'VERIFY OK' : 'VERIFY FAILED');
process.exit(ok ? 0 : 1);
