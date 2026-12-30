# FRC Hub: Night practice

Black and green. A practice field seen from above after dark, lit only by the
robots' green vision lamps. Pages work like a control desk: a rail of links on
the left, separate dark panels with the field showing between them, ruled rows.

## The scene (`js/field.js`)

- A small simulation (robots collect balls and score them in the hub) drawn by
  one WebGL shader, capped at 30 fps, that lowers its own quality on slow
  machines. The nearest robot aims its lamp at the cursor.
- It pauses when the tab is hidden or the field is covered, and draws one still
  picture under reduced motion. `assets/field.webp` shows until the first frame
  and stays if WebGL is missing.
- Light keeps off anything marked `data-calm`, and off `.page-head`.
- See-through landing sections carry `data-sky`, or the field pauses behind them.
- The canvas class is `.carpet`. Don't call it `.field`: form rows use that name.
- `window.__fieldStill(w, h, [hubx, huby], calm, seconds, seed)` returns a
  still; `assets/field.webp` was made with it.

## Rules

- **Colour:** tokens are at the top of `css/styles.css`, written in OKLCH
  (`oklch(lightness chroma hue / alpha)`); don't add hex or RGB. The browser
  bar colour, the favicon and Google's logo stay in hex. Near-black green
  ground, one lamp green (`--accent`) for actions and progress. Red, amber and
  blue appear only as status or subteam colours, always beside a word.
- **Type:** KF Libron for everything, served from `assets/fonts` (keep `OFL.txt`
  beside the files; don't subset or edit them under that name). It has two
  weights only, 400 and 700, so don't write any other. 400 for titles, item
  names, large figures, body and row actions; 700 for buttons, field labels,
  people's names and dashboard card titles. Normal case. No small label above a
  heading, no monospace.
- **Text never sits straight on the moving field** except page titles. Put it
  in a panel (`.bay` or `.deck > section`).
- **Layout:** the rail holds every page link; under 1000px it is a drawer.
  Lists are ruled rows, one item to a line. Small radii, no pills.
- **Season** is a path: milestones are stops on a line that turns green.
- **Motion:** transform and opacity only, eased out, interruptible. One
  entrance per page. No tilt, no glow effects on controls.
- The landing page's one light section is the build log demo.

The stylesheet runs in this order: tokens, shared components, this site's layout.
