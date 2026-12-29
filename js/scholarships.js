(function () {
  "use strict";

  var CATEGORY_LABELS = {
    "frc-specific": "FIRST/FRC-specific",
    "any-robotics": "Any robotics",
    "stem-general": "General STEM",
  };

  var activeCategory = "";
  var search = "";
  var scholarships = [];
  var savedOnly = false;

  // Saved scholarships are per-browser (localStorage): scholarships are a
  // personal search for each student, not something the team tracks.
  var SAVED_KEY = "frcgrants_saved_scholarships";
  var savedIds = loadSaved();
  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch (e) { return []; }
  }
  function isSaved(id) { return savedIds.indexOf(id) !== -1; }
  function toggleSaved(id) {
    var i = savedIds.indexOf(id);
    if (i === -1) savedIds.push(id); else savedIds.splice(i, 1);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds)); } catch (e) { /* ignore */ }
  }

  var STAR_POINTS = '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>';
  var STAR_SVG_OUTLINE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + STAR_POINTS + '</svg>';
  var STAR_SVG_FILLED = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + STAR_POINTS + '</svg>';

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "class") node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  function render() {
    var grid = document.getElementById("scholarships-grid");
    grid.innerHTML = "";

    var shown = scholarships.filter(function (s) {
      if (activeCategory && s.category !== activeCategory) return false;
      if (savedOnly && !isSaved(s.id)) return false;
      if (!search) return true;
      var hay = (s.name + " " + s.provider + " " + (s.notes || "")).toLowerCase();
      return hay.indexOf(search) !== -1;
    });

    document.getElementById("scholarships-count").textContent =
      shown.length + (shown.length === 1 ? " scholarship" : " scholarships") +
      (activeCategory ? " — " + CATEGORY_LABELS[activeCategory] : "") +
      (savedOnly ? " — saved" : "");

    if (shown.length === 0) {
      grid.appendChild(el("div", { class: "empty-state" }, [
        el("div", { class: "es-title" }, ["No scholarships match those filters"]),
        el("p", {}, [savedOnly && !savedIds.length ? "Star a scholarship to save it here." : "Try a different category or search term."]),
      ]));
      return;
    }

    shown.forEach(function (s) {
      var verifiedText = window.GrantStatus ? window.GrantStatus.verifiedLabel(s.lastVerified) : null;
      var saved = isSaved(s.id);
      var saveBtn = el("button", {
        type: "button",
        class: "gc-save-btn" + (saved ? " is-saved" : ""),
        "aria-pressed": String(saved),
        "aria-label": saved ? "Unsave " + s.name : "Save " + s.name,
        title: saved ? "Saved" : "Save this scholarship",
      });
      saveBtn.innerHTML = saved ? STAR_SVG_FILLED : STAR_SVG_OUTLINE;
      saveBtn.addEventListener("click", function () {
        toggleSaved(s.id);
        render();
      });
      var card = el("div", { class: "simple-card has-save-btn" }, [
        saveBtn,
        el("div", { class: "sc-who" }, [
          el("a", { class: "title-link", href: s.link, target: "_blank", rel: "noopener" }, [s.name]),
          el("p", { class: "scholarship-provider" }, [s.provider]),
          el("span", { class: "badge" }, [CATEGORY_LABELS[s.category] || s.category]),
        ]),
        el("p", { class: "scholarship-meta scholarship-amount" }, [s.amount]),
        el("p", { class: "scholarship-meta" }, [s.deadline]),
        s.notes ? el("p", {}, [s.notes]) : null,
        verifiedText ? el("div", { class: "gc-verified" }, [verifiedText]) : null,
      ]);
      grid.appendChild(card);
    });
  }

  var savedChip = document.getElementById("scholarship-saved-chip");
  savedChip.addEventListener("click", function () {
    savedOnly = !savedOnly;
    savedChip.classList.toggle("active", savedOnly);
    savedChip.setAttribute("aria-pressed", String(savedOnly));
    render();
  });

  document.querySelectorAll(".scholarship-filter-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      var value = chip.getAttribute("data-category");
      activeCategory = activeCategory === value ? "" : value;
      document.querySelectorAll(".scholarship-filter-chip").forEach(function (c) {
        c.classList.toggle("active", c.getAttribute("data-category") === activeCategory);
      });
      render();
    });
  });

  document.getElementById("scholarships-search").addEventListener("input", function (e) {
    search = e.target.value.trim().toLowerCase();
    render();
  });

  fetch("data/scholarships.json")
    .then(function (r) { return r.json(); })
    .then(function (items) {
      scholarships = items;
      render();
    })
    .catch(function (err) {
      console.error(err);
      document.getElementById("scholarships-grid").innerHTML =
        '<div class="empty-state"><div class="es-title">Couldn\'t load scholarship data</div><p>Check that data/scholarships.json is reachable.</p></div>';
    });
})();
