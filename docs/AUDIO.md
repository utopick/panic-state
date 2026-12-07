# Sound in Panic State

All the music and sound effects are synthesized in the browser by `js/adapters/audio.js`, so the game needs no sound files. Any song or effect can still be replaced by a recorded file without touching the code. You put the file in `assets/audio/` and name it in the manifest, `assets/audio/audio.json`. A name the manifest lists plays its file, and every other name stays synthesized.

The game reads the manifest instead of looking for files, so an empty manifest never asks the server for anything and never fills the console with "not found" errors. If the manifest is missing or cannot be read (offline, for example), the game simply uses the synth for everything.

## The manifest

By default the manifest is empty:

```json
{"music": {}, "sfx": {}}
```

Each entry maps a name to a file path inside `assets/audio/`. A song can also give `loopStart` and `loopEnd` in seconds, so an intro plays once and the loop repeats from `loopStart`. Without them the whole file loops.

```json
{
  "music": {
    "battle": "music/battle.ogg",
    "boss": { "file": "music/boss.ogg", "loopStart": 4.2, "loopEnd": 68.0 }
  },
  "sfx": { "hit": "sfx/hit.ogg", "combo": "sfx/combo.ogg" }
}
```

Names the game does not know are ignored, and `node --test tests/` fails if the manifest has one, or if it lists a file that does not exist.

## Songs

| Name | When it plays |
|---|---|
| `menu` | on the title, versus select, campaign, settings and help screens |
| `battle` | during versus rounds and campaign assignments |
| `boss` | during a chapter's boss duel (level 10) |
| `select` | on the versus character select; without a file it plays the `menu` song |
| `battle-<id>` | a duel against that character, for example `battle-noor`, like a stage in an arcade fighter; without one it plays `battle` |
| `boss-<id>` | that character's boss duel; without one it plays their `battle-<id>`, then `boss`, then `battle` |

In a round the song speeds up by 8% once the clock is down to its last 20 seconds or either machine passes 80% load, the way arcade fighters speed up a close round, and it drops back when the danger passes or the round ends. Streamed songs keep their pitch; a song with loop points, and the synth, simply play faster.

Today `menu` plays `TITLE_SCREEN_…`, `select` plays `VS_SCREEN_…`, and `battle` and `boss` both play `MINA_BATTLE_…`, and `battle-noor` plays `NOOR_BATTLE_…`, so a duel against Noor (versus or her boss duel) has her own theme and every other duel plays Mina's until more songs exist. `CREDITS_…` is in the folder for a credits screen the game does not have yet. Recorded files are named `PURPOSE_Song name.mp3`. The originals live in `resources/audio-src/` (not in git), and the copies in `assets/audio/music/` are 160 kbps MP3s made with `ffmpeg -i in.mp3 -b:a 160k -ar 44100 -map_metadata -1 out.mp3`, about 4 MB each.

A song without `loopStart` and `loopEnd` streams through an audio element instead of being decoded whole, because a decoded four-minute song would hold about 80 MB of memory on a phone. Songs are not part of the offline download when the game installs: each one is fetched the first time it plays and kept for offline play from then on, so run `tools/build-sw.sh` after adding or replacing one.

## Sound effects

| Name | When it plays |
|---|---|
| `key` | each correct letter or symbol you type (a mechanical click that changes a little on every press) |
| `space` | a correct space or Tab you type (a lower thock) |
| `enter` | a correct Enter that starts a new line (the heaviest key) |
| `err` | a wrong key you type (a short low glitch buzz) |
| `done` | you finish a function |
| `send` | either side finishes a function whose effect hits the rival (not in assignments, not garbage collection) |
| `shot` | a volley of bullets leaves a pane |
| `hit` | a volley or jitter lands on you; the synth (and a file) gets louder with the damage |
| `gc` | either side runs Garbage Collection |
| `block` | an effect arrives while the target's cooldown blocks it |
| `combo` | a chain cut-in appears; a recorded file is played slightly faster for longer chains |
| `special` | a special (super move) fires: a charge, then the impact |
| `crash` | a machine reaches 100% load |
| `beep` | each second of the countdown before a round |
| `go` | the round starts |
| `win` | you finish an assignment |
| `fanfare` | the WINNER banner when you win a round (about 2 seconds) |
| `match-fanfare` | the MATCH banner when you win the match (about 4 seconds) |
| `lose` | you lose a round or the match |
| `timeup` | the round timer runs out (a buzzer, with the TIME UP banner) |
| `type` | each letter the round-end banners type in |
| `ui` | a menu button, chip or setting is pressed |

## Making the files

Ogg Vorbis (`.ogg`) or MP3 (`.mp3`) at 44.1 kHz work in every current browser, and WAV works too, although it is large. Keep effects short and trimmed so they start right on the first sample, because `key`, `space` and `enter` play on every keystroke. Those three and `type` are played at a slightly different speed each time, so one recorded click still sounds like a real keyboard. Songs should loop cleanly, either from end to start or between `loopStart` and `loopEnd`.

For loudness, aim for about -16 LUFS for songs and keep peaks below -1 dBFS, and make effects sit at a similar level to the synth's ones so the Music and Effects volume settings still balance. Both settings apply to files exactly as they apply to the synth. The one difference is that a recorded song does not change with your load: the synth opens its filter and adds parts as the pressure rises, and a file plays as it is.

Effects are decoded the first time audio starts. Until a file is ready, which normally takes a moment, the synth plays that effect in its place. If a file cannot be loaded or decoded, the synth keeps playing it for the rest of the visit.

## Swapping a sound

1. Put the file in `assets/audio/music/` or `assets/audio/sfx/`.
2. Add its name and path to `assets/audio/audio.json`.
3. Run `tools/build-sw.sh` so the offline cache lists the new file and the changed manifest.
4. Run `node --test tests/`, then serve the folder and listen.

To go back to the synth for a sound, remove its line from `assets/audio/audio.json` (you can leave or delete the file), and run `tools/build-sw.sh` again.
