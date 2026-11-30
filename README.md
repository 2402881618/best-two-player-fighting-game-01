# Ember Clash — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/2402881618/best-two-player-fighting-game-01/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/2402881618/best-two-player-fighting-game-01/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player fighting game built for the [make.fun](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) bounty **best-two-player-fighting-game-20261129-1200**. Two fighters, one keyboard, one dusk-lit sky-island arena. First to 2 rounds takes the match.

![Ember Clash — title screen](screenshots/1-start.jpg)

## Play

Serve `game/` with any static server (or `node serve.ts`, then open http://localhost:8080) and play in a desktop browser. No build step, no network requests, no files outside `game/`.

- **Player 1 — SOLA, the Ember Dancer** (fast hands, short reach): `A` / `D` move, `W` jump, `S` block, `F` punch, `G` kick, `H` special.
- **Player 2 — TIDE, the Wave Warden** (slow hands, long reach, heavier hits): `←` / `→` move, `↑` jump, `↓` block, `,` punch, `.` kick, `/` special.
- Hold **away from your rival** to block, too. Blocking takes 1 chip damage and builds meter.
- **Special** fires an ember / tide projectile and costs half a meter. Meter builds when you hit, get hit, or block.
- **Rounds**: 60-second timer, first to 2 round wins. Higher health takes a round when time runs out.
- `Space` / click to start or rematch, `P` pause, `R` restart, `M` mute, `C` on the title screen hands Player 2 to a CPU rival.

## Feel

Hitstop on every clean hit, hit sparks, floating damage numbers, screen shake, a slow-motion KO, lagging health bars, round pips, and synthesised sound effects (Web Audio only — no audio files).

## Structure

Plain static files under `game/`, split by job so each file does one thing:

| File | Job |
| --- | --- |
| `game/index.html` | Page, canvas, status line |
| `game/src/config.js` | Tuning numbers, colours, fighter definitions |
| `game/src/random.js` | Seedable random source (`?seed=N` replays a match) |
| `game/src/input.js` | Two-player keyboard + one-shot actions |
| `game/src/fighters.js` | Fighter state and every move's data |
| `game/src/world.js` | Physics, rounds, timer, blocking, hits, projectiles, hitstop, KO |
| `game/src/audio.js` | Synthesised sound effects (Web Audio, no files) |
| `game/src/render.js` | Stage, original vector fighters, HUD, panels |
| `game/src/shots.js` | Screenshot scenes (`?shot=start\|play\|end`) played by bot pilots |
| `game/src/main.js` | Boot, fixed-step loop, screens, CPU toggle |

`?shot=start|play|end&seed=N` stages a screenshot scene from the real rules and sets `window.__shotReady` when painted. `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output and writes `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.

## Screenshots

Real renders of the game's own code, taken in headless Chromium at 1280×720:

1. `screenshots/1-start.jpg` — title screen
2. `screenshots/2-play.jpg` — mid-fight
3. `screenshots/3-end.jpg` — K.O., round to SOLA

## License

MIT — see [LICENSE](LICENSE).
