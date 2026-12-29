// The rail's marker: one highlight that travels to the link under the cursor
// or keyboard focus, then goes back to the page you're on.
(function () {
  "use strict";

  var nav = document.getElementById("main-nav");
  var mark = nav && nav.querySelector(".nav-mark");
  if (!mark) return;
  var home = nav.querySelector("a.active");

  function to(link, instant) {
    if (!link || !link.offsetParent) { mark.classList.remove("is-on"); return; }
    if (instant || !mark.classList.contains("is-on")) mark.style.transition = "none";
    mark.style.transform = "translateY(" + (link.getBoundingClientRect().top - nav.getBoundingClientRect().top + nav.scrollTop) + "px)";
    void mark.offsetWidth;
    mark.style.transition = "";
    mark.classList.add("is-on");
  }

  nav.addEventListener("pointerover", function (e) {
    var a = e.target.closest("a");
    if (a && e.pointerType !== "touch") to(a);
  });
  nav.addEventListener("pointerleave", function () { to(home); });
  nav.addEventListener("focusin", function (e) { if (e.target.matches("a:focus-visible")) to(e.target, true); });
  nav.addEventListener("focusout", function (e) { if (!nav.contains(e.relatedTarget)) to(home, true); });

  // The Team link appears once someone is signed in, which moves the rest down.
  if ("ResizeObserver" in window) {
    var sets = nav.querySelectorAll(".nav-set"), ro = new ResizeObserver(function () { to(home, true); });
    sets.forEach(function (s) { ro.observe(s); });
  }
  to(home, true);
})();
