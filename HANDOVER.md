# Panic State handover

This note is for whoever picks up Panic State next, person or agent. It says where the game stands on 2026-12-07, what is half done, and what to watch out for. The README is the short tour and `docs/GUIDE.md` the long one, so this file only covers the work in progress.

## Where it stands

Panic State is live at https://utopick.github.io/panic-state/ and pushing `main` publishes it through GitHub Pages. It is a public beta. Only Versus is open to players right now: the title shows Campaign and Learn dimmed and marked COMING SOON, because the owner wants to go through them before anyone plays them. Opening the game with `?preview=1` opens both modes on that device and remembers it, and `?preview=0` closes them again. The switch lives in `app.closed()` in `js/app.js`, and the tests open the game with `?preview=1` (plus one check, `beta_closed()` in `tests/e2e.py`, that a fresh device sees them closed). To open the modes for everyone, make `closed()` return false and drop that check.

The layout is ports and adapters: rules in `js/core/`, screens in `js/ui/`, and sound, art, storage, effects and the code runners in `js/adapters/`. `docs/ARCHITECTURE.md` explains it, and `docs/ART.md`, `docs/AUDIO.md`, `docs/LEARN.md` and `docs/RUNNERS.md` cover the art, sound, lessons and the code sandbox.

## What changed recently

The game was retuned for people instead of computer against computer. The load now rises only while you are not typing (after a grace of 1.2 seconds), a level goes up every 20 seconds and makes idling cost more, the rival is much slower (Normal is 2.6 keys a second with 5% mistakes) and the round clock defaults to five minutes. `tools/balance.md` has the method and every value that changed, and `tools/balance.js --human cps,err --rival normal` simulates a person against the rival.

Four fighters are hidden until earned (`js/core/unlocks.js`): HALCYON by beating the campaign, Nico by finishing any language track in Learn, the Shopkeeper by finishing his prompting track, and Mina's Academy outfit by finishing the Functions stage of every language. While Campaign and Learn are closed, nobody new can unlock them.

The music now comes from recorded songs in `assets/audio/music/`, named `PURPOSE_Song name.mp3`, and mapped in `assets/audio/audio.json`. The title, the versus select and Mina's battle theme have songs, a duel plays the rival's own song when there is one (`battle-<id>`, so far only Noor), and every other duel plays Mina's. The music speeds up by 8% in the last 20 seconds or when a machine passes 80% load. The owner's original 320 kbps files stay in `resources/audio-src/`, which git ignores, and the game ships 160 kbps copies. Songs are fetched the first time they play, not when the game installs.

Other recent fixes: the typists show whole at no more than about twice their drawn size, against the side next to the meters; Escape pauses reliably (the key used to reopen and close the pause menu in one press); winners no longer swap sides; and poses are never mirrored by a character's `facing`, which only describes the typing sprite.

## Half done

Learn mode works, but only Python and JavaScript have their first stage; the other three stages of those and all four stages of Java, Go, C, Rust and asm still need writing, following `docs/LEARN.md`. A test checks every lesson file automatically. Mina's Academy outfit cannot be earned until those Functions stages exist.

Nico's `crash.webp` is a placeholder that still reads SEGFAULT and needs redrawing as BLUE SCREEN OF VIBES. The `CREDITS_` song is in the folder for a credits screen that does not exist yet.

Online versus is not built. The shared matchmaking kit is ready in the public repo `utopick/versus-kit` (three-word public names, code, random and friends-only matches, blocks, scoreboards, no communication between players), and Call of Hangul already uses it. Its `docs/PROTOCOL.md` has an "Adding a game" section, which is the starting point: Panic State needs a game file on the server listing what its match messages may contain, the kit copied in with `tools/sync.sh`, its online menus, and its AI for when a rival leaves. Before other players' data can reach the screens, go through the places the game builds HTML from text (RepoShield flags about twenty of them as medium); most only use the game's own strings, but each should be checked.

## Next, from the owner's list

`docs/ROADMAP.md` ends with the owner's to-do list from 2026-12-07: the campaign's story and dialogue (the owner writes the story), animated banners, titles and backgrounds, more sound effects and numbers with more weight (Balatro style), short minigames in the middle of a battle, a review of the colour alts, and character art without keyboards so keyboards can become items. Further out are a visual-novel story mode with the full-body poses, more rendered backgrounds and an isometric city map.

Open balance questions: an average player finishes about 7.5 functions a round, and getting more would need shorter functions in the packs rather than different numbers; and the language balance holds at average speed but not at the extremes (a beginner wins easily with Prompt, an expert with assembly). Nobody has checked the 1.2-second grace and the rivals' reading pauses by playing yet.

## Working on it

Serve the folder (`python3 -m http.server 8091`) and open http://127.0.0.1:8091/?preview=1. Run `node --test tests/` for the rules, the art, the audio manifest and every lesson, and the three browser tests with a Selenium venv: `python tests/e2e.py http://127.0.0.1:8091/`, `tests/e2e_debug.py` and `tests/e2e_run.py`. After adding or changing files, run `tools/build-sw.sh` so the offline cache lists them, and after adding a song, keep the original in `resources/audio-src/` and ship a 160 kbps copy (the command is in `docs/AUDIO.md`).

Commit as utopick only, and ask the owner before pushing, because pushing publishes the game.
