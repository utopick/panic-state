var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.go = {
  lang: "go", label: "Go", indent: 4,
  functions: [
    {
        id: "go-half",
        title: "half",
        effect: "flood",
        purpose: "Find half of a batch size.",
        sample: "2",
        lines: [
            "func half(n int) int {",
            "    return n / 2",
            "}"
        ]
    },
    {
        id: "go-pair",
        title: "pair",
        effect: "flood",
        purpose: "Bundle two ids into one batch.",
        sample: "[1 2]",
        lines: [
            "func pair(a, b int) []int {",
            "    return []int{a, b}",
            "}"
        ]
    },
    {
        id: "go-flip",
        title: "flip",
        effect: "jitter",
        purpose: "Flip a status light between on and off.",
        sample: "false",
        lines: [
            "func flip(on bool) bool {",
            "    return !on",
            "}"
        ]
    },
    {
        id: "go-wobble",
        title: "wobble",
        effect: "jitter",
        purpose: "Nudge a gauge on each refresh.",
        sample: "4",
        lines: [
            "func wobble(x, n int) int {",
            "    return x + n%3 - 1",
            "}"
        ]
    },
    {
        id: "go-is-even",
        title: "isEven",
        effect: "jobs",
        purpose: "Check whether an invoice number is even.",
        sample: "true",
        lines: [
            "func isEven(n int) bool {",
            "    return n%2 == 0",
            "}"
        ]
    },
    {
        id: "go-has-name",
        title: "hasName",
        effect: "jobs",
        purpose: "Check that a client name is not empty.",
        sample: "true",
        lines: [
            "func hasName(s string) bool {",
            "    return s != \"\"",
            "}"
        ]
    },
    {
        id: "go-clear-map",
        title: "clearMap",
        effect: "gc",
        purpose: "Empty a cache map.",
        sample: "map[]",
        lines: [
            "func clearMap(m map[string]int) {",
            "    clear(m)",
            "}"
        ]
    },
    {
        id: "go-reset-list",
        title: "resetList",
        effect: "gc",
        purpose: "Empty a list but keep its memory.",
        sample: "[]",
        lines: [
            "func resetList(a []int) []int {",
            "    return a[:0]",
            "}"
        ]
    },
    {
      id: "go-batch-count",
      title: "batchCount",
      effect: "flood",
      purpose: "Work out how many upload batches a manifest of this size needs.",
      sample: "3",
      lines: [
        "func batchCount(total, size int) int {",
        "    return (total + size - 1) / size",
        "}"
      ]
    },
    {
      id: "go-chunk-list",
      title: "chunkList",
      effect: "flood",
      purpose: "Split a file manifest into fixed-size upload batches.",
      sample: "[[a b] [c]]",
      lines: [
        "func chunkList(f []string, n int) [][]string {",
        "    var out [][]string",
        "    for i := 0; i < len(f); i += n {",
        "        end := min(i+n, len(f))",
        "        out = append(out, f[i:end])",
        "    }",
        "    return out",
        "}"
      ]
    },
    {
      id: "go-chunk-string",
      title: "chunkString",
      effect: "flood",
      purpose: "Cut a long checksum line into fixed-width pieces for the manifest.",
      sample: "[abc def g]",
      lines: [
        "func chunkString(s string, n int) []string {",
        "    var out []string",
        "    for len(s) > n {",
        "        out = append(out, s[:n])",
        "        s = s[n:]",
        "    }",
        "    return append(out, s)",
        "}"
      ]
    },
    {
      id: "go-pack-by-size",
      title: "packBySize",
      effect: "flood",
      purpose: "Pack file sizes into batches that stay under a byte limit.",
      sample: "[[4 3] [5 2] [6]]",
      lines: [
        "func packBySize(sz []int, lim int) [][]int {",
        "    var out [][]int",
        "    sum := 0",
        "    for _, s := range sz {",
        "        if len(out) == 0 || sum+s > lim {",
        "            out, sum = append(out, nil), 0",
        "        }",
        "        i := len(out) - 1",
        "        out[i] = append(out[i], s)",
        "        sum += s",
        "    }",
        "    return out",
        "}"
      ]
    },
    {
      id: "go-spinner",
      title: "spinner",
      effect: "jitter",
      purpose: "Pick the spinner character for the current frame while a scan runs.",
      sample: "/",
      lines: [
        "func spinner(tick int) string {",
        "    return string(\"|/-\\\\\"[tick%4])",
        "}"
      ]
    },
    {
      id: "go-progress-bar",
      title: "progressBar",
      effect: "jitter",
      purpose: "Draw a text progress bar for an upload from done and total counts.",
      sample: "####----",
      lines: [
        "func progressBar(done, total, w int) string {",
        "    if total <= 0 {",
        "        return strings.Repeat(\"-\", w)",
        "    }",
        "    n := min(w*done/total, w)",
        "    return strings.Repeat(\"#\", n) +",
        "        strings.Repeat(\"-\", w-n)",
        "}"
      ]
    },
    {
      id: "go-blink",
      title: "blink",
      effect: "jitter",
      purpose: "Alternate between two labels every fifteen frames to flag a stalled job.",
      sample: "--",
      lines: [
        "func blink(frame int, on, off string) string {",
        "    if (frame/15)%2 == 0 {",
        "        return on",
        "    }",
        "    return off",
        "}"
      ]
    },
    {
      id: "go-marquee",
      title: "marquee",
      effect: "jitter",
      purpose: "Scroll a status message across a fixed-width display one step per tick.",
      sample: "CAN ",
      lines: [
        "func marquee(s string, w, tick int) string {",
        "    if len(s) == 0 || w <= 0 {",
        "        return \"\"",
        "    }",
        "    pad := strings.Repeat(\" \", w)",
        "    loop := pad + s",
        "    start := tick % len(loop)",
        "    loop += loop",
        "    return loop[start : start+w]",
        "}"
      ]
    },
    {
      id: "go-is-new",
      title: "isNew",
      effect: "jobs",
      purpose: "Report whether a file key is new and remember it for next time.",
      sample: "true",
      lines: [
        "func isNew(m map[string]bool, k string) bool {",
        "    defer func() { m[k] = true }()",
        "    return !m[k]",
        "}"
      ]
    },
    {
      id: "go-next-job",
      title: "nextJob",
      effect: "jobs",
      purpose: "Return the first queued job that is not on the skip list.",
      sample: "2",
      lines: [
        "func nextJob(q []int, skip map[int]bool) int {",
        "    for _, j := range q {",
        "        if !skip[j] {",
        "            return j",
        "        }",
        "    }",
        "    return -1",
        "}"
      ]
    },
    {
      id: "go-first-error",
      title: "firstError",
      effect: "jobs",
      purpose: "Find the first ERROR line in an offline log.",
      sample: "ERROR b",
      lines: [
        "func firstError(l []string) string {",
        "    for _, s := range l {",
        "        if strings.Contains(s, \"ERROR\") {",
        "            return s",
        "        }",
        "    }",
        "    return \"\"",
        "}"
      ]
    },
    {
      id: "go-unique-errors",
      title: "uniqueErrors",
      effect: "jobs",
      purpose: "Keep each distinct ERROR message from a log once, in order.",
      sample: "[ERROR disk ERROR net]",
      lines: [
        "func uniqueErrors(lines []string) []string {",
        "    seen := map[string]bool{}",
        "    var out []string",
        "    for _, l := range lines {",
        "        i := strings.Index(l, \"ERROR\")",
        "        if i >= 0 && !seen[l[i:]] {",
        "            seen[l[i:]] = true",
        "            out = append(out, l[i:])",
        "        }",
        "    }",
        "    return out",
        "}"
      ]
    },
    {
      id: "go-reset-buf",
      title: "resetBuf",
      effect: "gc",
      purpose: "Zero a scratch buffer and hand it back empty for reuse.",
      sample: "[]",
      lines: [
        "func resetBuf(b []byte) []byte {",
        "    clear(b)",
        "    return b[:0]",
        "}"
      ]
    },
    {
      id: "go-sweep",
      title: "sweep",
      effect: "gc",
      purpose: "Delete cache entries whose expiry time has passed.",
      sample: "map[b:20]",
      lines: [
        "func sweep(m map[string]int, now int) {",
        "    for k, exp := range m {",
        "        if exp <= now {",
        "            delete(m, k)",
        "        }",
        "    }",
        "}"
      ]
    },
    {
      id: "go-keep-last",
      title: "keepLast",
      effect: "gc",
      purpose: "Trim a log to its newest entries and release the old backing array.",
      sample: "[c d]",
      lines: [
        "func keepLast(log []string, n int) []string {",
        "    if len(log) <= n {",
        "        return log",
        "    }",
        "    out := make([]string, n)",
        "    copy(out, log[len(log)-n:])",
        "    return out",
        "}"
      ]
    },
    {
      id: "go-evict-oldest",
      title: "evictOldest",
      effect: "gc",
      purpose: "Evict the oldest cache entries until the cache fits its size cap.",
      sample: "map[a:30 d:40]",
      lines: [
        "func evictOldest(m map[string]int, n int) {",
        "    for len(m) > n {",
        "        oldest, first := \"\", true",
        "        for k, t := range m {",
        "            if first || t < m[oldest] {",
        "                oldest, first = k, false",
        "            }",
        "        }",
        "        delete(m, oldest)",
        "    }",
        "}"
      ]
    }
  ]
};
