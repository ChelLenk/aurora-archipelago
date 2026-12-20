# aurora-archipelago

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/ChelLenk/aurora-archipelago/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/ChelLenk/aurora-archipelago/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Aurora Archipelago** — a five-sortie seaplane flight game. Fly the Wren W-2
twin-float mail plane over one glowing island chain on **five sorties** with
different goals, light and weather: **Dawn Archipelago Mail** threads 8 mail
rings over palm islands; **Volcano Thermal Climb** rides visible amber
thermals over a lava caldera to 6 high rings; **Carrier Deck at Dusk** flies
6 low gates down the fleet line then traps the deck of the Kestrel Bay;
**Aurora Lighthouse Night** chases 7 lit rings under animated aurora bands,
guided by a sweeping lighthouse beam; **Lagoon Whale Slalom** runs 9 low buoy
gates over turquoise water and spotted whale sharks. Every sortie ends with a
real landing — lagoon strip, ash field or carrier deck — graded on sink rate,
touchdown speed, centreline and floats (GREASED IT to HEAVY); water skips,
scrub arrivals and ditching all cost hull.

The flight model rewards throttle and turn discipline: banked turns sink and
raise the stall speed, controls go mushy near the stall, the nose drops until
speed returns, rudder crabs the crosswind, gusts rock the wings, ground
effect floats the flare, steep banks pull G and grey out the edges, boost
gulps fuel and cooks the engine until it cuts, flaps lower the stall but add
drag, floats add drag, and thermals lift you over the caldera for free. Fuel
is a decision, not a timer — run dry and you glide. Hull damage comes from
clipping palms, pines, houses and ships, rough arrivals and heat; a hurt
engine trails smoke.

Scoring is a chase, not a tally: dead-centre rings build a **combo
multiplier**, low-and-fast water skimming, knife-edge holds and traffic
near-misses earn **style points**, and smooth landings, fuel and hull brought
home and beating par all pay. Each sortie has **bronze / silver / gold
medals**, best scores persist as a campaign, and three **difficulties**
(Cadet / Pilot / Ace, press V) scale wind, gusts and fuel burn against a
score multiplier. The debrief breaks the score down line by line.

Instruments are flown, not decorative: a compass tape with heading readout,
speed and altitude tapes, an artificial horizon with G and VSI, throttle /
fuel / hull / engine-temp bars with FLAPS/FLOATS/BOOST/BRAKE flags, a mission
panel with ring pips, combo and par chase, a chart minimap of the island
chain, a target arrow with range and ring altitude, stall / terrain / fuel /
engine-hot warnings, tutorial hints, and a pilot-notes help overlay (H).
Chase and cockpit cameras (the cockpit has six lit gauges, a moving yoke and
the nose ahead; the chase view shows the banking seaplane, streaming scarf,
nav lights, spray and damage smoke), synthesised engine / wind / chime /
stall-horn audio, and all art drawn in code — no network, no assets, fully
offline from static files.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand in / dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

Controls: **1–5** pick a sortie (or click) · **V** difficulty · **W/S**
throttle · **↑↓** pitch · **←→ / A D** bank and turn · **Q/E** rudder ·
mouse drag steers, wheel trims throttle · **Shift/Space** boost · **F**
flaps · **G** floats · **B** brake · **C** camera · **H** help · **P**
pause · **M** mute · **R** restart. Add `?seed=N` to replay a sky;
`?shot=cover|volcano|carrier|night|title` renders the screenshot scenes.

Source layout: `game/src/config.js` (missions, palettes, difficulty, medals,
scoring), `world.js` (island-chain courses, rings, thermals, strips),
`flight.js` (flight model, stall, G, engine temp, fuel, landing grades),
`render.js` (perspective sea/islands/strip, scenery, rings, aurora, the
seaplane and cockpit), `hud.js` (instruments, chart, title, help and
debrief), `input.js`, `audio.js`, `rng.js`, `main.js` (sortie flow,
campaign, screenshot scenes).

---

<sub>Entered on [make.fun](https://make.fun/?ref=vy39te9w&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
