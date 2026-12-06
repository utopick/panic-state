var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.java = {
  lang: "java", label: "Java", indent: 4,
  functions: [
    {
        id: "java-flood-half",
        effect: "flood",
        title: "half",
        purpose: "Find half of a batch size.",
        sample: "2",
        lines: [
            "static int half(int n) {",
            "    return n / 2;",
            "}"
        ]
    },
    {
        id: "java-flood-firstTwo",
        effect: "flood",
        title: "firstTwo",
        purpose: "Take the first two ids of a report.",
        sample: "[1, 2]",
        lines: [
            "static int[] firstTwo(int[] a) {",
            "    return Arrays.copyOf(a, 2);",
            "}"
        ]
    },
    {
        id: "java-jitter-flip",
        effect: "jitter",
        title: "flip",
        purpose: "Flip a status light between on and off.",
        sample: "false",
        lines: [
            "static boolean flip(boolean on) {",
            "    return !on;",
            "}"
        ]
    },
    {
        id: "java-jitter-wobble",
        effect: "jitter",
        title: "wobble",
        purpose: "Nudge a gauge needle on each refresh.",
        sample: "4",
        lines: [
            "static int wobble(int x, int n) {",
            "    return x + n % 3 - 1;",
            "}"
        ]
    },
    {
        id: "java-jobs-isDue",
        effect: "jobs",
        title: "isDue",
        purpose: "Check whether a ticket is due today.",
        sample: "true",
        lines: [
            "static boolean isDue(int day, int today) {",
            "    return day <= today;",
            "}"
        ]
    },
    {
        id: "java-jobs-nonBlank",
        effect: "jobs",
        title: "nonBlank",
        purpose: "Check that a form field is not empty.",
        sample: "true",
        lines: [
            "static boolean nonBlank(String s) {",
            "    return !s.isBlank();",
            "}"
        ]
    },
    {
        id: "java-gc-clearAll",
        effect: "gc",
        title: "clearAll",
        purpose: "Empty an audit log.",
        sample: "[]",
        lines: [
            "static void clearAll(List<String> log) {",
            "    log.clear();",
            "}"
        ]
    },
    {
        id: "java-gc-dropFirst",
        effect: "gc",
        title: "dropFirst",
        purpose: "Remove the oldest log entry if there is one.",
        sample: "[b, c]",
        lines: [
            "static void dropFirst(List<String> log) {",
            "    if (!log.isEmpty()) log.remove(0);",
            "}"
        ]
    },
    {
      id: "java-flood-batchCount",
      effect: "flood",
      title: "batchCount",
      purpose: "Count how many fixed-size batches a set of records needs.",
      sample: "4",
      lines: [
        "static int batchCount(int records, int size) {",
        "    return (records + size - 1) / size;",
        "}"
      ]
    },
    {
      id: "java-flood-batchSums",
      effect: "flood",
      title: "batchSums",
      purpose: "Sum invoice amounts in cents for each batch of n invoices.",
      sample: "[350, 115, 10]",
      lines: [
        "static long[] batchSums(long[] cents, int n) {",
        "    int rows = (cents.length + n - 1) / n;",
        "    long[] sums = new long[rows];",
        "    for (int i = 0; i < cents.length; i++) {",
        "        sums[i / n] += cents[i];",
        "    }",
        "    return sums;",
        "}"
      ]
    },
    {
      id: "java-flood-batchSizes",
      effect: "flood",
      title: "batchSizes",
      purpose: "List the size of every batch when n records are split by size.",
      sample: "[4, 4, 2]",
      lines: [
        "static int[] batchSizes(int n, int k) {",
        "    int[] out = new int[(n + k - 1) / k];",
        "    Arrays.fill(out, k);",
        "    int rest = n % k;",
        "    if (rest > 0) out[out.length - 1] = rest;",
        "    return out;",
        "}"
      ]
    },
    {
      id: "java-flood-splitIds",
      effect: "flood",
      title: "splitIds",
      purpose: "Split invoice ids into batches of at most n ids.",
      sample: "[[1, 2], [3, 4], [5]]",
      lines: [
        "static int[][] splitIds(int[] a, int n) {",
        "    int rows = (a.length + n - 1) / n;",
        "    int[][] b = new int[rows][];",
        "    for (int i = 0; i < rows; i++) {",
        "        int lo = i * n;",
        "        int hi = Math.min(lo + n, a.length);",
        "        b[i] = Arrays.copyOfRange(a, lo, hi);",
        "    }",
        "    return b;",
        "}"
      ]
    },
    {
      id: "java-jitter-blink",
      effect: "jitter",
      title: "blink",
      purpose: "Tell whether a status light is on during this frame.",
      sample: "false",
      lines: [
        "static boolean blink(int frame, int rate) {",
        "    return (frame / rate) % 2 == 0;",
        "}"
      ]
    },
    {
      id: "java-jitter-spin",
      effect: "jitter",
      title: "spin",
      purpose: "Build a status line with a spinner and growing dots.",
      sample: "/ Save.",
      lines: [
        "static String spin(int frame, String text) {",
        "    String marks = \"|/-+\";",
        "    char mark = marks.charAt(frame % 4);",
        "    String dots = \".\".repeat(frame / 4 % 4);",
        "    return mark + \" \" + text + dots;",
        "}"
      ]
    },
    {
      id: "java-jitter-bar",
      effect: "jitter",
      title: "bar",
      purpose: "Draw a text progress bar for processed records.",
      sample: "[######..] 75%",
      lines: [
        "static String bar(int done, int all, int w) {",
        "    int t = Math.max(all, 1);",
        "    int full = done * w / t;",
        "    String fill = \"#\".repeat(full);",
        "    fill += \".\".repeat(w - full);",
        "    int pct = done * 100 / t;",
        "    return \"[\" + fill + \"] \" + pct + \"%\";",
        "}"
      ]
    },
    {
      id: "java-jitter-scroll",
      effect: "jitter",
      title: "scroll",
      purpose: "Scroll a ticker text through a fixed-width window.",
      sample: "  SALE",
      lines: [
        "static String scroll(String s, int w, int f) {",
        "    String loop = s + \"   \";",
        "    int start = f % loop.length();",
        "    StringBuilder sb = new StringBuilder();",
        "    for (int i = 0; i < w; i++) {",
        "        int at = (start + i) % loop.length();",
        "        sb.append(loop.charAt(at));",
        "    }",
        "    return sb.toString();",
        "}"
      ]
    },
    {
      id: "java-jobs-dedupe",
      effect: "jobs",
      title: "dedupe",
      purpose: "Remove duplicate invoice ids, keeping the first.",
      sample: "[a, b]",
      lines: [
        "static List<String> dedupe(List<String> ids) {",
        "    return ids.stream().distinct().toList();",
        "}"
      ]
    },
    {
      id: "java-jobs-late",
      effect: "jobs",
      title: "late",
      purpose: "Pick the invoices whose due day is before today.",
      sample: "[5, 3]",
      lines: [
        "static List<Integer> late(int[] due, int t) {",
        "    List<Integer> out = new ArrayList<>();",
        "    for (int d : due) {",
        "        if (d < t) out.add(d);",
        "    }",
        "    return out;",
        "}"
      ]
    },
    {
      id: "java-jobs-firstSeen",
      effect: "jobs",
      title: "firstSeen",
      purpose: "Keep the first record for each id, in order.",
      sample: "[A, B, C]",
      lines: [
        "static List<String> firstSeen(String[] ids) {",
        "    Set<String> seen = new HashSet<>();",
        "    List<String> out = new ArrayList<>();",
        "    for (String id : ids) {",
        "        if (seen.add(id)) out.add(id);",
        "    }",
        "    return out;",
        "}"
      ]
    },
    {
      id: "java-jobs-pickDue",
      effect: "jobs",
      title: "pickDue",
      purpose: "Take up to n queued timestamps that are already due.",
      sample: "[1, 2]",
      lines: [
        "static int[] pickDue(int[] q, int t, int n) {",
        "    int[] out = new int[n];",
        "    int k = 0;",
        "    for (int x : q) {",
        "        if (k < n && x <= t) {",
        "            out[k++] = x;",
        "        }",
        "    }",
        "    return Arrays.copyOf(out, k);",
        "}"
      ]
    },
    {
      id: "java-gc-drop",
      effect: "gc",
      title: "drop",
      purpose: "Remove cache entries that expired and count the rest.",
      sample: "1",
      lines: [
        "static int drop(Map<String, Long> m, long t) {",
        "    m.values().removeIf(exp -> exp <= t);",
        "    return m.size();",
        "}"
      ]
    },
    {
      id: "java-gc-freeAll",
      effect: "gc",
      title: "freeAll",
      purpose: "Release every buffer and report how many bytes were freed.",
      sample: "35",
      lines: [
        "static long freeAll(List<byte[]> bufs) {",
        "    long freed = 0;",
        "    for (byte[] b : bufs) freed += b.length;",
        "    bufs.clear();",
        "    return freed;",
        "}"
      ]
    },
    {
      id: "java-gc-trimLog",
      effect: "gc",
      title: "trimLog",
      purpose: "Drop the oldest log lines until only n remain.",
      sample: "[c, d]",
      lines: [
        "static void trimLog(List<String> log, int n) {",
        "    while (log.size() > n) {",
        "        log.remove(0);",
        "    }",
        "}"
      ]
    },
    {
      id: "java-gc-sweep",
      effect: "gc",
      title: "sweep",
      purpose: "Compact a timestamp array, keeping entries younger than the ttl.",
      sample: "2 [8, 9, 0, 0, 0]",
      lines: [
        "static int sweep(long[] ts, long t, int ttl) {",
        "    int kept = 0;",
        "    for (int i = 0; i < ts.length; i++) {",
        "        if (t - ts[i] < ttl) {",
        "            ts[kept++] = ts[i];",
        "        }",
        "    }",
        "    Arrays.fill(ts, kept, ts.length, 0L);",
        "    return kept;",
        "}"
      ]
    }
  ]
};
