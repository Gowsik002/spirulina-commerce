# DESIGN.md — “Quiet Botanical” system

## Thesis

A small, direct producer with nothing to hide. The surface is warm and still,
with the density of a printed botanical catalogue rather than a supplement
landing page. Deep forest ink on parchment, one copper accent, oversized
editorial type, and photographs of the actual green material. The product is
the loudest thing on the page; the interface stays quiet.

## Anti-reference

Not a wellness startup: no leaf icons, no gradient blobs, no “detox” badges,
no fake lab seals, no neon green, no rounded-everything cards, no stock photo
of a smiling jogger, no claims we cannot substantiate.

## Palette

| Token | Value | Use |
|---|---|---|
| `--ink` | `#15251d` | primary text, dark surfaces |
| `--forest` | `#174d38` | brand, primary buttons, links |
| `--forest-deep` | `#0d2d21` | dark hero/footer |
| `--moss` | `#536a5b` | secondary text (AA ≥4.6:1 on paper, parchment, sage) |
| `--sage` | `#dce8d8` | soft panels, selected states |
| `--parchment` | `#f5f1e7` | page background |
| `--paper` | `#fbf8f1` | cards, inputs |
| `--copper` | `#8d572f` | accent, rules, focus ring (AA as text on paper/parchment) |
| `--clay` | `#e8d8c6` | warm borders, illustration fields |
| `--danger` | `#a33b32` | errors, rejected payment |
| `--warning` | `#95631c` | pending payment |
| `--success` | `#2f714d` | verified/confirmed |

Rules:
- No pure black or pure white.
- Green is the ink, not a background wash everywhere. Use parchment as the
  default page; reserve deep green for the hero/footer and primary actions.
- Copper only for small emphasis: eyebrow rules, focus, price underline,
  active pack edge. Never a large copper field.

## Type

- Display: **Fraunces** (variable, optical size, soft serif) for headlines and
  pack weights. Tight leading, slightly negative tracking. Use 400/500, not
  heavy.
- Text: **Manrope** for body, labels, forms, tables. 400/500/600.
- Numerals: Manrope with `font-variant-numeric: tabular-nums` in tables and
  money. Prices use Fraunces for the rupee figure only when large.
- Scale: 12 / 13 / 15 / 17 / 20 / 26 / 36 / 52 / 84 / 120 px.
- No all-caps body copy. Eyebrows are 11px uppercase with 0.14em tracking.

## Layout

- Page width: `min(1240px, 100% - 40px)` desktop, 20px gutters mobile.
- Editorial 12-column grid on desktop; single column mobile.
- Section rhythm: 96–144px desktop, 64–80px mobile.
- Borders are 1px `--line` (warm grey-green), never shadows for structure.
- Cards are mostly flat paper with a hairline border. One lifted element per
  view at most.
- Media frames use 2px radius, not pills. Full-bleed image bands may break the
  container.

## Signature elements

1. **The specimen frame.** Product photography sits in a tall, slightly
   off-centre frame with a thin copper rule and a small indexed caption
   (`01 / POWDER`, `02 / FLAKES`). It reads as a catalogue plate.
2. **The pack ladder.** Pack weights are a vertical list of rows, not chips:
   weight, price, availability, radio marker. The selected row gets a copper
   left rule and sage field.
3. **The green rule.** A 1px horizontal rule that draws in on scroll, used
   between sections and under headings.
4. **The order ticket.** Order status is a paper ticket with perforation dots,
   monospaced order number, and two separate status stamps (payment,
   fulfilment). Never merge them.

## Motion

- Entrance: opacity + 16px rise, 500–700ms, `cubic-bezier(.2,.7,.2,1)`.
- Stagger 60ms for card grids; cap at 6 items.
- Hero image: a slow 1.03→1.0 scale over 1.2s, no parallax.
- Cart drawer: 240ms slide + scrim fade.
- Hover: 120ms colour/border shift, no bounce.
- Respect `prefers-reduced-motion`; all non-essential motion becomes instant.
- No marquees, no auto-rotating carousels, no scroll-jacking.

## Components

- **Header:** sticky, parchment with blur, brand wordmark left, Shop/Journal/
  Track order, cart count. Mobile menu is a full-height paper sheet.
- **Buttons:** 48px min height, 2px radius. Primary forest fill; secondary
  transparent with ink border; ghost text link with copper underline on hover.
- **Forms:** labels above, 48px fields, 1px border, parchment fill. Errors
  inline below with icon + text, never colour alone.
- **Status pill:** two-line ticket style for admin; customer sees a stamp with
  label and timestamp.
- **Product card:** image top, index + type, name, starting price, pack count,
  arrow link. No “Buy now” clutter.
- **Empty cart:** a single line of copy, a product link, and the green rule.
- **Admin:** denser type, paper tables, sticky filter bar, no decorative
  photography. Operational, calm, scannable.

## Imagery

- Lead with real spirulina material: the powder macro, the green liquid, the
  flakes. Use one light and one grade across the set.
- Photographs currently in `apps/storefront/public/images` are stand-ins from
  Pexels/Wikimedia until the business supplies its own pack and process
  photographs. Do not add captions that claim they are the client’s farm.
- Every image needs descriptive alt text and width/height to prevent layout
  shift. Hero image is eager; everything else lazy.

## Accessibility

- One `h1` per page; heading order never skips.
- Visible 2px copper focus ring with 2px offset on every interactive element.
- Target size at least 44×44px.
- Status is communicated with text + icon, not colour alone.
- Forms use `aria-describedby` for hints/errors; submit errors focus the
  summary.
- Tables have captions and scoped headers; mobile admin tables become cards.
- Reduced motion honoured globally; no essential information moves.

## Voice

Plain, specific, unhurried. Short sentences. No exclamation marks. No
“superfood”, “detox”, “cleanse”, “boost”, “pure”, “organic”, or medical
promises. Say “spirulina powder”, “100 g pack”, “pay by UPI”, “we verify the
payment before dispatch”.
