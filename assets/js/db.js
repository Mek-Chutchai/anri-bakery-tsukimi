/* ==========================================================================
   Data access.

   Reads go straight to PostgREST (RLS lets `anon` see status='visible' rows).
   Writes go only through the Edge Function — `anon` has no INSERT policy, so
   there is no way to reach the table directly and skip the word filter or the
   rate limit.

   When config.js has no credentials the module falls back to DEMO MODE: an
   in-memory copy of the seed rows, so the pages render and the submit flow can
   be exercised locally without a Supabase project.
   ========================================================================== */

window.TsukimiDB = (function () {
  "use strict";

  const CFG = window.TSUKIMI_CONFIG || {};
  const configured = Boolean(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);

  const REST = configured ? CFG.SUPABASE_URL.replace(/\/+$/, "") + "/rest/v1" : "";
  const FN_URL = CFG.FUNCTION_URL
    || (configured ? CFG.SUPABASE_URL.replace(/\/+$/, "") + "/functions/v1/submit-message" : "");

  const SELECT = "id,kind,body,nickname,shape,color,rot,submission_id,created_at";

  function headers(extra) {
    return Object.assign({
      apikey: CFG.SUPABASE_ANON_KEY,
      Authorization: "Bearer " + CFG.SUPABASE_ANON_KEY,
    }, extra || {});
  }

  /* ---------------------------------------------------------------- errors */

  // Thrown by submit() so callers can branch on `code` without parsing strings.
  class SubmitError extends Error {
    constructor(code, message) {
      super(message);
      this.name = "SubmitError";
      this.code = code;
    }
  }

  const MESSAGES = {
    empty:      "กรอกอย่างน้อยหนึ่งช่องก่อนส่งนะ",
    too_long:   "ข้อความยาวเกิน 100 ตัวอักษร",
    filtered:   "ข้อความมีคำที่ไม่เหมาะสม ลองเรียบเรียงใหม่อีกครั้งนะ",
    has_link:   "ขอไม่ใส่ลิงก์หรือเบอร์ติดต่อในข้อความนะ",
    rate_limit: "คุณส่งมาถี่เกินไป พักสักครู่แล้วลองอีกครั้งนะ",
    network:    "เชื่อมต่อไม่ได้ ลองอีกครั้งนะ",
    server:     "ระบบมีปัญหาชั่วคราว ลองอีกครั้งในอีกสักครู่นะ",
  };

  function label(code) { return MESSAGES[code] || MESSAGES.server; }

  /* ------------------------------------------------------------ demo mode */

  const DEMO_SEED = [
    ["thanks", "ขอบคุณทุกโอกาสดีๆ ที่เข้ามาในชีวิต", "Kwang", 0, 0, -7],
    ["thanks", "ขอบคุณพ่อแม่ ที่เลี้ยงดูหนูมาอย่างดีเสมอ", "Mint", 2, 1, 3],
    ["wish", "ขอให้สอบติดคณะที่หวังไว้ สมใจนะ!", "Fah", 1, 1, 5],
    ["wish", "ขอให้มีความสุขกับทุกๆ วัน และยิ้มเยอะๆ", "Noon", 4, 3, -6],
    ["thanks", "ขอบคุณเพื่อนๆ ที่อยู่ด้วยกันในทุกช่วงเวลาค่ะ", "Beau", 1, 1, -4],
    ["thanks", "ขอบคุณตัวเอง ที่ไม่ยอมแพ้และพยายามมาตลอด", "Pam", 2, 0, 6],
    ["wish", "ขอให้ครอบครัวมีแต่รอยยิ้มและความสุข", "Aom", 0, 2, -3],
    ["wish", "ขอให้สุขภาพแข็งแรง แข็งแรงทั้งกายใจในทุกๆ วัน", "Ploy", 2, 1, 4],
    ["wish", "ขอให้ได้ทำในสิ่งที่รัก และมีความสุขกับมัน", "Bank", 1, 1, -5],
    ["thanks", "ขอบคุณคุณครู ที่สอนและให้คำแนะนำดีๆ เสมอมา", "Gift", 0, 3, 5],
    ["wish", "ขอให้เจอแต่สิ่งดีๆ คนดีๆ เข้ามาในชีวิต", "Bright", 0, 1, -4],
    ["wish", "ขอให้ปีนี้เป็นปีที่ดีของตัวเองนะ สู้ๆ นะเรา!", "Mew", 0, 6, 6],
    ["thanks", "ขอบคุณทุกวัน ที่ทำให้เราได้โตขึ้นและแข็งแกร่งขึ้น", "Wee", 0, 0, -6],
    ["wish", "ขอให้ทุกคนที่อ่านนี้ มีความสุขมากๆ นะ!", null, 2, 3, 4],
  ];

  const demo = {
    rows: DEMO_SEED.map(function (r, i) {
      return {
        id: "demo-" + i,
        kind: r[0], body: r[1], nickname: r[2],
        shape: r[3], color: r[4], rot: r[5],
        submission_id: "demo-sub-" + i,
        created_at: new Date(Date.now() - (DEMO_SEED.length - i) * 36e5).toISOString(),
      };
    }),
    listeners: [],
    seq: 0,
  };

  /* ----------------------------------------------------------------- read */

  // Newest visible messages, optionally narrowed to one kind.
  async function listMessages(opts) {
    const o = opts || {};
    const limit = o.limit || 32;

    if (!configured) {
      const rows = o.kind ? demo.rows.filter(function (r) { return r.kind === o.kind; }) : demo.rows;
      return rows.slice().reverse().slice(0, limit);
    }

    const qs = new URLSearchParams({
      select: SELECT,
      status: "eq.visible",
      order: "created_at.desc",
      limit: String(limit),
    });
    if (o.kind) qs.set("kind", "eq." + o.kind);
    if (o.before) qs.set("created_at", "lt." + o.before);

    const res = await fetch(REST + "/messages?" + qs, { headers: headers() });
    if (!res.ok) throw new Error("listMessages failed: " + res.status);
    return res.json();
  }

  // One cheap HEAD request per bucket; the total comes back in Content-Range.
  async function counts() {
    if (!configured) {
      return {
        all: demo.rows.length,
        thanks: demo.rows.filter(function (r) { return r.kind === "thanks"; }).length,
        wish: demo.rows.filter(function (r) { return r.kind === "wish"; }).length,
      };
    }

    async function headCount(kind) {
      const qs = new URLSearchParams({ select: "id", status: "eq.visible" });
      if (kind) qs.set("kind", "eq." + kind);
      const res = await fetch(REST + "/messages?" + qs, {
        method: "HEAD",
        headers: headers({ Prefer: "count=exact", Range: "0-0" }),
      });
      // Content-Range looks like "0-0/1248"; the tail after the slash is the total.
      const cr = res.headers.get("content-range") || "";
      const total = parseInt(cr.split("/")[1], 10);
      return Number.isFinite(total) ? total : 0;
    }

    const [all, thanks, wish] = await Promise.all([
      headCount(null), headCount("thanks"), headCount("wish"),
    ]);
    return { all: all, thanks: thanks, wish: wish };
  }

  async function listBySubmission(submissionId) {
    if (!configured) {
      return demo.rows.filter(function (r) { return r.submission_id === submissionId; });
    }
    const qs = new URLSearchParams({
      select: SELECT,
      status: "eq.visible",
      submission_id: "eq." + submissionId,
    });
    const res = await fetch(REST + "/messages?" + qs, { headers: headers() });
    if (!res.ok) return [];
    return res.json();
  }

  /* ---------------------------------------------------------------- write */

  async function submit(payload) {
    if (!configured) {
      // Mirror the server's shape well enough to exercise the UI locally.
      await new Promise(function (r) { setTimeout(r, 550); });
      const sub = "demo-sub-new-" + (++demo.seq);
      const by = (payload.nickname || "").trim() || null;
      const added = [];
      [["thanks", payload.thanks], ["wish", payload.wish]].forEach(function (pair, i) {
        const body = (pair[1] || "").trim();
        if (!body) return;
        const row = {
          id: sub + "-" + i,
          kind: pair[0], body: body, nickname: by,
          shape: (demo.seq + i) % 5,
          color: (demo.seq * 2 + i) % 7,
          rot: [-6, 4, -3, 5, 2][(demo.seq + i) % 5],
          submission_id: sub,
          created_at: new Date().toISOString(),
        };
        demo.rows.push(row);
        added.push(row);
      });
      added.forEach(function (row) {
        demo.listeners.forEach(function (cb) { cb(row); });
      });
      return { ok: true, submission_id: sub };
    }

    let res;
    try {
      res = await fetch(FN_URL, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          thanks: payload.thanks || "",
          wish: payload.wish || "",
          nickname: payload.nickname || "",
        }),
      });
    } catch (e) {
      throw new SubmitError("network", label("network"));
    }

    let data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON error page */ }

    if (!res.ok) {
      const code = (data && data.code)
        || (res.status === 429 ? "rate_limit" : res.status >= 500 ? "server" : "filtered");
      throw new SubmitError(code, (data && data.message) || label(code));
    }
    return data;
  }

  /* ------------------------------------------------------------- realtime */

  // Calls `onInsert(row)` for every new visible message. Returns an unsubscribe.
  function subscribe(onInsert) {
    if (!configured) {
      demo.listeners.push(onInsert);
      return function () {
        demo.listeners = demo.listeners.filter(function (f) { return f !== onInsert; });
      };
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      // Vendored SDK missing — fall back to polling so the wall still updates.
      let newest = null;
      const timer = setInterval(async function () {
        try {
          const rows = await listMessages({ limit: 8 });
          rows.reverse().forEach(function (row) {
            if (newest && row.created_at <= newest) return;
            onInsert(row);
          });
          if (rows.length) newest = rows[rows.length - 1].created_at;
        } catch (e) { /* keep polling */ }
      }, 15000);
      return function () { clearInterval(timer); };
    }

    const client = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    const channel = client
      .channel("tsukimi-wall")
      .on("postgres_changes",
          { event: "INSERT", schema: "public", table: "messages" },
          function (payload) {
            if (payload.new && payload.new.status === "visible") onInsert(payload.new);
          })
      .subscribe();

    return function () { client.removeChannel(channel); };
  }

  return {
    isDemo: !configured,
    SubmitError: SubmitError,
    label: label,
    listMessages: listMessages,
    listBySubmission: listBySubmission,
    counts: counts,
    submit: submit,
    subscribe: subscribe,
  };
})();
