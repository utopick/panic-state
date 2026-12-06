# The balance simulator

`tools/balance.js` plays Panic State matches between two AI typists (or a modelled human against the game's rival) with no browser, using the real rules engine in `js/core/engine.js`, the packs in `js/core/packs/` and the roster in `js/core/roster.js`. It advances each match in steps of 50 ms until someone crashes or the round timer runs out, plays best of three like the game, and then tells you who won how often and why. It runs a couple of thousand matches per second on a laptop, so a full language matrix with a few hundred matches per pairing takes a few seconds.

It reads the engine as it is, so when the engine gains or loses a feature the tool follows. A pack that does not yet have functions for all four effects is skipped, and a language with no entry in the engine's `LANG` table simply plays without a perk.

## Running it

From the repository folder:

```
node tools/balance.js --matrix --runs 400
```

That plays every language against every other one, 400 matches per pairing, with both sides typing at the same speed and accuracy (2.6 keys per second and a 5% error rate, the Normal versus rival, which is also the average human below), so any difference you see comes from the languages and their packs. The options are:

- `--runs N`: matches per pairing (default 100).
- `--rounds N`: best of N rounds (default 3); `--rounds 1` plays single rounds.
- `--langs python,c,asm`: only these languages (default every playable pack).
- `--matrix`: language against language at equal skill. This is the default.
- `--skill cps,err[,rhythm]`: the equal typist, for example `--skill 4.5,.02` or `--skill 3,.035,bursts`.
- `--chars [mina,rafa,...]`: characters instead of languages, each with their own language (all of the roster if you list none). With `--langs` as well, every listed character plays every listed language.
- `--profiles`: give each character their own AI profile (the boss profile from `BOSS_AI` when they are a boss, otherwise the Normal rival with their rhythm). This implies `--chars`.
- `--pressure relaxed|standard|design`: the passive load rate (default standard).
- `--hardcore`: wrong keys add load.
- `--timer 300|120|off`: the round timer in seconds (default `RULES.roundMs`, 300, like the game).
- `--human cps,err[,rhythm]`: play a modelled human instead of the matrix (see "Playing a human" below), for example `--human 2.6,.05`. The error rate defaults to 5% and the rhythm to steady.
- `--rival easy|normal|hard`: the skill of the versus rival the human faces (default normal), built as `js/ui/match.js` builds it from `VS_AI` and the `SKILL` multiplier.
- `--campaign`: with `--human`, play every chapter's assignments 1 to 9 and its boss instead (`--runs` is the tries per level and the boss matches per chapter).
- `--rate N`: the passive load per idle second at level 1, to try a value the pressure settings do not have (the game's are in `PRESSURE` in `js/core/roster.js`).
- `--tiers 0,1/0,1,2/1,2,3`: the function tiers of rounds 1, 2 and 3 and later, as indexes into each effect's functions from short to long (default `VS_TIERS` in `js/core/roster.js`, which versus also uses). Shorter tiers mean more functions per round.
- `--seed S`: the seed (default 1). The same seed and options always give the same numbers.
- `--json` prints everything as JSON, and `--out file.json` also writes it to a file.
- `--override changes.json`: a JSON file merged into the game's tables before the run, such as `{"rules": {"flood": 14}, "lang": {"c": {"flood": 15}, "asm": {"clear": 11}}}`. Besides `rules` and `lang` it takes the computer typists: `versus` (the Normal versus rival, `cps` and `err`, which is also the equal typist of `--matrix` when you give no `--skill`), `boss` (each boss's `cps`, `err` and `rhythm`, used by `--profiles`), `rhythm` (each character's rhythm, `steady`, `bursts` or `uneven`) and `skill` (the Easy, Normal and Hard multipliers; the simulator plays on Normal). The format is the debug menu's, read by `js/core/tuning.js`.
- `--set key=value`, as often as you like: the same thing inline, for example `--set rules.flood=14 --set lang.c.flood=15 --set boss.vale.cps=2.6`. Keys start with `rules.`, `lang.`, `versus.`, `boss.`, `rhythm.` or `skill.`.

Overrides only live for the run and never touch the files.

## Typing ease

Every language in the engine's `LANG` table has an `ease`, a number that multiplies how fast a computer typist gets through that language (1 when it is missing). It models the fact that a person types plain English much faster than code full of symbols, so Prompt has 2.2, Python, Java and Go have 1, JavaScript 0.95, C and Rust 0.9, and x86-64 assembly 0.7. It changes the computer's typing speed and the per-character part of its reading pause (`aiStep` in `js/core/engine.js`), never a human's keys, and the simulator honours it because every side here is a computer. That means `--skill 3` really types Prompt at 6.6 keys a second and assembly at 2.1. The Overdrive a correct key earns is also divided by the ease (`key()`), so a language that is quick to type does not fill its bar sooner per second. To see a language with its ease switched off, set it back to 1, for example `--set lang.prompt.ease=1`, and to try another value use the same form, such as `--set lang.asm.ease=.8`.

HALCYON's assembly phase (past 70% load it switches to asm for the rest of the round) is applied by the simulator too, to every HALCYON side, as the game does for a computer HALCYON. A boss duel uses the versus tiers in the game too (`VS_TIERS`), so a boss's numbers here match the game.

## Playing a human

`--human cps,err[,rhythm]` swaps the matrix for a person against the game's own rival. Side 0 is the human and side 1 is the versus rival at `--rival easy|normal|hard`, with exactly the speed and error rate `js/ui/match.js` gives it. The human goes through the same typist code as the computer (`aiStep` in `js/core/engine.js`), which since the human pass behaves like a person: before each new function it pauses to read it (`RULES.readMs`, 1.2 s, plus `readPerChar`, 40 ms for every character, divided by the language's ease), and after each wrong key it waits another `errPauseMs`, 0.4 s, before going on. Each human language plays `--runs` matches, its rivals taking every language in turn, and the output gives the human's match and round win rates, the same split by the human's language, and per round the functions each side finished, its clean share, specials, peak load, idle seconds, the round and match length, the level reached and the time-outs. A last line says how many plain floods or specials crash a fresh machine.

These four people were used as references, and the tuning aims at the pairing on each line:

| reference | keys per second | errors | plays against |
|---|---:|---:|---|
| beginner | 1.8 | 7% | the Easy rival |
| average | 2.6 | 5% | the Normal rival |
| good | 3.5 | 3% | the Hard rival |
| expert | 5 | 1.5% | the Hard rival (should win clearly) |

So `node tools/balance.js --human 2.6,.05 --runs 400` is the average player on Normal, and `--human 1.8,.07 --rival easy` the beginner on Easy. With `--campaign` the same human plays every chapter instead: each of the assignments 1 to 9, built with the level's quota, tiers, passive rate and deadline as the game builds them, and then the boss duel with the boss's speed for that chapter. The table gives, for every level, how often the quota was met and what share of the clock was left on average when it was, and then the boss and how often the human beat it over a best of three.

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

`node --test tests/balance.test.js` checks that a small run finishes, that the same seed gives the same result, and that an override changes the outcome and is undone afterwards. `node --test tests/tuning.test.js` checks the tuning format itself: that applying, diffing and resetting round-trip, that import validation refuses bad keys and values, and that the simulator honours the AI values. `tests/e2e_debug.py` drives the debug menu in Chrome, served the same way as `tests/e2e.py`. The last test in `tests/balance.test.js` checks `--human`, `--rival` and `--campaign`: that the rival is the game's, that a faster human wins more often, and that the campaign plays every chapter.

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

## Tuning log: human players

After the first pass the owner played the game and said that matches have to be decided by more functions, that it was very hard even to finish two, and that the load bars should take more hits. Their own match log showed one Python function taking 26.5 seconds with 11 wrong keys, and rounds that crashed after zero or one function. The first pass had balanced computer against computer, and it had made the Normal rival type 3.75 keys a second with 1.5% errors, far faster than a person. This pass tunes the game for people instead, and it also builds in the pressure rule the owner asked for: the load only rises while you are not typing, and a level that goes up during the round makes it rise faster, the way Tetris speeds up.

### Method

The simulator gained `--human` (see "Playing a human"), and every number below is `--human cps,err --rival skill --runs 400` on seed 1, with 400 matches for each of the eight human languages, unless it says otherwise. The final values were checked again on seeds 2 and 3, the language matrix was run at 400 matches per pairing on three seeds and under `--hardcore`, and the campaign was played with `--campaign --runs 200`. The "before" numbers come from the code as it was, with only the human's reading and typo pauses added, so they show what a person met in the game the owner played.

### The new pressure rule

The engine now keeps the passive load still while a side keeps pressing correct keys. Once a side has gone `RULES.idleMs` (1.2 s) without a correct key, the load starts to climb, and wrong keys do not count as typing. In a duel `match.level` starts at 1 and goes up by one every `levelMs` (20 s), and the idle rate is the pressure's rate times `1 + (level - 1) × levelUp`, with `levelUp` 1, so at level 10 the load climbs ten times as fast as at the start. The match screen shows the level as LV next to the clock, and an engine event announces each new level. Assignments stay at level 1, because they have their own deadline. The computer typists pause to read each function and after each typo, as described above, so they pay for idling as a person does.

The grace of 1.2 s was chosen so that a person who is typing, even slowly, never pays for it, while a typo followed by a pause, or a long stop to read, does. It is also equal to the fixed part of the reading pause, so the load a side takes while reading grows with the length of the function and with nothing else, which keeps the reading cost the same share of the typing time for every language. A grace of 0.8 s and of 1.0 s and a fixed reading pause of 1.5 s were tried first, and each made the language balance swing much more with the player's speed (Prompt went from 85% for beginners to 2% for good players), because a fixed cost per function punishes languages with short functions.

### Before and after

| pairing | before: wins (matches / rounds) | after: wins (matches / rounds) | functions per round, human / rival | round length | match length | hits to crash a fresh machine |
|---|---|---|---|---|---|---|
| beginner vs Easy | 0% / 0.3% | 48.7% / 48.9% | before 1.2 / 2.8, after 5.0 / 5.0 | 65 s, after 187 s | 131 s, after 449 s | 6.7 floods or 2.7 specials, after 7.5 floods or 3.6 specials |
| average vs Normal | 0.1% / 0.1% | 49.5% / 49.5% | before 1.4 / 3.2, after 7.5 / 7.5 | 55 s, after 195 s | 111 s, after 489 s | as above |
| good vs Hard | 0% / 0.1% | 51.8% / 51.5% | before 1.9 / 4.0, after 9.2 / 9.4 | 53 s, after 180 s | 106 s, after 437 s | as above |
| expert vs Hard | 2.2% / 6.8% | 97.6% / 94.1% | before 3.6 / 4.9, after 10.3 / 7.5 | 67 s, after 144 s | 141 s, after 301 s | as above |

Seeds 2 and 3 gave 48.5 and 50.1 for the beginner, 51.2 and 50.2 for the average player, 51.0 and 51.9 for the good player and 97.2 and 98.0 for the expert. A round now reaches level 8 to 10 before someone crashes (about 8 when the expert plays), and with the five-minute clock no round ended on time. With the two-minute clock every round ends on time (the average player then finishes 4.4 functions a round, and a match lasts about five minutes), so that setting is a short game decided by who has the lower load. A C flood (14) now needs 6.4 hits from a fresh machine and an assembly flood (18) 5.

By the human's language, the average player against Normal wins 45.5 (Rust) to 56 (Go) percent with every language: asm 51, C 46.5, Go 56, Java 48.3, JavaScript 48.8, Prompt 48, Python 52 and Rust 45.5.

### Steps

1. The pressure rule and the human-like computer typists, with a level every 25 s adding half the rate and the old values otherwise: the average player won 6.3% against the old Normal rival, finished 2.9 functions and 93% of rounds ended on the 99 s clock.
2. The rival on Normal 2.6 keys a second with 5% errors (the average person), Easy 0.7 and Hard 1.35 times that, and no clock: the beginner and the average player came to about 50%, the good player to 60% and the expert to 99.7%, and a round lasted 198 s, but a human playing Prompt won 92%.
3. Overdrive per correct key divided by the language's ease: Prompt typed the most keys per second and filled its bar from them. Prompt as the human's language came to 45%.
4. Shorter versus tiers, `0,1 / 0,1 / 0,1,2` instead of `0,1 / 0,1,2 / 1,2,3`: 6.3 to 7.6 functions per round.
5. A machine starts at 10% instead of 20%, and a special hits for 25 instead of 30: from a fresh machine 7.5 floods or 3.6 specials crash it instead of 6.7 or 2.7. Rounds grew to 233 s.
6. The ramp: `levelUp` .75 gave 193 s rounds and 1 gave 171 s with the 25 s level. Then the grace and reading pause were settled at 1.2 s (see above), which made rounds longer again, and a level every 20 s with `levelUp` 1 brought them to 193 s.
7. The languages at equal skill (2.6 keys a second, 5% errors), one value at a time, each kept only when it moved the language it was meant for towards 50% without pushing another out of the band. At this error rate only one function in ten is clean, so the perks that need clean functions rarely fire, and the clear values do most of the work. Prompt's `ease` 1.6 to 2.2, so a prompt, which is about 2.2 times as long as a short code function, takes about as long to type (Prompt went from 2% to 44%). Java clear 17 to 15 and later 16. Rust clear 11 to 13 and later 12. Python clear 9 to 10. C clear 12 to 11 and its flood 16 to 14. Prompt clear 10 to 9 and its flood 9 to 11 (as a pair, it stays the language that clears least). Go clear 10 to 11 (10 gave 42%, 11 gives 56%, so Go stays at the top of the band). JavaScript `jitterHit` 6 to 5, because a bigger jitter hit made JavaScript beat Prompt 65 to 35. Java's flood was tried at 13 and 15 and dropped, so that Java keeps its weak flood.
8. Hardcore: at a 5% error rate the wrong-key costs decided too much (C 33%, Prompt 32%). C's wrong key 3 to 2.5 and Prompt's 1 to 0.75 put every language between 42.8% and 57.7%.
9. The Hard rival 1.35 to 1.4 times the Normal one: the good player went from 59.5% to 51.8%.
10. Bosses. A boss duel used tiers 1 to 5 in every round, so an average player finished about two functions a round against a boss. Boss duels now use the versus tiers. Iris's bursts rhythm paused her reading too, so she idled twice as long as anyone and lost 100% of the time; her reading now goes on during her pauses. Then every boss's speed and error rate was set so that the average player beats the first four chapters and needs to be good from the fifth.
11. Assignments. The deadline is `quota × average function length / cps + 12 s`, but the player also types the cleanup functions, which do not count, and pauses to read, so the old speeds (1.6 to 2.6 keys a second) asked more than an average person types: they failed most levels from 2 or 3 on. The speeds are now 0.85 to 1.05 and the long tiers were shortened, and the passive rates were raised, since they now only count while you idle.

### The language matrix

```
             asm     c    go  java  javascript  prompt  python  rust
asm           --  51.0  47.8  46.8        56.8    53.5    46.5  51.8
c           49.0    --  41.3  52.3        57.8    51.3    47.8  46.0
go          52.3  58.8    --  57.0        57.8    54.5    58.3  56.0
java        53.3  47.8  43.0    --        50.0    37.5    45.3  52.0
javascript  43.3  42.3  42.3  50.0          --    58.5    46.8  47.5
prompt      46.5  48.8  45.5  62.5        41.5      --    46.0  56.8
python      53.5  52.3  41.8  54.8        53.3    54.0      --  52.5
rust        48.3  54.0  44.0  48.0        52.5    43.3    47.5    --
```

Overall that is Go 56.4, Python 51.7, asm 50.6, Prompt 49.6, C 49.3, Rust 48.2, JavaScript 47.2 and Java 47.0, the worst pairing Prompt over Java at 62.5, a round of 195 s and 7.5 functions a side. Seeds 2 and 3 gave 46.3 to 56.0 and 45.3 to 56.4 (worst pairings 59 and 60.8), and `--hardcore` gives 44.0 (C) to 57.6 (Rust) on seed 1 and 42.9 to 57.7 on seed 3. Before this pass the matrix at the old rival speed ran from 46.7 to 54.5.

### The campaign

Assignments, for the average player (2.6, 5%): every level of every chapter is passed in at least 97.5% of tries, with on average 17% to 60% of the clock left (the tightest are Research Lab and Rogue AI, levels 7 to 9), and the peak load stays under 21%, so the idle rate never crashes anyone on its own. Before, the same player failed most levels from 2 or 3 on (Academy: 0% at level 2, 78% at 4, 1% at 5, 0% from 6). A good player (3.5, 3%) passes everything with 37% to 70% of the clock left, and a beginner (1.8, 7%) passes the early levels and fails many of the later ones.

Bosses, average / good player: Dr. Vale 91.5 / 100, Iris 77.5 / 100, Morgan 60.5 / 97.5, Noor 54 / 97, Rafa 35.5 / 89.5, Mina 15 / 91.5, HALCYON 2.5 / 44.5. Before, the average player beat Vale 20.5% of the time and nobody else, and the good player won 89.5, 44, 13, 2, 1, 0 and 1. A round against a boss now lasts 160 to 220 s with 6 to 8 functions for the average player.

### Every value changed

- `RULES`: start 20 to 10, superHit 30 to 25, roundMs 99000 to 300000, and new: idleMs 1200, levelMs 20000, levelUp 1, readMs 1200, readPerChar 40, errPauseMs 400.
- Engine behaviour: the passive load only while idle and times the level, the computer's reading and typo pauses (Iris keeps reading through her pauses), and Overdrive per key divided by the ease.
- `LANG`: Python clear 9 to 10; JavaScript jitterHit 6 to 5; Java clear 17 to 16; Go clear 10 to 11; C clear 12 to 11, flood 16 to 14, wrong 3 to 2.5; Rust clear 11 to 12; Prompt clear 10 to 9, flood 9 to 11, wrong 1 to 0.75, ease 1.6 to 2.2. Assembly is unchanged.
- `VS_AI` 3.75 to 2.6 keys a second and .015 to .05 errors; `SKILL` Easy .75 to .7 and Hard 1.25 to 1.4.
- `VS_TIERS` `0,1 / 0,1,2 / 1,2,3` to `0,1 / 0,1 / 0,1,2`, now used by boss duels too (they used tiers 1 to 5).
- `BOSS_AI` (keys a second, errors): Vale 2.4, .03 to 2.1, .05; Iris 2.8, .04 to 3.0, .05; Morgan 2.9, .015 to 2.2, .03; Noor 3.2, .05 to 2.6, .06; Rafa 3.3, .04 to 2.75, .05; Mina 3.6, .03 to 2.85, .04; HALCYON 3.9, .02 to 3.2, .03.
- `LEVELS` 2 to 9: rates .4, .5, .55, .6, .65, .7, .75, .8 to .8, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6; speeds 1.6, 1.8, 2.0, 2.1, 2.2, 2.35, 2.5, 2.6 to .85, .9, .9, .95, .95, 1.0, 1.0, 1.05; tiers from levels 4 to 9 `1,2 / 1,2,3 / 2,3 / 2,3,4 / 3,4,5 / 3,4,5` to `0,1,2 / 1,2 / 1,2 / 1,2,3 / 2,3 / 2,3`. Quotas are unchanged.
- The round timer setting: 99 s, 60 s or off became 5 minutes (the default), 2 minutes or off; an old saved 99 or 60 becomes 5 minutes.

The values that the debug menu can hold are in `tools/presets/tuning-human-2026-12-06.json`, as the difference from the values before this pass. The tiers, the levels, the timer setting and the engine behaviour are code and are not in it.

### What missed its goal

The average player finishes 7.5 functions a round, inside the first goal of 6 to 10 but short of the 10 to 20 asked for later. At 2.6 keys a second and with a reading pause, even the shortest functions take about 20 seconds each, so more functions would need shorter functions in the packs, not other numbers. Rounds last about 3.3 minutes and matches about 8, inside the 1.5 to 4 and 3 to 10 minute goals. Go sits at 56.0 to 56.4% overall on all three seeds, a fraction over the 56 band, because a clear of 10 puts it at 42% and 11 at 56%.

The language balance depends on the player's skill more than it should. At equal skill it holds at the Normal speed, but at `--skill 1.8,.07` Prompt wins 98% and assembly 29%, and at `--skill 5,.015` assembly wins 85% and Prompt 6%. A slow typist pays for each typo (the pause after it runs past the grace), and that costs more in a language that is slow to type, while a fast and accurate typist chains clean functions, which short functions and assembly's bonuses reward. That fits the identities (Prompt easy, assembly strong but hard), but for the reference players against the rival it means a beginner playing Prompt wins 92.5% against Easy and a good player wins 81% with assembly against Hard, and 23% with Prompt. Evening this out needs a change to how chains and typos are scored, not a single value, so it is left for a later pass.
