var PS = window.PS = window.PS || {}; PS.PACKS = PS.PACKS || {};
PS.PACKS.javascript = {
  lang: "javascript", label: "JavaScript", indent: 2,
  functions: [
    {
        id: "js-flood-firstTwo",
        effect: "flood",
        title: "firstTwo",
        purpose: "Take the first two items of a cart.",
        sample: "[1,2]",
        lines: [
            "function firstTwo(items) {",
            "  return items.slice(0, 2);",
            "}"
        ]
    },
    {
        id: "js-flood-pair",
        effect: "flood",
        title: "pair",
        purpose: "Bundle two items into one batch.",
        sample: "[1,2]",
        lines: [
            "function pair(a, b) {",
            "  return [a, b];",
            "}"
        ]
    },
    {
        id: "js-jitter-flip",
        effect: "jitter",
        title: "flip",
        purpose: "Flip a banner between on and off.",
        sample: "false",
        lines: [
            "function flip(on) {",
            "  return !on;",
            "}"
        ]
    },
    {
        id: "js-jitter-wobble",
        effect: "jitter",
        title: "wobble",
        purpose: "Nudge a logo position on each frame.",
        sample: "4",
        lines: [
            "function wobble(x, n) {",
            "  return x + (n % 3) - 1;",
            "}"
        ]
    },
    {
        id: "js-jobs-evens",
        effect: "jobs",
        title: "evens",
        purpose: "Keep only the even order numbers.",
        sample: "[2,4]",
        lines: [
            "const evens = a => a.filter(n => n % 2 === 0);"
        ]
    },
    {
        id: "js-jobs-compact",
        effect: "jobs",
        title: "compact",
        purpose: "Drop empty values from a signup list.",
        sample: "[\"a\",\"b\"]",
        lines: [
            "const compact = a => a.filter(Boolean);"
        ]
    },
    {
        id: "js-gc-clearList",
        effect: "gc",
        title: "clearList",
        purpose: "Empty a list in place.",
        sample: "[]",
        lines: [
            "function clearList(list) {",
            "  list.length = 0;",
            "}"
        ]
    },
    {
        id: "js-gc-dropLast",
        effect: "gc",
        title: "dropLast",
        purpose: "Remove the newest item from a list.",
        sample: "[1,2]",
        lines: [
            "function dropLast(list) {",
            "  list.pop();",
            "}"
        ]
    },
    {
      id: "js-flood-sliceBatch",
      effect: "flood",
      title: "sliceBatch",
      purpose: "Take one fixed-size batch of cart items by its number.",
      sample: "[3,4]",
      lines: [
        "function sliceBatch(items, n, k) {",
        "  return items.slice(n * k, (n + 1) * k);",
        "}"
      ]
    },
    {
      id: "js-flood-chunkCart",
      effect: "flood",
      title: "chunkCart",
      purpose: "Split cart items into fixed-size shipping boxes.",
      sample: "[[1,2],[3]]",
      lines: [
        "function chunkCart(items, n) {",
        "  const boxes = [];",
        "  for (let i = 0; i < items.length; i += n) {",
        "    boxes.push(items.slice(i, i + n));",
        "  }",
        "  return boxes;",
        "}"
      ]
    },
    {
      id: "js-flood-paginate",
      effect: "flood",
      title: "paginate",
      purpose: "Cut a product list into pages and return one page.",
      sample: "{\"rows\":[3,4],\"page\":2,\"pages\":3}",
      lines: [
        "function paginate(list, page, size) {",
        "  const start = (page - 1) * size;",
        "  const end = start + size;",
        "  const rows = list.slice(start, end);",
        "  const pages = Math.ceil(list.length / size);",
        "  return { rows, page, pages };",
        "}"
      ]
    },
    {
      id: "js-flood-batchByWeight",
      effect: "flood",
      title: "batchByWeight",
      purpose: "Pack cart items into parcels that stay under a weight limit.",
      sample: "[[\"a\",\"b\"],[\"c\"]]",
      lines: [
        "function batchByWeight(items, limit) {",
        "  const batches = [[]];",
        "  let weight = 0;",
        "  for (const item of items) {",
        "    if (weight && weight + item.kg > limit) {",
        "      batches.push([]);",
        "      weight = 0;",
        "    }",
        "    batches.at(-1).push(item.sku);",
        "    weight += item.kg;",
        "  }",
        "  return batches;",
        "}"
      ]
    },
    {
      id: "js-jitter-blink",
      effect: "jitter",
      title: "blink",
      purpose: "Tell whether a cursor should be visible on this frame.",
      sample: "false",
      lines: [
        "function blink(frame, rate) {",
        "  return Math.floor(frame / rate) % 2 === 0;",
        "}"
      ]
    },
    {
      id: "js-jitter-spinnerLabel",
      effect: "jitter",
      title: "spinnerLabel",
      purpose: "Build a loading label with a spinner and growing dots.",
      sample: "\"/ Saving.\"",
      lines: [
        "function spinnerLabel(frame, text) {",
        "  const marks = [\"|\", \"/\", \"-\", \"+\"];",
        "  const mark = marks[frame % marks.length];",
        "  const dots = \".\".repeat((frame >> 2) % 4);",
        "  return mark + \" \" + text + dots;",
        "}"
      ]
    },
    {
      id: "js-jitter-progressBar",
      effect: "jitter",
      title: "progressBar",
      purpose: "Draw a text progress bar with a percentage.",
      sample: "\"[######..] 75%\"",
      lines: [
        "function progressBar(done, total, w) {",
        "  const ratio = total ? done / total : 0;",
        "  const n = Math.round(ratio * w);",
        "  const bar = \"#\".repeat(n).padEnd(w, \".\");",
        "  const pct = Math.round(ratio * 100);",
        "  return \"[\" + bar + \"] \" + pct + \"%\";",
        "}"
      ]
    },
    {
      id: "js-jitter-marquee",
      effect: "jitter",
      title: "marquee",
      purpose: "Scroll a banner text through a fixed-width window.",
      sample: "\"  SALE\"",
      lines: [
        "function marquee(text, width, frame) {",
        "  const gap = \"   \";",
        "  const loop = text + gap;",
        "  const start = frame % loop.length;",
        "  let out = \"\";",
        "  for (let i = 0; i < width; i++) {",
        "    out += loop[(start + i) % loop.length];",
        "  }",
        "  return out;",
        "}"
      ]
    },
    {
      id: "js-jobs-dedupeSkus",
      effect: "jobs",
      title: "dedupeSkus",
      purpose: "Remove duplicate SKUs from a cart, keeping the first.",
      sample: "[\"a\",\"b\"]",
      lines: [
        "function dedupeSkus(skus) {",
        "  return [...new Set(skus)];",
        "}"
      ]
    },
    {
      id: "js-jobs-inStockOnly",
      effect: "jobs",
      title: "inStockOnly",
      purpose: "Keep only cart items the warehouse can fully supply.",
      sample: "[\"b\"]",
      lines: [
        "function inStockOnly(items, stock) {",
        "  return items.filter((item) => {",
        "    return (stock[item.sku] || 0) >= item.qty;",
        "  });",
        "}"
      ]
    },
    {
      id: "js-jobs-uniqueEvents",
      effect: "jobs",
      title: "uniqueEvents",
      purpose: "Drop events whose id was already handled.",
      sample: "[1,2,3]",
      lines: [
        "function uniqueEvents(events) {",
        "  const seen = new Set();",
        "  return events.filter((e) => {",
        "    if (seen.has(e.id)) return false;",
        "    seen.add(e.id);",
        "    return true;",
        "  });",
        "}"
      ]
    },
    {
      id: "js-jobs-takeReady",
      effect: "jobs",
      title: "takeReady",
      purpose: "Split a job queue into jobs to run now and jobs to keep waiting.",
      sample: "{\"ready\":[\"a\"],\"waiting\":[\"b\",\"c\"]}",
      lines: [
        "function takeReady(queue, now, limit) {",
        "  const ready = [];",
        "  const waiting = [];",
        "  for (const job of queue) {",
        "    const due = job.runAt <= now;",
        "    if (due && ready.length < limit) {",
        "      ready.push(job);",
        "    } else {",
        "      waiting.push(job);",
        "    }",
        "  }",
        "  return { ready, waiting };",
        "}"
      ]
    },
    {
      id: "js-gc-clearCart",
      effect: "gc",
      title: "clearCart",
      purpose: "Empty a cart and reset its total.",
      sample: "{\"items\":[],\"total\":0}",
      lines: [
        "function clearCart(cart) {",
        "  cart.items.length = 0;",
        "  cart.total = 0;",
        "}"
      ]
    },
    {
      id: "js-gc-pruneExpired",
      effect: "gc",
      title: "pruneExpired",
      purpose: "Delete cache entries that have passed their expiry time.",
      sample: "1",
      lines: [
        "function pruneExpired(cache, now) {",
        "  for (const [key, e] of cache) {",
        "    if (e.expires <= now) cache.delete(key);",
        "  }",
        "  return cache.size;",
        "}"
      ]
    },
    {
      id: "js-gc-trimHistory",
      effect: "gc",
      title: "trimHistory",
      purpose: "Keep only the newest entries of an undo history.",
      sample: "[3,4,5]",
      lines: [
        "function trimHistory(history, max) {",
        "  const extra = history.length - max;",
        "  if (extra > 0) history.splice(0, extra);",
        "  return history;",
        "}"
      ]
    },
    {
      id: "js-gc-disposeWidget",
      effect: "gc",
      title: "disposeWidget",
      purpose: "Detach listeners, stop the timer and remove a widget.",
      sample: "2",
      lines: [
        "function disposeWidget(widget) {",
        "  let removed = 0;",
        "  for (const [type, fn] of widget.listeners) {",
        "    widget.el.removeEventListener(type, fn);",
        "    removed++;",
        "  }",
        "  widget.listeners.clear();",
        "  clearInterval(widget.timer);",
        "  widget.timer = null;",
        "  widget.el.remove();",
        "  widget.el = null;",
        "  return removed;",
        "}"
      ]
    }
  ]
};
