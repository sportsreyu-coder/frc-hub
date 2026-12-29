// Signed-out landing page on index.html.
//
// Visibility: an inline script in <head> guesses "signed in" from the
// Supabase session key in localStorage and sets <html data-auth="in"> before
// first paint, so signed-in visitors never see the landing flash. Here we
// confirm with the real session and correct the guess either way (e.g. an
// expired token), and switch to the dashboard when someone signs in from
// the auth modal (which doesn't reload the page).
(function () {
  "use strict";

  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };

  function setSignedIn(signedIn) {
    var was = root.getAttribute("data-auth") === "in";
    if (signedIn) root.setAttribute("data-auth", "in");
    else root.removeAttribute("data-auth");
    if (signedIn && !was) window.scrollTo(0, 0);
  }

  var sb = window.__frcHubSupabase;
  if (sb) {
    sb.auth.getSession().then(function (res) {
      setSignedIn(!!(res.data.session && res.data.session.user));
    }, function () { setSignedIn(false); });
    sb.auth.onAuthStateChange(function (_event, session) {
      setSignedIn(!!(session && session.user));
    });
  } else {
    setSignedIn(false);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var still = window.matchMedia("(prefers-reduced-motion: reduce)");
  function days(n) { return n === 0 ? "Today" : n + (n === 1 ? " day" : " days"); }

  // ---- Countdown to Kickoff ----

  (function kickoff() {
    var Core = window.SeasonCore;
    if (!Core) return;
    var today = Core.startOfDay(new Date());
    var k = Core.firstSaturdayOfJanuary(today.getFullYear());
    if (today > k && Core.daysBetween(k, today) < 49) {
      var left = Core.daysBetween(today, Core.addDays(k, 49));
      $("lp-kick").textContent = days(left);
      $("lp-kick-label").textContent = "until week 1 events";
      $("lp-closing-title").textContent = "Week 1 is " + left + "\u00a0days away";
      return;
    }
    if (today > k) k = Core.firstSaturdayOfJanuary(today.getFullYear() + 1);
    var n = Core.daysBetween(today, k);
    $("lp-kick").textContent = days(n);
    $("lp-kick-label").textContent = n === 0 ? "is Kickoff" : "until Kickoff";
    $("lp-closing-title").textContent = n === 0 ? "Kickoff is today" : "Kickoff is " + days(n).replace(" ", "\u00a0") + " away";
  })();

  // ---- The season as an auto path: scroll drives the robot ----

  (function route() {
    var Core = window.SeasonCore, section = $("lp-route");
    var stops = Core && window.SEASON_MILESTONES ? Core.getMilestonesWithDates().slice().sort(function (a, b) { return a.date - b.date; }) : [];
    if (stops.length < 4) { section.hidden = true; return; }

    var NS = "http://www.w3.org/2000/svg";
    var PATH = "M70 585 C 60 450 90 330 200 318 S 330 420 400 330 S 330 90 470 78 S 640 150 610 262 S 470 420 560 520 S 800 610 868 500 S 760 330 800 230 S 900 120 935 78";
    function svg(tag, attrs, parent) {
      var n = document.createElementNS(NS, tag);
      Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
      if (parent) parent.appendChild(n);
      return n;
    }
    var root = svg("svg", { viewBox: "0 0 1000 650", role: "group", "aria-label": "Season milestones along a path" });
    var defs = svg("defs", {}, root), lamp = svg("radialGradient", { id: "lp-lamp", cx: "0", cy: "0", r: "210", gradientUnits: "userSpaceOnUse" }, defs);
    svg("stop", { offset: "0", "stop-color": "#41dd87", "stop-opacity": ".55" }, lamp);
    svg("stop", { offset: "1", "stop-color": "#41dd87", "stop-opacity": "0" }, lamp);
    // The same field as the background: border, midline, hub zone, two loading zones.
    svg("path", { class: "tape", d: "M20 20H980V630H20ZM320 20V630M20 20H170V160H20M980 630H820V500M980 500H820M820 500V630" }, root);
    svg("path", { class: "tape", d: "M720 196 757 260 720 324H646L609 260 646 196Z", transform: "translate(20 60)" }, root);
    var plan = svg("path", { class: "plan", d: PATH }, root);
    var done = svg("path", { class: "done", d: PATH }, root);
    var bot = svg("g", {}, root);
    svg("path", { d: "M22 0 210 -74A224 224 0 0 1 210 74Z", fill: "url(#lp-lamp)" }, bot);
    svg("rect", { x: -25, y: -25, width: 50, height: 50, rx: 7, fill: "#123d28", stroke: "#2b7a50", "stroke-width": 1.5 }, bot);
    svg("rect", { x: -18, y: -18, width: 36, height: 36, rx: 2, fill: "#1b2420" }, bot);
    [[-12, -12], [12, -12], [-12, 12], [12, 12]].forEach(function (c) { svg("circle", { cx: c[0], cy: c[1], r: 4.5, fill: "#0b100d", stroke: "#54665c" }, bot); });
    svg("rect", { x: 20, y: -4, width: 6, height: 8, rx: 2, fill: "#d9ffe9" }, bot);
    $("lp-route-map").appendChild(root);

    var length = plan.getTotalLength(), last = stops.length - 1;
    done.style.strokeDasharray = length;
    var labelled = {};
    var nodes = stops.map(function (m, i) {
      var p = plan.getPointAtLength(length * i / last);
      var g = svg("g", { class: "stop", tabindex: "0", role: "button", "aria-label": m.label + ", " + Core.formatDate(m.date) });
      root.insertBefore(g, bot);
      svg("circle", { cx: p.x, cy: p.y, r: 17 }, g);
      svg("circle", { cx: p.x, cy: p.y, r: 7 }, g);
      if (!labelled[m.phase]) {
        // The path leaves each phase in a different direction, so labels sit on the open side.
        var spot = [[24, 6, "start"], [0, 38, "middle"], [24, 6, "start"], [-24, 6, "end"]][Object.keys(labelled).length] || [24, 6, "start"];
        labelled[m.phase] = svg("text", { x: p.x + spot[0], y: p.y + spot[1], "text-anchor": spot[2] }, root);
        labelled[m.phase].textContent = m.phase.replace(" Season", "").replace("Competition", "Events");
      }
      function go() { window.scrollTo({ top: start() + span() * i / last, behavior: still.matches ? "auto" : "smooth" }); }
      g.addEventListener("click", go);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
      return g;
    });

    function start() { return section.getBoundingClientRect().top + window.scrollY; }
    function span() { return section.offsetHeight - window.innerHeight; }
    var at = -1, now = 0, target = 0, running = false;

    function show(i) {
      if (i === at) return;
      at = i;
      var m = stops[i];
      $("lp-route-phase").textContent = m.phase;
      $("lp-route-name").textContent = m.label;
      $("lp-route-date").textContent = Core.formatDate(m.date);
      $("lp-route-detail").textContent = (m.detail || "").replace(/ -- /g, ", ");
      Object.keys(labelled).forEach(function (k) { labelled[k].classList.toggle("is-here", k === m.phase); });
    }
    function draw() {
      var s = length * now, p = plan.getPointAtLength(s), a = plan.getPointAtLength(Math.max(0, s - 6)), b = plan.getPointAtLength(Math.min(length, s + 6));
      bot.setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ") rotate(" + (Math.atan2(b.y - a.y, b.x - a.x) * 57.2958).toFixed(1) + ")");
      done.style.strokeDashoffset = length - s;
      var i = Math.round(now * last);
      nodes.forEach(function (n, k) { n.classList.toggle("is-done", k / last <= now + 0.004); });
      show(i);
    }
    // The robot has weight: it eases towards where you scrolled to.
    function tick() {
      now += (target - now) * 0.16;
      if (Math.abs(target - now) < 0.0005) { now = target; running = false; }
      draw();
      if (running) requestAnimationFrame(tick);
    }
    function scrolled() {
      target = Math.max(0, Math.min(1, (window.scrollY - start()) / Math.max(1, span())));
      if (still.matches) { now = target; draw(); return; }
      if (!running && Math.abs(target - now) > 0.0004) { running = true; requestAnimationFrame(tick); }
    }
    window.addEventListener("scroll", scrolled, { passive: true });
    window.addEventListener("resize", scrolled);
    draw(); scrolled();
  })();

  // ---- Which grants fit: real listings, ruled out as you answer ----

  var ASKS = [
    { label: "We don’t have a 501(c)(3)", keep: function (g) { return (g.tags || []).indexOf("501c3-required") === -1; } },
    { label: "We’re run by a school", keep: function (g) { return g.schoolProgram !== "no"; } },
    { label: "Skip anything limited by location", keep: function (g) { return (g.tags || []).indexOf("geo-restricted") === -1; } },
    { label: "Only what’s open right now", keep: function (g) { return window.GrantStatus.isCurrentlyOpen(g); } },
  ];

  function renderFit(grants) {
    var GS = window.GrantStatus, host = $("lp-fit-asks"), list = $("lp-fit-list"), on = ASKS.map(function () { return false; });
    var ORDER = { "closing-soon": 0, open: 1, upcoming: 2, rolling: 3 };
    function rank(g) { var k = ORDER[GS.signal(g).key]; return k == null ? 9 : k; }
    function when(g) { var s = GS.signal(g), d = GS.parseDate(s.key === "upcoming" ? g.openDate : g.closeDate); return d ? d.getTime() : 9e15; }
    var sorted = grants.slice().sort(function (a, b) { return rank(a) - rank(b) || when(a) - when(b) || a.name.localeCompare(b.name); });
    var rows = {};
    list.innerHTML = "";

    function row(g) {
      if (rows[g.id]) return rows[g.id];
      var a = el("a", "fit-row"), s = GS.signal(g), d = GS.parseDate(s.key === "upcoming" ? g.openDate : g.closeDate);
      a.href = "grants.html?q=" + encodeURIComponent(g.name);
      a.appendChild(el("b", null, g.name));
      a.appendChild(el("span", null, g.notes || ""));
      a.appendChild(el("em", null, rank(g) < 3 && d ? (s.key === "upcoming" ? "Opens " : "Closes ") + GS.formatDeadline(d).replace(/, \d+$/, "") : rank(g) === 3 ? "Rolling" : s.word));
      return (rows[g.id] = a);
    }
    function update(first) {
      var fits = sorted.filter(function (g) { return ASKS.every(function (q, i) { return !on[i] || q.keep(g); }); });
      $("lp-fit-n").textContent = fits.length;
      $("lp-fit-of").textContent = "of " + grants.length + " grants still fit";
      var before = {};
      [].forEach.call(list.children, function (n) { before[n.href] = n.getBoundingClientRect().top; });
      list.textContent = "";
      fits.slice(0, 7).forEach(function (g) { list.appendChild(row(g)); });
      if (!fits.length) list.appendChild(el("p", "finder-hint", "Nothing fits all of that today. Turn one answer off."));
      if (first || still.matches || !list.animate) return;
      // Rows that stay slide up to close the gaps; new ones come in from below.
      [].forEach.call(list.children, function (n) {
        var was = before[n.href], dy = was == null ? 40 : was - n.getBoundingClientRect().top;
        if (dy) n.animate([{ transform: "translateY(" + dy + "px)", opacity: was == null ? 0 : 1 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.23,1,.32,1)" });
      });
    }
    ASKS.forEach(function (q, i) {
      var l = el("label", "fit-ask"), sw = el("span", "switch"), box = el("input"), track = el("span", "switch-track");
      box.type = "checkbox";
      box.setAttribute("role", "switch");
      track.appendChild(el("span", "switch-thumb"));
      sw.appendChild(box); sw.appendChild(track);
      l.appendChild(el("span", null, q.label)); l.appendChild(sw);
      box.addEventListener("change", function () { on[i] = box.checked; update(); });
      host.appendChild(l);
    });
    update(true);

    var next = sorted.filter(function (g) { return rank(g) < 2 && GS.parseDate(g.closeDate); })[0];
    if (next) {
      var today = new Date(); today.setHours(0, 0, 0, 0);
      $("lp-next-days").textContent = days(Math.round((GS.parseDate(next.closeDate) - today) / 86400000));
      $("lp-next-label").textContent = "until " + next.name + " closes";
      $("lp-next").hidden = false;
    }
  }

  // ---- What's in the hub: counts from the data files ----

  function load(file) { return fetch("data/" + file + ".json").then(function (r) { if (!r.ok) throw new Error(file); return r.json(); }); }
  load("grants").then(function (g) { $("lp-n-grants").textContent = g.length + " tracked"; renderFit(g); }).catch(function () { document.querySelector(".fit").hidden = true; });
  load("scholarships").then(function (s) { $("lp-n-scholarships").textContent = s.length + " listed"; }).catch(function () {});
  load("fundraising").then(function (s) { $("lp-n-fundraising").textContent = s.length + " ideas"; }).catch(function () {});
  load("resources").then(function (s) { $("lp-n-resources").textContent = s.length + " links"; }).catch(function () {});
  if (window.SEASON_MILESTONES) $("lp-n-season").textContent = window.SEASON_MILESTONES.length + " milestones";
  if (window.FRC_DISTRICTS) $("lp-n-forum").textContent = window.FRC_DISTRICTS.filter(function (d) { return d.value !== "none" && d.value !== "other"; }).length + " districts";

  // ---- Build log sample: a working clock, one second to the minute ----

  (function hours() {
    var log = $("lp-hours-log"), go = $("lp-hours-go"), rest = $("lp-hours-break"), clock = $("lp-hours-clock"), task = $("lp-hours-task");
    var FULL = 180, mins = 0, state = "idle", current = null, timer = null, last = 0;
    function fmt(m) { m = Math.floor(m); return Math.floor(m / 60) + "h " + (m % 60 < 10 ? "0" : "") + m % 60 + "m"; }
    function row(who, what, m) {
      var r = el("div", "hours-row");
      r.appendChild(el("span", null, who)); r.appendChild(el("span", null, what)); r.appendChild(el("span", null, fmt(m))); r.appendChild(el("i"));
      r.style.setProperty("--w", Math.min(1, m / FULL));
      return r;
    }
    [["Avery", "Crimp the battery leads", 101], ["Jordan", "Cut intake side plates", 145], ["Riley", "Draft the sponsor update", 52]].forEach(function (x) { log.appendChild(row(x[0], x[1], x[2])); });

    function paint() {
      clock.textContent = fmt(mins);
      if (current) { current.children[2].textContent = fmt(mins); current.style.setProperty("--w", Math.min(1, mins / FULL)); current.classList.toggle("is-paused", state === "break"); }
      go.textContent = state === "idle" ? "Start task" : "Stop";
      rest.textContent = state === "break" ? "Back to work" : "Take a break";
      rest.disabled = state === "idle";
      task.disabled = state !== "idle";
    }
    function beat() { var t = performance.now(); if (state === "on") mins += (t - last) / 1000; last = t; paint(); }
    go.addEventListener("click", function () {
      if (state === "idle") {
        mins = 0; state = "on"; last = performance.now();
        current = row("You", task.value, 0);
        log.insertBefore(current, log.firstChild);
        if (log.children.length > 4) log.removeChild(log.lastChild);
        timer = setInterval(beat, 200);
      } else { beat(); state = "idle"; clearInterval(timer); current = null; }
      paint();
    });
    rest.addEventListener("click", function () { beat(); state = state === "on" ? "break" : "on"; paint(); });
    paint();
  })();
})();
