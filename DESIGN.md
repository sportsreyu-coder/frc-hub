---
name: FRC Hub
description: A free, quiet toolkit for FRC teams; deadlines first, one calm system from landing to app.
colors:
  paper: "#f6f7f9"
  card: "#ffffff"
  soft: "#eff1f4"
  hairline: "#e3e6eb"
  hairline-strong: "#c9ced6"
  ink: "#0b0c0f"
  text-dim: "#474d58"
  text-faint: "#5f6774"
  text-faint2: "#6b7280"
  accent: "#2857e6"
  accent-hover: "#1d47c9"
  accent-soft: "#edf2ff"
  accent-border: "#c9d7fd"
  night: "#05070d"
  glow: "#3b6cff"
  glow-soft: "#b9cbff"
  horizon-edge: "#dfe7ff"
  night-lead: "#a3abbd"
  night-muted: "#7d869a"
  tone-danger: "#d92d20"
  tone-warning: "#e46a00"
  tone-caution: "#ca8a04"
  tone-notice: "#2f62f5"
  tone-safe: "#16a34a"
  tone-closed: "#98a2b3"
  tone-danger-text: "#b42318"
  tone-warning-text: "#b54708"
  tone-caution-text: "#8a5a00"
  tone-notice-text: "#1f4fd8"
  tone-safe-text: "#157f3c"
  tone-closed-text: "#5f6774"
typography:
  display:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(42px, 6vw, 80px)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.05em"
  page-title:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(38px, 4.6vw, 62px)"
    fontWeight: 450
    lineHeight: 1.02
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "clamp(32px, 3.8vw, 52px)"
    fontWeight: 450
    lineHeight: 1.04
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 550
    letterSpacing: "-0.015em"
  lead:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "15.5px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "\"tnum\" 1, \"ss01\" 1"
  label:
    fontFamily: "Geist, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    letterSpacing: "-0.005em"
  mono:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, monospace"
    fontSize: "12px"
    fontWeight: 400
rounded:
  pill: "999px"
  panel: "18px"
  card: "14px"
  field: "12px"
  sm: "10px"
spacing:
  gutter: "32px"
  gutter-mobile: "20px"
  column-gap: "64px"
  section: "140px"
  section-mobile: "96px"
  band: "112px"
  header: "64px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-quiet:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-light:
    backgroundColor: "{colors.card}"
    textColor: "{colors.night}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  button-light-hover:
    backgroundColor: "{colors.glow-soft}"
    textColor: "{colors.night}"
  button-outline:
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "44px"
  nav-cta:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.pill}"
    padding: "7px 15px"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
    padding: "22px 24px"
  night-panel:
    backgroundColor: "{colors.night}"
    textColor: "{colors.card}"
    rounded: "{rounded.panel}"
  hero-card:
    rounded: "{rounded.panel}"
    padding: "10px"
    width: "min(640px, 100%)"
  status-chip:
    typography: "{typography.label}"
    textColor: "{colors.tone-safe-text}"
  tag:
    backgroundColor: "{colors.soft}"
    textColor: "{colors.text-dim}"
    rounded: "{rounded.pill}"
    padding: "4px 10px"
---

# Design System: FRC Hub

## Overview

**Creative North Star: "Night Horizon, Daylight Desk"**

