/* ==========================================================================
   Share buttons.

   Plain intent URLs — no third-party SDKs, so nothing tracks the visitor just
   for loading the page. "copy" uses the async clipboard API and falls back to a
   hidden textarea on browsers that refuse it over http.
   ========================================================================== */

window.TsukimiShare = (function () {
  "use strict";

  const TEXT = "ฝากคำขอบคุณและคำขอพรไว้กับพระจันทร์ดวงนี้ — Tsukimi: Thanks & Wishes";

  function shareUrl() {
    // Never leak ?highlight= (someone else's submission id) into a share link.
    const u = new URL(window.location.href);
    u.search = "";
    u.hash = "";
    return u.toString();
  }

  const TARGETS = {
    line: function (url, text) {
      return "https://social-plugins.line.me/lineit/share?url=" + encodeURIComponent(url)
        + "&text=" + encodeURIComponent(text);
    },
    fb: function (url) {
      return "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url);
    },
    x: function (url, text) {
      return "https://twitter.com/intent/tweet?url=" + encodeURIComponent(url)
        + "&text=" + encodeURIComponent(text);
    },
  };

  async function copy(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* fall through */ }

    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  // Wires every [data-share] button inside `root`; `toast` is an optional
  // element used to confirm a copy.
  function mount(root, toast) {
    const url = shareUrl();

    function flash(message) {
      if (!toast) return;
      toast.textContent = message;
      toast.hidden = false;
      clearTimeout(flash.timer);
      flash.timer = setTimeout(function () { toast.hidden = true; }, 2400);
    }

    root.querySelectorAll("[data-share]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const kind = btn.dataset.share;

        if (kind === "copy") {
          const ok = await copy(url);
          flash(ok ? "คัดลอกลิงก์แล้ว" : "คัดลอกไม่สำเร็จ ลองกดค้างที่ลิงก์แทนนะ");
          return;
        }

        const build = TARGETS[kind];
        if (!build) return;
        window.open(build(url, TEXT), "_blank", "noopener,noreferrer,width=620,height=580");
      });
    });
  }

  return { mount: mount, shareUrl: shareUrl, copy: copy, TEXT: TEXT };
})();
