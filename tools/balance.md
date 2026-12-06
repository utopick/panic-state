# The balance simulator

`tools/balance.js` plays Panic State matches between two AI typists with no browser, using the real rules engine in `js/core/engine.js`, the packs in `js/core/packs/` and the roster in `js/core/roster.js`. It advances each match in steps of 50 ms until someone crashes or the round timer runs out, plays best of three like the game, and then tells you who won how often and why. It runs a couple of thousand matches per second on a laptop, so a full language matrix with a few hundred matches per pairing takes a few seconds.

It reads the engine as it is, so when the engine gains or loses a feature the tool follows. A pack that does not yet have functions for all four effects is skipped, and a language with no entry in the engine's `LANG` table simply plays without a perk.

## Running it

From the repository folder:

```
node tools/balance.js --matrix --runs 400
```

That plays every language against every other one, 400 matches per pairing, with both sides typing at the same speed and accuracy (3 keys per second and a 3.5% error rate, the Normal versus rival), so any difference you see comes from the languages and their packs. The options are:

- `--runs N`: matches per pairing (default 100).
- `--rounds N`: best of N rounds (default 3); `--rounds 1` plays single rounds.
- `--langs python,c,asm`: only these languages (default every playable pack).
- `--matrix`: language against language at equal skill. This is the default.
- `--skill cps,err[,rhythm]`: the equal typist, for example `--skill 4.5,.02` or `--skill 3,.035,bursts`.
- `--chars [mina,rafa,...]`: characters instead of languages, each with their own language (all of the roster if you list none). With `--langs` as well, every listed character plays every listed language.
- `--profiles`: give each character their own AI profile (the boss profile from `BOSS_AI` when they are a boss, otherwise the Normal rival with their rhythm). This implies `--chars`.
- `--pressure relaxed|standard|design`: the passive load rate (default standard).
- `--hardcore`: wrong keys add load.
- `--timer 99|60|off`: the round timer in seconds (default 99, like the game).
- `--seed S`: the seed (default 1). The same seed and options always give the same numbers.
- `--json` prints everything as JSON, and `--out file.json` also writes it to a file.
- `--override changes.json`: a JSON file merged into the engine's tables before the run, such as `{"rules": {"flood": 14}, "lang": {"c": {"flood": 15}, "asm": {"clear": 11}}}`.
- `--set key=value`, as often as you like: the same thing inline, for example `--set rules.flood=14 --set lang.c.flood=15`. Keys start with `rules.` or `lang.`.

Overrides only live for the run and never touch the files.

## Typing ease

Every language in the engine's `LANG` table has an `ease`, a number that multiplies how fast a computer typist gets through that language (1 when it is missing). It models the fact that a person types plain English much faster than code full of symbols, so Prompt has 1.6, Python, Java and Go have 1, JavaScript 0.95, C and Rust 0.9, and x86-64 assembly 0.7. It only changes the computer's speed (`aiStep` in `js/core/engine.js`), never a human's keys, and the simulator honours it because every side here is a computer. That means `--skill 3` really types Prompt at 4.8 keys a second and assembly at 2.1. To see a language with its ease switched off, set it back to 1, for example `--set lang.prompt.ease=1`, and to try another value use the same form, such as `--set lang.asm.ease=.8`.

HALCYON's assembly phase (past 70% load it switches to asm for the rest of the round) is only applied by the game, so the simulator plays HALCYON as a plain Rust typist.

## Reading the output

The first table is the win-rate matrix. Each cell is how often the row's language beat the column's language, in percent, over all the matches of that pairing. A drawn match (rare, it needs drawn rounds over and over) counts as a win for nobody, so a row and its mirror cell can add up to a little under 100.

The second table has one line per language, ranked by overall win rate, which is its wins over all its matches against everyone. The other columns are averages per round: how long the round lasted in seconds, how many functions the side finished, what share of them were typed without a mistake, how many offensive effects it sent (floods, jitters and jobs; garbage collection is not counted because it only helps yourself), how many of its timed effects were blocked, its peak load, its longest clean chain (on average and the longest seen), how many specials it fired, and how often the round ended on the timer. At equal skill a line outside 40 to 60% is flagged.

Under the tables a short line says who dominates, who trails and which single pairing is the most lopsided, and the last line says how many matches ran and how fast.

Keep in mind that the overall win rate depends on who else is in the field. A very weak language raises everyone else's numbers, so when one pack is far off it is worth also running without it (`--langs` with the rest).

## How many runs you need

Each match is a coin flip weighted by the balance, so the numbers wobble less as runs grow. To measure it, the pairing C against Python was run with twelve different seeds at each size, and this is how far the twelve answers spread:

| runs per pairing | mean C win % | spread between seeds (sd) | lowest to highest |
|---:|---:|---:|---|
| 25 | 62.7 | 9.2 | 48 to 80 |
| 100 | 62.3 | 5.4 | 56 to 73 |
| 400 | 63.9 | 2.1 | 60.5 to 66.8 |
| 1600 | 63.4 | 1.1 | 61 to 65.1 |

The spread is what plain coin-flip statistics predict, so a cell's uncertainty is about 50 divided by the square root of the runs. With 100 runs a cell can be off by ten points, which is too noisy to judge a small change. With 400 runs it is within about four points, which is enough to see a change of five or more, and with 1600 runs it is within about two. A full matrix of eight languages at 400 runs is 11,200 matches and takes about five seconds, so there is little reason to use fewer. The overall win rate of a language averages several pairings, so it settles faster than a single cell.

## Using it in a balance loop

An agent (or you) can tune the game without editing code until the numbers are right. Run a baseline first and keep it, for example `node tools/balance.js --matrix --runs 400 --json --out base.json`. Then change one value with `--set`, run the same command with the same seed and runs, and compare the matrix and the ranked table with the baseline. If the change brought the languages you meant to move closer to 50% without pushing another one out of the 40 to 60 band, keep it; if not, drop it and try another value. Change only one thing at a time, because two changes together make it impossible to tell which one helped. Once a run looks good, try it once more with a different `--seed` to make sure it was not luck, check it under `--hardcore` and at a higher skill (`--skill 5,.015`), since a perk can matter more for a fast, accurate typist than for a slow one, and only then move the value into `js/core/engine.js` and run `node --test tests/` so the engine tests still agree with the rules.

Language perks that the engine does not yet have (for example a new pack with no `LANG` entry) can be tried the same way with `--set lang.asm.clear=11`, because an override can add a new entry as well as change one.

## Tests

`node --test tests/balance.test.js` checks that a small run finishes, that the same seed gives the same result, and that an override changes the outcome and is undone afterwards.
