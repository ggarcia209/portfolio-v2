# Component specifications — gcodes.io v2

Specs for the components GC-13 builds and the Starwind UI components the pages use. Tokens come
from `docs/design/design-tokens.json`; visuals come from the mockups in `docs/design/mockups/`.

**Consumed by:** GC-13 (implements these, with typed props and a Vitest test each), GC-12
(`BaseLayout` composes `SiteNav`, `SiteFooter`, `SEOHead`), GC-17 to GC-21 (pages compose core
components and never a raw HTML primitive).

## Conventions

- `src/components/core/` holds **primitives only** — one element each, dumb by construction: Box,
  Text, Heading, Link, List, ListItem, Section, Stack, Grid, Main, Document, MetaTag, LinkTag,
  TitleTag, ThemeScript, and the three canned heading variations. It is the only directory allowed to
  render `div`, `p`, `a`, `ul`, `li`, `img`, `h*` and friends.
- Composite components — SiteNav, SiteFooter, SEOHead, SkipLink, Quote, NavMenu — live in
  `src/components/site/` and render no HTML: they compose core primitives and Starwind components.
  ESLint rejects a raw element anywhere outside the core package.
- Starwind UI components are added through its CLI into `src/components/starwind/` and are never
  hand-rolled over. That directory is vendored third-party source, so it is the one place outside the
  core package that renders elements.
- Props are typed and forwarded to the element they wrap, so `class`, `id`, `data-*` and ARIA
  attributes pass through (GC-13 requirement).
- Colour always comes from `--color-*` or a `--button-*`-style component token; never a literal.
- Sizing comes from spacing/radius/font-size tokens, never a raw length.
- Each variation is defined once, in `src/components/core/`, and named for its role.

## Core primitives

### Heading

```ts
type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4';
interface HeadingProps extends astroHTML.JSX.HTMLAttributes {
  as?: HeadingLevel; // default 'h2'
  size?: 'display' | 'h1' | 'h2' | 'h3' | 'h4'; // default matches `as`
}
```

| Variation        | `as` | `size`    | Tokens                                                                                  |
| ---------------- | ---- | --------- | --------------------------------------------------------------------------------------- |
| `PageHeading`    | `h1` | `display` | `--font-size-display`, `--line-height-display`, `--tracking-display`, `--color-heading` |
| `SectionHeading` | `h2` | `h2`      | `--font-size-h2`, `--line-height-heading`, `--color-heading`                            |
| `Subheading`     | `h3` | `h3`      | `--font-size-h3`, `--line-height-heading`, `--color-heading`                            |

- Rules: `as` and `size` are separate so heading order stays semantic while the visual size can
  differ. `PageHeading`, `SectionHeading` and `Subheading` are the only three canned variations, and
  each lives once in `src/components/core/`.
- A11y: exactly one `h1` per page; no skipped levels.
- Test: renders the requested tag, applies the size class, forwards `id` and `class`.

### Text

```ts
interface TextProps extends astroHTML.JSX.HTMLAttributes {
  as?: 'p' | 'span' | 'strong' | 'em' | 'small'; // default 'p'
  size?: 'body-lg' | 'body' | 'small' | 'caption'; // default 'body'
  tone?: 'default' | 'subheader' | 'muted' | 'destructive' | 'success'; // default 'default'
  prose?: boolean; // caps measure at --container-measure
}
```

| `tone`        | Token                          | Use                                                                   |
| ------------- | ------------------------------ | --------------------------------------------------------------------- |
| `default`     | `--color-foreground`           | Body copy                                                             |
| `subheader`   | `--color-subheader-foreground` | The line under a heading: collection descriptions, resource subtitles |
| `muted`       | `--color-muted-foreground`     | Metadata, captions, form hints                                        |
| `destructive` | `--color-destructive`          | Field errors                                                          |
| `success`     | `--color-success`              | Sent confirmation                                                     |

