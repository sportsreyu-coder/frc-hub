// Interactive layer: ambient light that drifts toward the pointer, a soft
// pointer light on glass panes, and numbers that count up when first seen.
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var PANES = ".grant-card, .dash-card, .simple-card, .stat-card, .thread-row, .account-card, " +
    ".milestone-row, .directory-row, .lp-card, .procedure li, .lp-faq details";

  if (fine) {
    var px = 0, py = 0, queued = false, target = null;
    function frame() {
      queued = false;
      if (!reduce) {
        root.style.setProperty("--amb-x", ((px / window.innerWidth - 0.5) * 48).toFixed(1) + "px");
        root.style.setProperty("--amb-y", ((py / window.innerHeight - 0.5) * 32).toFixed(1) + "px");
      }
      if (target) {
        var r = target.getBoundingClientRect();
        target.style.setProperty("--mx", (px - r.left).toFixed(0) + "px");
        target.style.setProperty("--my", (py - r.top).toFixed(0) + "px");
      }
    }
    document.addEventListener("pointermove", function (e) {
      px = e.clientX; py = e.clientY;
      var t = e.target && e.target.closest ? e.target.closest(PANES) : null;
      if (target && t !== target) { target.style.removeProperty("--mx"); target.style.removeProperty("--my"); }
      target = t;
      if (!queued) { queued = true; requestAnimationFrame(frame); }
    }, { passive: true });
    document.addEventListener("pointerleave", function () {
      if (target) { target.style.removeProperty("--mx"); target.style.removeProperty("--my"); target = null; }
    });
  }

  // Count-up: a leading whole number eases up from zero the first time it shows.
  if (reduce || !("IntersectionObserver" in window)) return;
  var NUMS = ".lp-stats strong, .stat-card .num";
  function run(el) {
    var m = /^(\d{1,5})(\D*)$/.exec((el.textContent || "").trim());
    if (el._counting || !m || el.dataset.counted === m[0]) return;
    var end = parseInt(m[1], 10), tail = m[2], start = performance.now(), dur = 900;
    el.dataset.counted = m[0];
    el._counting = true;
    function step(now) {
      var t = Math.min(1, (now - start) / dur);
      var eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(end * eased) + tail;
      if (t < 1) requestAnimationFrame(step); else el._counting = false;
    }
    requestAnimationFrame(step);
  }
  var seen = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.dataset.visible = "1"; run(e.target); } });
  });
  var changed = new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      var el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (el && el.dataset.visible && el.matches(NUMS)) run(el);
    });
  });
  function watch() {
    document.querySelectorAll(NUMS).forEach(function (el) {
      if (el.dataset.watched) return;
      el.dataset.watched = "1";
      seen.observe(el);
      changed.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }
  document.addEventListener("DOMContentLoaded", watch);
  if (document.readyState !== "loading") watch();
  new MutationObserver(function () { watch(); }).observe(document.body || root, { childList: true, subtree: true });
})();
