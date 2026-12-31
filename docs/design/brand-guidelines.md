# Brand guidelines — gcodes.io v2

Design direction for the portfolio rebuild. The mockups under `docs/design/mockups/` implement
this document, and `docs/design/design-tokens.json` is the machine-readable source behind it.

| Consumed by                | What it takes from here                                                           |
| -------------------------- | --------------------------------------------------------------------------------- |
| GC-11 (design token layer) | The three-layer token architecture, the semantic colour names, the dark overrides |
| GC-12 (BaseLayout shell)   | Nav, footer, skip link, container widths, page rhythm                             |
| GC-13 (shared components)  | Type scale, spacing, states, token usage per component                            |
| GC-17 to GC-21 (pages)     | Page composition, section rhythm, copy treatment                                  |
| GC-24 (responsive check)   | The 320px to 1920px layout rules                                                  |

## Identity

**Who it is for:** Gilberto Garcia — Engineer | Designer | Photographer. The site's primary job is
to get engineering work in front of a hiring manager; photography is the secondary story and reads
as a preview at the bottom of the Home page.

**What the v1 site established, and what v2 keeps:**

| v1                                     | v2                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| Dark navbar over a light page          | Same contrast idea, expressed as semantic tokens so it flips with the OS theme |
| Centred hero with name and tagline     | Kept — the hero is centred and the tagline stays verbatim                      |
| "Engineer \| Designer \| Photographer" | Verbatim, not reworded                                                         |
| Bootstrap blue primary action          | A more vibrant cerulean accent, still the single action colour                 |
| Card per project / per resource        | Kept, with a tighter type scale and 4:3 photo tiles                            |
| Lightbox gallery                       | Starwind UI carousel, opened from a gallery tile (GC-18)                       |

**What v2 changes:** the type is a system stack instead of Bootstrap defaults, spacing comes from a
4px scale, colour comes from tokens rather than literals, and the theme follows the operating
system setting with no toggle anywhere.

## Voice and tone

- First person, plain, specific. State what was built and what it does; let the work carry it.
- No exclamation marks in interface copy, no marketing superlatives.
- Numbers and technology names stay concrete: "Go, AWS Lambda, API Gateway, DynamoDB".
- Two strings are frozen and must render verbatim:
  - Home tagline: `Engineer | Designer | Photographer`
  - About Me quote: `"The future belongs to those who prepare for it today" - Malcom X`
  - Home testimonial: the David Tian recommendation, all three paragraphs, signed
    `- David Tian, Senior Software Engineer, Uber Technologies, Inc.`
    — **no credit link**: the v1 `(via AngelList.co)` was dropped in review
    (GC-17, commit `66e933d`), so the source URL is gone from
    `src/content/quotes/home-testimonial.json` and both
    `check-pages.mjs` and `content-schemas.test.ts` assert its absence.
    `quoteSchema.source` stays for another quote that wants one.
  - About Me sign-off: `- Gilberto` at the end of the narrative
  - Home brand hero statement: `Let's build something they'll remember`
- v1 copy carries a couple of typos ("inlcuding", "Addtional"). They are carried over verbatim in
  the mockups; GC-19 fixes copy, GC-23 verifies parity.

## Colour

Three layers, one source. `docs/design/design-tokens.json` holds primitives, semantic aliases,
component tokens and the dark overrides; `docs/design/design-tokens.css` is generated from it.

```css
/* primitive: raw value */
--primitive-color-cerulean-600: #006bbd;

/* semantic: purpose, and the only layer components read for colour */
--color-primary: #006bbd;

/* component: indirection through the semantic layer so it flips with the theme */
--button-bg: var(--color-primary);
```

**Rules**

1. No colour literal in a component, a page or a mockup. Read `--color-*` (or a `--button-*` style
   component token that points at one).
2. Component colour tokens are declared as `var(--color-…)`, never as a resolved value, so a single
   `.dark` block re-themes everything. Component geometry (padding, radius, shadow) is fine to pin
   to a primitive.
