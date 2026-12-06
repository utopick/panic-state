var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.c = {
    lang: "c", label: "C", indent: 4,
    functions: [
        {
            id: "c-half-len",
            title: "half_len",
            effect: "flood",
            purpose: "Find half of a payload length.",
            sample: "2",
            lines: [
                "int half_len(int n) {",
                "    return n / 2;",
                "}"
            ]
        },
        {
            id: "c-next-seq",
            title: "next_seq",
            effect: "flood",
            purpose: "Work out the next packet number.",
            sample: "5",
            lines: [
                "int next_seq(int seq) {",
                "    return seq + 1;",
                "}"
            ]
        },
        {
            id: "c-flip",
            title: "flip",
            effect: "jitter",
            purpose: "Flip a status led between on and off.",
            sample: "0",
            lines: [
                "int flip(int on) {",
                "    return !on;",
                "}"
            ]
        },
        {
            id: "c-wobble",
            title: "wobble",
            effect: "jitter",
            purpose: "Nudge a display value on each tick.",
            sample: "4",
            lines: [
                "int wobble(int x, int n) {",
                "    return x + n % 3 - 1;",
                "}"
            ]
        },
        {
            id: "c-is-even",
            title: "is_even",
            effect: "jobs",
            purpose: "Check whether a record number is even.",
            sample: "1",
            lines: [
                "int is_even(int n) {",
                "    return n % 2 == 0;",
                "}"
            ]
        },
        {
            id: "c-not-zero",
            title: "not_zero",
            effect: "jobs",
            purpose: "Skip a reading that is zero.",
            sample: "1",
            lines: [
                "int not_zero(int n) {",
                "    return n != 0;",
                "}"
            ]
        },
        {
            id: "c-clear-slot",
            title: "clear_slot",
            effect: "gc",
            purpose: "Zero one table slot.",
            sample: "0",
            lines: [
                "void clear_slot(int *p) {",
                "    *p = 0;",
                "}"
            ]
        },
        {
            id: "c-free-buf",
            title: "free_buf",
            effect: "gc",
            purpose: "Give a buffer back to the heap.",
            sample: "(freed)",
            lines: [
                "void free_buf(char *p) {",
                "    free(p);",
                "}"
            ]
        },
        {
            id: "c-packet-count",
            title: "packet_count",
            effect: "flood",
            purpose: "Work out how many fixed-size packets a payload needs.",
            sample: "4 (100 bytes, mtu 32)",
            lines: [
                "size_t packet_count(size_t len, size_t mtu) {",
                "    return (len + mtu - 1) / mtu;",
                "}"
            ]
        },
        {
            id: "c-take-chunk",
            title: "take_chunk",
            effect: "flood",
            purpose: "Copy the next chunk of a byte stream into a fixed-size buffer.",
            sample: "4, dst = {1, 2, 3, 4}",
            lines: [
                "size_t take_chunk(const uint8_t *src,",
                "    size_t left, uint8_t *dst, size_t cap) {",
                "    size_t n = left < cap ? left : cap;",
                "    memcpy(dst, src, n);",
                "    return n;",
                "}"
            ]
        },
        {
            id: "c-pack-pairs",
            title: "pack_pairs",
            effect: "flood",
            purpose: "Pack a byte stream into 16-bit words, two bytes at a time.",
            sample: "2, out = {0x0102, 0x0304}",
            lines: [
                "size_t pack_pairs(const uint8_t *in, size_t n,",
                "                  uint16_t *out) {",
                "    size_t w = 0;",
                "    for (size_t i = 0; i + 1 < n; i += 2) {",
                "        out[w++] = (in[i] << 8) | in[i + 1];",
                "    }",
                "    return w;",
                "}"
            ]
        },
        {
            id: "c-batch-totals",
            title: "batch_totals",
            effect: "flood",
            purpose: "Sum sensor readings in batches of a fixed size.",
            sample: "3, out = {6, 15, 7}",
            lines: [
                "size_t batch_totals(const uint16_t *r,",
                "    size_t n, uint32_t *out, size_t per) {",
                "    size_t batches = 0;",
                "    for (size_t i = 0; i < n; i += per) {",
                "        uint32_t sum = 0;",
                "        for (size_t j = 0; j < per; j++) {",
                "            if (i + j < n) sum += r[i + j];",
                "        }",
                "        out[batches++] = sum;",
                "    }",
                "    return batches;",
                "}"
            ]
        },
        {
            id: "c-spin-char",
            title: "spin_char",
            effect: "jitter",
            purpose: "Pick the next spinner character from the frame number.",
            sample: "'/' (frame 5)",
            lines: [
                "char spin_char(unsigned frame) {",
                "    static const char marks[] = \"|/-+\";",
                "    return marks[frame % 4];",
                "}"
            ]
        },
        {
            id: "c-blink-led",
            title: "blink_led",
            effect: "jitter",
            purpose: "Turn an indicator LED on and off every few ticks.",
            sample: "0 (tick 7, period 5)",
            lines: [
                "uint8_t blink_led(unsigned t, unsigned half) {",
                "    unsigned phase = t % (half * 2);",
                "    if (phase < half) {",
                "        return 1;",
                "    }",
                "    return 0;",
                "}"
            ]
        },
        {
            id: "c-draw-bar",
            title: "draw_bar",
            effect: "jitter",
            purpose: "Render a text progress bar from a percentage.",
            sample: "\"####....\"",
            lines: [
                "void draw_bar(char *out, int width, int pct) {",
                "    int fill = width * pct / 100;",
                "    for (int i = 0; i < width; i++) {",
                "        out[i] = i < fill ? '#' : '.';",
                "    }",
                "    out[width] = '\\0';",
                "}"
            ]
        },
        {
            id: "c-scroll-text",
            title: "scroll_text",
            effect: "jitter",
            purpose: "Scroll a message across a fixed-width display.",
            sample: "\"LLO     \"",
            lines: [
                "void scroll_text(char *out, const char *msg,",
                "                 int width, unsigned frame) {",
                "    int len = (int)strlen(msg);",
                "    unsigned span = (unsigned)(len + width);",
                "    int start = (int)(frame % span);",
                "    for (int i = 0; i < width; i++) {",
                "        int at = start + i - width;",
                "        int ok = at >= 0 && at < len;",
                "        out[i] = ok ? msg[at] : ' ';",
                "    }",
                "    out[width] = '\\0';",
                "}"
            ]
        },
        {
            id: "c-skip-reading",
            title: "skip_reading",
            effect: "jobs",
            purpose: "Decide whether a sensor reading is invalid or a repeat.",
            sample: "1 (raw 4095)",
            lines: [
                "int skip_reading(int v, int last) {",
                "    return v <= 0 || v >= 4095 || v == last;",
                "}"
            ]
        },
        {
            id: "c-dedupe-runs",
            title: "dedupe_runs",
            effect: "jobs",
            purpose: "Collapse runs of repeated readings in place.",
            sample: "3, v = {3, 5, 3}",
            lines: [
                "size_t dedupe_runs(int *v, size_t n) {",
                "    size_t w = n ? 1 : 0;",
                "    for (size_t i = 1; i < n; i++) {",
                "        if (v[i] != v[w - 1]) v[w++] = v[i];",
                "    }",
                "    return w;",
                "}"
            ]
        },
        {
            id: "c-drop-id",
            title: "drop_id",
            effect: "jobs",
            purpose: "Filter every copy of one id out of a job queue.",
            sample: "2, q = {2, 3}",
            lines: [
                "size_t drop_id(uint8_t *q, size_t n, int id) {",
                "    size_t w = 0;",
                "    for (size_t i = 0; i < n; i++) {",
                "        if (q[i] != id) q[w++] = q[i];",
                "    }",
                "    return w;",
                "}"
            ]
        },
        {
            id: "c-cull-queue",
            title: "cull_queue",
            effect: "jobs",
            purpose: "Drop queued jobs that are already on the done list.",
            sample: "3, ids = {1, 3, 5}",
            lines: [
                "size_t cull_queue(uint8_t *ids, size_t n,",
                "    const uint8_t *done, size_t nd) {",
                "    size_t w = 0;",
                "    for (size_t i = 0; i < n; i++) {",
                "        int skip = 0;",
                "        for (size_t j = 0; j < nd; j++) {",
                "            skip |= ids[i] == done[j];",
                "        }",
                "        if (!skip) ids[w++] = ids[i];",
                "    }",
                "    return w;",
                "}"
            ]
        },
        {
            id: "c-clear-buffer",
            title: "clear_buffer",
            effect: "gc",
            purpose: "Zero a whole buffer before it is reused.",
            sample: "all 8 bytes are 0",
            lines: [
                "void clear_buffer(uint8_t *buf, size_t len) {",
                "    memset(buf, 0, len);",
                "}"
            ]
        },
        {
            id: "c-ring-reset",
            title: "ring_reset",
            effect: "gc",
            purpose: "Empty a ring buffer and rewind its head and tail.",
            sample: "head = 0, tail = 0",
            lines: [
                "void ring_reset(uint8_t *buf, size_t cap,",
                "                size_t *head, size_t *tail) {",
                "    memset(buf, 0, cap);",
                "    *head = 0;",
                "    *tail = 0;",
                "}"
            ]
        },
        {
            id: "c-wipe-unused",
            title: "wipe_unused",
            effect: "gc",
            purpose: "Zero the unused tail of a buffer after a short read.",
            sample: "bytes 3..7 are now 0",
            lines: [
                "void wipe_unused(uint8_t *buf, size_t cap,",
                "                 size_t used) {",
                "    if (used < cap) {",
                "        memset(buf + used, 0, cap - used);",
                "    }",
                "}"
            ]
        },
        {
            id: "c-expire-slots",
            title: "expire_slots",
            effect: "gc",
            purpose: "Free table slots whose timestamps are older than the limit.",
            sample: "2, stamps = {0, 0, 900, 0}",
            lines: [
                "size_t expire_slots(uint32_t *ts, size_t n,",
                "    uint32_t now, uint32_t ttl) {",
                "    size_t freed = 0;",
                "    for (size_t i = 0; i < n; i++) {",
                "        if (ts[i] != 0 && now - ts[i] > ttl) {",
                "            ts[i] = 0;",
                "            freed++;",
                "        }",
                "    }",
                "    return freed;",
                "}"
            ]
        }
    ]
};
