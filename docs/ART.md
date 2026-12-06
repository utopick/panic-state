# Art in Panic State

All the pictures the game shows live in `assets/`, and only one file in the code knows their paths: `js/adapters/art.js`. So replacing art means dropping new files over the old ones with the same names and sizes, and nothing in the code has to change.

## Where the files are

Each character has its own folder, `assets/characters/<id>/`, where `<id>` is the character's key in `js/core/roster.js` (for example `mina`, `rafa` or `shopkeeper`). The folder holds five files, one per slot:

| Slot | File | Size | Format | Transparent | Where it shows |
|---|---|---|---|---|---|
| pose | `pose.webp` | 536 x 536 | WebP | yes | full body on the versus select screen |
| sprites | `sprites.webp` | 2752 x 2112 | WebP | yes | the animated typist behind the code in a match |
| head | `head.webp` | 256 x 256 | WebP | yes | the dialogue box before a level, and the chain cut-in banner |
| crash | `crash.webp` | 720 x 440 | WebP | yes | the crash card when that character's machine goes down |
| room | `room.webp` | 830 x 464 | WebP | no | the room behind that character's pane, shown dim |

The pose and the sprites are drawn facing right. The game mirrors them when a character must face the other way, and the roster's `facing: 'left'` marks a character whose art faces left instead.

The menus and the arena use pictures that belong to no character, and they are in `assets/screens/`. These are `arcade.webp` (title and settings), `versus.webp` (versus select), `academy.webp` (campaign and help), all 1600 x 900, then `panic-state.webp` (830 x 464, the arena behind both panes) and `logo.png` (912 x 130, transparent, the title logo). The stylesheets read them through CSS variables named `--art-<name>`, which `js/app.js` fills from the art adapter, so no stylesheet holds an image path either.

## Planned slots

Three more kinds of art are planned (see `docs/ROADMAP.md`), and the art adapter already knows where they go, although nothing in the game shows them yet. Their sizes are not decided.

Story backgrounds for the visual-novel story mode go in `assets/scenes/<id>.webp`, and `art.scene(id)` gives their path. A size of 1920 x 1080 is a good starting point. The rooms behind the match panes stay where they are, one `room.webp` per character.

The isometric city map goes in `assets/map/<name>.webp`, one file per tile or layer, and `art.map(name)` gives its path.

Story expressions are full-body or bust variants of a character, such as neutral, smile or angry, in `assets/characters/<id>/expressions/<name>.webp`. They are optional, and `art.expression(look, name)` falls back to the character's `pose.webp` when an expression is not drawn. Because the page cannot ask the server whether a file exists before it shows it, an expression is only used once its name is listed for that look in the `EXPRESSIONS` table at the top of `js/adapters/art.js`.

The two empty folders hold a `.gitkeep` file so git keeps them, and `tools/build-sw.sh` leaves those files out of the offline cache.

## Outfits

An outfit is a second look for a character, and it only needs the slots it redraws. Its folder is `assets/characters/<id>/outfits/<outfit>/`. Mina's Academy outfit has `pose.webp`, `sprites.webp`, `head.webp` and `room.webp` there (its pose is 536 x 546 and its room 1600 x 900, which the game scales without trouble). It has no crash card of its own, so it uses Mina's.

The fallback works like this. The roster's `look(id, outfit)` turns a character and an outfit into a look id such as `mina-academy`. The table `OUTFITS` at the top of `js/adapters/art.js` says which character and outfit folder that look id means and which slots the folder holds. Any slot not listed falls back to the base character's file. Note that the game currently asks for the head and the crash card by the character id, not the look, so the Academy head is in place but not shown yet.

## The sprite sheet

`sprites.webp` is a grid of 8 columns by 8 rows, and each cell is 344 x 264 pixels. The match shows it with `background-size: 800% 800%`, and it picks a cell by moving the background to `(column / 7) * 100%` across and `(row / 7) * 100%` down (see `animate()` in `js/ui/match.js`). Each animation, called a clip, is four cells side by side on one row, and the table `CLIPS` in the same file says where it starts and how many milliseconds each frame lasts:

