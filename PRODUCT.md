# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
FIRST Robotics Competition (FRC) teams, with mentors and students weighted equally.
- **Mentors and coaches** (adults) handle money and planning: they look for grants and sponsors before deadlines, track the budget, set up the team, and invite people.
- **Students** (high school) open the site to see today's assignments, check off season milestones, log build days, and look for scholarships.
Both use it on laptops at the shop or school, and on phones between meetings. Use is heaviest from the off-season through build season (fall to spring).

## Product Purpose
A free, community-maintained toolkit for FRC teams that replaces the spreadsheets each team rebuilds every season: a grant finder, scholarship and fundraising directories, a season pace tracker, a budget and sponsor tracker, team assignments with a build log, and a district forum. It succeeds when a team finds money before the deadline passes and goes into Kickoff with a plan everyone can see.

## Positioning
Built for FRC specifically: grants are filtered by FRC-relevant criteria (rookie status, 501(c)(3), school programs, location), checked by hand and dated with `lastVerified`, and tied to an FRC season calendar (Kickoff, build weeks, competition) and team workspace. It is free, has no paid tier, and is not affiliated with FIRST®.

## Operating Context
Teams use it alongside their school or nonprofit paperwork, grantor websites (applications are always confirmed there), FIRST's season schedule, shop meetings, and team group chats. Signed-out visitors can browse grants, scholarships, fundraising and resources. Signing in (Google or email, through Supabase) adds saving, sync, teams, assignments, the forum and the build log.

## Capabilities and Constraints
- Static site: plain HTML, CSS and JavaScript with no build step, one HTML file per page, and all styles in `css/styles.css`. The backend is Supabase (auth, Postgres with row-level security, storage, and edge functions).
- Pages: landing/dashboard (`index`), grants, saved grants, scholarships, fundraising, resources, season tracker, budget, assignments, team, forum, account, privacy, terms, roadmap, 404.
- Listings are in `data/*.json`. Grants carry open and close dates, amounts, eligibility criteria and a last-verified date. Denied grants reset yearly.
- All data, JS behavior, element IDs and hooks that scripts depend on must keep working. The look, layout, copy and navigation may all change.
- Light and dark themes exist today (`localStorage` key `frcgrants_theme`).

## Brand Commitments
Name: FRC Hub. The user released every visual commitment for the redesign (logo, palette, type and copy may all change); only the site's general idea and its backend function must stay. Always say "Not affiliated with FIRST®".

## Evidence on Hand
- Real listings in `data/grants.json` (129 grants), `data/scholarships.json`, `data/fundraising.json` and `data/resources.json`.
- Season milestones are in `js/season-data.js`.
- There are no testimonials, team logos, user counts or photographs. Do not invent them.

## Product Principles
1. Deadlines first: what is closing soon, and how fresh the information is, should always be visible.
2. One place for the whole team: mentors and students see the same truth, each with their own view.
3. Free and honest: no upsell, dated data, and a link to the grantor's own site.
4. Works at the shop: fast, readable on a phone, and quick to scan.

## Accessibility & Inclusion
Students and adults on school-managed devices and phones. Aim for WCAG 2.2 AA contrast, full keyboard use, and respect for reduced motion.
