/* Panic State roster: characters, languages, campaign chapters, boss typists, assignment levels and the tables the
   settings pick from. Pure data with no DOM, so the page and node can both load it (module.exports or PS.roster).
   special is the name shouted when the character's Overdrive special fires (js/core/engine.js special()).
   Art paths are not here: js/adapters/art.js turns a look id from look() into files. */
(function (root) {
  'use strict';
  const CHARS = {
    mina:  { name: 'Mina', os: 'Linux', facing: 'right', lang: 'python', crash: 'KERNEL PANIC', special: 'SUDO RM -RF', accent: '#41E0BC' },
    rafa:  { name: 'Rafa', os: 'AmigaOS', facing: 'left', lang: 'c', crash: 'GURU MEDITATION', special: 'GURU MEDITATION', accent: '#F58C49', rhythm: 'uneven', skin: [16, 40, .2, .75, .36, .9] },
    vale:  { name: 'Dr. Vale', os: 'Windows', facing: 'right', lang: 'python', crash: 'BLUE SCREEN', special: 'BLUE SCREEN OF DOOM', accent: '#639BFF' },
    iris:  { name: 'Iris', os: 'macOS', facing: 'right', lang: 'javascript', crash: 'SYSTEM RESTART', special: 'COMMAND+Q', accent: '#FA6BA9', rhythm: 'bursts' },
    morgan:{ name: 'Morgan', os: 'Solaris', facing: 'right', lang: 'java', crash: 'SYSTEM PANIC', special: 'CORE DUMP', accent: '#E7BD52', skin: [8, 28, .12, .5, .12, .6] },
    noor:  { name: 'Noor', os: 'OpenBSD', facing: 'right', lang: 'go', crash: 'KERNEL PANIC', special: 'PUFFY BARRAGE', accent: '#AF8AFF', rhythm: 'uneven' },
    // phase: as an AI rival or boss, past 70% load HALCYON drops to assembly for the rest of the round (engine makeSide)
    halcyon:{ name: 'HALCYON', os: 'Research OS', facing: 'right', lang: 'rust', crash: 'WATCHDOG HALT', special: 'ROOT ACCESS', accent: '#C5EA6B', phase: { at: 70, langs: ['asm'] } },
    alma:  { name: 'Alma', os: 'Haiku', facing: 'right', lang: 'c', crash: 'KERNEL DEBUGGER', special: 'FATAL HAIKU', accent: '#FF706A', skin: [12, 45, .12, .75, .18, .88] },
    dev:   { name: 'Dev', os: 'FreeBSD', facing: 'right', lang: 'go', crash: 'KERNEL TRAP', special: 'FORK BOMB', accent: '#59C9F0' },
    mei:   { name: 'Mei', os: 'BeOS', facing: 'right', lang: 'javascript', crash: 'KERNEL DEBUG LAND', special: 'BEBOX BLITZ', accent: '#8FE0A2' },
    nico:  { name: 'Nico', os: 'GameOS', facing: 'right', lang: 'prompt', crash: 'BLUE SCREEN OF VIBES', special: 'VIBE CHECK', accent: '#C6DA58', rhythm: 'bursts' }, // placeholder, the owner will name it (os and crash)
    shopkeeper: { name: 'Shopkeeper', os: 'DOS', facing: 'right', lang: 'c', crash: 'SYSTEM HALTED', special: 'FORMAT C:', accent: '#D0A9ED' },
  };
  const ROSTER = Object.keys(CHARS);
  // Colour alts, Street Fighter 2 style: 0 is the drawn art. js/adapters/art.js recolours the clothing and hair (not skin or
  // greys) by turning the hue by `shift` degrees, multiplying the saturation by `sat` and moving midtones by `light` (-1..1).
  // The accent (UI and outline colour) is the character's accent put through the same change. A character may set
  // `skin: [hueFrom, hueTo, satFrom, satTo, lightFrom, lightTo]` when its clothes share the default skin range.
  const ALTS = [
    { name: 'Original', shift: 0, sat: 1, light: 0 },
    { name: 'Inverse', shift: 180, sat: 1, light: 0 },
    { name: 'Triad', shift: 120, sat: 1.1, light: 0 },
    { name: 'Counter', shift: 240, sat: 1.1, light: 0 },
    { name: 'Shadow', shift: 0, sat: .3, light: -.25 },
    { name: 'Neon', shift: 60, sat: 1.5, light: .2 },
  ];
  // every language a versus side can pick; CAMPAIGN_LANGS are the six the chapters teach (the Rogue AI chapter mixes those)
  const LANGS = ['python', 'javascript', 'java', 'go', 'c', 'rust', 'asm', 'prompt'];
  const CAMPAIGN_LANGS = LANGS.slice(0, 6);
  const LNAME = { python: 'Python', javascript: 'JavaScript', java: 'Java', go: 'Go', c: 'C', rust: 'Rust', asm: 'x86-64 asm', prompt: 'Prompt' };
  // look id (art) for a character with an outfit
  const look = (id, outfit) => (id === 'mina' && outfit === 'academy' ? 'mina-academy' : id);

  const CHAPTERS = [
    { id: 'academy', name: 'Academy', lang: 'python', boss: 'vale', work: 'Grade lists, quizzes and roster reports.',
      intro: 'Welcome to the Academy. Your assignments are small Python helpers for grades and rosters. Finish each quota before the bell, and keep your machine cool while you do it.',
      bossLine: 'You have finished every assignment. Now let us see whether you can keep up with the one who wrote them. I type steadily, and I do not stop.' },
    { id: 'startup', name: 'Startup', lang: 'javascript', boss: 'iris', work: 'Shopping carts, events and interface state.',
      intro: 'The startup ships every day. Carts, events and interface state, all in JavaScript, all due yesterday.',
      bossLine: 'I build in bursts and I rest between them. If you can survive the bursts, the pauses are yours.' },
    { id: 'corporate', name: 'Corporate', lang: 'java', boss: 'morgan', work: 'Invoices, records and validation rules.',
      intro: 'Corporate runs on invoices and records. The Java is long and careful, and the deadlines are not negotiable.',
      bossLine: 'Precision beats speed. I will make very few mistakes, so you cannot afford many.' },
    { id: 'freelance', name: 'Freelance', lang: 'go', boss: 'noor', work: 'File manifests and offline log analysis.',
      intro: 'Freelance work means file manifests and offline logs, written in Go, paid by the job.',
      bossLine: 'This contract is mine. I type fast and I do not mind a few typos along the way.' },
    { id: 'legacy', name: 'Legacy Systems', lang: 'c', boss: 'rafa', work: 'Fixed-size buffers and device readings.',
      intro: 'Legacy systems are C, fixed buffers and device registers. Every slip breaks your rhythm down here.',
      bossLine: 'I keep these machines alive with a soldering iron and patience. Let us see how yours holds up.' },
    { id: 'lab', name: 'Research Lab', lang: 'rust', boss: 'mina', work: 'Validate local records and simulator inputs.',
      intro: 'The research lab validates every record before the simulator touches it. Rust keeps the data honest.',
      bossLine: 'You made it this far. I will not hold back, and neither should you.' },
    { id: 'rogue', name: 'Rogue AI', lang: 'mixed', boss: 'halcyon', work: 'Rebuild checkpoints using languages from prior chapters.',
      intro: 'HALCYON has taken the mainframe. Rebuild its checkpoints in every language you have learned, one function at a time.',
      bossLine: 'PHASE CHANGE IMMINENT. I SWITCH LANGUAGES BETWEEN FUNCTIONS. PUSH MY LOAD PAST SEVENTY AND I DROP TO THE METAL. YOU WILL NOT ADAPT IN TIME.' },
  ];
  const BOSS_AI = { vale: [2.4, .03, 'steady'], iris: [2.8, .04, 'bursts'], morgan: [2.9, .015, 'steady'], noor: [3.2, .05, 'uneven'],
    rafa: [3.3, .04, 'uneven'], mina: [3.6, .03, 'steady'], halcyon: [3.9, .02, 'steady'] };
  // levels 1-9 of every chapter; time is computed from the functions so it scales with length
  const LEVELS = [null,
    { quota: 3, tiers: [0], rate: 0, cps: 0, practice: true },
    { quota: 3, tiers: [0, 1], rate: .4, cps: 1.6 },
    { quota: 3, tiers: [0, 1], rate: .5, cps: 1.8 },
    { quota: 4, tiers: [1, 2], rate: .55, cps: 2.0 },
    { quota: 4, tiers: [1, 2, 3], rate: .6, cps: 2.1 },
    { quota: 5, tiers: [2, 3], rate: .65, cps: 2.2 },
    { quota: 5, tiers: [2, 3, 4], rate: .7, cps: 2.35 },
    { quota: 6, tiers: [3, 4, 5], rate: .75, cps: 2.5 },
    { quota: 6, tiers: [3, 4, 5], rate: .8, cps: 2.6, lesson: true },
  ];
  // versus function tiers (indexes into each effect's functions, short to long) for rounds 1, 2 and 3 and later
  const VS_TIERS = [[0, 1], [0, 1, 2], [1, 2, 3]];
  const PERK_TEXT = {
    python: 'Python clears 9 load, and 4 extra on a clean function, and in Hardcore a wrong key inside the indentation adds 1 extra load.',
    javascript: 'JavaScript: a full Display Jitter also deals 6 load at once, but each completion clears only 10.',
    java: 'Java clears 17 load per completion, but its Packet Flood only adds 11.',
    go: 'Go clears 7 extra load on every third clean function in a row, but completions clear 10.',
    c: 'C floods hit for 16 load, and in Hardcore every wrong key costs 3.',
    rust: 'Rust: after a clean function, the next hostile load you take is 5 smaller. Completions clear 11.',
    asm: 'Assembly is powerful but hard. Each completion clears 19 load and its floods hit for 18, and a clean function adds 10 extra to your Overdrive bar, but in Hardcore every wrong key costs 4.',
    prompt: 'Prompts are the weakest language on paper, since each completion clears only 10 load and their floods hit for 9 with no bonus at all. Their strength is that they are plain English, which is much faster to type than code, and in Hardcore a typo costs only 1 load.',
    mixed: 'Every language keeps its own perk. Watch the label of the next function to know which one is coming.',
  };
  const PRESSURE = { relaxed: { vs: .6, as: .7, label: 'Relaxed' }, standard: { vs: 1, as: 1, label: 'Standard' }, design: { vs: 3, as: 2, label: 'Design draft' } };
  const SKILL = { easy: { m: .75, label: 'Easy' }, normal: { m: 1, label: 'Normal' }, hard: { m: 1.25, label: 'Hard' } };

  const api = { CHARS, ROSTER, ALTS, LANGS, CAMPAIGN_LANGS, LNAME, look, CHAPTERS, BOSS_AI, LEVELS, VS_TIERS, PERK_TEXT, PRESSURE, SKILL };
  if (typeof module === 'object' && module.exports) module.exports = api; else (root.PS = root.PS || {}).roster = api;
})(typeof window !== 'undefined' ? window : globalThis);