- Test: renders `p` by default, `span` when asked, maps `tone` to its token class, and defaults
  `tone` to `default`.

### Link

```ts
interface LinkProps extends astroHTML.JSX.AnchorHTMLAttributes {
  href: string; // required
  external?: boolean; // adds target/rel and an accessible hint
  variant?: 'inline' | 'button'; // default 'inline'
}
```

| Variant  | Tokens                                                    |
| -------- | --------------------------------------------------------- |
| `inline` | `--link-fg`, `--link-hover-fg`, `--link-underline-offset` |
| `button` | delegates to the Starwind `Button` as a link (see below)  |

- A11y: `external` renders `target="_blank"` with `rel="noopener noreferrer"` and appends a
  visually-hidden "(opens in a new tab)". Links are never an empty anchor or `href="#"`.
- Test: renders an `<a>`, adds rel/target when external, rejects an empty `href` at build time.

### Box

```ts
interface BoxProps extends astroHTML.JSX.HTMLAttributes {
  as?: 'div' | 'section' | 'article' | 'aside' | 'header' | 'footer'; // default 'div'
  padding?: 'none' | 'sm' | 'md' | 'lg'; // none | --spacing-stack-md | --card-padding | --spacing-section-y-sm
  background?: 'none' | 'card' | 'subtle'; // --color-card | --color-surface-subtle
  radius?: 'none' | 'control' | 'card';
  border?: boolean; // --divider-width solid --color-border
  shadow?: 'none' | 'sm' | 'md';
}
```

- Test: renders the requested element, applies padding and background tokens, forwards attributes.

### Stack

```ts
interface StackProps extends astroHTML.JSX.HTMLAttributes {
  as?: 'div' | 'ul' | 'section';
  direction?: 'column' | 'row'; // default 'column'
  gap?: 'sm' | 'md' | 'lg'; // --spacing-stack-sm / -md / -lg
  align?: 'start' | 'center' | 'end' | 'stretch';
  wrap?: boolean; // row only
}
```

- Test: renders a flex container with the gap token, `wrap` only applies in `row`.

### Grid

```ts
interface GridProps extends astroHTML.JSX.HTMLAttributes {
  as?: 'div' | 'ul' | 'section';
  columns?: 1 | 2; // default 2; a card grid is never wider than two per row
  gap?: 'sm' | 'md' | 'lg';
  equal?: boolean; // default true: every track is minmax(0, 1fr)
}
```

- **Card grids are two per row and every card is the same width**:
  `grid-template-columns: repeat(2, minmax(0, 1fr))`. The Home project cards and the Resources
  entries both use it. Below 768px the second track collapses to a single column.
- A gallery is not a `Grid`: it uses `auto-fit` + `minmax(min(100%, <floor>), 1fr)` so photo tiles
  fill the available width.
- Test: renders two equal tracks, collapses to one column on the small breakpoint, forwards
  `aria-label`.

### List and ListItem

```ts
interface ListProps extends astroHTML.JSX.HTMLAttributes {
  as?: 'ul' | 'ol'; // default 'ul'
  variant?: 'plain' | 'bulleted' | 'numbered';
  gap?: 'sm' | 'md';
}
interface ListItemProps extends astroHTML.JSX.HTMLAttributes {
  marker?: boolean; // keep the marker (default true for bulleted/numbered)
}
```

- Used for link lists inside cards and any content list. In-page navigation (the Photography
  collections, the About Me sections) uses `NavMenu`, not a bulleted list.
- Test: `ul` vs `ol`, `ListItem` renders `li` inside `List`, list markers removed for `plain`.

### NavMenu

In-page navigation: the Photography collection jump menu, the About Me section menu, and the
specimen's menu panel. It is a **Starwind UI Dropdown** — a menu with link items, not a bulleted
list and not a row of pill links.

