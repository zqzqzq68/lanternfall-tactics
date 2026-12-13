# lanternfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zqzqzq68/lanternfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zqzqzq68/lanternfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Lanternfall Tactics — a complete turn-based tactics game in the browser: five lantern-bearer heroes (knight, archer, ember mage, cleric, lancer) against a raider host across three campaign maps. Units activate in speed order shown across the top; blue tiles are movement, red tiles are weapon range, and a forecast panel prices every strike — damage, hit chance, crit chance and the counterattack — before you commit. Terrain matters: pinewood and watch forts protect and heal, high hills hit harder, lantern shrines mend, and the river only crosses at the bridge. Every hero has a signature ability (Bulwark guard, Rain of Arrows, Emberfall 3×3, Mend, Piercing Charge); raiders answer with poison, slowing cuts, armour-crushing blows and a boss whose arc hits everyone beside him. Keyboard and mouse, synthesized sound, no network requests.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080 in a desktop browser
```

Hand the entry in (copies `game/` and `screenshots/` to the output directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- Turn order strip (top): fastest unit acts first; spent units dim.
- Move on blue tiles, then attack a red-marked foe, press **A** for the signature ability, or **E** to wait.
- Hover any foe to read the forecast. Forest/fort defence and avoid are already priced in; a miss explains itself in the battle log.
- Win by defeating every raider; lose if all five heroes fall. Three missions: Sunken Ford, Pinewood Ambush, The Last Lantern.
- Keys: arrow keys cursor · Enter confirm · F attack · A ability · E wait · Esc cancel · H help · M mute · R restart.

## Source layout

- `game/index.html` + `game/style.css` — page shell.
- `game/src/terrain-and-maps.js` — terrain table and the three campaign maps.
- `game/src/unit-classes.js` — five hero classes, five raider kinds, abilities.
- `game/src/combat-rules.js` — movement flood-fill, forecasts, strike resolution.
- `game/src/enemy-ai.js` — raider planner scoring moves and attacks.
- `game/src/board-renderer.js` — painted terrain, overlays, unit silhouettes, turn-order strip.
- `game/src/hud-panels.js` — objective, unit card, forecast, buttons, log, overlays.
- `game/src/sound-synth.js` — WebAudio-synthesized sound effects.
- `game/src/main.js` — game state, turn flow, input, screenshot staging.
- `main.ts` — Node 22 entrypoint that hands the game in; `vendor/makefun-game.ts` is the kit library, unchanged.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
