# When the Mountain Calls — an ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Saripudin7/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Saripudin7/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An entry for the [make.fun bounty "When the Mountain Calls: The ASCII Roguelike"](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

## The game

You are **@**, one adventurer crossing a seeded mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed sets a single quest — recover the Sun Relic, break the mountain curse, or drive out the Summit Beast — and a true clue, carved on a stone in Region 2, tells you what the pass demands.

- **Climb with keyboard turns** — arrows / WASD / hjkl to walk, or click a neighbouring tile. Every keypress is one turn; every beast in the region moves after you.
- **Gear gates danger** — crampons for the ice of Region 5, a torch for the dark of Region 6, a rope for the chasm of Region 7, a warm cloak for the blizzard of Region 8, an Iron Axe for a real fight. Each cache lies in the region before the one that needs it.
- **Ordinary encounters are the game** — bumping a beast opens a choice: strike (strongest where the beast is cornered in a narrow pass, and a hard hit staggers it so it cannot answer), throw a torch (fire damage, and small beasts may flee), offer a ration (goats, wolves and crows take the food and leave), dodge and brace (next blow halved, stamina back), or step back and lure it into the narrows.
- **The pass changes behind you** — settle the quest and the mountain shifts: avalanches bury the old trail, rockfalls open shortcuts, hungry beasts move in, the rope bridge collapses. The walk home is a different mountain.
- **Death ends the run** — HP, stamina, torches and rations are all you have. Eat a ration (E) to heal, rest at a shrine, and mind the cold. The run reports its outcome: rank, score, turns, beasts defeated, regions visited.

Everything is original: the fiction, the names, the art (plain ASCII drawn in code) — no external assets, no network requests, no itch.io packs.

## Play it

Serve `game/` with any static server and open `index.html` in a desktop browser, or open it directly from disk. No build step, no network request: every file the game loads lives under `game/`. Add `?seed=YOUR-SEED` for a specific mountain, or `?shot=1..4` to see the staged states used for the entry's screenshots.

## Layout

- `game/index.html` + `game/style.css` — page, canvas and HUD panels
- `game/src/main.js` — boot: reads `?seed=` / `?shot=`, wires input, renders
- `game/src/rng.js` — seeded PRNG (mulberry32) so every seed builds the same mountain
- `game/src/world.js` — the nine regions, the quest, the clue, gear caches, beasts, and the changed pass on the way back
- `game/src/game.js` — the turn engine: movement, encounters, gear gates, hazards, win/lose
- `game/src/render.js` — canvas map drawing and HUD panels (seed, region, quest, clue, gear, log)
- `game/src/input.js` — keyboard and mouse turns
- `game/src/presets.js` — staged states for the screenshots (`?shot=1..4`)
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` — 4 real browser renders of the game

## License

MIT — see [LICENSE](LICENSE).
