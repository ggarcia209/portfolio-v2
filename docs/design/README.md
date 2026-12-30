# Design system — gcodes.io v2

Design foundation for the rest of Epic 1 and Epic 2 (GC-59). Everything here is a reference: the
implementation tickets read these files, they do not re-decide them.

## Contents

| File                            | What it is                                                                                                                                            | Consumed by                                                              |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `brand-guidelines.md`           | Identity, voice, colour roles, typography, spacing, motion, theme, accessibility, measured contrast                                                   | GC-11, GC-12, GC-13, GC-17 to GC-21                                      |
| `design-tokens.json`            | The single token source: primitive, semantic, component and dark layers                                                                               | GC-11                                                                    |
| `design-tokens.css`             | Generated from the JSON — do not edit by hand                                                                                                         | GC-11, GC-9                                                              |
| `component-specs.md`            | Typed props, variants, states, tokens, a11y notes and test expectations per component, including `NavMenu` and `Quote`                                | GC-13, GC-12, GC-17 to GC-21                                             |
| `mockups/index.html`            | Specimen: every semantic colour in both themes, the type scale, spacing, core components                                                              | GC-11, GC-13                                                             |
| `mockups/home.html`             | Home page mockup                                                                                                                                      | GC-17                                                                    |
| `mockups/photography.html`      | Photography page mockup                                                                                                                               | GC-18, GC-22                                                             |
| `mockups/about.html`            | About Me page mockup                                                                                                                                  | GC-19                                                                    |
| `mockups/resources.html`        | Resources page mockup                                                                                                                                 | GC-20                                                                    |
| `mockups/contact.html`          | Contact page mockup                                                                                                                                   | GC-21                                                                    |
| `mockups/services.html`         | Professional Services page mockup: numbered service rows, not cards, plus the inquiry form. Services sits third in the primary nav, after Photography | **no ticket yet** — this page is not in the Epic 2 plan, so it needs one |
| `scripts/generate-tokens.mjs`   | Writes `design-tokens.css` and `tailwind-theme.css` from the token source; `--check` fails when either is stale                                       | GC-11                                                                    |
| `scripts/check-contrast.mjs`    | Measures every semantic colour pair in both themes; exits non-zero below WCAG AA                                                                      | GC-11                                                                    |
| `scripts/check-token-usage.mjs` | Fails if any mockup file contains a colour literal, or if a hero-photograph token reaches a `.html` file or a rule outside `.hero--brand`             | GC-11, GC-13                                                             |
| `scripts/check-hero-image.py`   | Measures hero text contrast over the real hero photograph at the CSS crop, in three viewports                                                         | GC-17, GC-50                                                             |

## Viewing the mockups

Open any file under `mockups/` in a browser. There is no build step and no server: the pages load
`../design-tokens.css` and `mockup.css` directly (the specimen page also loads the generated
`swatch-utilities.css`). No mockup markup carries an inline `style` attribute: spacing, type sizes
and the swatch colours are classes, so what GC-17 to GC-21 copy is the pattern the product should
use.

The theme follows the operating system setting, exactly as the product does. Flip the OS setting or
use your browser's `prefers-color-scheme` emulation to see the other theme. `mockups/index.html`
shows both themes side by side so the palette can be reviewed without changing a setting.

The mockups load photographs from the same CloudFront origin the live site uses; a tile still holds
its shape when an image does not load.

## Regenerating the tokens

```bash
node docs/design/scripts/generate-tokens.mjs          # write both generated files
node docs/design/scripts/generate-tokens.mjs --check   # fail if they are stale

node docs/design/scripts/check-contrast.mjs
node docs/design/scripts/check-token-usage.mjs
python3 docs/design/scripts/check-hero-image.py
```

`check-hero-image.py` needs Pillow, pinned in `docs/design/scripts/requirements.txt`:

```bash
python3 -m venv .venv
.venv/bin/pip install -r docs/design/scripts/requirements.txt
.venv/bin/python docs/design/scripts/check-hero-image.py
```

The generator lives in this repository, next to the token source, and writes two files from
`design-tokens.json`:

| Generated file                 | Contents                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `design-tokens.css`            | Every primitive, semantic and component token as a custom property, plus `.dark`  |
| `tailwind-theme.css`           | The `@theme inline` block that exposes the semantic layer to Tailwind             |
| `mockups/swatch-utilities.css` | One `.swatch--<token>` background class per semantic colour for the specimen page |

Both are build artifacts: change `design-tokens.json` and regenerate. `--check` regenerates in
memory and compares against the committed files, so a hand-edited or stale artifact fails instead
of shipping.

`make design-check` runs the generator check plus the three checks above, and `make ci` runs it
after formatting, lint, typecheck, tests and the build (`pnpm design:check` does the same outside
make). Nothing about the tokens, the contrast or the hero photograph is verified only by hand.

GC-11 copies or regenerates the output into `src/styles/`, and points Starwind's own variables at
the semantic layer, so no colour value is written twice.

## How the token layers fit together

