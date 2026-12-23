# Against The Undead

A bird's-eye zombie tower defense game. Plain JavaScript and canvas, with no build step.
It is made to be served from GitHub Pages at `apexplay.github.io/atu`; all paths are relative.

    npm start    # serves the game at http://localhost:8080
    npm test     # checks the map and plays level 1 with a few strategies

## Where things are

| File | What it holds |
| --- | --- |
| `levels/level1.js` | Path, tower spots, terrain amounts, seed and the 21 waves |
| `levels/quest1.js` | The same for a side quest, with its own four waves and prize |
| `src/config.js` | Tower and zombie numbers, starting gold and lives, the four difficulties |
| `src/mapgen.js` | Turns a level into a map and grows its terrain from the seed |
| `src/game.js` | The rules: waves, movement, shooting, gold. No drawing |
| `src/render.js` | All the drawing |
| `src/campaign.js` | The level map's nodes, stars and unlocking |
| `src/world.js` | Draws the level map and moves the player on it |
| `src/home.js` | The home screen: map, difficulty choice, skill tree and boost shop |
| `src/progress.js` | The upgrades and boosts, with prices and effects |
| `src/icons.js` | Pictures for upgrades and boosts |
| `src/save.js` | Crystals, upgrades and boosts a player owns, stored in their browser |
| `src/sound.js` | Synthesised sound effects |
| `src/main.js` | Buttons, keys and the game loop |

## Changing the level

- Change `seed` for different terrain around the same path and spots.
- `path` legs must be straight. `spots` must be on free land; the game reports an error if one is not.
- For a new level, copy `levels/level2.js` and add a node for it in `src/campaign.js`.

## Crystals

Every wave beaten pays `crystals` for the chosen difficulty, and winning adds `winCrystals`. Both are
in `DIFFICULTIES`. They are saved as each wave ends, win or lose.

## The level map

`src/campaign.js` lists the nodes: ten on the main trail, and four
challenges and three side quests that branch off it.
Winning a node, on any difficulty, opens the ones after it. A win earns up to three stars: three for
keeping 90% of your lives, two for half, one for winning at all. A challenge replays a map under
`rules` (tower types allowed, lives, zombie speed, no boosts). A side quest is a four-wave game on a
small map of its own (`levels/quest1.js` and on) with towers lent from the shop. Its `prize` in
crystals is paid for the first win only.

## Towers to buy

A tower in `src/config.js` with a `price` is bought once on the Towers tab, for crystals. Only equipped towers go into a game: four slots are open and a fifth is bought with crystals (`TOWER_SLOTS`). The five dearest (Gatling gun to Howitzer) are meant for late in the game.

## Upgrades and boosts

Crystals buy both, on the home screen. `src/progress.js` lists them with their prices and effects.
Upgrades are permanent and form the skill tree in `src/home.js`. Boosts are used up, once per kind
per wave.

## Locked slots

The spots in a level's `locked` list, and one roof space, start every game locked. `SLOT_COST` in
`src/config.js` is the price in gold. A bought slot stays open until that game ends.

## Gold mines

A level's `gold` number says how many gold patches to scatter; the seed decides where. A gold mine
only fits on a patch. It pays twice per wave: when half the wave's zombies are out, and when the
wave is cleared.

## Drone pads

A tower with `site: 'roof'` in `src/config.js` only fits on the farmhouse roof, which has two spaces
(`ROOF` in `src/mapgen.js`). Each pad launches one drone that follows a zombie and shoots it.

## Difficulty

The player picks Easy, Medium, Hard, Hardcore or Nightmare when the game opens. `DIFFICULTIES` in
`src/config.js` sets how many waves are played (6, 11, 16, 19 or 21), how many lives you get, the price of placing
towers, zombie health, zombie speed, and the share of extra and of modified zombies. A boss comes at waves 6, 11, 16
and 21, so every game ends on one. Medium plays the level file's numbers exactly as written. Extra zombies are rounded down per wave.

## Modified zombies

From wave 3 on, some zombies carry a modifier. `MODIFIERS` in `src/config.js` lists them. In `DIFFICULTIES`,
`modified` is the percentage of a wave that gets one, `power` multiplies what modifiers do, and `double` is the
chance of carrying two. A modifier's `from` is the easiest difficulty it appears on. Bosses never carry one.
A modified zombie pays 50% more gold per modifier. Which zombies are modified is rolled anew each game.

## Keys

`1` to `5` choose a difficulty when asked. In the game:

the number keys choose a tower, `Q` `E` move between spots, `U` upgrade or buy the slot, `X` sell, `N` send the wave, `P` pause, `Esc` deselect.
