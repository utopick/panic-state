# Plans for Panic State

These are the plans the owner has shared so far. None of them is built yet, and the order is not fixed.

- A story mode, told as a visual novel with the full-body character art. The owner writes the story. The art goes in the planned story slots described in `docs/ART.md` (backgrounds in `assets/scenes/` and expressions in each character's `expressions/` folder).
- Many more rendered backgrounds.
- An isometric map of a fictional city, with its tiles or layers in `assets/map/`.
- A character select screen in the style of Guilty Gear.
- Colour alternatives for the characters, and outlines.
- A round timer.
- Special moves, started with Ctrl+Enter and paid for with an Overdrive bar.
- Animations in the menus.

## Learn mode

Learn mode is built, and `docs/LEARN.md` explains how to write its lessons. Nico's track (pseudocode, fifteen lessons) and the Shopkeeper's prompting track (twelve lessons) are complete. The language tracks have only a sample so far, the first stage of Python and of JavaScript with four lessons each, so the next step is to write the rest: the other three stages of those two, and all four stages of Java, Go, C, Rust and x86-64 asm. Free lessons, where the player writes code, are only for Python, JavaScript and asm, and they need the Runner port, which runs code in a sandbox.

## Hidden characters

HALCYON, Nico, the Shopkeeper and Mina's Academy outfit are hidden until an achievement unlocks them, and the rules live in `js/core/unlocks.js`. HALCYON comes from beating the campaign, Nico from any whole language track in Learn, the Shopkeeper from his prompting track, and the Academy outfit from the Functions stage of all seven language tracks. That last one cannot be reached yet, because Java, Go, C, Rust and asm have no lessons, so it opens by itself once those Functions stages are written. Saves from before this change keep their campaign, so HALCYON is open for them, but the Shopkeeper is locked again until his track is done.


## To do next

These came from playing the game on 2026-12-07, in no particular order.

- **Story.** The campaign's story and dialogue are placeholders today, so the main story and the conversations around each duel still need writing. The owner writes the story.
- **Movement on every screen.**
  - Animate the banners and titles, so screens feel alive instead of static.
  - Animate the screen backgrounds too, so no screen looks dead.
- **Punch.**
  - Add sound effects in more places.
  - Give numbers and effects more weight. Damage, combos and scores should count up, grow and shake, so the numbers feel like they keep going up, the way they do in Balatro.
- **Minigames in the middle of a battle.** Short interruptions such as closing pop-up windows, rhythm keystrokes, a stacker, or pressing a key over and over.
- **Colour alts.** Review them, because some of the alt palettes do not look right.
- **Characters without keyboards.** Regenerate the character art without the keyboard in their hands, so personalised keyboards can be added later as items.
