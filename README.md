# mf-arcade-game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/hxf0618/mf-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/hxf0618/mf-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

NOVA RING is an original arcade orbit-defense game: you pilot a salvage ship around a reactor core on three orbit lanes, blasting the drifters closing in on it. Shards, weavers and armoured bulwarks come in escalating waves; every kill builds a combo multiplier that pays for risk, green star shards are worth scooping, and a rare white NOVA pickup clears the whole sky. Three shields guard the core — lose them all and the run ends with your final score.

## How to play

- **◀ ▶ / A D** — sweep around the core
- **▲ ▼ / W S** — switch orbit lane (inner, middle, outer)
- **SPACE / CLICK** — fire (hold to keep firing; shots auto-aim at the nearest drifter)
- **P** — pause, **M** — mute
- Scoop green shards for bonus points; grab the white NOVA to wipe the sky
- Drifters that reach the core cost a shield; a drifter ramming your ship breaks your combo

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 (or serve `game/` with any static server — the game is plain files under `game/`, no build step, no network requests, all sound synthesized with WebAudio).

## Layout

- `game/index.html` — the page, a full-window canvas
- `game/src/config.js` — every tuning number and colour
- `game/src/world.js` — the rules: ship, drifters, waves, combo scoring, shields
- `game/src/render.js` — everything drawn, including the HUD and the title / game-over screens
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — synthesized WebAudio sound effects, no audio files
- `game/src/random.js` — the seeded random stream behind the screenshot scenes
- `game/src/shots.js` — the deterministic `?shot=title|play|over` scenes
- `game/src/main.js` — the fixed-step loop and screen state
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — three real renders of the game: title, mid-wave action, game over

---

<sub>Entered on [make.fun](https://make.fun/?ref=hazel-meteor-13&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
