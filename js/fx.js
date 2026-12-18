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
    // Page-wide cursor light: a soft circle that follows the pointer over the
    // whole page. Over a tilting card it steps aside and the card's own light
    // (limited to the card) takes over.
    var TILT_CARDS = ".lp-card, .grant-card, .dash-card, .simple-card";
    var glow = document.createElement("div");
    glow.className = "cursor-light";
    glow.setAttribute("aria-hidden", "true");
    function mountGlow() { if (document.body && !glow.parentNode) document.body.appendChild(glow); }
    mountGlow();
    document.addEventListener("DOMContentLoaded", mountGlow);
    var overTilt = false;
    function frame() {
      queued = false;
      glow.style.transform = "translate3d(" + px.toFixed(0) + "px," + py.toFixed(0) + "px,0)";
      glow.classList.toggle("is-on", !overTilt);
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
      overTilt = !!(e.target && e.target.closest && e.target.closest(TILT_CARDS));
      var t = e.target && e.target.closest ? e.target.closest(PANES) : null;
      if (target && t !== target) { target.style.removeProperty("--mx"); target.style.removeProperty("--my"); }
      target = t;
      if (!queued) { queued = true; requestAnimationFrame(frame); }
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", function () { glow.classList.remove("is-on"); });
    document.addEventListener("pointerleave", function () {
      if (target) { target.style.removeProperty("--mx"); target.style.removeProperty("--my"); target = null; }
    });
  }

  // Sticky header turns to frosted glass once the page has scrolled.
  (function scrolled() {
    var ticking = false;
    function update() { ticking = false; root.classList.toggle("is-scrolled", window.scrollY > 8); }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  })();

  if (fine && !reduce) {
    // Magnetic Sign in: the button leans toward a nearby pointer.
    var magnet = null;
    document.addEventListener("pointermove", function (e) {
      var btn = document.querySelector(".site-header .nav-cta");
      if (!btn || !btn.offsetParent) return;
      var r = btn.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy;
      var near = Math.abs(dx) < r.width / 2 + 40 && Math.abs(dy) < r.height / 2 + 30;
      if (near) {
        magnet = btn;
        btn.classList.add("is-magnet");
        btn.style.setProperty("--mag-x", (dx * 0.32).toFixed(1) + "px");
        btn.style.setProperty("--mag-y", (dy * 0.38).toFixed(1) + "px");
      } else if (magnet) {
        magnet.classList.remove("is-magnet");
        magnet.style.removeProperty("--mag-x");
        magnet.style.removeProperty("--mag-y");
        magnet = null;
      }
    }, { passive: true });

    // Tilt: cards lean a few degrees toward the pointer.
    var TILT = ".lp-card, .grant-card, .dash-card, .simple-card";
    var tilted = null, tx = 0, ty = 0, tq = false;
    function tiltFrame() {
      tq = false;
      if (!tilted) return;
      var r = tilted.getBoundingClientRect();
      var nx = (tx - r.left) / r.width - 0.5, ny = (ty - r.top) / r.height - 0.5;
      var max = tilted.classList.contains("lp-card") ? 5 : 3.5;
      tilted.style.setProperty("--rx", (-ny * max).toFixed(2) + "deg");
      tilted.style.setProperty("--ry", (nx * max).toFixed(2) + "deg");
    }
    function untilt(el) { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); }
    document.addEventListener("pointermove", function (e) {
      var t = e.target && e.target.closest ? e.target.closest(TILT) : null;
      if (tilted && t !== tilted) untilt(tilted);
      if (t && t !== tilted && t.getAnimations) {
        // Entrance animations hold their end frame on transform; drop the
        // finished ones so the tilt can take over.
        t.getAnimations().forEach(function (a) {
          if (a.playState === "finished" && a.animationName !== "lp-card-fill") a.cancel();
        });
      }
      tilted = t; tx = e.clientX; ty = e.clientY;
      if (t && !tq) { tq = true; requestAnimationFrame(tiltFrame); }
    }, { passive: true });
  }

  // Homepage scroll reveal: sections below the hero rise in as they arrive.
  (function reveal() {
    if (reduce || !("IntersectionObserver" in window)) return;
    var landing = document.getElementById("landing");
    if (!landing) return;
    var groups = [
      ".lp-tape-title, .lp-marquee, .lp-marquee-more",
      ".lp-directory-copy > *", ".directory-row",
      ".lp-procedure-wrap > h2", ".procedure li",
      ".lp-faq-wrap > h2", ".lp-faq details",
      ".lp-closing-inner > *",
    ];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        io.unobserve(el);
        el.classList.add("is-in");
        // Hand the element back to its own hover transitions once it lands.
        setTimeout(function () { el.removeAttribute("data-reveal"); el.classList.remove("is-in"); el.style.removeProperty("--ri"); }, 1400);
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    groups.forEach(function (sel) {
      landing.querySelectorAll(sel).forEach(function (el, i) {
        if (el.getBoundingClientRect().top < window.innerHeight) return;
        el.setAttribute("data-reveal", "");
        el.style.setProperty("--ri", Math.min(i, 6));
        io.observe(el);
      });
    });
  })();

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
