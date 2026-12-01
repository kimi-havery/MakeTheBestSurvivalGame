# Emberfall Isle

[![Emberfall Isle](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Rank](https://make.fun/badge/best-survival-game-20261130-2200/kimi-havery/MakeTheBestSurvivalGame/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![Reward](https://make.fun/badge/best-survival-game-20261130-2200/kimi-havery/MakeTheBestSurvivalGame/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

**Emberfall Isle** is a complete, original 2D survival game that plays offline in a desktop browser from its own files. You are Ash, a lantern-keeper washed up on a wild island. Survive to the dawn of Day 6.

## How to play

- **WASD / arrows** — move. **Mouse** — aim; click to gather or attack.
- **1–4** — switch tools (Hatchet, Torch, Spear, Bandage). **Mouse wheel** also cycles tools.
- **F** — build a campfire (5 wood + 3 stone). **T** — craft a torch (2 wood + 1 fiber). **R** — craft a spear (3 wood + 2 stone). **H** — craft a bandage (2 fiber + 1 berry, heals 35).
- **E** — eat a berry (+28 hunger). **G** — feed a nearby fire (2 wood, +35 fuel). **P** — pause. **M** — mute.

## The game

- **Day and night:** a 220-second cycle. Daylight is for gathering — wood from pines, stone from boulders, berries and fiber from bushes and tall grass. Dusk is your warning. At night the gloamwolves come out.
- **The light is your life:** wolves will not step into lit ground; they pace the rim of your campfire's glow, waiting for the fire to die or for you to step out of it. A fire burns wood — rain makes it burn twice as fast — so every log is a choice between a torch, a spear, or staying alive until morning.
- **Hunger and health:** hunger drains, faster at night; starving eats your health. Standing in firelight slowly mends you. Berries and bandages are the rest.
- **Win or lose:** survive to the dawn of Day 6 and the isle lets you go. Die, and it keeps you.

## Run it

```sh
node serve.ts
# open http://localhost:8080 in a desktop browser
```

No build step, no network requests: `game/` is plain static files (HTML + ES modules + canvas, synthesized WebAudio sounds, no assets). Staged screenshots live under `screenshots/` (taken from the game's own `?shot=` scenes); `main.ts` hands the game in by writing `dossier.json` with the vendored make.fun library.

## Entry

- Bounty: [Make the best survival game](https://make.fun/bounty/best-survival-game-20261130-2200) ($100, 50 places)
- Original idea, art, sounds and names — nothing copied from a commercial game.
- License: MIT (see `LICENSE`).