```ts
interface NavMenuProps {
  label: string; // trigger text, e.g. "Jump to section"
  items: NavItem[]; // { href: string; label: string } -> one DropdownLinkItem each
  align?: 'start' | 'center' | 'end'; // DropdownContent alignment, default 'start'
}
```

Composition (Starwind names, from its Dropdown docs):

```astro
<Dropdown>
  <DropdownTrigger asChild>
    <Button variant="outline">{label}</Button>
  </DropdownTrigger>
  <DropdownContent align="start">
    {items.map((item) => (
      <DropdownLinkItem href={item.href}>{item.label}</DropdownLinkItem>
    ))}
  </DropdownContent>
</Dropdown>
```

| Part    | Token                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------- |
| Trigger | Starwind `Button` variant `outline` (`--button-secondary-bg`, `--button-radius`, `--button-min-height`)             |
| Panel   | `--menu-bg`, `--menu-border`, `--menu-radius`, `--menu-shadow`, `--menu-padding`, `--menu-min-width`                |
| Item    | `--menu-fg`, `--menu-item-padding-x/y`, `--menu-item-radius`; hover `--menu-item-hover-bg` / `--menu-item-hover-fg` |

- `DropdownLinkItem` renders a native anchor, so the destinations are real links with real hrefs.
- The trigger carries the accessible name and the menu exposes the Starwind runtime's menu keyboard
  navigation (arrow keys, Escape, focus return).
- No-JavaScript baseline: the dropdown does not open without the runtime, and it does not have to —
  every destination is a section heading further down the same page, so the content stays reachable.
  The trigger is never the only way to reach anything.
- Test: renders the trigger with the label, one link item per entry with the right href, forwards
  `align`, and renders no list marker.

### Section

```ts
interface SectionProps extends astroHTML.JSX.HTMLAttributes {
  labelledBy: string; // required: id of the heading inside the section
  size?: 'sm' | 'md' | 'lg'; // sm/md use --section-padding-y-sm, lg uses --section-padding-y
  container?: 'prose' | 'default' | 'wide' | 'none';
}
```

- A11y: a section always carries an accessible name through `aria-labelledby`; that is why
  `labelledBy` is required rather than optional.
- Test: renders `<section aria-labelledby>`, applies the container width token.

### Divider

Starwind UI ships `Separator` (`src/components/starwind/separator`), so there is no hand-rolled
divider: use it, with `--divider-width`, `--divider-color` and `--divider-spacing-y` applied through
its class or a wrapping Stack gap. It renders an element with `role="separator"`, which is the
accessible separator role the spec wants; a `<hr>` is not required.

### Quote

A site component (`src/components/site/Quote.astro`) composed from Box, Text and Link, not a
primitive.

```ts
interface QuoteProps extends astroHTML.JSX.HTMLAttributes {
  attribution?: string; // name and role line
  source?: { label: string; href: string }; // optional credit link; unused today (see brand-guidelines)
  centered?: boolean; // hero placement
  paragraphs?: string[]; // multi-paragraph quotations
}
```

| Property         | Value                                                           | Token                                      |
| ---------------- | --------------------------------------------------------------- | ------------------------------------------ |
| Text             | body, larger than prose                                         | `--quote-fg`, `--quote-font-size`          |
| Attribution      | small, muted, under the quote, indented by `--spacing-stack-md` | `--quote-attribution`, `--font-size-small` |
| Border / outline | **none**                                                        | —                                          |
| Max width        | prose measure                                                   | `--container-measure`                      |

- No left rule, no rule of any kind and no quote-mark decoration. The quote is set in larger type
  with the attribution underneath.
- Two placements, no quote-owned card: on the About Me page the quote sits inside the intro `Card`;
  in the Home hero the testimonial sits on its own translucent **panel** (`.hero--brand .quote`,
  `--hero-quote-bg` — `neutral.950` at 50% — over the hero scrim) so it reads as a distinct block
  rather than floating on the photograph.
