# The balance simulator

`tools/balance.js` plays Panic State matches between two AI typists with no browser, using the real rules engine in `js/core/engine.js`, the packs in `js/core/packs/` and the roster in `js/core/roster.js`. It advances each match in steps of 50 ms until someone crashes or the round timer runs out, plays best of three like the game, and then tells you who won how often and why. It runs a couple of thousand matches per second on a laptop, so a full language matrix with a few hundred matches per pairing takes a few seconds.

It reads the engine as it is, so when the engine gains or loses a feature the tool follows. A pack that does not yet have functions for all four effects is skipped, and a language with no entry in the engine's `LANG` table simply plays without a perk.

## Running it

From the repository folder:

```
node tools/balance.js --matrix --runs 400
```

That plays every language against every other one, 400 matches per pairing, with both sides typing at the same speed and accuracy (3.75 keys per second and a 1.5% error rate, the Normal versus rival), so any difference you see comes from the languages and their packs. The options are:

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
- `--rate N`: the passive load per second, to try a value the pressure settings do not have (the game's are in `PRESSURE` in `js/core/roster.js`).
- `--tiers 0,1/0,1,2/1,2,3`: the function tiers of rounds 1, 2 and 3 and later, as indexes into each effect's functions from short to long (default `VS_TIERS` in `js/core/roster.js`, which versus also uses). Shorter tiers mean more functions per round.
- `--seed S`: the seed (default 1). The same seed and options always give the same numbers.
- `--json` prints everything as JSON, and `--out file.json` also writes it to a file.
- `--override changes.json`: a JSON file merged into the game's tables before the run, such as `{"rules": {"flood": 14}, "lang": {"c": {"flood": 15}, "asm": {"clear": 11}}}`. Besides `rules` and `lang` it takes the computer typists: `versus` (the Normal versus rival, `cps` and `err`, which is also the equal typist of `--matrix` when you give no `--skill`), `boss` (each boss's `cps`, `err` and `rhythm`, used by `--profiles`), `rhythm` (each character's rhythm, `steady`, `bursts` or `uneven`) and `skill` (the Easy, Normal and Hard multipliers; the simulator plays on Normal). The format is the debug menu's, read by `js/core/tuning.js`.
- `--set key=value`, as often as you like: the same thing inline, for example `--set rules.flood=14 --set lang.c.flood=15 --set boss.vale.cps=2.6`. Keys start with `rules.`, `lang.`, `versus.`, `boss.`, `rhythm.` or `skill.`.

Overrides only live for the run and never touch the files.

## Typing ease

Every language in the engine's `LANG` table has an `ease`, a number that multiplies how fast a computer typist gets through that language (1 when it is missing). It models the fact that a person types plain English much faster than code full of symbols, so Prompt has 1.6, Python, Java and Go have 1, JavaScript 0.95, C and Rust 0.9, and x86-64 assembly 0.7. It only changes the computer's speed (`aiStep` in `js/core/engine.js`), never a human's keys, and the simulator honours it because every side here is a computer. That means `--skill 3` really types Prompt at 4.8 keys a second and assembly at 2.1. To see a language with its ease switched off, set it back to 1, for example `--set lang.prompt.ease=1`, and to try another value use the same form, such as `--set lang.asm.ease=.8`.

HALCYON's assembly phase (past 70% load it switches to asm for the rest of the round) is applied by the simulator too, to every HALCYON side, as the game does for a computer HALCYON. Keep in mind that the game gives a boss the long functions of tiers 1 to 5 in every round, while the simulator always uses the versus tiers, so a boss's numbers here are for a versus round.

## Reading the output

The first table is the win-rate matrix. Each cell is how often the row's language beat the column's language, in percent, over all the matches of that pairing. A drawn match (rare, it needs drawn rounds over and over) counts as a win for nobody, so a row and its mirror cell can add up to a little under 100.

The second table has one line per language, ranked by overall win rate, which is its wins over all its matches against everyone. The other columns are averages per round: how long the round lasted in seconds, how many functions the side finished, what share of them were typed without a mistake, how many offensive effects it sent (floods, jitters and jobs; garbage collection is not counted because it only helps yourself), how many of its timed effects were blocked, its peak load, its longest clean chain (on average, how often it reached 2 or more as chain2%, and the longest seen), how many specials it fired, and how often the round ended on the timer. At equal skill a line outside 40 to 60% is flagged.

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

## The debug menu and the round trip

The game has a hidden debug menu for tuning by hand. Press Ctrl+Shift+D or F9 on any screen, or open the page with `?debug=1` at the end of its address, and it appears over whatever is showing. It lists every value of `RULES` and `LANG` (new perks such as `ease` show up by themselves), plus the versus rival, the bosses, the character rhythms and the skill multipliers, and a change takes effect at once in the running game. During a match the menu pauses the round while it is open, unless you tick LIVE, and its Match tab can set either side's load, fill or empty the Overdrive bar, hit a side with any effect, change the time left, crash a side, switch the rival's AI off or change its speed, lock your own load, step the engine one tick at a time and run it at half, double or four times the speed. The Log tab lists the engine's events as they happen, next to keys per second, functions, clean share, chain and the load each side takes in and clears per second.

The Presets tab shows your changes as JSON, holding only the values that differ from the defaults, and that JSON is exactly what `--override` reads. The menu keeps it in the browser under `panic.debug` and applies it again when the page loads, but only while debug is on, so a player who never opened the menu never gets it. A small TUNED tag in the corner says when a tuning is active, and DEBUG OFF puts the defaults back and stops applying it (the saved tuning stays for the next time).

So a value that felt right by hand can be checked at scale: press DOWNLOAD, put `panic-tuning.json` in the repository folder and run `node tools/balance.js --matrix --runs 400 --override panic-tuning.json`, or copy the `--set` line the menu prints under it, which needs no file. It works the other way too. When the simulator finds a promising set of values, write them into a JSON file of the same shape, paste it into the Presets tab and press IMPORT, then play a few rounds to feel whether the numbers that look fair are also fun. Import refuses unknown keys and values outside a sane range (from 0 to ten times the default), so a typo cannot slip in. Once a tuning has survived both, move the values into `js/core/engine.js` or `js/core/roster.js`, press RESET TO DEFAULTS in the menu and run the tests.

## Tests

`node --test tests/balance.test.js` checks that a small run finishes, that the same seed gives the same result, and that an override changes the outcome and is undone afterwards. `node --test tests/tuning.test.js` checks the tuning format itself: that applying, diffing and resetting round-trip, that import validation refuses bad keys and values, and that the simulator honours the AI values. `tests/e2e_debug.py` drives the debug menu in Chrome, served the same way as `tests/e2e.py`.

## Tuning log 2026-12-06

Every step below is `node tools/balance.js --matrix --runs 400` on seed 1, with the kept changes of the earlier steps, and the numbers are the overall win rates from highest to lowest plus the averages of all eight languages per round. The final values were then confirmed on seeds 2 and 3, under `--hardcore` and at `--skill 5,.015`, and moved into the code. They are also kept as `tools/presets/tuning-2026-12-06.json`, in the debug menu's format, but that file cannot carry the shorter tiers, which are a plain table in `js/core/roster.js`.

### Where it started

```
             asm     c    go  java  javascript  prompt  python  rust
asm           --  20.3  17.0  18.0        16.5     3.8    15.8  21.0
c           79.8    --  36.0  40.5        48.5    15.8    39.8  62.0
go          83.0  64.0    --  60.3        70.5    28.5    58.3  73.0
java        82.0  59.5  39.8    --        61.8    19.5    49.3  58.5
javascript  83.5  51.5  29.5  38.3          --    23.0    38.8  63.5
prompt      96.3  84.3  71.5  80.5        77.0      --    76.3  84.5
python      84.3  60.3  41.8  50.8        61.3    23.8      --  69.3
rust        79.0  38.0  27.0  41.5        36.5    15.5    30.8    --
```

Prompt won 81.5% and asm 16%. A round lasted 73 s, but each side finished only 1.9 functions, 14% of them clean, so a chain of two happened in 3% of rounds, there were 0.9 specials per side and 11.5% of rounds ended on time. The rounds were decided by the passive load, because a function took 20 to 60 seconds at 3 keys a second and a 3.5% error rate almost never let one through clean.

### Steps

1. Shorter versus tiers, from `0,1,2 / 1,2,3,4 / 2,3,4,5` to `0,1 / 0,1,2 / 1,2,3`. Functions per round went from 1.9 to 3.4, but time-outs rose to 27% and the spread got wider for other reasons (python 68.5 to rust 27.1). Kept, because no other lever can double the functions at a human speed.
2. Normal versus rival 3.0 to 3.5 keys a second: 4.2 functions, 24% time-outs, spread 77 to 23.6. Kept for now (it ended at 3.75, see step 5).
3. Versus error rate .035 to .015 (.02 was also tried: 36% clean, chains of two in 31% of rounds): clean functions 18% to 45%, chains of two or more in 42% of rounds, time-outs 19%. Kept.
4. Ways to cut the time-outs, each from step 3: `rules.chain` 3 gave 17%, `rules.flood` 14 and 16 gave 17.5% and 16% while making the spread worse, a passive rate of 1.2 gave 4% but cut functions to 3.4, and `rules.superHit` 30 gave 8.9% with 3.7 functions. superHit 30 kept. A lower rate of 0.8 with stronger hits was also tried and gave 28% time-outs, so it was dropped. (`rules.clear` does nothing, because every language sets its own.)
5. Rival 3.75 keys a second (4 was also tried: 4.24 functions but 12.4% time-outs): 3.95 functions, 10.8% time-outs, spread python 72.4 to rust 32.4. Kept.
6. `rules.odKey` .6 to .5: Prompt types the most keys, so most of its Overdrive came from keys. It went from 72.1% to 48.6% and the spread from 72.4-32.4 to 74.5-36.6 (python on top). .4 overshot (prompt 28.7%). Kept. Adding odClean 10 on top changed almost nothing, so it was dropped.
7. Python `clear` 12 to 10 (cleanBonus 2 gave 70.6%): python 74.5 to 62.9. Kept.
8. Go `clear` 11 to 10 (every3 5 changed nothing, because three clean in a row is rare): go 67 to 59.3. Kept.
9. Buffs for the weak languages, each first tried alone and then added one by one: Rust `clear` 10 to 11 (rust 39.3 to 47.7; shield 6 alone gave 42.6), Java `flood` 9 to 11 (java 40.4 to 44.5), asm `odClean` 6 to 10 (39.4 to 43.8), JavaScript `jitterHit` 4 to 5 (44 to 46.7). All kept. After them the spread was python 61.4 to java 43.1.
10. Python `cleanBonus` 4 to 3 (58.7; `clear` 9 alone gave 54.4), then Java `clear` 16 to 17 (43.5 to 50), then asm `clear` 18 to 19 (43.2 to 48.4; 20 gave 53.5). All kept, spread python 57.3 to rust 44.6. C `flood` 15 was tried and dropped (it only lowered C).
11. Rust `shield` 4 to 5 (44.6 to 46.4) and JavaScript `jitterHit` 5 to 6 (45 to 47.4). Kept, spread python 56.6 to rust 46.1.
12. Python `clear` 9 with `cleanBonus` back at 4, as one pair, so its perk text stays the same: python 52.3, spread go 55 to prompt 46.6. Kept.
13. Round shape again: versus err .012 gave more chains (51% of rounds) but pushed prompt to 43.3, so it was dropped, and rival 4 keys a second made the worst pairing 64.5, so it was dropped too. `rules.chain` 2 to 3 cut time-outs from 13.5% to 12.2% with no harm to the balance. Kept.
14. Seed 2 put go at 57 and `--hardcore` put prompt at 30.8%, because its long functions collect more wrong keys. Prompt `clear` 9 to 10 centred it in normal play (52.1%) but left hardcore at 36.5%, and floods of 10 or 11 fixed neither without overshooting normal play. Giving Prompt a hardcore wrong-key cost of 1 (`wrong: 1`; everyone else pays 2 or more) brought hardcore prompt to 51.1% and changes nothing outside hardcore. Kept.

### Final

```
             asm     c    go  java  javascript  prompt  python  rust
asm           --  45.0  46.5  51.0        50.3    44.8    43.5  48.5
c           55.0    --  49.0  51.0        54.8    55.0    47.5  54.0
go          53.5  51.0    --  59.5        56.3    50.5    52.8  58.0
java        49.0  49.0  40.5    --        55.3    39.8    51.3  54.5
javascript  49.8  45.3  43.8  44.8          --    52.8    43.8  48.0
prompt      55.3  45.0  49.5  60.3        47.3      --    52.5  54.8
python      56.5  52.5  47.3  48.8        56.3    47.5      --  55.3
rust        51.5  46.0  42.0  45.5        52.0    45.3    44.8    --
```

| language | win % | round s | functions | clean % | chain | chain 2+ % | specials | time-out % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| go | 54.5 | 74.6 | 4.6 | 48.2 | 1.9 | 49.8 | 1.28 | 10.0 |
| c | 52.3 | 73.6 | 4.3 | 51.3 | 2.0 | 51.0 | 1.12 | 11.2 |
| prompt | 52.1 | 70.1 | 3.0 | 22.5 | 1.2 | 9.4 | 1.73 | 5.3 |
| python | 52.0 | 73.7 | 4.4 | 49.2 | 2.0 | 48.4 | 1.29 | 10.2 |
| java | 48.5 | 81.0 | 3.8 | 39.5 | 1.6 | 31.9 | 1.33 | 20.0 |
| asm | 47.1 | 77.6 | 3.5 | 54.5 | 1.9 | 48.7 | 1.05 | 20.7 |
| javascript | 46.9 | 72.0 | 4.2 | 48.9 | 1.9 | 47.7 | 1.12 | 7.0 |
| rust | 46.7 | 77.7 | 4.4 | 48.6 | 1.9 | 49.4 | 1.16 | 14.7 |

Over all eight a round now lasts 75 s, a side finishes 4.0 functions (4.3 to 4.6 for the code languages; Prompt's are long and asm's slow), 45% of them clean, the longest chain averages 1.8 and reaches two or more in 42% of rounds (up to 7), a side fires 1.26 specials a round and 12% of rounds end on time. Seeds 2 and 3 gave 44.1 to 55.9 and 45.5 to 54.1, with the worst pairing at 64 and 57.8. Hardcore gives 40.6 (asm) to 56.9 (go), and `--skill 5,.015` gives 43.1 to 57.5.

The values that changed: `RULES` chain 2 to 3, odKey .6 to .5 and superHit 25 to 30; Python clear 12 to 9; JavaScript jitterHit 4 to 6; Java clear 16 to 17 and flood 9 to 11; Go clear 11 to 10; Rust clear 10 to 11 and shield 4 to 5; asm clear 18 to 19 and odClean 6 to 10; Prompt clear 9 to 10 and a new hardcore wrong of 1; `VS_AI` 3.0 to 3.75 keys a second and .035 to .015 errors; `VS_TIERS` as in step 1. `PRESSURE` did not change.

What is still short of the goals: a code language finishes 4.3 to 4.6 functions, at the low end of 4 to 6, and Prompt only 3 because its functions are long. Chains of two or more happen in about half the rounds of the code languages but rarely for Prompt, and Java and asm rounds still end on time about 20% of the time. The Normal versus rival is now clearly faster and more accurate than before (Easy 2.8 and Hard 4.7 keys a second), so a person on Normal faces a stronger opponent, and it should be tried by hand.

### The campaign

With `--chars vale,iris,morgan,noor,rafa,mina,halcyon --profiles --runs 400` the bosses rank in chapter order, HALCYON 95.1%, Mina 76.7, Rafa 62.4, Noor 49.2, Morgan 44.7, Iris 18 and Vale 4 (before the tuning: HALCYON 86.5, Mina 79.8, Noor 60.7, Rafa 53.8, Morgan 42.9, Iris 20.5, Vale 5.8). The assembly phase, now in the simulator, costs HALCYON about half a point (95.6 without it), since past 70% load the slower assembly typing outweighs its bigger clears. The bosses' own speeds were not changed.
