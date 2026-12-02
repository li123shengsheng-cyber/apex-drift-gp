[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg?ref=nct8f6hz)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/li123shengsheng-cyber/best-racing-game-20261202-2000/rank.svg?ref=nct8f6hz)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/li123shengsheng-cyber/best-racing-game-20261202-2000/reward.svg?ref=nct8f6hz)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Apex Drift GP — Circuit Racing

An original top-down circuit racer built from scratch for the make.fun **best racing game** bounty. Four cars, three laps, one chequered start/finish line on a hand-shaped circuit — a fast top straight, a tight left hairpin, sweeping S-curves and a bottom dip — that you can recognise from a single screenshot.

## How it plays

- **Drive** with ↑ ↓ ← → or WASD. **Space** is the handbrake: hold it in a fast corner to drift (smoke, skid marks, loose rear end), release to bite and slingshot out.
- **The track rewards judgment**: brake early for the hairpin or you run wide onto the grass (which caps your speed and drags hard); the S-curves reward a clean line at full throttle.
- **Three AI rivals** — VEX (blue, fastest), MIRA (orange) and ORCA (purple) — each follow the racing line at their own pace, slow for corners by reading the track's curvature, and can be bumped (and will bump you). Live **POS 1–4** updates as you pass or are passed.
- **Real lap timing**: a halfway checkpoint makes the finish line mean something — cross it to complete a lap, with LAST / BEST lap readouts, a lap-progress bar and a 3-lap race distance.
- **Race presentation**: 3-2-1 start lights with beeps, a big speed readout in km/h, off-track warning, synthesized engine note that follows your speed, lap chimes and a full results table at the finish with every car's time and your lap-by-lap times.
- Pause with **P**, mute with **M**, instant restart with **R**.

## Screenshots

| Shot | What it shows |
| --- | --- |
| `1-title.jpg` | Title screen over the full circuit — track, start/finish line and grid |
| `2-race.jpg` | Early race: HUD with LAP counter, POS, TIME/BEST/LAST and the km/h speed readout |
| `3-action.jpg` | Mid-race action later in the lap, rivals and lap progress on show |
| `4-finish.jpg` | Results table after the chequered flag with all four finish times |

## Tech

- Plain static files under `game/` — no build step, no network, no libraries. Opens in desktop Chrome from any static server.
- Canvas 2D art drawn in code (no image assets), synthesized WebAudio engine/SFX (no audio files), seeded RNG (`?seed=N`), deterministic screenshot scenes (`?shot=title|play|action|over`) staged by an autopilot driving the real rules.
- Source split by job: `config.js` (balance), `random.js` (seeded RNG), `input.js` (keyboard), `audio.js` (synth), `track.js` (Catmull-Rom circuit geometry + curvature), `race.js` (physics, drift, AI, laps, positions), `render.js` (track, cars, HUD, screens), `shots.js` (screenshot staging), `main.js` (boot + loop).

## Play it

```sh
node serve.ts        # then open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.

## License

MIT — see [LICENSE](LICENSE).