FRC Hub is quiet, minimal and calm. Most of the site is a daylight desk: a cool paper ground, white surfaces drawn with 1px hairlines, near-black ink for every primary action, and thin, tightly tracked Geist display type. The persuasive moments (the signed-out hero, the closing band, the dashboard's featured panel, the auth side panel) drop to night and are lit by one thing: a single blue horizon arc. Product UI, not decoration, carries the proof; the hero's frosted card holds a working search and live deadline rows from `data/grants.json`.

The system refuses the busy SaaS dashboard landing (gradient blobs, feature-card grids, testimonial walls) and the cream-serif editorial default. Color is reserved for meaning: the blue accent marks links, focus and selection; the tone palette marks deadline status; everything else is ink on paper.

Light and dark themes share one structure. Night bands stay night in both themes; the daylight desk inverts to a near-black desk (`data-theme="dark"`).

**Key Characteristics:**
- Paper ground, white cards, 1px hairlines, 14px card radius, almost no shadow at rest.
- Ink pill buttons; blue is for links, focus and selection, not for buttons.
- One luminous element per night band: a horizon arc, never a field of glows.
- Status is a colored dot plus a word, never color alone.
- Light Geist display weights (400 to 500) with negative tracking; Geist Mono for dates and codes.
- Motion is short, eased out, and gated behind `prefers-reduced-motion: no-preference` and `(hover: hover) and (pointer: fine)`.

## Colors

A cool neutral desk with one blue for interaction, one night for persuasion, and a six-step tone scale reserved for deadline status.

### Primary
- **Ink** (#0b0c0f): body text, primary pill buttons, nav CTA, active tabs, checkbox and radio accent, the brand mark. In dark theme it becomes #f3f4f6 and buttons invert with it.
- **Signal Blue** (#2857e6, hover #1d47c9): links, focus outlines (2px, offset 2px), text selection, input caret and focused-field ring (`0 0 0 4px` Accent Soft). Dark theme: #7d9dff, hover #a3bbff.
- **Accent Soft / Accent Border** (#edf2ff / #c9d7fd): the "Great fit" badge, upcoming and suggested pills, and the boosted grant-card outline. Dark: #111a33 / #26386b.

### Night
- **Night** (#05070d): ground of the hero, closing band, signed-out footer, featured dashboard panel and auth side panel. Identical in both themes.
- **Glow** (#3b6cff) and **Horizon Edge** (#dfe7ff): the arc's bloom and its 2px rim. Small night panels use a 1.5px rim at rgba(214, 225, 255, 0.7 to 0.85) with a glow shadow.
- **Glow Soft** (#b9cbff): the hero tag dot, the wireframe stroke, light-button hover, focus outline on night.
- **Night text**: headings #fff; lead and body #a3abbd; second headline line and stat captions #7d869a; secondary links #c4cbdb; row meta #9aa3b5. On night, tone text brightens: danger #ff9a90, warning #ffbd7a, caution #f5cf6b, safe #7ee2a4, notice #b9cbff, closed #8d96aa.

### Tones (status)
- **Danger** dot #d92d20, text #b42318: closing in 7 days or less ("Urgent").
- **Warning** dot #e46a00, text #b54708: closing in 8 to 14 days ("Soon").
- **Caution** dot #ca8a04, text #8a5a00: dates unclear or unconfirmed ("Check").
- **Notice** dot #2f62f5, text #1f4fd8: not open yet ("Upcoming").
- **Safe** dot #16a34a, text #157f3c: open or rolling ("Open"); also the fresh-verification dot.
- **Closed** dot #98a2b3, text #5f6774: closed.
- Dark-theme text variants: danger #ff8a80, warning #ffb366, caution #f5c451, notice #9db5ff, safe #5fd68d, closed #9aa2af. Dots keep their light values.

### Neutral
- **Paper** (#f6f7f9): page ground. Dark #0a0b0f.
- **Card** (#ffffff): surfaces, procedure band. Dark #111318.
- **Soft** (#eff1f4): active nav item, tags, dropdown row hover. Dark #171a20.
- **Hairline / Hairline Strong** (#e3e6eb / #c9ced6): all borders; strong for quiet buttons, inputs and hover. Dark #22262e / #353b46.
- **Text Dim / Faint / Faint2** (#474d58 / #5f6774 / #6b7280): secondary copy, captions, placeholders. Dark #b6bcc6 / #939aa6 / #8d94a1.
- **Header glass** rgba(246, 247, 249, 0.78); dark rgba(10, 11, 15, 0.72).

### Named Rules
**The Dot-and-Word Rule.** Every status shows a colored dot and a word (Urgent, Soon, Check, Upcoming, Open, Closed), with the dot in the tone color and the word in its `-text` variant; color alone never carries status.

**The Ink-Not-Blue Rule.** Buttons are ink (or white on night); blue is spent only on links, focus, selection and soft informational fills.

**The No-Violet Rule.** The palette has no violet or purple; the only hue outside neutrals and status tones is the one blue.

## Typography

**Display and Body Font:** Geist (system-ui, -apple-system, Segoe UI, sans-serif), loaded at weights 300 to 700. Light display weights with tight negative tracking give the calm, engineered voice.
**Mono Font:** Geist Mono (ui-monospace, SFMono-Regular, monospace) for deadlines, procedure numbers, milestone counters and date codes.

Body runs with tabular numerals and stylistic set 1 (`"tnum" 1, "ss01" 1`) and antialiased smoothing so dates and counts align.

### Hierarchy
- **Display** (400, clamp(42px, 6vw, 80px), line-height 1, -0.05em): the landing hero statement only; its second line is set in Night Muted (#7d869a).
- **Page Title** (450, clamp(38px, 4.6vw, 62px), 1.02, -0.045em, balanced): app page heads and category bars; personal dashboard greeting drops to clamp(32px, 3.6vw, 48px).
- **Headline** (450, clamp(32px, 3.8vw, 52px), 1.04, -0.04em, balanced): landing section heads.
- **Display-face UI** (500, -0.03em): card names, stat numbers, modal and panel titles. Stat numbers 36px/450, dashboard headline 28px, grant name 20px.
- **Title** (550, 17px, -0.015em): h3s, FAQ questions (500).
- **Lead** (17px, 1.55, max 44 to 48ch): intro paragraphs.
- **Body** (15.5px, 1.55): everything else; descriptions max 60ch.
- **Label** (500, 13px, sentence case): card titles, filter group names, captions. Status words 550 at 12.5 to 13px.
- **Mono** (400, 12 to 13px): dates ("Dec 31, 2026", year always shown), step numbers "01".

### Named Rules
**The Sentence-Case Rule.** Labels, badges, buttons and tabs are sentence case with zero letter-spacing; no uppercase tracked labels.

## Layout

Content sits in a 1280px `.wrap` with 32px gutters (20px under 640px). Landing sections are separated by 140px of space (96px under 900px); the procedure band is a full-bleed white strip with 112px padding (80px mobile) and hairlines top and bottom. Two-column landing sections use a 5fr / 7fr grid with a 64px gap, the left copy column sticky at 120px; under 900px they stack with a 28px gap. Lists are hairline-divided indexes (22px row padding), not card grids. The header is 64px tall and sticky; the primary nav collapses to a 44px menu button at 1100px. Body is a flex column at 100svh so the footer sits on the floor of short pages.

## Elevation & Depth

Flat at rest. Surfaces separate by tone (paper vs. card) and 1px hairlines; cards carry `box-shadow: none` until hovered.

**Shadow Vocabulary**
- **Lift** (`0 1px 2px rgba(16,24,40,0.04), 0 12px 32px -18px rgba(16,24,40,0.22)`; dark `0 1px 2px rgba(0,0,0,0.4), 0 12px 32px -18px rgba(0,0,0,0.8)`): menus, dropdowns, the mobile nav sheet, and hovered cards.
- **Hero card float** (`0 30px 80px -30px rgba(0,0,0,0.8)`): the frosted product card on night only.
- **Horizon bloom** (`0 -4px 18px rgba(170,195,255,0.85), 0 -18px 70px 6px rgba(59,108,255,0.7), 0 -60px 180px 30px rgba(59,108,255,0.3)`): the landing arc rim.
- **Glass**: header `saturate(1.6) blur(16px)`; hero card `blur(22px) saturate(1.4)` over rgba(9,12,22,0.62).

### Named Rules
**The One Light Rule.** Each night band has exactly one light source, its horizon arc; it rises once on load and then holds still.

## Shapes

Pills (999px) for every button, nav item, tab, tag, pill badge and the theme toggle (circle). Cards, tables and menus use 14px; modals, the hero card and night panels use 18px; the hero search field 12px; inputs, dropdown rows and hero rows 10px. Round icon buttons (36 to 38px circles) hold arrows. Borders are 1px hairlines, full perimeter; dashed hairlines mark empty states and the "unknown" pill.

## Components

### Buttons
Calm pills that press. All 44px tall, 0 20px padding, 14.5px/500, -0.01em, `transform: scale(0.97)` on `:active` (160ms ease-out).
- **Primary**: ink fill, card text; hover drops to opacity 0.86.
- **Quiet**: card fill, Hairline Strong border, ink text; hover border goes to Text Faint.
- **Light** (night only): white fill, night text; hover Glow Soft.
- **Outline** (night only): transparent, rgba(255,255,255,0.26) border, white text; hover border 0.6.
- **Nav CTA**: compact ink pill (7px 15px, 13.5px); white on night.
- Focus: 2px Signal Blue outline, offset 2px; Glow Soft on night.

### Status (signature)
`GrantStatus.signal()` returns a tone and a word. Rendered as `.sign-band` (7px dot + 550 word + "·" + faint detail), `.sign-chip` (dot in currentColor + word, 12.5px), or `.status-dot` (8px) beside a tone-text label in rows. Verification stamps (`.gc-verified`) use a 6px dot, Safe when fresh (under 2 months), Hairline Strong otherwise. Older soft-fill `.pill` badges (green, amber, gray, accent-soft) remain in listings, always with words.

### Cards
White, 1px hairline, 14px radius, no shadow. Grant cards 18px padding, dashboard cards 22px 24px. On fine-pointer hover: border to Hairline Strong, Lift shadow, and link cards rise 2px; arrows nudge 3px right.

### Navigation
Sticky glass header, 64px. Nav links are 14px/450 pills (7px 12px), Text Dim, active on Soft. Over a night band the header turns to dark glass (rgba(5,7,13,0.55), white text, white CTA), toggled by `body.over-night` from scroll position.

### Night band (signature)
Night ground, centered statement, white Light pill plus Outline pill, then the horizon: an oversized ellipse (max(1800px, 160vw), 2.3:1) whose 2px #dfe7ff top rim blooms blue; placed by `--arc-y` just under the hero card's top edge. The closing band uses a second arc anchored to the bottom. Small night panels (featured card, auth side) carry a mini arc rim.

### Hero product card
Frosted glass (rgba(9,12,22,0.62), 1px rgba(255,255,255,0.12), 18px radius) holding a working search field (54px, white circular go button) and four live deadline rows (dot, name, tone status, mono date).

### Directory and procedure rows
Hairline-divided index rows: 18px/500 name, faint description, 36px circular arrow that fills ink and nudges 3px on hover. Procedure steps use a 56px mono number column.

### Inputs
10px radius, Hairline Strong border, card fill; focus border Signal Blue plus a 4px Accent Soft ring.

### Motion
Two curves: `--ease-out` cubic-bezier(0.23, 1, 0.32, 1) for entrances and presses; `--ease-in-out` cubic-bezier(0.77, 0, 0.175, 1) for the wireframe draw. Color transitions 150ms ease; transforms 160 to 220ms ease-out.

Landing entrance (runs once, only under `prefers-reduced-motion: no-preference`): headline groups blur-rise (14px, 6px blur) 900ms, staggered 90ms from 80ms; the horizon rises from 40vh over 1800ms from 100ms; the card's wireframe stroke draws 450 to 1950ms and fades; the card fills at 1150ms; contents rise at 1250ms; rows stagger 60ms from 1350ms. With reduced motion everything is simply present.

Hover lifts are gated to `(hover: hover) and (pointer: fine)`. Dropdowns open 160ms from scale(0.97). FAQ plus rotates 45° in 220ms.

## Night only, serif display, interaction (current)

This section supersedes everything above where they conflict.

- **Dark only.** Every page ships `<html data-theme="dark">`; there is no theme toggle and `js/theme.js` is gone. The light tokens in `:root` are unused leftovers.
- **Type.** The site's original set: Newsreader at 400 for display (headings, card names, big numbers; the hero's second line in italic), Hanken Grotesk for all other text, IBM Plex Mono for codes and counters. Date lines ("Closes Jan 17, 2027") are Inter. `font-synthesis-weight: none` stops faux-bold.
- **Sticky header** is clear at the top of the page and turns to frosted glass (`blur(20px) saturate(1.6)`, rgba(8,11,20,.58)) once `html.is-scrolled` is set by `js/fx.js` after 8px of scroll.
- **Magnetic Sign in.** The header Sign in pill leans toward a nearby pointer (`--mag-x/--mag-y`, about a third of the offset) and springs back on leave.
- **Tilt.** Grant, dashboard and simple cards tilt up to 3.5° toward the pointer, the landing hero card 5° (`--rx/--ry`). Fine pointers only, off under reduced motion.
- **Scroll reveal.** Below the landing hero, headings, directory rows, steps, FAQ items and the closing band rise in once (`[data-reveal]`, 70ms stagger) and then hand back to their own hover transitions.
- **Status eyebrow.** The grant-card status word is a liquid-glass pill tinted by its tone (green for open): translucent tint, top highlight, tone border and a soft glow.
- **Featured panels** ("Start here") are ordinary glass cards with an ink pill button, not night panels with a horizon.

## Liquid glass

This section supersedes the light-first defaults described elsewhere in this document where they conflict.

- **Night glass is the default theme.** Visitors get `data-theme="dark"` unless they chose light (`frcgrants_theme = "light"`). Light glass is the alternative.
- **One lit ground behind every page.** `body::before` is a fixed layer of soft blue light pools over the ground (`--bg` #05070d night, #eef1f7 light). It drifts up to ~24px toward the pointer (`--amb-x`, `--amb-y`, set by `js/fx.js`) and stays still under reduced motion.
- **Panes are frosted.** `--bg-card` is translucent (night `rgba(255,255,255,.045)`, light `rgba(255,255,255,.62)`) with a 1px top highlight (`--glass-edge`). Dashboard, stat, account and settings cards add `backdrop-filter: blur(18px) saturate(1.4)`; long lists such as grant cards don't, for speed.
- **Floating glass.** Menus, popovers and dialogs use `--glass-strong` with a 26px blur so they stay readable over anything.
- **Text on ink** uses `--on-ink`, never `--bg-card`.
- **The horizon** stays on the landing hero, the closing band and the signed-in homepage (`.dash-arc`, placed via `--arc-y` under the first row of cards). In night glass the landing hero fades into the ground instead of ending on a band edge.
- **Pointer light.** On fine pointers, panes show a soft `--spot` glow under the cursor (`--mx`, `--my`). Primary pills get a blue halo on hover.
- **Motion.** The homepage always enters, signed in or out. Page heads rise once on load. Headline numbers count up the first time they're seen. All of it is off under reduced motion.

## Do's and Don'ts

### Do:
- **Do** pair every status color with its word and use the `-text` variant (#b42318, #b54708, #8a5a00, #1f4fd8, #157f3c, #5f6774) for type.
- **Do** use ink pills (#0b0c0f, 999px, 44px) for primary actions and white/outline pills on night.
- **Do** keep cards flat at rest (1px #e3e6eb, 14px radius) and reserve the Lift shadow for hover and floating menus.
- **Do** show deadlines in Geist Mono with the year always included.
- **Do** gate entrance motion behind `prefers-reduced-motion: no-preference` and hover lifts behind fine pointers.

### Don't:
- **Don't** introduce violet or purple anywhere in the UI palette.
- **Don't** use one-sided accent borders (a thick colored left or right stripe on cards, rows or callouts).
- **Don't** put uppercase, letter-spaced eyebrow or kicker labels above headings.
- **Don't** loop glows or ambient animation; the horizon moves once and holds.
- **Don't** add a second light source, gradient blob or decorative glow to a night band.
- **Don't** use blue fills for buttons.