3. Every semantic colour token that paints a page surface or text on one has a dark value. Five
   tokens are theme-invariant by design — `overlay`, `hero-scrim`, `hero-foreground`,
   `hero-muted-foreground` and `hero-quote-bg` — because the hero is a dark band over a photograph
   in both themes and its text is light in both. The generator inlines primitive references, so
   `dark.semantic.color` in the JSON is the one place a dark value is written.
   `check-contrast.mjs` fails if the set of tokens without a dark value stops being exactly those
   five, so a new token cannot quietly join the exemption list.
4. The semantic names match the Starwind UI / shadcn convention (`background`, `foreground`, `card`,
   `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`) so
   GC-11 can point Starwind's own variables at them without duplicating a single colour value. The
   full mapping is in "Tailwind and Starwind mapping" below.

**Palette roles**

| Role              | Semantic tokens                                                                        | Note                                                                                                                                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page and surfaces | `background`, `card`, `popover`, `surface-subtle`                                      | Photo-forward site: neutrals carry the page so photographs carry the colour                                                                                                                                          |
| Text              | `foreground`, `heading`, `subheader-foreground`, `muted-foreground`, `card-foreground` | `heading` is the darkest neutral; `subheader-foreground` carries the line under a heading (collection descriptions, resource subtitles) at 9.13–9.70:1 in light; `muted-foreground` is for metadata, never body copy |
| Action            | `primary`, `primary-hover`, `primary-foreground`                                       | One action colour per view                                                                                                                                                                                           |
| Status            | `destructive`, `success`, `warning` (+ `-foreground`)                                  | Contact form validation and confirmation only                                                                                                                                                                        |
| Lines             | `border`, `input`, `ring`                                                              | `border` is decorative; `input` and `ring` meet 3:1 as UI boundaries                                                                                                                                                 |

The neutral ramp is cool (a touch of blue) so it sits with the cerulean accent without going grey-dead,
and the status colours are used at most once per page.

## Tailwind and Starwind mapping

The token layer is the source; Tailwind and Starwind only read it. Nothing below introduces a colour
value — every entry is `var(--color-…)` or `var(--<other token>)`.

### The generated `@theme` block

`docs/design/scripts/generate-tokens.mjs` emits `docs/design/tailwind-theme.css`, an `@theme inline`
block that exposes the semantic layer under Tailwind's theme namespaces:

```css
@theme inline {
  --color-primary: var(--color-primary);
  --spacing-stack-md: var(--spacing-stack-md);
  --text-display: clamp(2.5rem, 6vw, 4rem);
  --text-display--line-height: 1.1;
  --font-heading: var(--font-family-heading);
  --radius-card: var(--radius-card);
  --container-ultra: var(--container-ultra);
  --ease-standard: var(--easing-standard);
}
```

Tailwind theme names and token names are deliberately identical, so the utility is the token with a
prefix: `--color-primary` → `bg-primary`, `text-primary`, `border-primary`;
`--spacing-stack-md` → `p-stack-md`, `gap-stack-md`; `--text-h2` → `text-h2`;
`--radius-card` → `rounded-card`; `--container-ultra` → `max-w-ultra`;
`--font-heading` → `font-heading`. Two consequences worth knowing:

- **Import the token file first.** `design-tokens.css` declares the values in `:root` and `.dark`;
  `tailwind-theme.css` only registers the names. Keeping that order makes the dependency obvious and
  keeps the theme block readable on its own.
- **The token layer must stay unlayered.** Tailwind emits its own
  `--color-primary: var(--color-primary)` inside `@layer theme`; an unlayered `:root` declaration
  beats a layered one, so the utility resolves through the token and the `.dark` block re-themes
  every utility without a second copy of the palette. This is verified against Tailwind 4.3.5 —
  do not wrap `design-tokens.css` in a `@layer`.

Component tokens (`--button-bg`, `--hero-quote-bg`, …) are not registered in `@theme`. They are
read directly with `var(--…)` in component styles, which is where their indirection belongs.

### Starwind UI variables

