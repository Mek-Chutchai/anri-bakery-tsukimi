/* ==========================================================================
   หน้าผลลัพธ์ — wall behaviour: load, filter, count, detail card, realtime.
   ========================================================================== */

(function () {
  "use strict";

  const DB = window.TsukimiDB;
  const MOON = window.TsukimiMoon;
  const CFG = window.TSUKIMI_CONFIG || {};

  const area      = document.getElementById("notes-area");
  const statusEl  = document.getElementById("notes-status");
  const moreBtn   = document.getElementById("load-more");
  const totalEl   = document.getElementById("total");
  const filtersEl = document.querySelector(".filters");
  const detail    = document.getElementById("detail");
  const listview  = document.getElementById("listview");
  const listItems = document.getElementById("listview-items");
  const listToggle = document.getElementById("listview-toggle");

  const state = {
    filter: "all",
    rows: [],          // everything fetched for the current filter, newest first
    shown: 0,          // how many are on the moon
    total: { all: 0, thanks: 0, wish: 0 },
    highlight: new URLSearchParams(location.search).get("highlight") || "",
  };

  function isMobile() { return window.matchMedia("(max-width: 767px)").matches; }
  function pageSize() {
    return isMobile()
      ? (CFG.WALL_LIMIT_MOBILE || 8)
      : (CFG.WALL_LIMIT_DESKTOP || 18);
  }
  function noteBase() { return isMobile() ? 92 : 118; }

  /* ---------------------------------------------------------------- render */

  function paint() {
    // Oldest-first so the newest note lands on an outer slot and the wall does
    // not reshuffle every time one arrives.
    const visible = state.rows.slice(0, state.shown).slice().reverse();

    const result = MOON.render(area, visible, {
      base: noteBase(),
      highlightSubmission: state.highlight,
    });

    if (result.placed < visible.length) {
      // The moon physically ran out of room before the page size did.
      state.shown = result.placed;
    }

    paintList(visible);
    paintStatus(result);
  }

  function paintStatus(result) {
    const bucket = state.filter === "all" ? "all" : state.filter;
    const totalForFilter = state.total[bucket] || 0;
    const on = Math.min(state.shown, result ? result.placed : state.shown);

    if (!totalForFilter) {
      statusEl.textContent = "ยังไม่มีข้อความในหมวดนี้ — มาเป็นคนแรกกันไหม?";
      moreBtn.hidden = true;
      return;
    }

    statusEl.textContent = on >= totalForFilter
      ? ""
      : "แสดง " + on.toLocaleString("en-US") + " จาก " + totalForFilter.toLocaleString("en-US") + " ข้อความ";

    // More to show only if the moon still has slots AND more rows exist.
    const roomLeft = MOON.capacity(area, noteBase()) > state.shown;
    moreBtn.hidden = !(roomLeft && state.shown < totalForFilter);
  }

  function paintList(rows) {
    listItems.textContent = "";
    rows.slice().reverse().forEach(function (row) {
      const li = document.createElement("li");
      li.className = "listview__item";

      const label = document.createElement("b");
      label.textContent = (row.kind === "thanks" ? "ขอบคุณ" : "ขอพร") + ": ";

      const by = document.createElement("span");
      by.className = "listview__by";
      by.textContent = "— " + (row.nickname || "Unknown");

      li.appendChild(label);
      li.appendChild(document.createTextNode(row.body));
      li.appendChild(by);
      listItems.appendChild(li);
    });
  }

  function paintTotal() {
    const bucket = state.filter === "all" ? "all" : state.filter;
    totalEl.textContent = (state.total[bucket] || 0).toLocaleString("en-US") + " ข้อความ";
  }

  /* ------------------------------------------------------------------ load */

  async function load(reset) {
    if (reset) {
      state.shown = 0;
      state.rows = [];
    }

    const want = Math.max(pageSize(), state.shown + pageSize());
    try {
      const rows = await DB.listMessages({
        kind: state.filter === "all" ? null : state.filter,
        limit: want,
      });
      state.rows = rows;
      state.shown = Math.min(want, rows.length);
    } catch (err) {
      statusEl.textContent = "โหลดข้อความไม่สำเร็จ ลองรีเฟรชหน้าอีกครั้งนะ";
      return;
    }

    paint();
  }

  async function refreshCounts() {
    try {
      state.total = await DB.counts();
    } catch (e) { /* leave the last known numbers on screen */ }
    paintTotal();
  }

  /* ---------------------------------------------------------------- filter */

  filtersEl.addEventListener("click", function (event) {
    const btn = event.target.closest("[data-filter]");
    if (!btn || btn.dataset.filter === state.filter) return;

    state.filter = btn.dataset.filter;

    filtersEl.querySelectorAll("[data-filter]").forEach(function (b) {
      const on = b === btn;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });

    paintTotal();
    load(true);
  });

  /* ----------------------------------------------------------- load more */

  moreBtn.addEventListener("click", function () { load(false); });

  /* --------------------------------------------------------- detail card */

  function openDetail(row) {
    document.getElementById("detail-kind").textContent =
      row.kind === "thanks" ? "คำขอบคุณ ♡" : "คำขอพร ✧";
    document.getElementById("detail-kind").dataset.kind = row.kind;
    document.getElementById("detail-body").textContent = row.body;

    const when = new Date(row.created_at);
    const stamp = Number.isNaN(when.getTime())
      ? ""
      : " · " + when.toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
    document.getElementById("detail-meta").textContent =
      "— " + (row.nickname || "Unknown") + stamp;

    detail.hidden = false;
    detail.querySelector(".detail__close").focus();
  }

  function closeDetail() {
    detail.hidden = true;
    if (lastNote && document.contains(lastNote)) lastNote.focus();
  }

  let lastNote = null;

  area.addEventListener("click", function (event) {
    const el = event.target.closest(".note");
    if (!el) return;
    const row = state.rows.find(function (r) { return String(r.id) === el.dataset.id; });
    if (!row) return;
    lastNote = el;
    openDetail(row);
  });

  detail.addEventListener("click", function (event) {
    if (event.target.closest("[data-detail-close]")) closeDetail();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !detail.hidden) closeDetail();
  });

  /* -------------------------------------------------------------- listview */

  listToggle.addEventListener("click", function () {
    const open = listview.hidden;
    listview.hidden = !open;
    listToggle.setAttribute("aria-expanded", String(open));
    listToggle.textContent = open ? "ปิดรายการ" : "อ่านแบบรายการ";
  });

  /* -------------------------------------------------------------- realtime */

  DB.subscribe(function (row) {
    // Keep the newest-first ordering the wall assumes.
    if (state.rows.some(function (r) { return r.id === row.id; })) return;
    state.rows.unshift(row);

    state.total.all += 1;
    state.total[row.kind] = (state.total[row.kind] || 0) + 1;
    paintTotal();

    if (state.filter !== "all" && state.filter !== row.kind) return;

    state.shown = Math.min(state.shown + 1, state.rows.length);
    paint();

    // Give the newcomer the float-up entrance.
    const fresh = area.querySelector('.note[data-id="' + CSS.escape(String(row.id)) + '"]');
    if (fresh) fresh.classList.add("note--enter");
  });

  /* --------------------------------------------------------------- resize */

  let resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    // Breakpoint changes swap both the page size and the note size, so reload.
    resizeTimer = setTimeout(function () { load(true); }, 220);
  });

  /* ---------------------------------------------------------- save image */

  document.getElementById("save-image").addEventListener("click", function () {
    statusEl.textContent = "ยังไม่เปิดใช้การบันทึกภาพ — ใช้การแคปหน้าจอไปก่อนได้เลยนะ";
  });

  /* ----------------------------------------------------------------- boot */

  window.TsukimiShare.mount(document, document.getElementById("share-toast"));
  if (DB.isDemo) document.getElementById("demo-flag").hidden = false;

  refreshCounts();
  load(true).then(function () {
    if (!state.highlight) return;
    const mine = area.querySelector(".note.is-mine");
    if (mine) mine.classList.add("note--enter");
  });
})();
