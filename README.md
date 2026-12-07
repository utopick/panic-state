<p align="center"><img src=".github/readme/banner.jpg" alt="Panic State: the whole cast lined up under the logo, with three hidden fighters as silhouettes"></p>

# Panic State

Panic State is a split-screen typing battle about keeping your machine alive. Your load climbs whenever you stop typing and the machine crashes at 100%, so you type real, readable functions exactly as shown. Every finished function clears some of your load and fires its effect at your rival, such as a packet flood, display jitter or background jobs, and a full Overdrive bar lets you finish with a special move like Mina's SUDO RM -RF.

**Play it in your browser at https://utopick.github.io/panic-state/.** It installs as an app and works offline once loaded. It is a beta, so for now only Versus is open, while the campaign and Learn mode are still being tested.

<p align="center">
  <img src=".github/readme/match.jpg" width="49%" alt="A versus round: Mina types Python on the left, Rafa types C on the right, with the two load bars between them">
  <img src=".github/readme/special.jpg" width="49%" alt="Mina's special move SUDO RM -RF cutting across the screen">
</p>
<p align="center">
  <img src=".github/readme/winner.jpg" width="49%" alt="The end of a round: WINNER typed over Mina, SYSTEM FAILURE and a Guru Meditation over Rafa">
  <img src=".github/readme/select.jpg" width="49%" alt="The character select screen, with hidden fighters as black silhouettes">
</p>

## What is in it

The campaign runs through seven chapters, from the Academy in Python to a Rogue AI that drops to x86-64 assembly when it is cornered. Versus lets you pick any two of twelve fighters and any of eight languages, from plain-English prompts, the easiest to type and the weakest, to assembly, the hardest and the strongest. Learn mode teaches with the same keys, from Nico's lessons for people who have never coded to a full track for each language, and four fighters stay hidden until you earn them there or in the campaign.

<p align="center"><img src=".github/readme/phone.jpg" width="260" alt="A round on a phone: your own side with both load bars at the edges"></p>

On a phone you see your own side with both load bars at the edges, and the on-screen keyboard types the code.

## How to play

Type the character under the block caret, press Tab for each step of indentation and Enter at the end of each line. Wrong keys never move the caret, only break your chain, and in Hardcore they also add load. The load holds still while you type and climbs while you hesitate, faster as the level rises every 20 seconds, so a round lasts a few minutes. Ctrl+Enter fires your special once the Overdrive bar is full. The [guide](docs/GUIDE.md) has every mode and rule in detail, and the game's own help screen explains the effects.

## Working on it

The game is plain HTML, CSS and JavaScript with no build step and no dependencies. To try it locally, serve the folder with `python3 -m http.server 8091` and open http://127.0.0.1:8091/. The rules are tested with `node --test tests/` and the whole game with `python tests/e2e.py`, and after adding or changing files, `tools/build-sw.sh` updates the offline cache.

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains the layout and where each kind of change goes. [`docs/ART.md`](docs/ART.md) and [`docs/AUDIO.md`](docs/AUDIO.md) explain how to replace any picture, song or sound, [`docs/LEARN.md`](docs/LEARN.md) explains how to write lessons, [`tools/balance.md`](tools/balance.md) covers the balance simulator, and the plans are in [`docs/ROADMAP.md`](docs/ROADMAP.md).

## License

The code and the art are MIT licensed (see LICENSE).
