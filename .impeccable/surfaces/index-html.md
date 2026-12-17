---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["grants.html","season.html"]
---

# Surface brief: FRC Hub site (landing + app pages)

Scope: whole-site redesign. The signed-out landing (index) is Persuade; dashboard, grants, scholarships, fundraising, resources, season, budget, assignments, team, forum and account are Operate; privacy, terms and roadmap are Read; plus the 404 page.
Audience: FRC mentors and students equally (see PRODUCT.md).
Job: find grants before they close; run the season from one place.
Proof: real grants.json data (deadlines, status, lastVerified) rendered live in the hero card; no invented testimonials or counts.
Constraints: keep every element ID and data hook the JS depends on; static HTML/CSS/JS; light and dark themes via data-theme.

## Direction contract

THESIS: Quiet, minimal and calm. One short centered statement and one luminous moving element per band; product UI, not decoration, carries the proof. Refuses both the busy SaaS dashboard landing and the cream-serif editorial default.

OWN-WORLD: Light paper ground (#f6f7f9), white surfaces with 1px hairlines and a 14px radius, near-black ink (#0b0c0f) for primary actions as pill buttons. Night bands (#05070d) host the hero and closing, each lit by a single blue horizon arc (#3b6cff glow, #dfe7ff edge). Geist (light display weights, -0.045em tracking) with Geist Mono for dates. Status is a colored dot plus a word, never color alone.

STORY: The visitor reads "Find the money. Run the season.", sees live deadlines in the glass card, searches or creates a free team. Signed-in users get the same quiet surfaces in the app.

FIRST VIEWPORT: Dark-glass header over the night hero; centered pill tag, a two-line headline (second line muted), a lead sentence, a white primary pill and an outline pill; below them a frosted card holding a working grant search and the next closing grants. The blue horizon rises behind the card on load.

FORM: seed: none (pinned) — "Use both opening pages of the websites he shows during the taste section as reference. Something minimalistic with a nice animation like that"; "use it as a very generic reference for the minimalistic and design types i like" (user-supplied reference videos; supersedes the rolled shop-signs direction, seed:e231aadefe766152).

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: on load the statement settles in blur-up groups, the horizon rises, and the product card draws itself as a wireframe outline before filling in with live rows.
