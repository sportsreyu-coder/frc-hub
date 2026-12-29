// Below 1000px the rail becomes a drawer behind the menu button.
(function () {
  "use strict";

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("main-nav");
  if (!toggle || !nav) return;

  function set(open) {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "main-nav");
  toggle.addEventListener("click", function () { set(!nav.classList.contains("open")); });

  document.addEventListener("click", function (e) {
    if (!nav.contains(e.target) && !toggle.contains(e.target)) set(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("open")) { set(false); toggle.focus(); }
  });
  // Close before navigating, so the page isn't restored with the drawer open.
  nav.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { set(false); }); });
})();