Starwind UI's own stylesheet reads semantic variables from `src/styles/starwind.css` — `--background`,
`--primary`, `--primary-foreground` and so on — and maps them to the utilities its components use.
Point each one at the matching token, and Starwind buttons, cards and inputs inherit the palette and
the theme flip with no component edited:

| Starwind variable        | Token                            |
| ------------------------ | -------------------------------- |
| `--background`           | `--color-background`             |
| `--foreground`           | `--color-foreground`             |
| `--card`                 | `--color-card`                   |
| `--card-foreground`      | `--color-card-foreground`        |
| `--popover`              | `--color-popover`                |
| `--popover-foreground`   | `--color-popover-foreground`     |
| `--primary`              | `--color-primary`                |
| `--primary-foreground`   | `--color-primary-foreground`     |
| `--primary-accent`       | `--color-link`                   |
| `--secondary`            | `--color-secondary`              |
| `--secondary-foreground` | `--color-secondary-foreground`   |
| `--secondary-accent`     | `--color-muted-foreground`       |
| `--muted`                | `--color-muted`                  |
| `--muted-foreground`     | `--color-muted-foreground`       |
| `--accent`               | `--color-accent`                 |
| `--accent-foreground`    | `--color-accent-foreground`      |
| `--success`              | `--color-success`                |
| `--success-foreground`   | `--color-success-foreground`     |
| `--warning`              | `--color-warning`                |
| `--warning-foreground`   | `--color-warning-foreground`     |
| `--error`                | `--color-destructive`            |
| `--error-foreground`     | `--color-destructive-foreground` |
| `--border`               | `--color-border`                 |
| `--input`                | `--color-input`                  |
| `--outline`              | `--color-ring`                   |
| `--radius`               | `--radius-control`               |
| `--font-heading`         | `--font-family-heading`          |

```css
/* src/styles/starwind.css - after Starwind's own stylesheet, so these win */
@import '../design-tokens.css';
@import '../tailwind-theme.css';
@import '@starwind-ui/astro/starwind.css';

:root {
  --primary: var(--color-primary);
  --primary-foreground: var(--color-primary-foreground);
  --primary-accent: var(--color-link);
  /* …the rest of the table above */
}
```

Notes for GC-11:

- **Starwind's `--error` is this system's `destructive`.** The names differ; the meaning does not.
- **`--outline` is the focus ring** (`--color-ring`), not `--color-border`. Starwind uses `--outline`
  for focus outlines and `--border` for separators.
- **`--info` has no counterpart**: this system ships three status colours, not four. A component that
  needs an informational tone takes `--color-accent` / `--color-accent-foreground`.
- **Only `:root` needs the mapping.** Starwind's `.dark` overrides the same variables, and
  `--color-*` re-points under `.dark` already, so re-declaring them in `.dark` would duplicate the
  palette.
- **Tokens with no Starwind counterpart** keep their own names and utilities:
  `--color-heading`, `--color-surface-subtle`, `--color-primary-hover`, `--color-link-hover`,
  `--color-subheader-foreground`, and the hero tokens — the last of which are only ever read inside
  `.hero--brand`.

### Spacing

`--primitive-spacing-1…32` is a 4px scale; the semantic roles (`--spacing-stack-sm/md/lg`,
`--spacing-gutter`, `--spacing-section-y`) are the ones components use, and they map straight to
spacing utilities (`p-stack-md`, `gap-stack-lg`, `py-section-y`). Tailwind's numeric scale
(`p-4`, `gap-6`) stays available for one-off layout, but a mockup or a component that sets a
_semantic_ gap uses the role name so the value changes in one place.

## Typography

System stacks only — no webfont request, which keeps the mobile Lighthouse budget intact.

```css
--font-family-body:
  ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, …;
--font-family-heading:
  ui-sans-serif, system-ui, …; /* same stack; the slot for a display face later */
--font-family-code: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, …;
```