```
primitive  --primitive-color-cerulean-600: #006BBD   raw value, never used by a component
semantic   --color-primary: #006BBD                  purpose; .dark re-points these
component  --button-bg: var(--color-primary)         per-component; indirection keeps it themeable
```

The generator inlines primitive references, so component **colour** tokens are written as
`var(--color-…)` rather than `{semantic…}`: that keeps a single `.dark` block able to re-theme
every component. Component geometry (padding, radius, shadow, duration) pins to primitives
directly, which is why those tokens carry no theme variants.

## Ticket handoff

- **GC-11** — move the token JSON and the two generated files into `src/styles/`, import the
  `@theme inline` block so Tailwind utilities resolve through the tokens, and map Starwind's own
  variables onto the semantic layer using the table in `brand-guidelines.md` ("Tailwind and Starwind
  mapping"). Keep the declared contrast repo-checked.
- **GC-9** — the `.dark` block in `design-tokens.css` is the dark theme; `ThemeInitScript` supplies
  the class.
- **GC-12** — `SiteNav`, `SiteFooter`, `SEOHead` and the skip link per `component-specs.md`; the
  shell uses `--container-default` / `--container-wide`.
- **GC-13** — the core primitives and the Starwind wrappers, with the props and states below.
- **GC-17 to GC-21** — each page's layout follows its mockup; copy comes from the v1 source.
- **GC-24** — verify the 320px to 1920px range against the mockups' grid rules.

## Notes carried over from v1

- **Frozen copy:** the Home tagline `Engineer | Designer | Photographer`, the Home testimonial from
  David Tian (three paragraphs, signed and credited), the About Me quote
  `"The future belongs to those who prepare for it today" - Malcom X`, the About Me sign-off
  `- Gilberto`, and the Home brand hero statement `Let's build something they'll remember` all render
  verbatim.
- **The testimonial lives in the hero**, not in the Engineering section, and sits in the left column
  under the name and titles. The Engineering section now opens with its own copy and the project
  cards.
- **The live site is ahead of the local v1 checkout.** `../portfolio/web/html/index.html` has no
  testimonial, but https://gcodes.io does, and the live About page carries an intro paragraph and the
  `- Gilberto` sign-off that the local file lacks. The testimonial and those two About passages in
  the mockups come from the deployed pages, so GC-17, GC-19 and GC-23 should treat the live site as
  the parity source until the local checkout catches up.
- **`services.html` is a new page beyond the five routes.** It carries the placeholder hero copy, the
  service rows (a vertical numbered list with `--service-rule` separators and border-separated wrapped
  deliverables, deliberately not the card grid), and an inquiry form that reuses the contact field
  components plus a native select. The Services link sits third in the primary nav on every page
  (Home · Photography · Services · About Me · Resources · Contact). Only the Web development row
  carries outbound links — Abacaxi Resume Builder and Gilberto Garcia Photography; the Software
  engineering and Photography rows are deliverables only.
- **In-page navigation is a menu.** The Photography collection list and the About Me section list use
  the `NavMenu` component, which wraps Starwind UI's `Dropdown` with `DropdownLinkItem` entries —
  never a bulleted list and never a row of pill links. The mockups render the same menu as a
  `<details>` disclosure so it opens without client JavaScript.
- **The Home page opens with a full-screen brand hero**, filling the viewport below the sticky
  header (`--hero-full-height`), over a **masked background photograph** (`docs/sample-img.jpg`)
  with a **black overlay at 62%** (`--color-hero-scrim`, one value at every width) in front of it. Two text
  columns: name, titles and the David Tian testimonial on the left, the statement
  `Let's build something they'll remember` on the right. Every hero text size runs larger than the
  page scale, hero text is light in both themes (`--color-hero-foreground`,
  `--color-hero-muted-foreground`), the quotation is flush with the attribution indented, and there
  are no buttons in the hero.
- **The hero image is a mockup asset.** `docs/sample-img.jpg` is 3840x2560 and 2.8 MB; the live hero
  needs a resized, compressed derivative (GC-22 owns photo assets), with `--color-surface-subtle`
  behind it while it loads.
- **The About Me introduction is one card** (`card--intro`): the Malcom X quote on top, the profile
  photograph beside the "Thank you for visiting my website!" copy underneath, and the section menu
  below the card. The profile photograph is not in the Home hero.
- **Quotes carry no border and no indent.** `--quote-border` and `--quote-border-width` were removed
  with the left-rule motif; the quotation is flush (the `blockquote` margin is reset) and only the
  attribution line is indented.
- **Copy fixes for GC-19:** v1 contains "inlcuding" and "Addtional".
- **Link fixes for GC-20:** in v1 the "Think and Grow Rich" and "The Investment Answer" resource
  cards both link to The Alchemist's Barnes & Noble page. The mockup carries the hrefs unchanged and
  flags them.
- **Accessibility upgrade:** v1 used `h5` elements as form labels; the mockup and spec require real
  `<label for>`/`id` pairs.
