(function () {
  "use strict";

  var state = {
    search: "",
    statusOpen: false,
    savedOnly: false,
    boosts: new Set(),
    c3: null, // "have" | "school" | "neither" | null
    schoolProgram: false, // true = hide grants that exclude school programs/activities
    stateFilter: "", // "" | "__nationwide__" | a US state name
    sort: "deadline",
    limit: 24,
  };

  var US_STATES = [
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut",
    "Delaware", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa",
    "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan",
    "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada",
    "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina",
    "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
    "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
    "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming",
    "District of Columbia",
  ];

  var BOOST_LABELS = {
    "rookie-friendly": "Great fit for a rookie/2nd-year team",
    "corporate-employee": "Mentor/employee connection helps here",
    "demographics": "Diversity & outreach focus",
    "sustainability": "Sustainability project focus",
  };

  var PAGE_SIZE = 24;
  var grants = [];
  var completedGrants = {}; // populated from the signed-in user's team, if any (see loadCompletedGrants below)
  var rosterNames = {}; // user_id -> display name, for pipeline owner display (G3)

  var TAG_LABELS = {
    "corporate-employee": "Employee/mentor connection helps",
    "rookie-friendly": "Rookie-friendly",
    "demographics": "Diversity & outreach focus",
    "sustainability": "Sustainability focus",
    "501c3-required": "501(c)(3) required",
    "school-or-501c3": "School or 501(c)(3) OK",
    "no-501c3-required": "No 501(c)(3) required",
    "no-geo-restrictions": "No location restrictions",
    "geo-restricted": "Location restricted",
    "no-school-programs": "Not for school programs",
  };

  var TAG_ORDER = [
    "no-geo-restrictions", "geo-restricted", "corporate-employee", "rookie-friendly",
    "demographics", "sustainability", "501c3-required", "school-or-501c3", "no-501c3-required", "no-school-programs",
  ];

  var GrantStatus = window.GrantStatus;

  var STAR_POINTS = '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>';
  var STAR_SVG_OUTLINE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + STAR_POINTS + '</svg>';
  var STAR_SVG_FILLED = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + STAR_POINTS + '</svg>';

  // Sorts by actual close date (grants without a parseable one sort last).
  function closeTimestamp(g) {
    var d = GrantStatus.parseDate(g.closeDate);
    return d ? d.getTime() : Infinity;
  }

  // True if the grant's closeDate has already passed, regardless of the
  // hand-entered status field (catches "unsure"-tagged grants with a stale
  // date so they don't sort as if closing soonest -- see grant-status.js).
  function isPastDeadline(g) {
    var d = GrantStatus.parseDate(g.closeDate);
    if (!d) return false;
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    return d.getTime() < today.getTime();
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (k === "class") node.className = v;
        else node.setAttribute(k, v);
      });
    }
    (children || []).forEach(function (c) {
      if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  function fetchJSON(path) {
    return fetch(path).then(function (r) {
      if (!r.ok) throw new Error("Failed to load " + path);
      return r.json();
    });
  }

  function renderStats() {
    var total = grants.length;
    var open = grants.filter(function (g) { return GrantStatus.isCurrentlyOpen(g); }).length;
    var rolling = grants.filter(function (g) { return GrantStatus.describe(g).key === "rolling"; }).length;
    var unknown = grants.filter(function (g) { return GrantStatus.getGrantStatus(g) === "unknown"; }).length;
    var geo = grants.filter(function (g) { return g.tags.indexOf("no-geo-restrictions") !== -1; }).length;
    var no501 = grants.filter(function (g) { return g.tags.indexOf("no-501c3-required") !== -1; }).length;
    document.getElementById("stat-total").textContent = total || "—";
    document.getElementById("stat-open").textContent = open || "—";
    document.getElementById("stat-geo").textContent = geo || "—";
    document.getElementById("stat-no501").textContent = no501 || "—";
    var note = document.getElementById("stat-undated-note");
    if (note) {
      note.textContent = rolling + " with no fixed deadline (rolling) · " + unknown + " with dates not yet published";
    }
  }

  function renderFeatured() {
    var openWithDates = grants
      .filter(function (g) { return GrantStatus.isCurrentlyOpen(g) && g.closeDate; })
      .sort(function (a, b) { return closeTimestamp(a) - closeTimestamp(b); });
    var datesTable = document.getElementById("dates-table");
    datesTable.innerHTML = "";
    if (openWithDates.length === 0) {
      datesTable.appendChild(el("p", { class: "dates-empty" }, [
        "No upcoming deadlines published right now — check back soon.",
      ]));
      return;
    }
    openWithDates.slice(0, 4).forEach(function (g) {
      var sig = GrantStatus.signal(g);
      var sub = g.notes || (g.tags.indexOf("no-geo-restrictions") !== -1 ? "No location restrictions" : "See grantor site for criteria");
      datesTable.appendChild(el("div", { class: "dates-row" }, [
        el("span", { class: "dcode" }, [GrantStatus.formatDeadline(GrantStatus.parseDate(g.closeDate))]),
        el("span", {}, [
          el("span", { class: "dname" }, [g.name]),
          el("span", { class: "dsub" }, [sub]),
        ]),
        el("span", { class: "sign-chip tone-" + sig.tone }, [el("b", {}, [sig.word]), " " + sig.label]),
      ]));
    });
  }

  function textMatches(g) {
    if (!state.search) return true;
    var hay = (g.name + " " + g.notes).toLowerCase();
    return hay.indexOf(state.search) !== -1;
  }

  function savedMatches(g) {
    return !state.savedOnly || (window.SavedGrants && window.SavedGrants.isSaved(g.id));
  }

  // Only status, 501(c)(3) requirement, and geographic restriction can make
  // a grant genuinely unavailable to a team -- those are the only things
  // allowed to remove a grant from the list. Team-profile attributes
  // (rookie status, a mentor connection, etc.) never disqualify a team
  // from anything else, so they only re-sort and badge matches below.
  // Returns null when the grant is available, or a short human reason why
  // it was excluded -- that reason is what powers the "excluded, see why"
  // panel instead of just letting grants disappear silently.
  function exclusionReason(g) {
    if (state.statusOpen && !GrantStatus.isCurrentlyOpen(g)) return "Not currently open";

    if (state.c3 === "school" && g.require501c3 === "required") return "Requires a 501(c)(3)";
    if (state.c3 === "neither") {
      if (g.require501c3 === "required") return "Requires a 501(c)(3)";
      if (g.require501c3 === "school-or-501c3") return "Requires a 501(c)(3) or school affiliation";
    }

    if (state.schoolProgram && g.schoolProgram === "no") return "Excludes school programs / school activities";

    if (state.stateFilter === "__nationwide__" && g.tags.indexOf("no-geo-restrictions") === -1) {
      return "Has a location restriction";
    }
    if (state.stateFilter && state.stateFilter !== "__nationwide__") {
      var noRestriction = g.tags.indexOf("no-geo-restrictions") !== -1;
      var mentionsState = g.notes && g.notes.toLowerCase().indexOf(state.stateFilter.toLowerCase()) !== -1;
      if (!noRestriction && !mentionsState) return "Doesn't mention " + state.stateFilter + " in its notes";
    }
    return null;
  }

  function isBoosted(g) {
    if (state.boosts.size === 0) return false;
    var matched = false;
    state.boosts.forEach(function (b) { if (g.tags.indexOf(b) !== -1) matched = true; });
    return matched;
  }

  function matchedBoosts(g) {
    var out = [];
    state.boosts.forEach(function (b) { if (g.tags.indexOf(b) !== -1) out.push(b); });
    return out;
  }

  // Uses describe() so the tier matches the card's badge (e.g. "TBD" dates
  // show "Check site", not rolling).
  function deadlineTier(g) {
    var key = GrantStatus.describe(g).key;
    if (key === "open" || key === "closing-soon") return 0;
    if (key === "rolling") return 1;
    return 2;
  }

  function sortGrants(list) {
    var copy = list.slice();
    var cmp;
    if (state.sort === "az") {
      cmp = function (a, b) { return a.name.localeCompare(b.name); };
    } else if (state.sort === "deadline") {
      cmp = function (a, b) {
        var aClosed = isPastDeadline(a) || GrantStatus.getGrantStatus(a) === "closed";
        var bClosed = isPastDeadline(b) || GrantStatus.getGrantStatus(b) === "closed";
        if (aClosed !== bClosed) return aClosed ? 1 : -1;
        // Open grants by date, then rolling, then anything not open yet.
        var ta = deadlineTier(a), tb = deadlineTier(b);
        if (ta !== tb) return ta - tb;
        return closeTimestamp(a) - closeTimestamp(b) || a.name.localeCompare(b.name);
      };
    } else {
      var rank = { open: 0, "closing-soon": 0, rolling: 1, upcoming: 1, unknown: 1, closed: 2 };
      cmp = function (a, b) { return (rank[GrantStatus.getGrantStatus(a)] - rank[GrantStatus.getGrantStatus(b)]) || a.name.localeCompare(b.name); };
    }
    if (state.boosts.size > 0) {
      copy.sort(function (a, b) {
        var ba = isBoosted(a), bb = isBoosted(b);
        if (ba !== bb) return ba ? -1 : 1;
        return cmp(a, b);
      });
    } else {
      copy.sort(cmp);
    }
    return copy;
  }

  function datesLine(g) {
    var openD = GrantStatus.parseDate(g.openDate);
    var closeD = GrantStatus.parseDate(g.closeDate);
    if (!openD && !closeD) return "Dates not published, check the grantor site";
    var bits = [];
    if (openD) bits.push("Opens " + GrantStatus.formatDeadline(openD));
    if (closeD) bits.push("Closes " + GrantStatus.formatDeadline(closeD));
    // Flagged in data/grants.json as having no official source for its
    // dates -- say so here too, so the line agrees with the badge.
    if (g.unverified) return "Reported, not confirmed: " + bits.join(" · ");
    return bits.join(" · ");
  }

  var PIPELINE_STAGES = ["interested", "drafting", "submitted", "awarded", "declined"];
  var STAGE_LABELS = { interested: "Interested", drafting: "Drafting", submitted: "Submitted", awarded: "Awarded", declined: "Declined" };

  // G3: stage/owner/notes controls for a saved grant, shown only once a
  // team is actually tracking it (saved_grants row exists) -- a solo/
  // no-team save is just a bookmark, nothing to manage here.
  function pipelineControl(g) {
    if (!window.FRCTeam || !window.FRCTeam.state.team) return null;
    var entry = window.SavedGrants.getPipelineEntry(g.id);
    if (!entry) return null;

    var stageSelect = el("select", { "aria-label": "Pipeline stage for " + g.name, class: "pipeline-stage-select" },
      PIPELINE_STAGES.map(function (s) { return el("option", { value: s }, [STAGE_LABELS[s]]); })
    );
    stageSelect.value = entry.stage;
    stageSelect.addEventListener("click", function (e) { e.preventDefault(); });
    stageSelect.addEventListener("change", function (e) {
      e.stopPropagation();
      var patch = { stage: stageSelect.value };
      if (stageSelect.value === "submitted" && !entry.submitted_at) patch.submitted_at = new Date().toISOString().slice(0, 10);
      window.FRCTeam.updatePipelineEntry(g.id, patch).then(function () {
        window.SavedGrants.refresh().then(render);
      });
    });

    var ownerUid = window.FRCTeam.state.user && window.FRCTeam.state.user.id;
    var ownerName = entry.owner_user_id ? (rosterNames[entry.owner_user_id] || "Teammate") : null;
    var ownerBtn = el("button", { type: "button", class: "ms-expand-toggle" }, [
      entry.owner_user_id === ownerUid ? "Assigned to you" : (ownerName ? "Assigned to " + ownerName : "Assign to me"),
    ]);
    ownerBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var next = entry.owner_user_id === ownerUid ? null : ownerUid;
      window.FRCTeam.updatePipelineEntry(g.id, { owner_user_id: next }).then(function () {
        window.SavedGrants.refresh().then(render);
      });
    });

    return el("div", { class: "gc-pipeline" }, [stageSelect, ownerBtn]);
  }

  // Admin-approved community criteria for this grant (see js/criteria.js).
  function approvedCriteria(g) {
    var list = window.GrantCriteria ? window.GrantCriteria.approvedFor(g.id) : [];
    if (!list.length) return null;
    return el("div", { class: "gc-criteria" }, [
      el("div", { class: "gc-criteria-label" }, ["Community-suggested criteria"]),
      el("ul", {}, list.map(function (c) { return el("li", {}, [c.criteria]); })),
    ]);
  }

  // "⋯" menu beside the star: Suggest criteria / Report a bug.
  var openMenu = null;
  function closeMenu() {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.btn.setAttribute("aria-expanded", "false");
    openMenu = null;
  }
  document.addEventListener("click", function (e) {
    if (openMenu && !openMenu.wrap.contains(e.target)) closeMenu();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && openMenu) { var b = openMenu.btn; closeMenu(); b.focus(); }
  });

  function moreMenu(g) {
    var btn = el("button", {
      type: "button", class: "gc-more-btn", "aria-haspopup": "menu", "aria-expanded": "false",
      "aria-label": "More options for " + g.name, title: "More options",
    });
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    var suggest = el("button", { type: "button", role: "menuitem", class: "gc-menu-item" }, ["Suggest criteria"]);
    var report = el("a", {
      role: "menuitem", class: "gc-menu-item", target: "_blank", rel: "noopener noreferrer",
      href: "https://github.com/sportsreyu-coder/frc-hub/issues/new?title=" + encodeURIComponent("Bug: " + g.name + " (" + g.id + ")"),
    }, ["Report a bug"]);
    var menu = el("div", { class: "gc-menu", role: "menu" }, [suggest, report]);
    menu.hidden = true;
    var wrap = el("div", { class: "gc-more" }, [btn, menu]);
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      var wasOpen = openMenu && openMenu.btn === btn;
      closeMenu();
      if (wasOpen) return;
      menu.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      openMenu = { btn: btn, menu: menu, wrap: wrap };
    });
    suggest.addEventListener("click", function () {
      closeMenu();
      window.GrantCriteria && window.GrantCriteria.openSuggest(g);
    });
    report.addEventListener("click", closeMenu);
    return wrap;
  }

  function signBand(g) {
    var sig = GrantStatus.signal(g);
    return el("div", { class: "sign-band tone-" + sig.tone }, [
      el("span", { class: "sign-word" }, [sig.word]),
      el("span", { class: "sign-detail" }, [sig.label]),
    ]);
  }

  function grantCard(g) {
    var visibleTags = TAG_ORDER.filter(function (t) {
      return t === "no-school-programs" ? g.schoolProgram === "no" : g.tags.indexOf(t) !== -1;
    });
    var boosted = matchedBoosts(g);
    var badge = boosted.length
      ? el("span", { class: "great-fit-badge" }, ["Great fit — " + boosted.map(function (b) { return BOOST_LABELS[b] || b; }).join(", ")])
      : null;

    var completedPill = completedGrants["grant-" + g.id]
      ? el("span", { class: "pill pill-open" }, ["✓ Your team completed this"])
      : null;

    var verifiedText = GrantStatus.verifiedLabel(g.lastVerified);
    var saved = window.SavedGrants && window.SavedGrants.isSaved(g.id);
    var saveBtn = el("button", {
      type: "button",
      class: "gc-save-btn" + (saved ? " is-saved" : ""),
      "aria-pressed": String(!!saved),
      "aria-label": saved ? "Unsave " + g.name : "Save " + g.name,
      title: saved ? "Saved" : "Save this grant",
    });
    saveBtn.innerHTML = saved ? STAR_SVG_FILLED : STAR_SVG_OUTLINE;
    saveBtn.addEventListener("click", function (e) {
      e.preventDefault();
      if (!window.SavedGrants.confirmUnsave(g.id)) return;
      window.SavedGrants.toggle(g.id);
      render();
    });

    return el("article", { class: "grant-card" + (boosted.length ? " is-boosted" : "") }, [
      signBand(g),
      badge,
      saveBtn,
      moreMenu(g),
      el("div", { class: "gc-top" }, [
        el("h2", { class: "gc-name" }, [g.name]),
      ]),
      completedPill,
      el("div", { class: "gc-dates" }, [datesLine(g)]),
      g.notes ? el("p", { class: "gc-notes" }, [g.notes]) : null,
      g.amount ? el("div", { class: "gc-amount" }, [g.amount]) : null,
      visibleTags.length ? el("div", { class: "gc-tags" }, visibleTags.map(function (t) {
        return el("span", { class: "tag" }, [TAG_LABELS[t] || t]);
      })) : null,
      el("div", { class: "gc-bottom" }, [
        g.employeeConnection === "yes" ? el("span", { class: "gc-meta" }, ["Employee/mentor tie noted"]) : null,
        el("a", { class: "gc-link", href: g.link || "#", target: "_blank", rel: "noopener" }, [g.link ? "View & apply →" : "No link yet"]),
      ]),
      verifiedText ? el("div", { class: "gc-verified age-" + (GrantStatus.verifiedAge(g.lastVerified) || "aging") }, [verifiedText]) : null,
      approvedCriteria(g),
      pipelineControl(g),
    ]);
  }

  function resultsText(sorted) {
    if (!grants.length) return "Loading grant data…";

    var total = grants.length;
    var base;
    if (sorted.length === total) {
      base = "Showing all " + total + " grants";
    } else if (sorted.length === 0) {
      base = "None of the " + total + " grants fit those requirements";
    } else {
      base = "Showing " + sorted.length + " of " + total + " grants you're eligible for";
    }

    if (state.boosts.size > 0 && sorted.length > 0) {
      var boostedCount = sorted.filter(isBoosted).length;
      if (boostedCount > 0) {
        base += " — " + boostedCount + (boostedCount === 1 ? " is" : " are") + " a great fit for you";
      } else {
        base += " — none stand out as an especially strong fit, but you can still apply to any of them";
      }
    }
    return base;
  }

  function activeFilterCount() {
    var n = 0;
    if (state.statusOpen) n++;
    if (state.savedOnly) n++;
    if (state.c3) n++;
    if (state.schoolProgram) n++;
    if (state.stateFilter) n++;
    n += state.boosts.size;
    return n;
  }

  function updateFiltersToggleLabel() {
    var n = activeFilterCount();
    document.getElementById("filters-toggle-label").textContent = n > 0 ? "Filters (" + n + " active)" : "Filters";
  }

  var C3_LABELS = {
    have: "We have a 501(c)(3)",
    school: "School-affiliated, no 501(c)(3)",
    neither: "Neither",
  };

  function clearAllFilters() {
    state.search = "";
    state.statusOpen = false;
    state.savedOnly = false;
    state.boosts.clear();
    state.c3 = null;
    state.schoolProgram = false;
    state.stateFilter = "";
    state.limit = PAGE_SIZE;
    document.getElementById("search-input").value = "";
    document.getElementById("state-select").value = "";
    document.querySelectorAll(".chip").forEach(function (c) { c.classList.remove("active"); });
  }

  function syncFilterButtons() {
    document.querySelectorAll('[data-filter="status"]').forEach(function (b) { b.classList.toggle("active", state.statusOpen); });
    document.querySelectorAll('[data-filter="saved"]').forEach(function (b) { b.classList.toggle("active", state.savedOnly); });
    document.querySelectorAll('[data-filter="c3"]').forEach(function (b) {
      b.classList.toggle("active", state.c3 === b.getAttribute("data-value"));
    });
    document.querySelectorAll('[data-filter="school"]').forEach(function (b) { b.classList.toggle("active", state.schoolProgram); });
    document.querySelectorAll('[data-filter="boost"]').forEach(function (b) {
      b.classList.toggle("active", state.boosts.has(b.getAttribute("data-value")));
    });
    document.querySelectorAll('[data-filter="state"]').forEach(function (b) {
      b.classList.toggle("active", state.stateFilter === b.getAttribute("data-value"));
    });
  }

  function renderActiveChips() {
    var row = document.getElementById("active-filter-chips");
    row.innerHTML = "";
    var chips = [];

    if (state.search) {
      chips.push({ label: "Search: “" + state.search + "”", remove: function () { state.search = ""; document.getElementById("search-input").value = ""; } });
    }
    if (state.statusOpen) {
      chips.push({ label: "Currently open", remove: function () { state.statusOpen = false; } });
    }
    if (state.savedOnly) {
      chips.push({ label: "★ Saved only", remove: function () { state.savedOnly = false; } });
    }
    if (state.c3) {
      chips.push({ label: C3_LABELS[state.c3] || state.c3, remove: function () { state.c3 = null; } });
    }
    if (state.schoolProgram) {
      chips.push({ label: "School program applicable", remove: function () { state.schoolProgram = false; } });
    }
    if (state.stateFilter) {
      var label = state.stateFilter === "__nationwide__" ? "Nationwide grants only" : state.stateFilter;
      chips.push({ label: label, remove: function () { state.stateFilter = ""; document.getElementById("state-select").value = ""; } });
    }
    state.boosts.forEach(function (b) {
      chips.push({ label: BOOST_LABELS[b] || b, remove: function () { state.boosts.delete(b); } });
    });

    if (chips.length === 0) {
      row.hidden = true;
      return;
    }
    row.hidden = false;
    chips.forEach(function (c) {
      var btn = el("button", { type: "button", class: "active-filter-chip" }, [
        c.label,
        el("span", { class: "afc-remove", "aria-hidden": "true" }, ["×"]),
      ]);
      btn.setAttribute("aria-label", "Remove filter: " + c.label);
      btn.addEventListener("click", function () {
        c.remove();
        state.limit = PAGE_SIZE;
        syncFilterButtons();
        render();
        syncUrl();
      });
      row.appendChild(btn);
    });
  }

  // F5: mirror filter/search/sort state into the URL (replaceState, not
  // pushState -- these change on every keystroke/click, so pushing would
  // flood Back with useless steps) so a copied or reloaded URL restores
  // the same view. Read back once on load, below.
  function syncUrl() {
    var params = new URLSearchParams();
    if (state.search) params.set("q", state.search);
    if (state.statusOpen) params.set("status", "open");
    if (state.savedOnly) params.set("saved", "1");
    if (state.c3) params.set("c3", state.c3);
    if (state.schoolProgram) params.set("school", "1");
    if (state.stateFilter) params.set("state", state.stateFilter);
    if (state.boosts.size) params.set("boost", Array.from(state.boosts).join(","));
    if (state.sort !== "deadline") params.set("sort", state.sort);
    var qs = params.toString();
    history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
  }

  function applyUrlToState() {
    var params = new URLSearchParams(location.search);
    if (params.has("q")) { state.search = params.get("q").toLowerCase(); document.getElementById("search-input").value = params.get("q"); }
    if (params.get("status") === "open") {
      state.statusOpen = true;
      document.querySelectorAll('[data-filter="status"]').forEach(function (b) { b.classList.add("active"); });
    }
    if (params.get("saved") === "1") {
      state.savedOnly = true;
      document.querySelectorAll('[data-filter="saved"]').forEach(function (b) { b.classList.add("active"); });
    }
    if (params.has("c3")) {
      state.c3 = params.get("c3");
      document.querySelectorAll('[data-filter="c3"]').forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-value") === state.c3); });
    }
    if (params.get("school") === "1") {
      state.schoolProgram = true;
      document.querySelectorAll('[data-filter="school"]').forEach(function (b) { b.classList.add("active"); });
    }
    if (params.has("state")) {
      state.stateFilter = params.get("state");
      document.getElementById("state-select").value = state.stateFilter;
      document.querySelectorAll('[data-filter="state"]').forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-value") === state.stateFilter); });
    }
    if (params.has("boost")) {
      params.get("boost").split(",").forEach(function (b) { if (b) state.boosts.add(b); });
      document.querySelectorAll('[data-filter="boost"]').forEach(function (b) { b.classList.toggle("active", state.boosts.has(b.getAttribute("data-value"))); });
    }
    if (params.has("sort")) {
      state.sort = params.get("sort");
      document.getElementById("sort-select").value = state.sort;
    }
    if (activeFilterCount()) document.getElementById("filter-panel").hidden = false;
  }

  function render() {
    updateFiltersToggleLabel();
    renderActiveChips();
    var searchMatched = grants.filter(textMatches).filter(savedMatches);
    var shown = [];
    var excluded = [];
    searchMatched.forEach(function (g) {
      var reason = exclusionReason(g);
      if (reason) excluded.push({ grant: g, reason: reason });
      else shown.push(g);
    });
    var sorted = sortGrants(shown);
    var grid = document.getElementById("grant-grid");
    grid.innerHTML = "";

    document.getElementById("results-count").textContent = resultsText(sorted);

    if (sorted.length === 0 && grants.length > 0) {
      var clearBtn = el("button", { type: "button", class: "reset-btn" }, ["Clear filters"]);
      clearBtn.addEventListener("click", function () {
        clearAllFilters();
        syncFilterButtons();
        render();
        syncUrl();
      });
      grid.appendChild(el("div", { class: "empty-state" }, [
        el("div", { class: "es-title" }, ["No grants match these filters"]),
        el("p", {}, ["Try clearing a filter or broadening your search."]),
        clearBtn,
      ]));
    } else {
      sorted.slice(0, state.limit).forEach(function (g) { grid.appendChild(grantCard(g)); });
    }

    var moreRow = document.getElementById("show-more-row");
    var moreBtn = document.getElementById("show-more-btn");
    var remaining = sorted.length - state.limit;
    if (remaining > 0) {
      moreRow.hidden = false;
      moreBtn.textContent = "Show " + Math.min(PAGE_SIZE, remaining) + " more";
    } else {
      moreRow.hidden = true;
    }

    renderExcluded(excluded);
  }

  function renderExcluded(excluded) {
    var panel = document.getElementById("excluded-panel");
    var toggle = document.getElementById("excluded-toggle");
    var list = document.getElementById("excluded-list");

    if (excluded.length === 0) {
      panel.hidden = true;
      list.hidden = true;
      list.innerHTML = "";
      return;
    }

    panel.hidden = false;
    var expanded = !list.hidden;
    toggle.textContent = (expanded ? "Hide" : "Show") + " " + excluded.length +
      (excluded.length === 1 ? " excluded grant" : " excluded grants") + " and why →";

    list.innerHTML = "";
    excluded
      .slice()
      .sort(function (a, b) { return a.grant.name.localeCompare(b.grant.name); })
      .forEach(function (item) {
        list.appendChild(el("div", { class: "excluded-row" }, [
          el("a", { class: "ex-name", href: item.grant.link || "#", target: "_blank", rel: "noopener" }, [item.grant.name]),
          el("span", { class: "ex-reason" }, [item.reason]),
        ]));
      });

    toggle.onclick = function () {
      list.hidden = !list.hidden;
      toggle.textContent = (!list.hidden ? "Hide" : "Show") + " " + excluded.length +
        (excluded.length === 1 ? " excluded grant" : " excluded grants") + " and why →";
    };
  }

  function setupFinder() {
    var filterPanel = document.getElementById("filter-panel");
    var filtersToggleBtn = document.getElementById("filters-toggle-btn");
    filtersToggleBtn.addEventListener("click", function () {
      var expanded = filtersToggleBtn.getAttribute("aria-expanded") === "true";
      filterPanel.hidden = expanded;
      filtersToggleBtn.setAttribute("aria-expanded", String(!expanded));
    });

    document.querySelectorAll('[data-filter="status"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.statusOpen = !state.statusOpen;
        state.limit = PAGE_SIZE;
        syncFilterButtons();
        render();
        syncUrl();
      });
    });

    document.querySelectorAll('[data-filter="saved"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.savedOnly = !state.savedOnly;
        state.limit = PAGE_SIZE;
        btn.classList.toggle("active", state.savedOnly);
        render();
        syncUrl();
      });
    });

    var stateSelect = document.getElementById("state-select");
    US_STATES.forEach(function (s) {
      stateSelect.appendChild(el("option", { value: s }, [s]));
    });
    stateSelect.addEventListener("change", function (e) {
      state.stateFilter = e.target.value;
      state.limit = PAGE_SIZE;
      syncFilterButtons();
      render();
      syncUrl();
    });

    document.querySelectorAll('[data-filter="state"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-value");
        var already = state.stateFilter === val;
        state.stateFilter = already ? "" : val;
        stateSelect.value = state.stateFilter;
        state.limit = PAGE_SIZE;
        syncFilterButtons();
        render();
        syncUrl();
      });
    });

    document.querySelectorAll('[data-filter="boost"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-value");
        if (state.boosts.has(val)) state.boosts.delete(val);
        else state.boosts.add(val);
        syncFilterButtons();
        render();
        syncUrl();
      });
    });

    document.querySelectorAll('[data-filter="school"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.schoolProgram = !state.schoolProgram;
        state.limit = PAGE_SIZE;
        syncFilterButtons();
        render();
        syncUrl();
      });
    });

    document.querySelectorAll('[data-filter="c3"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-value");
        var already = state.c3 === val;
        state.c3 = already ? null : val;
        state.limit = PAGE_SIZE;
        syncFilterButtons();
        render();
        syncUrl();
      });
    });

    document.getElementById("search-input").addEventListener("input", function (e) {
      state.search = e.target.value.trim().toLowerCase();
      state.limit = PAGE_SIZE;
      render();
      syncUrl();
    });

    document.getElementById("sort-select").addEventListener("change", function (e) {
      state.sort = e.target.value;
      render();
      syncUrl();
    });

    document.getElementById("show-more-btn").addEventListener("click", function () {
      state.limit += PAGE_SIZE;
      render();
    });

    document.getElementById("reset-filters").addEventListener("click", function () {
      clearAllFilters();
      render();
      syncUrl();
    });
  }

  function refreshCriteriaQueue() {
    var byId = {};
    grants.forEach(function (g) { byId[g.id] = g; });
    window.GrantCriteria.renderQueue(document.getElementById("criteria-queue"), byId);
  }

  fetchJSON("data/grants.json")
    .then(function (g) {
      grants = g;
      renderStats();
      renderFeatured();
      setupFinder();
      applyUrlToState();
      render();
      if (window.SavedGrants) window.SavedGrants.onChange(render);
      if (window.GrantCriteria) {
        window.GrantCriteria.onChange(render);
        window.GrantCriteria.ready.then(refreshCriteriaQueue);
        if (window.FRCTeam) window.FRCTeam.onChange(function () { window.GrantCriteria.refresh().then(refreshCriteriaQueue); });
      }
    })
    .catch(function (err) {
      console.error(err);
      document.getElementById("grant-grid").innerHTML =
        '<div class="empty-state"><div class="es-title">Couldn\'t load grant data</div><p>Check that data/grants.json is reachable.</p></div>';
    });

  // Read-only "your team completed this" badge, sourced from the same
  // shared team_data blob Season Tracker's grant checklist writes to
  // (see js/season.js's toggleCompletedGrant) -- the actual mark-complete
  // control lives only there, so there's one write path, not two.
  if (window.FRCTeam) {
    window.FRCTeam.onChange(loadCompletedGrants);
    window.FRCTeam.ready.then(loadCompletedGrants);
  }
  function loadCompletedGrants() {
    if (!window.FRCTeam.state.team) { completedGrants = {}; render(); return; }
    window.FRCTeam.loadTeamData().then(function (data) {
      completedGrants = (data && data.completedGrants) || {};
      render();
    });
    window.FRCTeam.loadRoster().then(function (rows) {
      rosterNames = {};
      rows.forEach(function (r) { rosterNames[r.user_id] = (r.profile && r.profile.display_name) || "Teammate"; });
      render();
    });
  }
})();