| Token                 | Size                       | Line height                   | Use                          |
| --------------------- | -------------------------- | ----------------------------- | ---------------------------- |
| `--font-size-display` | `clamp(2.5rem, 6vw, 4rem)` | `--line-height-display` (1.1) | Hero name, page titles       |
| `--font-size-h1`      | 2.75rem                    | heading (1.25)                | One per page, the hero title |
| `--font-size-h2`      | 1.875rem                   | heading                       | Section headings             |
| `--font-size-h3`      | 1.25rem                    | heading                       | Card titles                  |
| `--font-size-h4`      | 1.125rem                   | heading                       | Minor headings               |
| `--font-size-body-lg` | 1.125rem                   | body (1.5)                    | Lead paragraphs              |
| `--font-size-body`    | 1rem                       | body                          | Default                      |
| `--font-size-small`   | 0.875rem                   | body                          | Card copy, nav, buttons      |
| `--font-size-caption` | 0.75rem                    | body                          | Captions, photo counts       |

- Measure is capped at `--container-measure` (68ch) for prose.
- Tracking: `--tracking-display` (-0.02em) on display and headings, `--tracking-body` (0) elsewhere.
- No uppercase labels above headings. A section starts with its heading, nothing sits on top of it:
  no kicker, no eyebrow, no "Portfolio" / "Secondary" / "Topic" labels. There is no eyebrow tracking
  token, because there is no eyebrow.

## Hero

The Home page opens with a **full-screen** brand hero that sits at the top of `<main>`, with a
`--divider-width` rule underneath.

- **Height:** `min-height: var(--hero-full-height)` — `calc(100svh - var(--nav-height))`, so the
  sticky header plus the hero fill the viewport exactly and nothing peeks below the fold. Content is
  vertically centred, and the hero grows past one screen rather than clipping if the columns need it.
- **Layout:** two equal text columns, `repeat(2, minmax(0, 1fr))`, in a wide capsule: the block is
  `--hero-max-width` (96rem) with `--spacing-gutter` of side padding, and the columns sit
  `--hero-column-gap` (5rem) apart. Below 768px they stack into one column and the gap drops to
  `--spacing-stack-lg`.
- **Order:** desktop uses plain grid auto-placement — intro first in the DOM so it takes the left
  column, statement second so it takes the right. Below 768px the single column lifts the statement
  above the name with `order: -1` inside the breakpoint only, giving **statement → name → titles →
  testimonial** on mobile without touching the desktop placement. Do not place these two items with
  explicit `grid-column` values: a definite column on the second DOM item makes the sparse
  auto-placement algorithm put it on a new row, which drops the intro below the statement.
- **Type:** the hero runs larger than the page scale, every element stepped up together — statement
  `clamp(3rem, 7.2vw, 4.75rem)`, name 3.25rem, titles 1.75rem, testimonial 1rem.
- **Spacing inside the columns:** the left column sets its gaps per element rather than with one
  stack gap — the titles keep the standard `--hero-title-gap` (0.5rem) under the name, and the
  testimonial panel sits `--hero-quote-gap` (2rem) under the titles. The quote is capped at
  `--container-measure` so the lines stay readable in the wider capsule.
- **The testimonial has its own panel**: `--hero-quote-bg` is **dark grey at 50%** (`#0B0E1380`,
  `primitive.color.dark-grey-50` — `neutral.950` at half opacity) over the 62% black hero scrim, with
  `--hero-quote-panel-padding` (1.25rem) and `--hero-quote-panel-radius` (0.5rem). It separates the
  quotation from the photograph instead of floating on it. Measured by `check-hero-image.py`, the
  muted token inside the panel clears AA against the brightest composited pixel of the band in every
  viewport (9.06:1 to 9.08:1; see the table below). No border — the panel is a surface, not an
  outline.

| Column | Element        | Size                                         | Note                                                                                                               |
| ------ | -------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Left   | `h1` name      | `--hero-identity-size` (3.25rem)             | `Gilberto Garcia` — stays the document heading, on `--color-hero-foreground`                                       |
| Left   | `p` titles     | `--hero-tagline-size` (1.75rem)              | `Engineer \| Designer \| Photographer`, verbatim, on `--color-hero-muted-foreground`                               |
| Left   | `figure.quote` | `--hero-quote-size` (1rem)                   | The David Tian testimonial, under the name and titles, on **its own panel**; quotation flush, attribution indented |
| Right  | `p` statement  | `--hero-statement-size` (clamp 3rem–4.75rem) | `Let's build something they'll remember`, the loudest line on the page                                             |

