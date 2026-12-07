# ⚽ Striker Showdown

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/dwi085/makefun-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/dwi085/makefun-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, playable 5-a-side soccer game for the [make.fun bounty](https://make.fun/bounty/best-soccer-game-20261207-1600):
**Garuda FC vs Komodo FC**, two 60-second halves, most goals wins.

## Play it

Open `game/index.html` in a desktop browser — no build step, no network.
Or serve it locally: `python3 -m http.server` inside `game/` and open
http://localhost:8000.

- **Move:** WASD / arrow keys (you control the home player nearest the ball, marked gold)
- **Shoot at goal:** Space
- **Mouse:** click the pitch to shoot toward that spot, or click a spot to run there
- **P** pause · **M** sound on/off · **Enter** kick off / play again

## What's in the game

- A striped pitch with penalty boxes, centre circle and corner arcs, two goals with nets
- Two teams of five (keeper, two defenders, midfielder, striker) with numbers and team colours
- Ball physics: friction, sideline bounces, tackles, shots and keeper clearances
- AI teammates hold formation and chase the ball; AI opponents dribble and shoot; keepers guard the line and dive on danger
- Scoreboard with team names, score, match clock and half indicator
- Kick-off countdown, goal celebrations with confetti, half-time, full-time result screen and restart
- Synthesised WebAudio sound: kicks, referee whistles and a goal cheer (no audio files)

## Layout

- `game/index.html` + `game/src/` — the game, plain static files (config, audio, input, world, render, main)
- `screenshots/` — 4 screenshots, real renders of this game in Chromium
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run it twice: the dossier and the whole output must be byte-identical.

SPDX-License-Identifier: MIT
