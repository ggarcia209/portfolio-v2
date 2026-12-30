#!/usr/bin/env node
/**
 * WCAG colour maths shared by every design check.
 *
 * Usage:
 *   node docs/design/scripts/color.mjs --wcag-constants
 *   node docs/design/scripts/color.mjs --luminance '#006BBD'
 *   node docs/design/scripts/color.mjs --contrast '#FFFFFF' '#006BBD'
 *
 * The relative-luminance constants below are the single copy in this repo.
 * check-contrast.mjs and check-token-usage.mjs import this module directly;
 * check-hero-image.py reads the same constants through `--wcag-constants`, so
 * the two languages cannot drift apart on a typo.
 */

/** WCAG 2.x relative luminance, as written in the specification. */
export const WCAG = {
  channelThreshold: 0.03928,
  linearSlope: 12.92,
  linearScale: 1.055,
  linearOffset: 0.055,
  linearExponent: 2.4,
  weights: [0.2126, 0.7152, 0.0722],
};

/** Walk a `a.b.c` path through the token document. */
export function get(tokens, keyPath) {
  return keyPath
    .split('.')
    .reduce(
      (node, key) => (node === undefined ? undefined : node[key]),
      tokens,
    );
}

/** Resolve `{primitive.color.cerulean.600}` references to a literal value. */
export function resolveToken(tokens, keyPath) {
  const token = get(tokens, keyPath);
  if (token === undefined) return undefined;
  const value = token.$value;
  if (typeof value !== 'string' || !value.startsWith('{')) return value;
  return resolveToken(tokens, value.slice(1, -1));
}

/** Alpha channel of a `#RRGGBBAA` value, or 1 for an opaque `#RRGGBB`. */
export function alphaOf(hex) {
  const value = hex.replace('#', '');
  return value.length === 8 ? Number.parseInt(value.slice(6, 8), 16) / 255 : 1;
}

/** `[r, g, b]` for a hex colour. */
export function rgbOf(hex) {
  const value = hex.replace('#', '');
  return [0, 2, 4].map((offset) =>
    Number.parseInt(value.slice(offset, offset + 2), 16),
  );
}

/** Linearise one 8-bit sRGB channel. */
export function channel(value) {
  const srgb = value / 255;
  if (srgb <= WCAG.channelThreshold) return srgb / WCAG.linearSlope;
  return ((srgb + WCAG.linearOffset) / WCAG.linearScale) ** WCAG.linearExponent;
}

/** Relative luminance of an opaque hex colour. */
export function luminance(hex) {
  const [r, g, b] = rgbOf(hex).map((value) => channel(value));
  const [wr, wg, wb] = WCAG.weights;
  return wr * r + wg * g + wb * b;
}

/** Contrast ratio between two relative luminances. */
export function contrastRatio(first, second) {
  const [light, dark] = [first, second].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** Contrast ratio between two opaque hex colours. */
export function contrast(first, second) {
  return contrastRatio(luminance(first), luminance(second));
}

function main(argv) {
  const [option, ...rest] = argv;
  if (option === '--wcag-constants') {
    console.log(JSON.stringify(WCAG));
    return 0;
  }
  if (option === '--luminance' && rest[0]) {
    console.log(luminance(rest[0]).toFixed(6));
    return 0;
  }
  if (option === '--contrast' && rest[0] && rest[1]) {
    console.log(contrast(rest[0], rest[1]).toFixed(2));
    return 0;
  }
  console.error(
    'Usage: color.mjs --wcag-constants | --luminance <hex> | --contrast <a> <b>',
  );
  return 1;
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  process.exit(main(process.argv.slice(2)));
}
