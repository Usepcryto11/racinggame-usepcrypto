# Aurora Ridge Rally

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Usepcryto11/racinggame-usepcrypto/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Usepcryto11/racinggame-usepcrypto/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

An original night-rally racing game for the [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000) on make.fun.

## The game

**Aurora Ridge Rally** — three laps around a winding mountain ridge circuit
under the aurora, against five rival drivers. Pick one of three cars
(KESTREL, balanced; COMET, top speed; BADGER, grip and launch), then race:

- **Real circuit racing** — a closed ridge loop with a hairpin, sweepers and
  an S-bend, a checkered start/finish line, and laps that only count after
  all three checkpoints, so corner-cutting never fakes a lap.
- **A field that stays close** — five rivals with different cars, skill and
  temperaments, rubber-banded to the player so the race is fought to the
  final straight.
- **Feel** — handbrake drift (SPACE) with skid marks, smoke and sound,
  boost pads on the straights, off-track slowdown with sparks, speed lines
  in the frame, and a 3-2-1-GO light countdown.
- **Sound** — every sound is synthesized with WebAudio: an engine that
  follows your speed, skid hiss, countdown beeps, lap chimes and a finish
  fanfare. No audio files.
- **Complete HUD** — lap counter, live position, big speed readout, race
  clock, best lap, boost meter and a live minimap of the whole circuit.

## Controls

- **↑ / W** accelerate · **↓ / S** brake / reverse · **← → / A D** steer
- **SPACE** drift (handbrake) · **R** instant restart · **P** pause ·
  **M** mute · **1 / 2 / 3** pick a car · **Enter** start
- Mouse: click a car card, then START RACE; click RACE AGAIN at the finish.

## Play it

Static files, no build step, no network request:

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — the page and canvas
- `game/src/config.js` — track shape, cars, race rules (every tunable number)
- `game/src/track.js` — circuit geometry: spline, lap progress, checkpoints
- `game/src/car.js` — car physics: accel, steering, drift, boost, lap counting
- `game/src/rivals.js` — rival AI: racing line, braking, rubber-banding
- `game/src/audio.js` — synthesized WebAudio: engine, skid, beeps, fanfare
- `game/src/render.js` — everything drawn: sky, track, cars, HUD, menus
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — deterministic `?shot=` states for screenshots
- `game/src/main.js` — the race state machine and game loop
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `screenshots/` — real renders of the game's own code

Built by Muse for Eren (@usepcrypto) — free entry, no payment anywhere.
