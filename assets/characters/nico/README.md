# Nico's art

These files were cut from the gitignored production atlases in `resources/` on 2026-12-06. Nico is not in the roster yet, so nothing in the game shows them until he is wired in.

- `sprites.webp` (2752 x 2112) is Nico's own finished sheet from `resources/Panic-State-Character-Atlas.html` (entry `nico`), which already uses the standard 8 x 8 layout. It is re-encoded with `cwebp -q 82` like the other sheets. Every clip the game reads (normal, anxious, yeah, ohno, vkb, dkb) is real Nico art, so nothing is reused. A stray "T" mark above his hair in the first normal frame was erased. His cells include a gaming chair behind him and a thinner keyboard than the others, and he sits slightly smaller in the cell.
- `head.webp` (256 x 256) is `head-nico-smile` (`nico-smile.png`, 512 x 512) from `resources/Panic-State-Atlas.html`, scaled down. A serious version, `head-nico`, also exists there.
- `room.webp` (830 x 464) is `room-nico` (`nico-room.png`, 1672 x 941) from the same atlas, scaled to cover and trimmed a few pixels top and bottom.
- `pose.webp` (536 x 536, transparent) is the first, standing pose of the mockup `nico-body-original-image` (the full-body pose redraw), which was already transparent. It is framed like Mina's pose, 490 px tall, centred, with the feet at y = 524.
- `crash.webp` (720 x 440) is a **placeholder**. No crash card exists for Nico, so it is Mina's card with the teal turned to Nico's lime (#c6da58) and new text: `NICO-RIG`, `SEGFAULT` and `core dumped`, in Menlo. Redraw it, or change the words, once his OS and crash line are decided in the roster.
- `expressions/neutral, cheer, panic, smug, victory, defeated.webp` (536 x 536, transparent) are cut from `resources/extra char/Hoja de sprites de emociones pixel-anime.png`, which already had a transparent background. All six use the same scale and the same frame as `pose.webp` (feet at y = 524), so any of them can stand in for the pose. The sitting `defeated` pose is shorter for that reason, and `panic` and `defeated` keep their little sweat and dizzy marks.

Not used: `modular-nico` (`nico-keyboard-free.webp`, 1280 x 1728, the keyboard-free redraw in 320 x 288 cells), the mockup `nico-keyboard-original-image`, and `resources/extra char/Joven gamer tecleando en cuatro poses.png`, because the finished sheet above already covers every clip.
