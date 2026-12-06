var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.prompt = {
    lang: "prompt", label: "Prompt", indent: 2,
    functions: [
        // ---- flood: make it bigger, faster, more ----
        { id: "pr-flood-1", title: "more_coins", effect: "flood",
          purpose: "Ask for way more coins in the game.", sample: "coins everywhere",
          lines: [
            "ok now make way more coins fall in my game",
            "like a LOT more, i want to be rich"
          ] },
        { id: "pr-flood-2", title: "faster_snake", effect: "flood",
          purpose: "Ask the snake to speed up as it eats.", sample: "a snake that speeds up",
          lines: [
            "make the snake go faster every time it eats",
            "but not too fast, my cousin cries when he",
            "loses, so please keep it fair"
          ] },
        { id: "pr-flood-3", title: "bigger_boss", effect: "flood",
          purpose: "Ask for a huge boss at the end of a level.", sample: "a giant boss",
          lines: [
            "add a giant boss at the end of level 3",
            "make it HUGE, like it fills half the screen",
            "and give it a really scary health bar",
            "also add a victory song when it loses"
          ] },
        { id: "pr-flood-4", title: "more_enemies", effect: "flood",
          purpose: "Ask for waves of enemies that grow.", sample: "endless enemy waves",
          lines: [
            "ok the game is too easy so add more enemies",
            "start with 5 and add 5 more every wave",
            "make some of them fast and some of them slow",
            "and put a counter at the top that says how",
            "many i beat, because i want to brag to my",
            "friends at lunch"
          ] },
        { id: "pr-flood-5", title: "give_me_everything", effect: "flood",
          purpose: "Ask for a pile of new features at once.", sample: "a game with every feature",
          lines: [
            "ok can you add all of this at once please",
            "  - a shop where i can buy hats",
            "  - 20 more levels with new maps",
            "  - a high score list for the whole class",
            "  - a double jump and also a triple jump",
            "  - way more sounds",
            "thanks you are the best helper ever"
          ] },
        { id: "pr-flood-6", title: "bigger_everything", effect: "flood",
          purpose: "Ask to scale the whole game way up.", sample: "a much bigger game",
          lines: [
            "this is cool but everything feels tiny",
            "make the map 10 times bigger and fill it",
            "with trees, caves, secret rooms and animals",
            "  - add a lot more weapons to find",
            "  - add 50 kinds of monsters",
            "  - make the player run faster so the map",
            "  does not take all day to cross",
            "please keep all my old levels working too"
          ] },
        // ---- jitter: glitchy, flashy ----
        { id: "pr-jitter-1", title: "glitch_text", effect: "jitter",
          purpose: "Ask for glitchy title text.", sample: "a shaky title",
          lines: [
            "make the title text glitch like a haunted tv",
            "but still readable please"
          ] },
        { id: "pr-jitter-2", title: "rainbow_flash", effect: "jitter",
          purpose: "Ask for a flashing rainbow background.", sample: "a rainbow flash",
          lines: [
            "make the background flash rainbow colors when",
            "i get a high score, super fast and shiny,",
            "but add a button to turn it off for my mom"
          ] },
        { id: "pr-jitter-3", title: "screen_shake", effect: "jitter",
          purpose: "Ask for screen shake on hits.", sample: "a shaking screen",
          lines: [
            "add screen shake when something explodes",
            "small shake for a small boom and a big shake",
            "for a big boom, and make the camera zoom in",
            "a tiny bit too so it feels powerful"
          ] },
        { id: "pr-jitter-4", title: "thumbnail_chaos", effect: "jitter",
          purpose: "Ask for a loud video thumbnail maker.", sample: "a thumbnail maker",
          lines: [
            "make me a video thumbnail maker in one page",
            "i drop in a picture and it adds a huge",
            "yellow arrow, a shocked face and big red text",
            "the text should wiggle and flash like crazy",
            "and a button saves it as a png so i can post",
            "it tonight, thanks"
          ] },
        { id: "pr-jitter-5", title: "disco_mode", effect: "jitter",
          purpose: "Ask for a disco mode with flashing lights.", sample: "a disco mode",
          lines: [
            "add a secret disco mode when i press the D key",
            "  - the lights flash in time with the music",
            "  - the player dances and spins around",
            "  - the walls change color every second",
            "  - add a mirror ball that wobbles at the top",
            "please make it weird and funny but not scary",
            "my little sister plays this too"
          ] },
        { id: "pr-jitter-6", title: "retro_glitch_filter", effect: "jitter",
          purpose: "Ask for a retro glitch filter on the game.", sample: "a glitchy retro look",
          lines: [
            "i want the whole game to look like an old",
            "broken arcade machine, can you do that",
            "  - add wavy lines that scroll down the screen",
            "  - split the colors a bit so it looks blurry",
            "  - once in a while freeze for half a second",
            "  - make the sound crackle a little",
            "and do not break the controls"
          ] },
        // ---- jobs: background, keep checking ----
        { id: "pr-jobs-1", title: "check_server", effect: "jobs",
          purpose: "Ask the bot to keep checking if the server is up.", sample: "a server checker",
          lines: [
            "keep checking if my game server is up",
            "and tell me when it goes down"
          ] },
        { id: "pr-jobs-2", title: "background_save", effect: "jobs",
          purpose: "Ask the game to save in the background.", sample: "an autosave",
          lines: [
            "save my game in the background every minute",
            "without freezing anything, and show a tiny",
            "floppy disk icon so i know it worked"
          ] },
        { id: "pr-jobs-3", title: "discord_reminder", effect: "jobs",
          purpose: "Ask for a Discord bot that reminds people.", sample: "a reminder bot",
          lines: [
            "make a discord bot that reminds my team about",
            "game night every friday at 6, and it should",
            "keep running all day even when i close this",
            "chat, and say something nice in the message"
          ] },
        { id: "pr-jobs-4", title: "homework_timer", effect: "jobs",
          purpose: "Ask for a study timer that runs quietly.", sample: "a homework timer",
          lines: [
            "make a homework helper that runs in the",
            "background while i study, it starts a 25",
            "minute timer, then a 5 minute break, and it",
            "pings me with a polite sound when time is up",
            "if i did not touch the keyboard for ten",
            "minutes it should ask if i am still there"
          ] },
        { id: "pr-jobs-5", title: "watch_my_homework", effect: "jobs",
          purpose: "Ask for a helper that watches a folder.", sample: "a folder watcher",
          lines: [
            "can you make a thing that watches my school",
            "folder all the time without me clicking",
            "  - when a new file shows up, sort it by class",
            "  - math goes in the math folder and so on",
            "  - keep checking every few seconds quietly",
            "  - show a small list of what it moved today",
            "do not delete anything, only move stuff"
          ] },
        { id: "pr-jobs-6", title: "stream_buddy", effect: "jobs",
          purpose: "Ask for a chat helper bot for streams.", sample: "a stream chat bot",
          lines: [
            "i need a bot for my stream that works by",
            "itself while i play and does not stop",
            "  - say hi to every new person in the chat",
            "  - every 10 minutes remind people to follow",
            "  - keep checking chat for the word help",
            "  - answer with a short friendly tip",
            "  - never reply to rude messages, just skip"
          ] },
        // ---- gc: clean up, delete, undo ----
        { id: "pr-gc-1", title: "undo_that", effect: "gc",
          purpose: "Ask the assistant to undo its last change.", sample: "the old version back",
          lines: [
            "undo that, go back to how it was before",
            "i liked it better, sorry"
          ] },
        { id: "pr-gc-2", title: "delete_old_stuff", effect: "gc",
          purpose: "Ask to delete unused files and code.", sample: "a tidy project",
          lines: [
            "please delete all the old stuff we are not",
            "using, like the test files and the three",
            "copies of the same menu, but ask me first"
          ] },
        { id: "pr-gc-3", title: "it_doesnt_work", effect: "gc",
          purpose: "Ask to fix a broken game without a mess.", sample: "a working game",
          lines: [
            "it doesn't work!! the screen is just black",
            "can you find what you broke and fix it, and",
            "please do not rewrite the whole thing, i",
            "only want the small fix, thank you so much"
          ] },
        { id: "pr-gc-4", title: "no_bugs_please", effect: "gc",
          purpose: "Beg the assistant for no bugs.", sample: "a game with no bugs",
          lines: [
            "ok last time there were bugs and i got so",
            "sad, so this time please check your own",
            "work before you give it to me, no bugs",
            "pretty please, and if you are not sure about",
            "something just tell me instead of guessing",
            "i promise i will say thank you"
          ] },
        { id: "pr-gc-5", title: "clean_my_code", effect: "gc",
          purpose: "Ask for a cleanup of a messy project.", sample: "tidy code",
          lines: [
            "my project is a total mess, can you clean it",
            "  - put the same stuff in the same file",
            "  - remove code that never runs",
            "  - give things names a human can read",
            "  - add a short note at the top of each file",
            "but do not change how the game plays at all",
            "i will test it after, i promise",
            "and keep a backup of my old version"
          ] },
        { id: "pr-gc-6", title: "rollback_everything", effect: "gc",
          purpose: "Ask to undo a whole batch of changes.", sample: "yesterday's version",
          lines: [
            "ok i think we went too far, please undo all",
            "the changes from the last hour, step by step",
            "  - first take out the shop we added",
            "  - then remove the extra enemies",
            "  - then put the old menu back like it was",
            "after that run the game and tell me what",
            "works and what does not, no lies please",
            "i just want my simple game back, thanks"
          ] }
    ]
};