- The quotation is **flush left**: the browser's default `blockquote` margin is reset. The
  **attribution** carries the indent, `padding-left: --spacing-stack-md`.
- Renders `<figure>` + `<blockquote>` + `<figcaption>`, so the attribution is part of the quotation
  for assistive technology.
- Used by: the Home hero testimonial (three paragraphs, David Tian, in the hero's left column under
  the name and titles, no card) and the About Me quote (Malcom X, centred in the page hero on a
  card). Note the hero variant overrides the quote colours with the hero text tokens.
- Test: renders `figure`/`blockquote`/`figcaption`, renders every paragraph, renders the credit link,
  renders no border class.

### ServiceList and ServiceItem

The Professional Services page lists what is on offer as numbered rows in a single vertical column.
It is deliberately **not** a card grid: no card surface, no shadow, no equal-width tracks.

```ts
interface ServiceProps {
  index: string; // "01".."03", rendered in --service-index-size on --service-index-fg
  title: string; // h3
  deliverables: string[]; // wrapped inline list, border separator between items
  links?: { label: string; href: string }[]; // optional outbound links to the products that service ships
}
```

| Part           | Tokens                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------- |
| Row            | `--service-padding-y`, `--service-gap`, `--service-rule` top and bottom                                         |
| Index column   | `--service-index-width`, `--service-index-size`, `--service-index-fg`, tabular numerals                         |
| Title          | `Heading as="h3"`                                                                                               |
| Deliverables   | `--service-items-fg`, wrapped inline list with a `--divider-width` separator between items                      |
| Outbound links | `--color-link`, `--font-size-small`, weight 600, in a wrapped `.service__links` row at `--spacing-stack-lg` gap |
| Narrow screens | the index sits above the title and the item separators collapse                                                 |

- Used by: `services.html` only. `Card` stays the component for project, resource and photography
  entries — do not reach for it here.
- Current content: **Software engineering** — full stack application development, AI integration,
  system design, security review, performance optimization; **Web development** — website design and
  development, online branding, SEO optimization, web hosting, plus links to Abacaxi Resume Builder
  (`https://abacaxiapp.com`) and Gilberto Garcia Photography (`https://ggarciaphoto.com`);
  **Photography** — photography, videography, drone. Only Web development carries links; the other
  two rows are deliverables only.

### NativeSelect

The inquiry form's service picker is the platform select, styled with the input tokens.

```ts
interface NativeSelectProps extends astroHTML.JSX.SelectHTMLAttributes<string> {
  label: string; // required, bound with for/id
  options: { value: string; label: string }[];
}
```

- Starwind UI ships a `Native Select` component; use it and keep the `--input-*` tokens.
- Test: every option renders, the label is bound to the control, the required attribute passes
  through.

### Hero

The Home brand hero that sits at the top of `<main>`.

```ts
interface HeroProps {
  statement: string; // required: the brand line, right column, largest text on the page
  identity: string; // required: the person's name, left column, rendered as the h1
  tagline?: string; // the frozen "Engineer | Designer | Photographer", left column
  quote?: QuoteProps; // the Home testimonial, left column under the name and titles
  image?: string; // masked background photograph, default the hero asset
}
```

There is **no action slot**: the hero carries no buttons.

