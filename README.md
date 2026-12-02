# letterfall-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hiepbui91/letterfall-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/hiepbui91/letterfall-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Letterfall — a word game where letters rain into a 7-column board and you chain words against the clock: every word after the first must start with the last letter of the word before it. Good words clear their letters, the letters above fall down, and longer words plus longer chains pay more. Gold letters are worth double. Fill a column to the top and the game is over. One round lasts 90 seconds — how long can your chain grow?

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

No install, no network, no build step: plain static files under `game/`. Click letters on the board (or type A–Z), Enter to submit, Backspace to undo a letter, P to pause. The how-to-play panel is in the game itself, beside the board.

## Layout

- `game/` — the game: `index.html`, `style.css`, plus `src/` (`words`, `random`, `board`, `game`, `render`, `shots`, `main` — one job each)
- `screenshots/` — 4 real renders of the game in a browser (title, two mid-game, game over)
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the dossier library from the kit, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