### Masked background image

The hero has a photograph behind it, `docs/sample-img.jpg` (1920x1280), referenced once from
`mockup.css`, with a **black overlay at 62%** (`#0000009E`) in front of it. The image stays visible;
the text sits on top in light type.

```css
.hero--brand::before {
  background-image: url('../../sample-img.jpg');
  background-position: center 70%;
  background-size: cover;
}
.hero--brand::after {
  background: var(--hero-scrim);
} /* black, 62% */
```

- **One overlay, both themes, every width.** The hero is a dark band over a photograph, so
  `--color-hero-scrim` is `#0000009E` in light and dark alike — no theme variant and no responsive
  variant. The 62% value is the opacity at which both hero tokens clear AA against the brightest
  pixel of the text band at every viewport; `check-hero-image.py` fails if a change to the
  photograph, the crop or the token drops it below that.
- **Light hero text, scoped to the brand hero.** The text tokens are hero-specific because the
  backdrop is a photograph, not a surface: `--color-hero-foreground` (`#FFFFFF`) for the name and the
  statement, `--color-hero-muted-foreground` (`#DCE1E8`, a shade darker so the titles do not glare
  against the photograph) for the titles and the testimonial attribution. Every rule that uses them
  is scoped to `.hero--brand`; `check-token-usage.mjs` fails the build otherwise.
- **Page hero subtitles are not hero text.** The Photography, Resources and specimen pages have a
  plain `.hero` on the page surface, and their subtitle (`Welcome to my photography page!`,
  `There's always more to learn!`) uses `--color-subheader-foreground` — dark grey, 9.13:1 in light
  and 11.45:1 in dark — at `--font-size-body-lg`. One `.hero__tagline` rule shared across both
  heroes puts the near-white photograph token on the light page, which is what the guard above
  rejects.
- **Crop starts low.** `background-position: center 70%` keeps the photograph's bright sky strip out
  of the text band on wide viewports.
- **The header shares the hero capsule.** `.site-header__inner` uses `--container-ultra` (96rem) with
  `--nav-padding-x` (1rem), the same width and side padding as the hero's `--hero-max-width` and
  `--spacing-gutter`, so `gcodes.io` sits exactly on the hero's left text edge at every viewport
  width.
- `--color-surface-subtle` stays on the section as the tone shown while the photograph loads.
- **Production note for GC-17 / GC-22:** the committed sample is a 1920x1280, 0.9 MB derivative of
  the 3840x2560 original, sized so the mockup stays self-contained without carrying a multi-megabyte
  blob. GC-22 owns the production derivatives (formats, `srcset`, LCP budget); the hero contrast
  check measures this file, so a replacement has to be re-measured.

#### Measured contrast over the photograph

`python3 docs/design/scripts/check-hero-image.py` crops the real image the way the CSS does, applies
the scrim, and reads the text-band contrast at the image's own resolution. Every column is gated on
its **tightest measured pair**: the muted token against the brightest pixel of the band, with the
99th percentile and the panel composite reported alongside. All three hero text surfaces — muted
text on the photograph, foreground text on the photograph, and muted text inside the quote panel —
clear AA (4.5:1) in both columns at every viewport.

| Viewport         | Scrim     | Column | muted p50 | muted p99 | muted max | fg max | panel  | Result |
| ---------------- | --------- | ------ | --------- | --------- | --------- | ------ | ------ | ------ |
| desktop 1440x820 | 62% black | left   | 12.49:1   | 6.57:1    | 4.73:1    | 6.22:1 | 9.05:1 | pass   |
| desktop 1440x820 | 62% black | right  | 11.67:1   | 6.34:1    | 4.73:1    | 6.21:1 | 9.04:1 | pass   |
| tablet 820x600   | 62% black | left   | 12.37:1   | 6.63:1    | 4.75:1    | 6.25:1 | 9.07:1 | pass   |
| tablet 820x600   | 62% black | right  | 11.68:1   | 6.35:1    | 4.71:1    | 6.19:1 | 9.03:1 | pass   |
| mobile 390x780   | 62% black | left   | 11.76:1   | 5.97:1    | 4.73:1    | 6.22:1 | 9.05:1 | pass   |
| mobile 390x780   | 62% black | right  | 11.92:1   | 5.89:1    | 4.75:1    | 6.24:1 | 9.07:1 | pass   |

