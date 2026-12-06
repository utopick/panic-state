# Panic State

Panic State is a split-screen typing puzzler about keeping your machine alive. Your machine's load climbs whenever you stop typing and it crashes at 100%, so you keep it alive by typing real, readable functions exactly as shown. Every finished function clears some load and then fires its effect at your rival, such as a packet flood, display jitter or background jobs.

Play it in the browser at https://utopick.github.io/panic-state/. It installs as an app (PWA) and works offline once loaded.

## What is in it

The campaign has seven chapters, each with its own language: Academy (Python), Startup (JavaScript), Corporate (Java), Freelance (Go), Legacy Systems (C), Research Lab (Rust) and Rogue AI, which mixes them all. HALCYON, the Rogue AI boss, drops to x86-64 assembly once its load passes 70%. Levels 1 to 9 of a chapter are assignments where you finish a quota of functions before the deadline, and level 10 is a duel against the chapter's boss. Beating a boss unlocks the next chapter.

Four fighters start out hidden. They wait on the select screen as black silhouettes marked ???, and the cursor on one tells you what unlocks it. Beating HALCYON at the end of the campaign makes HALCYON playable, finishing any language track in Learn mode unlocks Nico, finishing the Shopkeeper's prompting track unlocks the Shopkeeper, and finishing the Functions stage of every language track unlocks Mina's Academy outfit (that one has to wait until every language has its lessons). When one opens, a NEW CHALLENGER card shows them stepping out of the dark. The campaign and Learn mode keep separate progress, and Settings can reset each one on its own, which locks again whoever depended on it.

Versus lets you pick any two of the twelve characters and any language for each, and play against a computer rival. Rounds are first to two wins. Besides the six campaign languages there are two more you can only pick here. x86-64 assembly is powerful but hard to type, and Prompt, plain English requests to an AI written by Nico, the kid who vibe codes his own games, is the weakest language but by far the fastest to type.

Learn mode teaches with the same caret and keys. Nico's track, "Learn to code from zero", is for people and kids who know nothing yet: Nico learns to code in pseudocode written in plain words, one idea per lesson, and the programs really run. The Shopkeeper's track, "Learn to prompt", teaches how to ask an AI for code and how to check what comes back, and an offline checker reads your prompts and says what is missing. Each language also gets a track in four stages, from single functions to something bigger, and each stage starts with a short test you can take to skip it. For now Python and JavaScript have their first stage.

On a computer you see both workstations side by side with the two load bars at the seam. On a phone you see only your own side, with your bar on the left and your rival's on the right, and the on-screen keyboard types the code.

## How to play

Type the character under the block caret. Press Tab to cross one step of indentation at the start of a line (on phones this is skipped for you) and Enter at the end of each line. A wrong key leaves the caret where it was and breaks your chain of clean functions, and in Hardcore it also adds load. The help screen in the game explains the effects and how each language changes the rhythm.

The load only rises while you are not typing: correct keys hold it still, and after a pause of a little over a second it starts to climb (wrong keys do not count as typing). In a duel the level, shown as LV next to the clock, goes up by one every 20 seconds and makes that climb faster, like Tetris speeding up, so a round usually ends after two to four minutes and seven to ten functions a side.

Duels against a rival or a boss also have a round clock, five minutes by default (two minutes or off in Settings). If nobody has crashed when it runs out, the machine with the lower load wins the round, and two loads within half a point make a draw. Assignments keep their own deadline instead.

Under each load bar sits a small Overdrive bar. It fills a little with every correct key, more with each clean function and each link of a chain, and a bit whenever you take a hit, so the side that is behind catches up. When it is full it glows, and Ctrl+Enter (Cmd+Enter on a Mac, or the SUPER button on a phone) fires your character's special move, such as Mina's SUDO RM -RF or Dr. Vale's BLUE SCREEN OF DOOM. A special sends 25 load to your rival, clears 15 from your own machine and ends any jitter or jobs running on you, and then the bar starts again from empty. The computer fires its own special shortly after its bar fills.

## Working on it

The game is plain HTML, CSS and JavaScript with no build step and no dependencies. The rules live in `js/core/` and never touch the page, the screens live in `js/ui/`, and the screens reach saved data, sound, pictures and effects only through the ports in `js/ports.js`, which `js/app.js` fills with the adapters in `js/adapters/`. `docs/ARCHITECTURE.md` explains the layout and where each kind of change goes, and `docs/ART.md` explains the art: one folder per character in `assets/characters/`, the size of every picture, the sprite sheet, and how to replace a character or add a new one. `docs/AUDIO.md` explains how a recorded file can replace any synthesized song or sound effect, and `docs/LEARN.md` explains how to write Learn mode lessons. The plans for later are in `docs/ROADMAP.md`.

To try it locally, serve the folder (`python3 -m http.server 8091`) and open http://127.0.0.1:8091/. To test, run `node --test tests/` for the rules, the art paths and every Learn lesson, and `python tests/e2e.py` (Selenium and Chrome) for a full run through the menus, a versus round, an assignment, a boss, Learn mode and the phone layout. After you add or change files, run `tools/build-sw.sh` so the offline cache lists them.

The balance values started from the design draft and were then tuned for human players with the simulator in `tools/balance.js` (see `tools/balance.md`). The "Design draft" pressure setting still uses the draft's 3 load per idle second as its base rate.

## License

The code and the art are MIT licensed (see LICENSE).
