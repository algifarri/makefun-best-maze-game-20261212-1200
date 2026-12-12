# Lanterndeep — a maze of eight depths

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/algifarri/makefun-best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/algifarri/makefun-best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game for the [make.fun bounty](https://make.fun/bounty/best-maze-game-20261212-1200). Carry a lantern down eight seeded depths under the hill: find the brass keys hidden at dead ends, ink the parchment map as you explore, dodge the hooded wardens that smell your light, and reach the golden gate before the lantern clock runs out. Every run is timed and step-counted against a par route.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) — the game runs fully offline, no network requests, no libraries.

|  | Key |
|---|---|
| Run | WASD / arrow keys, or click a corridor to walk there |
| Dash | Shift (drains the green meter) |
| Flare | Space (lights the map, stuns wardens) |
| Chalk | C or right-click (arrow-mark a junction you have tried) |
| Pause / help / mute | P / H / M |
| Restart | R |

Each depth is harder for a reason: the maze grows, more keys hide deeper, wardens wake, portals fold the route, and the clock tightens. Wrong turns cost time; gems buy seconds back (+4s each); a warden's touch costs a heart. The map only shows what your lantern has seen — but the golden EXIT is always marked, and a small gold arrow points at your current objective. The route is still yours to find.

## Layout

- `game/index.html` — the page; `game/src/main.js` — boot, frame loop, click routing, screenshot scenes
- `game/src/config.js` — every tuning number: the eight depths, palettes, speeds, tools
- `game/src/maze.js` — recursive-backtracker carving with braided loops, BFS distances and paths
- `game/src/world.js` — the run: keys, gems, portals, clock, steps, score, explored map
- `game/src/sentinels.js` — warden patrol, scent-hunting along corridors, stun and catch
- `game/src/render.js` — bevelled stone, the chained golden gate, darkness the lantern pushes back
- `game/src/hud.js` — clock and step chips, the filling parchment map, sidebar, title and end cards
- `game/src/input.js` — keyboard, mouse click-to-walk, touch thumb-stick
- `game/src/effects.js` / `game/src/audio.js` — particles, floating words, WebAudio synth (no audio files)
- `game/src/shots.js` — staged screenshot scenes played through the real rules
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json`; `serve.ts` — local static server

MIT licensed. Screenshots in `screenshots/` are real renders of the game (`?shot=cover|play|deep|title`).
