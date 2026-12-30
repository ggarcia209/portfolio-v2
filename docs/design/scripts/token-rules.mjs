/**
 * Rules about the token document that more than one script needs.
 *
 * The hero is a dark band over a photograph in both themes, so its tokens carry
 * the same value in light and dark, and they are only ever read inside
 * `.hero--brand`. Both consequences are enforced separately:
 *
 *   - check-contrast.mjs asserts that these are the only semantic colour tokens
 *     without a dark value (brand-guidelines.md rule 3);
 *   - check-token-usage.mjs asserts that no hero token appears outside a
 *     `.hero--brand` rule, and generate-tokens.mjs leaves them out of the
 *     specimen swatch grid for the same reason.
 */
export const THEME_INVARIANT = [
  'overlay',
  'hero-scrim',
  'hero-foreground',
  'hero-muted-foreground',
  'hero-quote-bg',
];