The muted token is the tighter of the two: `#DCE1E8` is darker than `--color-hero-foreground`
(`#FFFFFF`), so it is the pair that decides each row.

- **No actions.** The hero carries no buttons: the statement is the whole message, and the first
  call to action on the page is the "More About Me" button in the Engineering section.
- The profile photograph is **not** the hero image: the About Me introduction card carries it beside
  the text at `--profile-image-size` with `--profile-image-radius`, inside the intro card under the
  Malcom X quote. The section menu sits below that card.

## Spacing and layout

- 4px base: `--primitive-spacing-1` … `-32`.
- Semantic spacing roles: `--spacing-stack-sm/md/lg`, `--spacing-gutter`, `--spacing-gutter-lg`,
  `--spacing-section-y`, `--spacing-section-y-sm`.
- Containers: `--container-prose` (40rem), `--container-default` (64rem), `--container-wide` (80rem).
- Sections use `--section-padding-y-sm` on mobile rhythm and `--section-padding-y` between major
  blocks; a `--divider-width` rule separates the Home page's Engineering and Photography blocks.
- **Card grids are two per row**, equal width: `grid-template-columns: repeat(2, minmax(0, 1fr))`.
  Below 768px the second track collapses to one column. The Home project cards and the Resources
  entries both use this grid; a third card never sits on a row.
- Galleries still use `auto-fit` + `minmax(min(100%, …), 1fr)` so photo tiles fill any width.
- Every layout works from 320px to 1920px without a horizontal scrollbar (GC-24 verifies the range).

## Quotes and callouts

- Quotes carry **no border rule and no outline motif** — no left rule, no quote-mark decoration.
  The quote is simply set larger than body copy with its attribution underneath in
  `--quote-attribution`.
- On the About Me page the quote is **not** a card of its own: it sits inside the merged intro card
  (`.card--intro`), above the profile row, and the card's vertical gap follows the quote's own
  paragraph rhythm (`--card-intro-gap`, `--spacing-stack-md`).
- Inside the card the quote is a **pull quote**: it stands out from the card copy by size, weight of
  ink and style — `--card-intro-quote-size` (1.5rem), `--card-intro-quote-line-height` (1.25),
  italic, on `--card-intro-quote-fg` (`--color-heading`, 19.33:1 on the card in light, 17.12:1 in
  dark). Still no rule, box or quote-mark decoration.
- The quotation is flush left — the browser's default `blockquote` indent is reset — and only the
  attribution line is indented, by `--spacing-stack-md`.
- The attribution is a real `<figcaption>` inside a `<figure>`, so the name and credit sit with the
  quotation in the accessibility tree.
- Callout notes (`.note`) use the same rule: `--color-surface-subtle` panel with `--radius-control`
  and no left border.
- In-page navigation (Photography collections, About Me sections) is a **menu**, not a bulleted
  list and not a row of pill links. It follows Starwind UI's Dropdown: a trigger `Button` with
  `DropdownTrigger asChild`, a `DropdownContent` panel on `--menu-bg` with `--menu-radius` and
  `--menu-shadow`, and one `DropdownLinkItem` per destination.

## Motion

- Durations: `--duration-interactive` (150ms), `--duration-transition` (200ms), `--duration-reveal`
  (300ms).
- Easing: `--easing-standard` for hover and focus colour changes, `--easing-decelerate` for
  entrances.
- `prefers-reduced-motion: reduce` collapses every transition to ~0ms. No motion is load-bearing:
  navigation and content work with JavaScript disabled.

