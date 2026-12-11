# Demo redesign: the handbill wall

A proposal, not the live design system (that is the root `DESIGN.md`). Built on branch `claude/project-thread-kumesz` with the Impeccable and taste skills; never merged. Routes: `/demo`, `/demo/search`, `/demo/tutors/[slug]`, `/demo/classes`, `/demo/dashboard`. All data is the labelled sample content; slot times and dashboard bookings are synthetic.

## Idea

Every Dhaka student has found a tutor from the handbills pasted on walls and lamp posts. itakitaa is that wall, except each flyer is checked and each tear-off tab is a real bookable time.

## Tokens (scoped under `.fw` in `flyer.css`)

| Token | Value | Use |
| --- | --- | --- |
| `--wall` | #E6E9E4 | Page ground: cool whitewash with a faint paste texture |
| `--ink` | #17161A | Text, primary buttons, stubs |
| `--marigold` | #F6C33B | The hero handbill, the next session |
| `--rani` / `--rani-deep` | #E8407F / #B8135A | Tutor call to action, rubber stamps, the nav button |
| `--mint`, `--sky`, `--rani-soft`, `--bond` | #8FD6AE, #9CCBF0, #FBD3E2, #FBFBF8 | Flyer papers, assigned per tutor |

Type: Big Shoulders 800–900 uppercase for display (`fw-display`, `fw-label`); Hind Siliguri for text.

## Components

- `Flyer`: a pasted sheet with a slight tilt, a paste strip on top and newsprint fibre.
- `TearTabs`: vertical tear-off tabs carrying times; tearing one holds the time (the signature interaction).
- `fw-stamp`: rubber stamp that names what was checked.
- `receipt`: thermal-paper receipt with a zigzag edge for anything about money.
- Seat ladder on class flyers: taken seats hatched, the next seat in ink with its price.
- `stub`: ticket stub for dashboard items.

## Motion

One authored moment: flyers paste onto the wall in sequence on load (620ms, ease-out, blur to sharp). Tabs tilt on hover and tear off on click. A slow paste sheen crosses the hero. Everything collapses under reduced motion.
