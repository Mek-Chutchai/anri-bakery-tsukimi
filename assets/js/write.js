/* ==========================================================================
   หน้าเขียน — form behaviour.

   The checks here exist for instant feedback only. The Edge Function repeats
   every one of them (plus the word list, which deliberately never ships to the
   browser) and is the actual authority on what gets stored.
   ========================================================================== */

(function () {
  "use strict";

  const DB = window.TsukimiDB;
  const MAX_BODY = 100;
  const MAX_NICK = 20;
  const STORE_KEY = "tsukimi_submitted";

  const form     = document.getElementById("wish-form");
  const thanksEl = document.getElementById("thanks");
  const wishEl   = document.getElementById("wish");
  const nickEl   = document.getElementById("nickname");
  const btn      = document.getElementById("submit-btn");
  const errorEl  = document.getElementById("form-error");
  const revisit  = document.getElementById("revisit");
  const liftoff  = document.getElementById("liftoff");
  const liftNote = document.getElementById("liftoff-note");

  /* ------------------------------------------------------------ normalise */

  const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g;
  const CONTROL    = /[\u0000-\u001F\u007F]/g;

  function normalise(raw) {
    return String(raw || "")
      .replace(ZERO_WIDTH, "")
      .replace(CONTROL, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  /* ------------------------------------------------------------- validate */

  const RE_URL    = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|co|th|io|me|shop|store|link)\b)/i;
  const RE_EMAIL  = /[^\s@]+@[^\s@]+\.[^\s@]+/;
  const RE_PHONE  = /(?:\d[\s-]?){9,}/;
  const RE_SOCIAL = /\b(?:line|ig|insta(?:gram)?|fb|facebook)\s*(?:id)?\s*[:=@]/i;

  // Returns an error code, or null when the text is acceptable.
  function checkBody(text) {
    if (!text) return null;                       // an empty field is fine
    if (text.length > MAX_BODY) return "too_long";
    if (RE_URL.test(text) || RE_EMAIL.test(text)) return "has_link";
    if (RE_PHONE.test(text) || RE_SOCIAL.test(text)) return "has_link";
    return null;
  }

  /* -------------------------------------------------------------- counters */

  function wireCounter(input, max) {
    const out = document.querySelector('[data-count-for="' + input.id + '"]');
    if (!out) return;
    function sync() {
      const n = input.value.length;
      out.textContent = String(n);
      out.parentElement.classList.toggle("is-max", n >= max);
    }
    input.addEventListener("input", sync);
    sync();
  }

  wireCounter(thanksEl, MAX_BODY);
  wireCounter(wishEl, MAX_BODY);
  wireCounter(nickEl, MAX_NICK);

  /* ----------------------------------------------------------------- error */

  function showError(message, focusEl) {
    errorEl.textContent = message;
    errorEl.hidden = false;
    if (focusEl) {
      focusEl.setAttribute("aria-invalid", "true");
      focusEl.focus();
    }
  }

  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = "";
    [thanksEl, wishEl, nickEl].forEach(function (el) { el.removeAttribute("aria-invalid"); });
  }

  [thanksEl, wishEl, nickEl].forEach(function (el) {
    el.addEventListener("input", function () {
      if (!errorEl.hidden) clearError();
    });
  });

  /* ---------------------------------------------------------------- submit */

  let busy = false;

  function setBusy(on) {
    busy = on;
    btn.disabled = on;
    btn.classList.toggle("is-busy", on);
    btn.querySelector(".submit__label").textContent = on ? "กำลังส่ง…" : "ส่งไปยังพระจันทร์";
  }

  // Play the note-rises-to-the-moon curtain, then hand off to the wall.
  function celebrate(submissionId, noteText) {
    liftNote.textContent = noteText.length > 60 ? noteText.slice(0, 58) + "…" : noteText;
    liftoff.hidden = false;

    // Two frames, so the browser paints the start state before transitioning.
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { liftoff.classList.add("is-rising"); });
    });

    const target = "results.html"
      + (submissionId ? "?highlight=" + encodeURIComponent(submissionId) : "");
    setTimeout(function () { window.location.href = target; }, 1500);
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (busy) return;
    clearError();

    const thanks = normalise(thanksEl.value);
    const wish   = normalise(wishEl.value);
    const nick   = normalise(nickEl.value).slice(0, MAX_NICK);

    if (!thanks && !wish) {
      showError(DB.label("empty"), thanksEl);
      return;
    }

    const fields = [[thanks, thanksEl], [wish, wishEl], [nick, nickEl]];
    for (let i = 0; i < fields.length; i++) {
      const code = checkBody(fields[i][0]);
      if (code) { showError(DB.label(code), fields[i][1]); return; }
    }

    setBusy(true);
    try {
      const result = await DB.submit({ thanks: thanks, wish: wish, nickname: nick });
      try {
        localStorage.setItem(STORE_KEY, result.submission_id || "1");
      } catch (e) { /* private browsing */ }
      celebrate(result.submission_id, thanks || wish);
    } catch (err) {
      setBusy(false);
      const message = (err && err.message) || DB.label("server");
      showError(message, err && err.code === "rate_limit" ? null : thanksEl);
    }
  });

  /* ------------------------------------------------------------- returning */

  try {
    const previous = localStorage.getItem(STORE_KEY);
    if (previous) {
      revisit.hidden = false;
      if (previous !== "1") {
        revisit.querySelector("a").href =
          "results.html?highlight=" + encodeURIComponent(previous);
      }
    }
  } catch (e) { /* localStorage blocked — skip the nudge */ }

  if (DB.isDemo) document.getElementById("demo-flag").hidden = false;
})();