| Clip | Row | Columns | Frame time | When it plays |
|---|---|---|---|---|
| normal | 0 | 0 to 3 | 103 ms | typing calmly (frames advance only while keys arrive) |
| anxious | 0 | 4 to 7 | 78 ms | typing with load at 70% or more |
| yeah | 1 | 0 to 3 | 120 ms | a function finished and its effect sent |
| ohno | 1 | 4 to 7 | 125 ms | hit by the rival |
| vkb | 2 | 0 to 3 | 160 ms | won the round (holds the last frame) |
| dkb | 2 | 4 to 7 | 180 ms | lost or crashed (holds the last frame) |

Rows 3 to 7 are not read by the game, so they can stay empty. With reduced motion on, only the first frame (or the last, for held clips) is shown. The typist sits behind the code, centred at the bottom of the pane and wider than it, so keep the character's head and hands in the middle of each cell and leave the upper third quiet enough for code to stay readable over it.

## Replacing a character's art

1. Make the new file at the size in the table above, with a transparent background where the table says so, and save it as WebP (`cwebp -q 82 in.png -o pose.webp` works well).
2. Put it in `assets/characters/<id>/` with the same file name, replacing the old one.
3. Run `tools/build-sw.sh` so the offline cache lists the files again and gets a new version.
4. Serve the folder and look at the character on the versus screen and in a match, on a computer and at phone size.

## Adding a new character

1. Add an entry to `CHARS` in `js/core/roster.js`, with `name`, `os`, `facing`, `lang`, `crash` (the text of the crash card), `accent` (a colour) and, for a computer rival, an optional `rhythm` (`steady`, `bursts` or `uneven`). The key you choose is the character's id. Add it to `BOSS_AI` too if it becomes a chapter boss.
2. Make the folder `assets/characters/<id>/` with all five files: `pose.webp`, `sprites.webp`, `head.webp`, `crash.webp` and `room.webp`.
3. Run `tools/build-sw.sh`, then `node --test tests/`. The art test checks that every slot of every character in the roster exists on disk.

The versus select shows the characters as a grid of portraits five wide, cut from each `head.webp`, with a RANDOM square at the end that stretches over the rest of the last row. Twelve characters and RANDOM fill three rows, and up to fourteen still do. A fifteenth character starts a fourth row, which still fits on a computer but needs a look at phone size (the `.sel-grid` and `.cell` rules in `css/select.css`, and `COLS` in `js/ui/versus.js`).

## Colour alts and outlines

Like the colour buttons of Street Fighter 2, every character can be picked in six colours. Alt 0 is the art as drawn, and the other five are made in the browser from the same files, so nobody has to draw them. They are listed once for all characters as `ALTS` in `js/core/roster.js`, and each one turns the hue by `shift` degrees, multiplies the saturation by `sat` and moves the midtones by `light`. On the versus select, keys 1 to 6 lock a character in that colour (Enter is the original), and on a phone the six colour squares under the name do the same.

The recolour is done by `recolor()` in `js/adapters/art.js`. It goes over the pixels of the picture and changes only the clothes and hair. A pixel is left alone when it is nearly grey (black, white and grey clothes stay as they are), when it is transparent, or when its hue, saturation and lightness fall inside the skin range, which by default is hue 5 to 45 degrees, saturation 0.12 to 0.75 and lightness 0.18 to 0.88. When a character's clothes share that range, the character gets its own `skin` in the roster, and Rafa (a rust shirt), Morgan (a mustard vest) and Alma (a red jacket) have one. To tune a new character, look at its six colours and narrow its skin range until the clothes change evenly and the face and hands stay put.

The page asks for a recoloured picture with `art.tinted(look, slot, alt)`, which returns a promise of an image url. Alt 0 gives the plain file at once. Any other alt draws the file on a canvas, recolours it a band of rows at a time so the page never freezes (the 2752 x 2112 sprite sheet takes about half a second), and keeps the result in memory for the rest of the visit. The select screen asks for the sprite sheet as soon as you lock, so it is ready when the match starts.

Each alt also has an accent colour, `art.accent(id, alt)`, which is the character's `accent` put through the same change. The select screen uses it for the name and the colour squares, and it is the colour of the outline. The outline is the CSS class `.outline` in `css/base.css`, a stack of four 2-pixel `drop-shadow` filters that draws a crisp edge around anything with a transparent background, in the colour of the variable `--ol`. The poses on the select screen and the typist sprite in a match use it, and a future cut-in can use it the same way. Campaign sides have no alt, so they use alt 0 for both the player and the boss.
