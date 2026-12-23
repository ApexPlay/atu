# Against The Undead

A bird's-eye zombie tower defense game. Plain JavaScript and canvas, with no build step.
It is made to be served from GitHub Pages at `apexplay.github.io/atu`; all paths are relative.

    npm start    # serves the game at http://localhost:8080
    npm test     # checks the map and plays level 1 with a few strategies

## Where things are

| File | What it holds |
| --- | --- |
| `levels/level1.js` | Path, tower spots, terrain amounts, seed and the 21 waves |
| `src/config.js` | Tower and zombie numbers, starting gold and lives, the four difficulties |
| `src/mapgen.js` | Turns a level into a map and grows its terrain from the seed |
| `src/game.js` | The rules: waves, movement, shooting, gold. No drawing |
| `src/render.js` | All the drawing |
| `src/save.js` | The crystals a player keeps, stored in their browser |
| `src/sound.js` | Synthesised sound effects |
| `src/main.js` | Buttons, keys and the game loop |

## Changing the level

- Change `seed` for different terrain around the same path and spots.
- `path` legs must be straight. `spots` must be on free land; the game reports an error if one is not.
- For a new level, copy `levels/level1.js` and import it in `src/main.js`.

## Crystals

Every wave beaten pays `crystals` for the chosen difficulty, and winning adds `winCrystals`. Both are
in `DIFFICULTIES`. They are saved as each wave ends, win or lose.

## Gold mines

A level's `gold` number says how many gold patches to scatter; the seed decides where. A gold mine
only fits on a patch. It pays twice per wave: when half the wave's zombies are out, and when the
wave is cleared.

## Drone pads

A tower with `site: 'roof'` in `src/config.js` only fits on the farmhouse roof, which has two spaces
(`ROOF` in `src/mapgen.js`). Each pad launches one drone that follows a zombie and shoots it.

## Difficulty

The player picks Easy, Medium, Hard or Nightmare when the game opens. `DIFFICULTIES` in
`src/config.js` sets how many waves are played (6, 11, 16 or 21), the price of placing
towers, zombie health, zombie speed and the share of extra zombies. A boss comes at waves 6, 11, 16
and 21, so every game ends on one. Medium plays the level file's numbers exactly as written. Extra zombies are rounded down per wave.

## Keys

`1` to `4` choose a difficulty when asked. In the game:

`1` to `5` choose a tower, `Q` `E` move between spots, `U` upgrade, `X` sell, `N` send the wave, `P` pause, `Esc` deselect.