| Part          | Column | Element           | Tokens                                                                                                                                                                                                                                                                                          |
| ------------- | ------ | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity      | left   | `h1`              | `--hero-identity-size` (3.25rem), `--line-height-heading`, `--color-hero-foreground`                                                                                                                                                                                                            |
| Tagline       | left   | `p.hero__tagline` | `--hero-tagline-size` (1.75rem), `--color-hero-muted-foreground` (#DCE1E8) — brand hero only                                                                                                                                                                                                    |
| Quote         | left   | `figure.quote`    | `--hero-quote-size` (1rem), `--color-hero-foreground`, attribution `--color-hero-muted-foreground`, `--hero-quote-gap` (2rem) above, capped at `--container-measure`; **own panel** — `--hero-quote-bg` (dark grey `#0B0E1380`, 50%), `--hero-quote-panel-padding`, `--hero-quote-panel-radius` |
| Name → titles | left   | —                 | `--hero-title-gap` (0.5rem, the standard stack gap); the column sets gaps per element                                                                                                                                                                                                           |
| Statement     | right  | `p`               | `--hero-statement-size` (clamp 3rem–4.75rem), `--hero-statement-line-height`, `--tracking-display`, `--color-hero-foreground`                                                                                                                                                                   |
| Grid          | —      | `div`             | `repeat(2, minmax(0, 1fr))`, `--hero-column-gap` (5rem) gap, `--hero-max-width` (96rem), `--spacing-gutter` side padding; stacks below 768px at `--spacing-stack-lg`                                                                                                                            |
| Backdrop      | —      | `::before`        | the hero photograph, `cover`, `center 70%`                                                                                                                                                                                                                                                      |
| Scrim         | —      | `::after`         | `--hero-scrim` — black at 62%, one value at every width                                                                                                                                                                                                                                         |
| Band          | —      | `section`         | `min-height: --hero-full-height`, `--color-surface-subtle` fallback while loading, `--hero-padding-y`, bottom rule                                                                                                                                                                              |

- The band fills the viewport below the sticky header: `--hero-full-height` is
  `calc(100svh - var(--nav-height))`, content vertically centred.
- The statement is the visual lead but the `h1` stays the name, so the document outline still opens
  with the person rather than a slogan. Both muted text pairs on `--color-surface-subtle` clear AA
  in both themes (measured in `brand-guidelines.md`).
- Below 768px the columns stack with the statement lifted to the top by `order: -1` in the
  breakpoint — statement, then name, titles and the quote. Desktop placement stays plain
  auto-placement: intro first in the DOM takes the left column, statement second takes the right.
  Never place them with explicit `grid-column` values; that pushes the second DOM item to a new row.
- The hero is a **dark band in both themes**: `--color-hero-scrim` is the same 62% black in light and
  dark, and the hero text tokens (`--color-hero-foreground`, `--color-hero-muted-foreground`) are
  light regardless of theme. Do not use the surface text tokens inside the hero, and do not use the
  hero text tokens anywhere else — they are unreadable on a page surface. Rules using them are scoped
  to `.hero--brand`, which `check-token-usage.mjs` enforces.
- Contrast over the photograph is measured, not assumed: `check-hero-image.py` crops the real image
  the way the CSS does, applies the scrim, and requires AA at the 99th percentile in both columns —
  at 50% the text clears AA even at the brightest single pixel.
- Every hero text size steps up together from the page scale (`--hero-statement-size`,
  `--hero-identity-size`, `--hero-tagline-size`, `--hero-quote-size`), so the hero keeps its own
  ratio rather than borrowing body tokens.
- Test: renders the `h1` identity, the tagline when given, the statement, and the quote when given;
  renders no button.

**Page heroes** (Photography, Resources, the specimen) are the plain `.hero`, not `.hero--brand`.
Their subtitle keeps the page text scale: `--color-subheader-foreground`, `--font-size-body-lg`. A
page hero never uses `--color-hero-*` tokens.

## Site components

### SiteNav

```ts
interface NavItem {
  href: string;
  label: string;
}
interface SiteNavProps {
  // Home, Photography, Services, About Me, Resources, Contact - six links on
  // every page, Services third (GC-12 owns the list)
  items: NavItem[];
  currentPath: string; // marks the active item with aria-current="page"
  brand?: string; // default "gcodes.io"
}
```

| State        | Background   | Link                            | Token                           |
| ------------ | ------------ | ------------------------------- | ------------------------------- |
| Default      | `--nav-bg`   | `--nav-link`                    | `--nav-link`, `--nav-padding-x` |
| Hover        | —            | `--nav-link-hover`              | `--duration-interactive`        |
| Current page | —            | `--nav-link-active`, weight 600 | `aria-current="page"`           |
| Focus        | ring visible | —                               | `--focus-width`, `--focus-ring` |

- The header spans `--container-ultra` with `--nav-padding-x` side padding, matching the hero capsule
  so the brand lines up with the hero text.
- A11y: `<header>` + `<nav aria-label="Primary">`, menu markup, `aria-current="page"` on the active
  route, every link at least `--nav-min-height` tall.
- No JavaScript: the nav is plain links; it works with scripting disabled.
- Test: five links render, the current path is marked, brand links home.

### SiteFooter

```ts
interface SiteFooterProps {
  copyright?: string; // default "Copyright © Gilberto Garcia 2027 · All Rights Reserved"
  links?: NavItem[];
}
```

- Tokens: `--footer-bg`, `--footer-fg`, `--footer-border`, `--footer-padding-y`, `--footer-font-size`.
- Test: renders the copyright text verbatim, renders optional links.
- **The copyright year is fixed and bumped deliberately.** It reads 2027 in the component, in
  `src/__tests__/shell.test.ts`, in `scripts/check-pages.mjs` and in the mockups. It is not
  `new Date().getFullYear()`: the owner chose the year explicitly (v1 said 2022), and a build-time
  year would disagree with that choice. Bump all four together when it changes.

### SEOHead

```ts
interface SEOHeadProps {
  title: string; // required, rendered as <title>
  description?: string; // meta description
  canonical?: string; // absolute URL
  image?: string; // social preview image
  noindex?: boolean; // robots meta
}
```

- Renders into the layout's head slot: `<title>`, description, canonical, Open Graph and Twitter
  card tags.
- A11y/SEO: the document already has `lang` and a viewport meta from `BaseLayout` (GC-12); `SEOHead`
  never duplicates them.
- Test: title renders verbatim, `noindex` emits `robots`, missing `description` emits nothing.

## Starwind UI components the pages use

These are added through the Starwind CLI into `src/components/starwind/` and wrapped by a site
component when a page needs a composition around them (GC-13). That directory is vendored source,
exempt from the no-raw-HTML rule the way a package would be; everything hand-written outside
`src/components/core/` composes primitives instead. Their colours are mapped to the token layer by
GC-11, so no colour literal is introduced.

### Button

| Property   | Default       | Hover               | Active              | Focus          | Disabled               |
| ---------- | ------------- | ------------------- | ------------------- | -------------- | ---------------------- |
| Background | `--button-bg` | `--button-hover-bg` | `--button-hover-bg` | `--button-bg`  | `--button-disabled-bg` |
| Text       | `--button-fg` | `--button-fg`       | `--button-fg`       | `--button-fg`  | `--button-disabled-fg` |
| Ring       | none          | none                | none                | `--focus-ring` | none                   |
| Cursor     | pointer       | pointer             | pointer             | pointer        | not-allowed            |

Variants: `primary` (above), `secondary` (`--button-secondary-bg/-fg`, hover
`--button-secondary-hover-bg`). Minimum height `--button-min-height` (2.75rem touch target).
Used by: Home "More About Me" and "View More", Contact submit, error retry.

### Input and Textarea

| Property    | Default               | Focus                  | Invalid               | Disabled                   |
| ----------- | --------------------- | ---------------------- | --------------------- | -------------------------- |
| Background  | `--input-bg`          | `--input-bg`           | `--input-bg`          | `--color-muted`            |
| Border      | `--input-border`      | `--input-border-focus` | `--color-destructive` | `--color-border`           |
| Text        | `--input-fg`          | `--input-fg`           | `--input-fg`          | `--color-muted-foreground` |
| Placeholder | `--input-placeholder` | —                      | —                     | —                          |
| Ring        | none                  | `--focus-ring`         | `--focus-ring`        | none                       |

- Heights: `--input-min-height`, textarea `--input-textarea-min-height`.
- Every field has a `label for`/`id` pair; errors are announced with `aria-describedby` pointing at
  the message and `aria-invalid="true"` on the control (GC-21).
- Used by: Contact (Email Address, Subject, Message).

### Card

> **Implemented in `src/components/core/Card.astro`, not from the Starwind CLI.** The vendored
> Starwind `Card` renders a `div` with `rounded-xl`, `--spacing(5)` vertical padding and no
> horizontal inset, which is not the surface the table below describes, and a card is an
> `<article>` — so the surface lives in the core package where the other hand-written markup does.
> The vendored copy was removed rather than left in the tree unused.

| Property   | Default                               | Hover                 |
| ---------- | ------------------------------------- | --------------------- |
| Background | `--card-bg`                           | `--card-bg`           |
| Border     | `--divider-width solid --card-border` | same                  |
| Shadow     | `--card-shadow`                       | `--card-shadow-hover` |
| Radius     | `--card-radius`                       | same                  |
| Padding    | `--card-padding`                      | same                  |

- Used by: Home project cards (5), Resources entries (14), Photography collection cards (10).
- Always sits in a two-column `Grid`, so every card renders at the same width.

**Intro variant** (`card--intro`): the About Me introduction card. It stacks a quotation above a
profile row, and the vertical gap between both follows the quotation's own paragraph rhythm.

```ts
interface CardIntroProps extends CardProps {
  quote?: QuoteProps; // rendered above the profile row
  profile?: {
    media: { src: string; alt: string; width: number; height: number };
    body: string;
  };
}
```

| Part        | Token                                                                                                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack gap   | `--card-intro-gap` (`--spacing-stack-md`, the quote's paragraph rhythm)                                                                                                                |
| Quote       | pull quote: `--card-intro-quote-size` (1.5rem), `--card-intro-quote-line-height` (1.25), italic, `--card-intro-quote-fg` (`--color-heading`), centred, capped at `--container-measure` |
| Profile row | `--spacing-stack-lg` gap, stacks and centres below 768px                                                                                                                               |
| Image       | `--profile-image-size`, `--profile-image-radius`, `background: --gallery-tile-bg` while loading                                                                                        |
| Text        | `--card-fg`, `--card-gap` between paragraphs                                                                                                                                           |

### Carousel

- Starwind UI `Carousel`, added through its CLI and wrapped by a site component so pages never render
  it directly. GC-18 adds the component when the gallery exists; this PR does not ship an unused
  wrapper.
- Tokens: `--gallery-overlay-bg` for the backdrop, `--gallery-gap` between slides, `--gallery-tile-radius`.
- A11y: previous/next controls are real buttons with accessible names, the slide count is announced,
  Escape closes, focus returns to the tile that opened it, and arrow keys move between photos.
- Used by: GC-18 — clicking a photo opens the collection full size.

## Test expectations

GC-13 requires at least one Vitest test per component. `renderAstro` from
`src/test-utils/render-astro.ts` (GC-16) renders a component to an HTML string through Astro's
container API, so tests never touch the experimental import directly. Tests live beside the
components they cover, never in `src/pages` — Astro turns every file there into a route.

```ts
import { describe, expect, it } from 'vitest';

import { renderAstro } from '../../test-utils/render-astro';
import PageHeading from '../PageHeading.astro';

describe('PageHeading', () => {
  it('renders an h1', async () => {
    expect(await renderAstro(PageHeading)).toContain('<h1');
  });
});
```

`renderAstro` takes the component and nothing else today. A component that needs props adds an
optional props argument to the helper in GC-13 rather than importing `astro/container` in a test.

Minimum coverage per component: renders its element, applies its variant token, forwards an
attribute, and satisfies the a11y rule that matters for it (heading level, label binding, or
`aria-current`).
