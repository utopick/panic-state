var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.rust = {
  lang: "rust", label: "Rust", indent: 4,
  functions: [
    {
        id: "rs-half",
        title: "half",
        effect: "flood",
        purpose: "Find half of a batch size.",
        sample: "2",
        lines: [
            "fn half(n: usize) -> usize {",
            "    n / 2",
            "}"
        ]
    },
    {
        id: "rs-pair",
        title: "pair",
        effect: "flood",
        purpose: "Bundle two samples into one batch.",
        sample: "[1, 2]",
        lines: [
            "fn pair(a: i32, b: i32) -> [i32; 2] {",
            "    [a, b]",
            "}"
        ]
    },
    {
        id: "rs-flip",
        title: "flip",
        effect: "jitter",
        purpose: "Flip a status light between on and off.",
        sample: "false",
        lines: [
            "fn flip(on: bool) -> bool {",
            "    !on",
            "}"
        ]
    },
    {
        id: "rs-wobble",
        title: "wobble",
        effect: "jitter",
        purpose: "Nudge a reading on each tick.",
        sample: "4",
        lines: [
            "fn wobble(x: i32, n: i32) -> i32 {",
            "    x + n % 3 - 1",
            "}"
        ]
    },
    {
        id: "rs-is-even",
        title: "is_even",
        effect: "jobs",
        purpose: "Check whether a trial number is even.",
        sample: "true",
        lines: [
            "fn is_even(n: i32) -> bool {",
            "    n % 2 == 0",
            "}"
        ]
    },
    {
        id: "rs-not-blank",
        title: "not_blank",
        effect: "jobs",
        purpose: "Check that a log field is not empty.",
        sample: "true",
        lines: [
            "fn not_blank(s: &str) -> bool {",
            "    !s.is_empty()",
            "}"
        ]
    },
    {
        id: "rs-clear-vec",
        title: "clear_vec",
        effect: "gc",
        purpose: "Empty a sample buffer.",
        sample: "[]",
        lines: [
            "fn clear_vec(v: &mut Vec<i32>) {",
            "    v.clear();",
            "}"
        ]
    },
    {
        id: "rs-drop-last",
        title: "drop_last",
        effect: "gc",
        purpose: "Remove the newest sample.",
        sample: "[1, 2]",
        lines: [
            "fn drop_last(v: &mut Vec<i32>) {",
            "    v.pop();",
            "}"
        ]
    },
    {
      id: "rs-batch-count",
      title: "batch_count",
      effect: "flood",
      purpose: "Work out how many batches a set of records needs.",
      sample: "3",
      lines: [
        "fn batch_count(n: usize, k: usize) -> usize {",
        "    n.div_ceil(k)",
        "}"
      ]
    },
    {
      id: "rs-chunk",
      title: "chunk",
      effect: "flood",
      purpose: "Split a buffer of record ids into fixed-size batches for validation.",
      sample: "[[1, 2], [3, 4], [5]]",
      lines: [
        "fn chunk(v: &[u8], n: usize) -> Vec<Vec<u8>> {",
        "    let mut out = Vec::new();",
        "    for c in v.chunks(n) {",
        "        out.push(c.to_vec());",
        "    }",
        "    out",
        "}"
      ]
    },
    {
      id: "rs-deal",
      title: "deal",
      effect: "flood",
      purpose: "Deal simulator inputs round-robin into groups, one per worker.",
      sample: "[[1, 3, 5], [2, 4]]",
      lines: [
        "fn deal(v: &[u8], k: usize) -> Vec<Vec<u8>> {",
        "    let mut out = vec![Vec::new(); k];",
        "    for (i, x) in v.iter().enumerate() {",
        "        out[i % k].push(*x);",
        "    }",
        "    out",
        "}"
      ]
    },
    {
      id: "rs-pack",
      title: "pack",
      effect: "flood",
      purpose: "Pack record sizes into batches that stay under a limit.",
      sample: "[[4, 3], [5, 2], [6]]",
      lines: [
        "fn pack(s: &[u32], n: u32) -> Vec<Vec<u32>> {",
        "    let mut out: Vec<Vec<u32>> = Vec::new();",
        "    let mut sum = 0;",
        "    for &x in s {",
        "        if out.is_empty() || sum + x > n {",
        "            out.push(Vec::new());",
        "            sum = 0;",
        "        }",
        "        out.last_mut().unwrap().push(x);",
        "        sum += x;",
        "    }",
        "    out",
        "}"
      ]
    },
    {
      id: "rs-spinner",
      title: "spinner",
      effect: "jitter",
      purpose: "Pick the spinner character for the current frame.",
      sample: "'/'",
      lines: [
        "fn spinner(tick: usize) -> char {",
        "    ['|', '/', '-', '\\\\'][tick % 4]",
        "}"
      ]
    },
    {
      id: "rs-bar",
      title: "bar",
      effect: "jitter",
      purpose: "Draw a ten-cell text progress bar for a validation run.",
      sample: "#####-----",
      lines: [
        "fn bar(done: usize, all: usize) -> String {",
        "    let n = (10 * done / all.max(1)).min(10);",
        "    let mut s = \"#\".repeat(n);",
        "    s.push_str(&\"-\".repeat(10 - n));",
        "    s",
        "}"
      ]
    },
    {
      id: "rs-blink",
      title: "blink",
      effect: "jitter",
      purpose: "Alternate between two labels every fifteen frames.",
      sample: "--",
      lines: [
        "fn blink(f: u32, a: &str, b: &str) -> String {",
        "    if (f / 15) % 2 == 0 {",
        "        a.to_string()",
        "    } else {",
        "        b.to_string()",
        "    }",
        "}"
      ]
    },
    {
      id: "rs-marquee",
      title: "marquee",
      effect: "jitter",
      purpose: "Scroll a status message across an eight-cell display.",
      sample: "CAN     ",
      lines: [
        "fn marquee(s: &str, tick: usize) -> String {",
        "    let mut ring: Vec<char> = vec![' '; 8];",
        "    ring.extend(s.chars());",
        "    let start = tick % ring.len();",
        "    ring.iter()",
        "        .cycle()",
        "        .skip(start)",
        "        .take(8)",
        "        .collect()",
        "}"
      ]
    },
    {
      id: "rs-drop-blank",
      title: "drop_blank",
      effect: "jobs",
      purpose: "Remove empty and whitespace-only lines from a record file.",
      sample: "[\"a\", \"b\"]",
      lines: [
        "fn drop_blank(l: &mut Vec<String>) {",
        "    l.retain(|s| !s.trim().is_empty());",
        "}"
      ]
    },
    {
      id: "rs-first-bad",
      title: "first_bad",
      effect: "jobs",
      purpose: "Find the index of the first record flagged ERR.",
      sample: "Some(1)",
      lines: [
        "fn first_bad(l: &[String]) -> Option<usize> {",
        "    for (i, s) in l.iter().enumerate() {",
        "        if s.contains(\"ERR\") {",
        "            return Some(i);",
        "        }",
        "    }",
        "    None",
        "}"
      ]
    },
    {
      id: "rs-clean",
      title: "clean",
      effect: "jobs",
      purpose: "Drop NaN, infinite and too-large readings from simulator input.",
      sample: "[1.5, 4.0]",
      lines: [
        "fn clean(v: &[f64], hi: f64) -> Vec<f64> {",
        "    v.iter()",
        "        .copied()",
        "        .filter(|x| x.is_finite() && *x <= hi)",
        "        .collect()",
        "}"
      ]
    },
    {
      id: "rs-dedupe",
      title: "dedupe",
      effect: "jobs",
      purpose: "Remove duplicate record ids, keeping the first of each.",
      sample: "[3, 1, 2]",
      lines: [
        "fn dedupe(v: &mut Vec<u32>) {",
        "    let mut seen: Vec<u32> = Vec::new();",
        "    v.retain(|x| {",
        "        let new = !seen.contains(x);",
        "        if new {",
        "            seen.push(*x);",
        "        }",
        "        new",
        "    });",
        "}"
      ]
    },
    {
      id: "rs-reset-buf",
      title: "reset_buf",
      effect: "gc",
      purpose: "Empty a scratch buffer and give back most of its memory.",
      sample: "len 0",
      lines: [
        "fn reset_buf(buf: &mut Vec<u8>) {",
        "    buf.clear();",
        "    buf.shrink_to(64);",
        "}"
      ]
    },
    {
      id: "rs-keep-last",
      title: "keep_last",
      effect: "gc",
      purpose: "Trim a log to its newest entries by dropping the oldest.",
      sample: "[\"c\", \"d\"]",
      lines: [
        "fn keep_last(l: &mut Vec<String>, n: usize) {",
        "    if l.len() > n {",
        "        let cut = l.len() - n;",
        "        l.drain(..cut);",
        "    }",
        "}"
      ]
    },
    {
      id: "rs-sweep",
      title: "sweep",
      effect: "gc",
      purpose: "Remove expired cache entries and report how many went.",
      sample: "2 (left [20, 30])",
      lines: [
        "fn sweep(c: &mut Vec<u64>, t: u64) -> usize {",
        "    let before = c.len();",
        "    c.retain(|exp| *exp > t);",
        "    before - c.len()",
        "}"
      ]
    },
    {
      id: "rs-evict",
      title: "evict",
      effect: "gc",
      purpose: "Evict the oldest cache entries until the cache fits its cap.",
      sample: "[(1, 30), (4, 40)]",
      lines: [
        "fn evict(c: &mut Vec<(u32, u64)>, n: usize) {",
        "    while c.len() > n {",
        "        let mut old = 0;",
        "        for i in 1..c.len() {",
        "            if c[i].1 < c[old].1 {",
        "                old = i;",
        "            }",
        "        }",
        "        c.remove(old);",
        "    }",
        "}"
      ]
    }
  ]
};
