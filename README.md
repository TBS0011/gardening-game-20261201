# Sunpatch Garden

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/TBS0011/gardening-game-20261201/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/TBS0011/gardening-game-20261201/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

An original 2D canvas gardening game for the [make.fun competition best-gardening-game-20261201-2200](https://make.fun/bounty/best-gardening-game-20261201-2200).

Plant, water, weed and harvest across 28 days and four seasons. Season favourites
sell for double — what you plant and when you plant it matters. See
[BUILD-NOTES.md](BUILD-NOTES.md) for the rules, controls, and verification results.

## Play

```sh
node serve.ts --port 8901   # open http://localhost:8901/
```

Keyboard: arrows/WASD move, `1–4` pick a seed, `5` water, `6` harvest, `Space` use
tool, `B` buy seed, `N` end day, `P` pause. Mouse works too.

## Build the submission dossier

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json + copies game/ and screenshots/
```

## License

MIT — see [LICENSE](LICENSE).
