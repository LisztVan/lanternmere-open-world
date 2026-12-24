# Lanternmere: The Lamplighter of the Pilgrim Road

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/LisztVan/lanternmere-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/LisztVan/lanternmere-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An original open-world browser game. You are the lamplighter of the isle of Lanternmere: gather lantern shards
along the old Pilgrim Road, relight its eight waylanterns, and wake the Ember Beacon on the snowy ridge.

The isle holds meadows, pine forest, autumn woods, marsh, the Lanternmere lake with Hollowlight Isle,
Hearthwick village and harbour, the Sunken Choir ruins, the Warden Stones, Gullspire Light and the Ember Ridge.
A day/night cycle turns the sky, stars and lantern light; villagers, deer, sheep and gulls wander; sail skiffs
carry you across the water.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Controls: WASD / arrows move, Shift run, Space jump, drag or mouse to look, wheel zoom, E interact
(light a waylantern, board or leave a sail skiff, wake the Beacon), M map, N advance the hour.

No libraries, no build step, no network requests: plain ES modules and WebGL2, with every sound made by Web Audio.

- `game/src/terrain.js` terrain height, biomes and the Pilgrim Road
- `game/src/world.js` props, landmarks, shards, villagers, wildlife and boats
- `game/src/props.js` low-poly models
- `game/src/mesh.js`, `game/src/math.js`, `game/src/noise.js` mesh building, matrix maths, seeded noise
- `game/src/renderer.js` WebGL2 sky, lighting, terrain, water and fog
- `game/src/game.js` movement on foot and by skiff, shards, waylanterns, the Beacon
- `game/src/hud.js` quest log, compass, minimap, world map and labels
- `game/src/input.js`, `game/src/audio.js` keyboard/mouse and procedural sound
- `game/src/main.js` boot, loop, camera and the screenshot scenes (`?shot=vista|village|sail|map`)

`main.ts` hands the game, its screenshots and the dossier to the make.fun grader.

## Screenshots

Real renders of the game in desktop Chrome, staged by its own `?shot=` scenes.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