## Theme

- The theme follows `prefers-color-scheme` and nothing else. **No toggle, no stored preference, no
  override** (GC-9, Epic 1 acceptance criterion).
- Mechanism: `.dark` on the root element, matching Starwind UI's dark mode. `design-tokens.css`
  carries the `.dark` block; GC-9's `ThemeInitScript` sets the class before first paint.
- Every semantic colour token that paints a page surface or text on one has a dark value, so `.dark`
  alone re-themes the page. The five theme-invariant hero and overlay tokens (rule 3) are the
  exception: the hero is a dark band over a photograph in both themes.

## Accessibility

- WCAG AA is the floor: 4.5:1 for text, 3:1 for UI boundaries. Every pair is measured below by
  `node docs/design/scripts/check-contrast.mjs`, which exits non-zero on a regression. The same run
  also refuses to measure a translucent token, checks the dark-value coverage from rule 3, and
  rejects this document's numbers when they disagree with the measurement
  (`--write-docs` refreshes them).
- The WCAG maths lives once, in `docs/design/scripts/color.mjs`: the JS checks import it and
  `check-hero-image.py` reads the same constants through `color.mjs --wcag-constants`, so the two
  languages cannot drift apart on a typo.
- Focus is always visible: `--focus-width` (2px) `--focus-ring` with `--focus-offset`, on a
  `:focus-visible` selector.
- Interactive targets meet `--primitive-touch-target` (2.75rem) minimum height.
- The skip link is the first focusable element on every page.
- Form fields take real `<label for>` / `id` pairs. v1 used `h5` elements as captions, which the
  Astro a11y lint rules reject.
- Photos always carry alt text; collection tiles use the collection name.
- The page works with client JavaScript disabled.

### Measured contrast

Light theme:

| Pair                                   | Ratio   | Need  | Result |
| -------------------------------------- | ------- | ----- | ------ |
| foreground on background               | 16.11:1 | 4.5:1 | pass   |
| heading on background                  | 18.19:1 | 4.5:1 | pass   |
| heading on card                        | 19.33:1 | 4.5:1 | pass   |
| foreground on card                     | 17.12:1 | 4.5:1 | pass   |
| card-foreground on card                | 17.12:1 | 4.5:1 | pass   |
| popover-foreground on popover          | 17.12:1 | 4.5:1 | pass   |
| foreground on surface-subtle           | 14.97:1 | 4.5:1 | pass   |
| muted-foreground on background         | 6.29:1  | 4.5:1 | pass   |
| muted-foreground on card               | 6.69:1  | 4.5:1 | pass   |
| muted-foreground on surface-subtle     | 5.85:1  | 4.5:1 | pass   |
| subheader-foreground on background     | 9.13:1  | 4.5:1 | pass   |
| subheader-foreground on card           | 9.70:1  | 4.5:1 | pass   |
| subheader-foreground on surface-subtle | 8.48:1  | 4.5:1 | pass   |
| primary on background                  | 5.15:1  | 4.5:1 | pass   |
| primary-foreground on primary          | 5.47:1  | 4.5:1 | pass   |
| primary-foreground on primary-hover    | 8.19:1  | 4.5:1 | pass   |
| secondary-foreground on secondary      | 14.97:1 | 4.5:1 | pass   |
| accent-foreground on accent            | 11.19:1 | 4.5:1 | pass   |
| destructive-foreground on destructive  | 6.40:1  | 4.5:1 | pass   |
| success-foreground on success          | 5.38:1  | 4.5:1 | pass   |
| warning-foreground on warning          | 4.69:1  | 4.5:1 | pass   |
| link on background                     | 7.71:1  | 4.5:1 | pass   |
| link on card                           | 8.19:1  | 4.5:1 | pass   |
| input on card                          | 4.36:1  | 3:1   | pass   |
| input on background                    | 4.11:1  | 3:1   | pass   |
| ring on background                     | 5.15:1  | 3:1   | pass   |
| ring on card                           | 5.47:1  | 3:1   | pass   |

Dark theme:

