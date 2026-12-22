# DESIGN.md — itakitaa

The design rules for every screen. Read this before writing or restyling UI. The approved plan is in D050 (`docs/DECISIONS.md`); this file is the part a builder needs day to day.

Tokens live in one file: `src/styles/tokens.css`. Fonts load in `src/app/fonts.ts`. Shared utilities (`card`, `btn-*`, `hl`, `stamp`, `ruled`, `press`) live in `src/app/globals.css`. Never hard-code a hex value or a font in a component.

## The idea: a senior's notes

Every university student in Bangladesh has used a senior's photocopied notes: blue ballpoint, highlighter on what matters, red marks in the margin. That is what itakitaa sells, so the interface looks like it.

| Mark | Token | Use it for | Never |
| --- | --- | --- | --- |
| Ballpoint blue | `ballpoint` (#2337C6) | Brand, links, buttons, the logo, selected chips | Large background fills |
| Highlighter | `highlighter` (#DDF54A) via the `hl` utility | The one thing on a screen that matters most: the key phrase, the amount to send, seats left | More than one per screen. Never as text colour, only behind ink text |
| Margin red | `margin` (#D93A30), `margin-text` (#C23329) for small text | Warnings, deadlines, the report path | Decoration (no red lines, rules or bars anywhere), prices, success |
| Stamp | `stamp` utility | Verification that says what was checked: "✓ ID checked", "✓ Got A+ in EEE 101" | A vague tick with no claim behind it |
| Ruled lines | `ruled` utility | Big quiet surfaces: hero, empty states | Behind dense text, forms or tables |

## Colour

| Token | Value | Role |
| --- | --- | --- |
| `paper` | #FFFFFF | Page ground. Pure white reads as clean on cheap screens. |
| `ink` | #141A33 | Text. Blue-black, like a gel pen. |
| `muted` | #545A74 | Secondary text. 6.8:1 on paper. |
| `rule` | #DDE3F6 | Borders, dividers. |
| `panel` | #F5F7FE | Quiet sections and the header. |
| `ballpoint` / `-dark` / `-soft` | #2337C6 / #1A2A99 / #E9ECFB | Actions, hover, tinted fills. |
| `highlighter` / `-soft` / `-ink` | #DDF54A / #F4FBC9 / #4D5A00 | Highlight, soft lime fill, readable olive text on it. |
| `margin` / `-text` / `-soft` | #D93A30 / #C23329 / #FEF4F3 | Warning line, warning text, warning fill. |

Every text pair used meets WCAG AA (4.5:1). Ink on highlighter is 14:1.

**Legacy names.** Pages built before the redesign use `cream`, `line`, `brand`, `accent` and `danger`. They are aliases mapped onto the palette above (`brand` = ballpoint, `cream` = panel, `accent` = highlighter-ink/soft, `danger` = margin-text/soft), so the whole app wears the new colours today. New code uses the new names. Each phase removes the aliases from the screens it rebuilds; delete the aliases in Phase 5.

**Dark mode** ships in Phase 4: the same notebook at night (ground #0C1124, blue #93A2FF, highlighter unchanged). Don't add `dark:` classes before then.

## Type

- **Display:** Anek Latin + Anek Bangla (`font-display`). Headings, prices, the logo. Headings use `wdth` 92 so they fit a 360px screen without dropping a size.
- **Text:** Hind Siliguri 400/500/600 (`font-sans`, the default). Covers both scripts.
- **Four sizes:** `text-small` 13px, `text-body` 16px, `text-title` 21px, `text-display` 32 to 44px (fluid). Prefer these over Tailwind's default scale in new code.
- **Bangla** gets line-height 1.75 (any element with `lang="bn"`); English 1.55. Bangla body text is one step larger.
- Inputs are at least 16px so iOS does not zoom on focus.
- Only the Latin font files are preloaded. Bengali files download only when Bangla text appears.

## Shape and spacing

- Radius 12px (`rounded-card`, also `rounded-xl`) on cards, inputs and buttons. Pills (`rounded-full`) for chips.
- 4px spacing grid (Tailwind's default scale).
- Borders, not big shadows. `shadow-card` is a hairline; `shadow-lift` is only for things that float (sheets, the phone dock).
- Touch targets at least 44px, 48px for slot chips and primary actions.
- Icons: Phosphor, regular weight (added in Phase 1). Every icon-only button has an `aria-label`.

## Motion

- One UI curve: `ease-out` = `cubic-bezier(.23,1,.32,1)`. Default transition 180ms.
- UI responses 150 to 250ms. Bottom sheets 350 to 450ms on `ease-sheet`. Nothing over 500ms except the hero highlighter swipe (`animate-swipe`, 900ms, once).
- Stamp lands with `animate-stamp` (380ms, small overshoot).
- Tappable things press to 0.97 (`press` utility; built into `btn`).
- Animate only `transform` and `opacity` (the highlighter swipe animates `background-size` once).
- No scroll-jacking, no smooth-scroll library. Everything respects `prefers-reduced-motion` (handled globally in `globals.css`).
- Scroll motion is CSS only (D051): `reveal` fades a block up as it enters the screen; `parallax` drifts decorative layers by `--drift` over the first screen of scroll; `lift` raises cards on hover; `floaty` bobs a doodle; `tilt` rotates by `--tilt`. Never put `parallax` on text people must read or on a form.
- Carousels never autoplay. The next card always peeks so people know to swipe.

## Copy and data

- Professional, clear and warm (D052). Full sentences, correct grammar, polite ("Please…"). Contractions are fine; slang, jokes, emoji and texting tone are not.
- Students get "you". Say "we" or "our team" for itakitaa. The Bangla student voice will be "তুমি", parents "আপনি".
- Only say what's useful. Don't state the obvious ("Real times, in Dhaka time"), don't defend the product ("No invented counts"), and don't explain internals ("The server recalculates it").
- Every user is in Bangladesh, so never label times "Dhaka time" or "(Dhaka)".
- Good: "If your tutor doesn't attend, you receive a full refund plus ৳20." Bad: "Tutor no-show: full refund plus ৳20 goodwill." Also bad: "Tutor ghosted? You get it all back lol."
- English is the default on every page, including For parents. Bangla comes later as a language setting (`next-intl` with a cookie, no `/bn` routes). Course codes and names never translate.
- Sample content (D052): the preview can show labelled sample tutors, classes and reviews when `SAMPLE_CONTENT=on`. Never on production, never in the database.
- Money is integer taka, formatted only at the UI edge (`৳350`).
- No fake numbers, ever. No star rating until a tutor has 3+ reviews.

## Component kit

Import from `@/components/kit`. See every part live at `/dev/ui` (dev only, 404 in production). Display formatting lives in `src/lib/format.ts` (`formatTaka`, `shouldShowRating`, `seatsLeftLabel`).

| Component | Use |
| --- | --- |
| `Button`, `ButtonLink` | primary, secondary, ghost, danger; `md` 44px, `lg` 48px; `block` for full width |
| `Field` | label, input, hint and error wired for screen readers |
| `Chip`, `ChipLink` | course tags and one-tap shortcuts |
| `Badge` | neutral, brand, highlight, warning status labels |
| `Stamp` | verification that names what was checked; `animate` for the landing stamp |
| `Highlight` | the one highlighter mark; `swipe` for the hero only |
| `Price` | whole taka in the display face, `/hr`, `/seat`, Bangla digits with `locale="bn"` |
| `SeatMeter` | seat ladder: one perforated tab per real seat, taken seats hatched, next seat highlighted, prices via `seatPrices` (D075) |
| `Receipt`, `ReceiptRow` | thermal-paper card with a zigzag edge, for money summaries only (D075) |
| `TutorSummaryCard` | "✓ Verified" after the name, price, next slot; stars only from 3 reviews |
| `CourseSearch` | GET form to `/search` plus course chips; works without JavaScript |
| `SlotPicker` (client) | day strip and time chips on native radios, 48px targets |
| `PayPanel` | bKash Send Money steps, amount highlighted, copy buttons, refund note |
| `CopyButton` (client) | copies a value and confirms in place |
| `Sheet` (client) | Vaul bottom sheet for filters and confirmations |
| `Toaster`, `toast` (client) | Sonner toasts, mounted per layout that needs them |
| `EmptyState`, `Skeleton`, `TutorCardSkeleton` | friendly dead ends and same-size placeholders |
| `Carousel` (client) | native scroll-snap row with prev/next buttons; `tone="dark"` on ink sections |
| `Marquee` | slow ticker of real items, paused on hover, plain row with reduced motion |
| `Avatar` | photo, or initials on a tone picked from the name |
| `.shimmer` (CSS) | occasional light sweep plus a glow in `--glow`; needs `relative overflow-hidden`; off with reduced motion |
| `.glow-orb` (CSS) | blurred, slowly pulsing colour spot behind a section |

## Every UI pull request

1. `npm run lint`, `npm run typecheck`, `npm run test`.
2. Screenshots at 360, 768 and 1280px of every changed screen.
3. Check: at most one highlighter per screen, contrast AA, 44px targets, reduced motion respected.
4. Lighthouse mobile 90+ on changed public pages.

## Build phases

0. Tailwind v4, fonts, tokens, this file. **(done)**
1. Component kit and a dev-only gallery page. **(done)**
2. Home, search, tutor profile, cohort page, course page. Funnel events, share cards. **(done, plus D051 navbar, motion and carousels)**
3. Booking and bKash pay, sign-up with SMS code, student dashboard, chat. **(done; chat restyled in D066)**
4. Bangla switch, For tutors and For parents pages, dark mode, motion pass.
5. Tutor dashboard polish, admin re-skin via tokens, remove legacy aliases, final audit.
