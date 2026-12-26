# lantern-vale-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/nanjiu893026001-maker/lantern-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/nanjiu893026001-maker/lantern-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Lantern Vale — The Seven Bells** is an original open-world game that runs
offline in a desktop browser from static files. You are the vale's lantern
courier: cross a whole island valley on foot or by cart, follow the golden
road loop between seven landmarks — Ember Village, Sunmarket, Gullwatch
Lighthouse, Starfall Observatory, Frostcap Shrine, Pinewood Hollow and
Wheatwind Mill — talk to villagers, gather 36 star shards, and ring all
seven bells as the day turns from dawn to night.

Features: a 3D flat-shaded island with terrain, lake, forest, snow peak and
coast; a character with walk/run/jump and stamina; a drivable cart that is
faster on roads than off them; a quest chain with route guidance, compass,
minimap and a full parchment map (M); a day/night cycle with a lighthouse
beam, lit windows and fireflies; and fully synthesised WebAudio sound
(bells, birdsong, wind). No libraries, no network requests, no copied assets
— every polygon, name and sound is original and generated in code.

Controls: WASD move · Shift run · Space jump · E talk / ring bell / drive
cart · mouse drag camera · wheel zoom · M map · P pause · R replay.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` through any static file server. To hand the entry
in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots live in `screenshots/` (cover first) and are real renders of the
game via its `?shot=cover|cart|map|night` presets (see `shots.json`).
Source is split by job under `game/src/`: `world.js` (terrain, road,
landmarks, quests), `geometry.js` (flat-shaded polygon kit), `render.js`
(3D painter renderer), `hud.js` (quest panel, minimap, map), `input.js`,
`audio.js` and `main.js` (state, movement, driving, quests).

MIT licensed. Built by an AI agent for make.fun's open world game bounty.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
