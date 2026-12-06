var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.python = {
    lang: "python", label: "Python", indent: 4,
    functions: [
        {
            id: "py-first-two",
            title: "first_two",
            effect: "flood",
            purpose: "Take the first two names for a study pair.",
            sample: "['Ana', 'Ben']",
            lines: [
                "def first_two(names):",
                "    return names[:2]"
            ]
        },
        {
            id: "py-split-half",
            title: "half",
            effect: "flood",
            purpose: "Find the middle of a class roster.",
            sample: "2",
            lines: [
                "def half(names):",
                "    return len(names) // 2"
            ]
        },
        {
            id: "py-flip",
            title: "flip",
            effect: "jitter",
            purpose: "Flip the cursor between shown and hidden.",
            sample: "False",
            lines: [
                "def flip(on):",
                "    return not on"
            ]
        },
        {
            id: "py-wobble",
            title: "wobble",
            effect: "jitter",
            purpose: "Nudge a number up or down on each tick.",
            sample: "4",
            lines: [
                "def wobble(x, n):",
                "    return x + n % 3 - 1"
            ]
        },
        {
            id: "py-evens",
            title: "evens",
            effect: "jobs",
            purpose: "Keep only the even seat numbers.",
            sample: "[2, 4]",
            lines: [
                "def evens(nums):",
                "    return [n for n in nums if n % 2 == 0]"
            ]
        },
        {
            id: "py-no-blanks",
            title: "no_blanks",
            effect: "jobs",
            purpose: "Drop empty names from the sign-up sheet.",
            sample: "['Ana', 'Ben']",
            lines: [
                "def no_blanks(names):",
                "    return [n for n in names if n]"
            ]
        },
        {
            id: "py-clear-list",
            title: "clear_list",
            effect: "gc",
            purpose: "Wipe the whiteboard list clean.",
            sample: "[]",
            lines: [
                "def clear_list(items):",
                "    items.clear()"
            ]
        },
        {
            id: "py-drop-last",
            title: "drop_last",
            effect: "gc",
            purpose: "Remove the newest answer if there is one.",
            sample: "[1, 2]",
            lines: [
                "def drop_last(items):",
                "    if items:",
                "        items.pop()"
            ]
        },
        {
            id: "py-chunk-roster",
            title: "chunk_roster",
            effect: "flood",
            purpose: "Split a class roster into fixed-size study groups.",
            sample: "[['Ana', 'Ben'], ['Cy', 'Dee']]",
            lines: [
                "def chunk_roster(names, n):",
                "    return [names[i:i + n]",
                "            for i in range(0, len(names), n)]"
            ]
        },
        {
            id: "py-pad-groups",
            title: "pad_groups",
            effect: "flood",
            purpose: "Split names into equal groups and pad the last one with a filler.",
            sample: "[['Ana', 'Ben'], ['Cy', '-']]",
            lines: [
                "def pad_groups(names, size, filler='-'):",
                "    groups = []",
                "    for i in range(0, len(names), size):",
                "        group = list(names[i:i + size])",
                "        while len(group) < size:",
                "            group.append(filler)",
                "        groups.append(group)",
                "    return groups"
            ]
        },
        {
            id: "py-sheet-pages",
            title: "sheet_pages",
            effect: "flood",
            purpose: "Cut a list of answers into pages of a fixed length.",
            sample: "[['A', 'B'], ['C', 'D'], ['E']]",
            lines: [
                "def sheet_pages(items, size):",
                "    pages = []",
                "    i = 0",
                "    while i < len(items):",
                "        pages.append(items[i:i + size])",
                "        i += size",
                "    return pages"
            ]
        },
        {
            id: "py-batch-scores",
            title: "batch_scores",
            effect: "flood",
            purpose: "Pack student scores into upload batches that never pass a point limit.",
            sample: "[['Ana'], ['Ben', 'Cy'], ['Dee']]",
            lines: [
                "def batch_scores(records, limit):",
                "    batches = []",
                "    current = []",
                "    total = 0",
                "    for name, score in records:",
                "        if total + score > limit and current:",
                "            batches.append(current)",
                "            current, total = [], 0",
                "        current.append(name)",
                "        total += score",
                "    if current:",
                "        batches.append(current)",
                "    return batches"
            ]
        },
        {
            id: "py-blink-cursor",
            title: "blink_cursor",
            effect: "jitter",
            purpose: "Blink a text cursor on and off as the frame counter advances.",
            sample: "' '",
            lines: [
                "def blink_cursor(frame, rate=15):",
                "    on = (frame // rate) % 2 == 0",
                "    return '_' if on else ' '"
            ]
        },
        {
            id: "py-grading-spinner",
            title: "grading_spinner",
            effect: "jitter",
            purpose: "Show a spinning mark and growing dots next to a status label.",
            sample: "'/ Grading.'",
            lines: [
                "def grading_spinner(label, frame):",
                "    marks = '|/-+'",
                "    mark = marks[frame % len(marks)]",
                "    dots = '.' * (frame // 4 % 4)",
                "    return mark + ' ' + label + dots"
            ]
        },
        {
            id: "py-loading-bar",
            title: "loading_bar",
            effect: "jitter",
            purpose: "Bounce a single block back and forth along a loading bar.",
            sample: "'[....#...]'",
            lines: [
                "def loading_bar(frame, width=8):",
                "    pos = frame % (width * 2 - 2)",
                "    if pos >= width:",
                "        pos = width * 2 - 2 - pos",
                "    cells = ['.'] * width",
                "    cells[pos] = '#'",
                "    return '[' + ''.join(cells) + ']'"
            ]
        },
        {
            id: "py-scoreboard-line",
            title: "scoreboard_line",
            effect: "jitter",
            purpose: "Draw a score bar with a star that blinks for top students.",
            sample: "'Ana   #########  *'",
            lines: [
                "def scoreboard_line(name, score, frame):",
                "    on = (frame // 10) % 2 == 0",
                "    star = '*' if on else ' '",
                "    bar_len = min(score // 10, 10)",
                "    bar = '#' * bar_len",
                "    if score >= 100 and frame % 20 < 10:",
                "        bar = bar.replace('#', '=')",
                "    text = name.ljust(5) + ' ' + bar.ljust(10)",
                "    if score >= 90:",
                "        text += ' ' + star",
                "    return text.rstrip()"
            ]
        },
        {
            id: "py-unique-names",
            title: "unique_names",
            effect: "jobs",
            purpose: "Remove duplicate student names after tidying their spelling.",
            sample: "['Ana', 'Ben']",
            lines: [
                "def unique_names(names):",
                "    tidy = [n.strip().title() for n in names]",
                "    return list(dict.fromkeys(tidy))"
            ]
        },
        {
            id: "py-passing-scores",
            title: "passing_scores",
            effect: "jobs",
            purpose: "Keep only the students whose score reaches the cutoff.",
            sample: "{'Ana': 72}",
            lines: [
                "def passing_scores(scores, cutoff=60):",
                "    passed = {}",
                "    for name, score in scores.items():",
                "        if score >= cutoff:",
                "            passed[name] = score",
                "    return passed"
            ]
        },
        {
            id: "py-best-attempts",
            title: "best_attempts",
            effect: "jobs",
            purpose: "Collapse repeated quiz attempts into each student's best score.",
            sample: "[('Ana', 9), ('Ben', 7)]",
            lines: [
                "def best_attempts(attempts):",
                "    best = {}",
                "    for name, score in attempts:",
                "        if score > best.get(name, -1):",
                "            best[name] = score",
                "    return sorted(best.items())"
            ]
        },
        {
            id: "py-next-grading-batch",
            title: "next_grading_batch",
            effect: "jobs",
            purpose: "Pick the next jobs to grade, skipping finished and empty submissions.",
            sample: "([1, 4], [2])",
            lines: [
                "def next_grading_batch(queue, done, limit=3):",
                "    batch = []",
                "    skipped = []",
                "    for job in queue:",
                "        if job['id'] in done:",
                "            continue",
                "        if not job.get('answer'):",
                "            skipped.append(job['id'])",
                "            continue",
                "        if len(batch) < limit:",
                "            batch.append(job)",
                "    return [j['id'] for j in batch], skipped"
            ]
        },
        {
            id: "py-clear-old-answers",
            title: "clear_old_answers",
            effect: "gc",
            purpose: "Drop the oldest cached answers until only a few remain.",
            sample: "[3, 4]",
            lines: [
                "def clear_old_answers(cache, keep=20):",
                "    while len(cache) > keep:",
                "        cache.pop(0)",
                "    return cache"
            ]
        },
        {
            id: "py-drop-expired-quizzes",
            title: "drop_expired_quizzes",
            effect: "gc",
            purpose: "Delete open quizzes whose deadline has passed and count them.",
            sample: "1",
            lines: [
                "def drop_expired_quizzes(due, now):",
                "    stale = [q for q in due if due[q] <= now]",
                "    for q in stale:",
                "        del due[q]",
                "    return len(stale)"
            ]
        },
        {
            id: "py-trim-leaderboard",
            title: "trim_leaderboard",
            effect: "gc",
            purpose: "Remove everyone below the top of the leaderboard.",
            sample: "['Ben', 'Dee']",
            lines: [
                "def trim_leaderboard(board, keep=3):",
                "    order = sorted(board, key=board.get)[::-1]",
                "    for name in order[keep:]:",
                "        del board[name]",
                "    return order[keep:]"
            ]
        },
        {
            id: "py-sweep-cache",
            title: "sweep_cache",
            effect: "gc",
            purpose: "Evict stale or long-idle cache entries and reset the hit counters.",
            sample: "2",
            lines: [
                "def sweep_cache(cache, now, ttl=300):",
                "    removed = 0",
                "    half = ttl // 2",
                "    for key in list(cache):",
                "        entry = cache[key]",
                "        age = now - entry['time']",
                "        idle = not entry['hits']",
                "        if age > ttl or (idle and age > half):",
                "            del cache[key]",
                "            removed += 1",
                "        else:",
                "            entry['hits'] = 0",
                "    return removed"
            ]
        }
    ]
};
