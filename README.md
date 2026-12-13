# Last Light Tackle

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/zero6557-prog/fishing-game/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/zero6557-prog/fishing-game/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

One dock, one lake, and a legend that rises only at dusk. Fish from
first light to last across three spots — Reed Shallows, Lily Cove and
the Old Pier Deep — as the sky, the water and the feeding fish change
with the hour.

- **Read the bite.** Fish cruise visibly under the surface, drift in to
  inspect your lure, nibble, then plunge the bobber. Strike on the
  plunge; strike on a nibble and you will mostly scare it off.
- **Fight on tension.** Reel when it rests, give line when it surges,
  keep tension on through the jump. Snap the line or throw the hook
  slack and it is gone. Pike dash, catfish sound, trout shake and leap.
- **Gear changes the cast.** Worm, dawn fly, copper spinner and glow
  jig fish different depths for different species; better rods cast
  farther, stronger line survives worse decisions.
- **A day worth counting.** Every catch is weighed, valued and logged
  in the journal; the creel sells at the tackle shop, and the day
  summary shows exactly what the light was worth.
- **Old Lantern.** A glowing koi older than the dock. It feeds only at
  last light, only over the drop-off, and only for a glow jig.

Twelve species, synthesized WebAudio (bite alarm, reel clicks, birds
by day, crickets at dusk), seeded days (`?seed=`), an autopilot demo
(`?demo=1`), and no libraries, images or network requests — every
fish is drawn from its species table.

## Controls

- Hold mouse / Space: charge a cast · release: throw
- Click / Space: twitch the lure, strike on the plunge
- Hold during a fight: reel · release: give line
- 1 / 2 / 3: spots · Q / E: lures · R: reel in
- J: journal · B: tackle shop · P: pause · M: mute

## Run it

```
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in build
```
