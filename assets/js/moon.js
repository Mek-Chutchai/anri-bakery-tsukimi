/* ==========================================================================
   Moon wall layout.

   The mock hard-coded x/y percentages for exactly 14 notes. Real traffic gives
   an arbitrary count, so positions are generated instead, on a golden-angle
   spiral fitted to the ellipse of the note area. Everything is deterministic
   (jitter is seeded from the row id) so a note does not jump on every reload.

   Physical limit worth knowing: notes are ~104-135px, so a 750x434 area holds
   about a dozen and the mock's full 950x774 holds around 35. Anything past that
   pages in rather than being crammed on — capacityFor() is the authority and
   WALL_LIMIT_* in config.js is only an upper bound.
   ========================================================================== */

window.TsukimiMoon = (function () {
  "use strict";

  // Carried over verbatim from the mock's SHAPES array.
  const SHAPES = [
    { kind: "sakura", radius: "46% 54% 47% 53% / 54% 47% 53% 46%", clip: "none", pad: 16 },
    { kind: "round",  radius: "50%",                               clip: "none", pad: 18 },
    { kind: "rabbit", radius: "46% 46% 50% 50%",                   clip: "none", pad: 16 },
    { kind: "star",   radius: "12%", pad: 22,
      clip: "polygon(50% 0%,63% 34%,99% 35%,70% 57%,80% 92%,50% 71%,20% 92%,30% 57%,1% 35%,37% 34%)" },
    { kind: "petal",  radius: "52% 48% 40% 60% / 44% 56% 44% 56%", clip: "none", pad: 16 },
  ];

  const MARKS = { thanks: "♡", wish: "✧" };   // ♡ / ✧

  /* ------------------------------------------------------------------ util */

  // Small deterministic string hash, so jitter is stable per note.
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;      // 0..1
  }

  // A longer message needs a bigger note, or it clips to nothing.
  function sizeFor(text, base) {
    const n = (text || "").length;
    if (n <= 26) return Math.round(base * 0.88);
    if (n <= 46) return Math.round(base * 1.0);
    return Math.round(base * 1.14);
  }

  /* ----------------------------------------------------------------- slots */

  // Positions (in px, relative to the note area) for up to `want` notes.
  //
  // A Vogel (sunflower) spiral rather than a grid: the golden angle keeps
  // successive points from lining up, so the wall reads as scattered instead of
  // rowed, spacing stays near-uniform for any count, and index 0 is the centre
  // so a half-full moon still looks composed.
  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));   // ~2.39996 rad

  function buildSlots(want, W, H, noteSize) {
    if (W <= 0 || H <= 0 || want <= 0) return [];

    const rx = (W - noteSize) / 2;
    const ry = (H - noteSize) / 2;
    if (rx <= 0 || ry <= 0) {
      // Area too small for even one note — drop it in the middle anyway.
      return [{ x: W / 2, y: H / 2 }];
    }

    const n = Math.min(want, capacityFor(W, H, noteSize));
    const slots = [];
    for (let i = 0; i < n; i++) {
      // sqrt spreads points by equal area, so density stays even outward.
      const t = Math.sqrt((i + 0.35) / n);
      const a = i * GOLDEN_ANGLE;
      slots.push({
        x: W / 2 + Math.cos(a) * t * rx,
        y: H / 2 + Math.sin(a) * t * ry,
      });
    }
    return slots;
  }

  // How many notes of `noteSize` fit in a W x H ellipse. 0.866 is the hex
  // packing constant; the 1.05 lets neighbours tuck very slightly, which reads
  // as layered rather than crowded.
  function capacityFor(W, H, noteSize) {
    const rx = (W - noteSize) / 2;
    const ry = (H - noteSize) / 2;
    if (rx <= 0 || ry <= 0) return 1;
    const area = Math.PI * rx * ry;
    return Math.max(1, Math.floor(1.05 * area / (0.866 * noteSize * noteSize)));
  }

  /* ----------------------------------------------------------------- build */

  function noteElement(row, slot, opts) {
    const o = opts || {};
    const shape = SHAPES[((row.shape % SHAPES.length) + SHAPES.length) % SHAPES.length];
    const size = sizeFor(row.body, o.base || 118);
    const seed = hash(String(row.id));

    // A little drift, so identical radii never read as a ring.
    const jx = (seed - 0.5) * size * 0.16;
    const jy = (hash(String(row.id) + "y") - 0.5) * size * 0.16;

    const el = document.createElement("button");
    el.type = "button";
    el.className = "note note--" + shape.kind + (row.kind === "wish" ? " note--wish" : " note--thanks");
    el.dataset.id = row.id;
    el.dataset.kind = row.kind;
    if (o.highlight) el.classList.add("is-mine");

    el.style.setProperty("--x", (slot.x + jx) + "px");
    el.style.setProperty("--y", (slot.y + jy) + "px");
    el.style.setProperty("--w", size + "px");
    el.style.setProperty("--rot", row.rot + "deg");
    el.style.setProperty("--pad", shape.pad + "px");
    el.style.setProperty("--radius", shape.radius);
    el.style.setProperty("--clip", shape.clip);
    el.style.setProperty("--bg", "var(--note-" + (row.color % 7) + ")");
    // Vary the idle bob so the wall does not breathe in unison.
    el.style.setProperty("--bob-dur", (7 + Math.round(seed * 5)) + "s");
    el.style.setProperty("--bob-delay", (-seed * 6).toFixed(2) + "s");

    const bobber = document.createElement("span");
    bobber.className = "note__bob";
    if (shape.kind === "rabbit") {
      bobber.insertAdjacentHTML("afterbegin",
        '<span class="note__ear note__ear--l" aria-hidden="true"></span>' +
        '<span class="note__ear note__ear--r" aria-hidden="true"></span>');
    }

    const face = document.createElement("span");
    face.className = "note__face";

    const text = document.createElement("span");
    text.className = "note__text";
    text.textContent = row.body;

    const by = document.createElement("span");
    by.className = "note__by";
    by.textContent = "— " + (row.nickname || "Unknown") + " " + (MARKS[row.kind] || "");

    face.appendChild(text);
    face.appendChild(by);
    bobber.appendChild(face);
    el.appendChild(bobber);

    const kindLabel = row.kind === "thanks" ? "คำขอบคุณ" : "คำขอพร";
    el.setAttribute("aria-label",
      kindLabel + " จาก " + (row.nickname || "ผู้ไม่ระบุชื่อ") + ": " + row.body);

    return el;
  }

  // Lay `rows` out inside `area` (an element). Returns the created elements.
  function render(area, rows, opts) {
    const o = opts || {};
    const base = o.base || 118;
    const rect = area.getBoundingClientRect();

    const slots = buildSlots(rows.length, rect.width, rect.height, base);
    const placed = rows.slice(0, slots.length);

    area.textContent = "";
    const made = placed.map(function (row, i) {
      const el = noteElement(row, slots[i], {
        base: base,
        highlight: o.highlightSubmission && row.submission_id === o.highlightSubmission,
      });
      area.appendChild(el);
      return el;
    });

    return { elements: made, placed: placed.length, capacity: slots.length };
  }

  // How many notes this area can hold, without building anything.
  function capacity(area, base) {
    const rect = area.getBoundingClientRect();
    return capacityFor(rect.width, rect.height, base || 118);
  }

  return {
    SHAPES: SHAPES,
    MARKS: MARKS,
    buildSlots: buildSlots,
    capacityFor: capacityFor,
    noteElement: noteElement,
    sizeFor: sizeFor,
    capacity: capacity,
    render: render,
  };
})();