| Pair                                   | Ratio   | Need  | Result |
| -------------------------------------- | ------- | ----- | ------ |
| foreground on background               | 18.19:1 | 4.5:1 | pass   |
| heading on background                  | 19.33:1 | 4.5:1 | pass   |
| heading on card                        | 17.12:1 | 4.5:1 | pass   |
| foreground on card                     | 16.11:1 | 4.5:1 | pass   |
| card-foreground on card                | 16.11:1 | 4.5:1 | pass   |
| popover-foreground on popover          | 13.24:1 | 4.5:1 | pass   |
| foreground on surface-subtle           | 13.24:1 | 4.5:1 | pass   |
| muted-foreground on background         | 7.47:1  | 4.5:1 | pass   |
| muted-foreground on card               | 6.62:1  | 4.5:1 | pass   |
| muted-foreground on surface-subtle     | 5.44:1  | 4.5:1 | pass   |
| subheader-foreground on background     | 11.45:1 | 4.5:1 | pass   |
| subheader-foreground on card           | 10.14:1 | 4.5:1 | pass   |
| subheader-foreground on surface-subtle | 8.34:1  | 4.5:1 | pass   |
| primary on background                  | 5.75:1  | 4.5:1 | pass   |
| primary-foreground on primary          | 5.75:1  | 4.5:1 | pass   |
| primary-foreground on primary-hover    | 6.95:1  | 4.5:1 | pass   |
| secondary-foreground on secondary      | 13.24:1 | 4.5:1 | pass   |
| accent-foreground on accent            | 14.25:1 | 4.5:1 | pass   |
| destructive-foreground on destructive  | 6.59:1  | 4.5:1 | pass   |
| success-foreground on success          | 8.74:1  | 4.5:1 | pass   |
| warning-foreground on warning          | 10.49:1 | 4.5:1 | pass   |
| link on background                     | 6.95:1  | 4.5:1 | pass   |
| link on card                           | 6.15:1  | 4.5:1 | pass   |
| input on card                          | 6.62:1  | 3:1   | pass   |
| input on background                    | 7.47:1  | 3:1   | pass   |
| ring on background                     | 5.75:1  | 3:1   | pass   |
| ring on card                           | 5.09:1  | 3:1   | pass   |

## Do and don't

| Do                                                  | Don't                                                |
| --------------------------------------------------- | ---------------------------------------------------- |
| Read colour through `--color-*`                     | Write a hex, `rgb()` or `hsl()` value in a component |
| Use `--color-muted-foreground` for metadata         | Use it for body copy                                 |
| Keep one primary action per view                    | Put two primary buttons side by side                 |
| Add a new semantic token when a new purpose appears | Reuse `--color-primary` for a status                 |
| Let the OS pick the theme                           | Add a theme toggle or persist a preference           |
| Keep the frozen copy verbatim                       | Re-word the tagline, the testimonial or the quote    |
| Start a section with its heading                    | Put an uppercase label above a heading               |
| Two equal cards per row                             | Three or more cards on one row                       |
| Set a quote in larger type with attribution below   | Give a quote a left rule, border or box              |

## Open decisions for review

1. **Accent hue.** Settled: the accent keeps v1's blue family and is now fully saturated
   (`primitive.color.cerulean`, hue 206°), so it reads as a vivid cerulean rather than a muted
   corporate blue — `primary` is `#006BBD` in light and `#008EFA` in dark. White on `primary`
   measures 5.47:1, `primary` on `background` 5.15:1 and the light link 7.71:1, so the extra
   vibrancy costs a little contrast headroom and still clears AA on every pair. If the hue moves
   again, only `primitive.color.cerulean` changes; no component names move and
   `check-contrast.mjs` re-verifies every pair.
2. **Display face.** `--font-family-heading` is the system stack today. Adding a self-hosted display
   face later is a one-token change, but it costs a font download against the Lighthouse budget.
3. **Photo tiles.** 4:3 default with a 16:9 variant for hero photos. Mixed aspect ratios would look
   more editorial and cost more layout work; GC-22 decides once real derivatives exist.
