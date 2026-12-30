#!/usr/bin/env node
/**
 * Check WCAG AA contrast for every semantic colour pair in both themes.
 *
 * Usage:
 *   node docs/design/scripts/check-contrast.mjs
 *
 * Hero text sits on a photograph rather than on a surface token, so it is
 * measured against the real image pixels by check-hero-image.py.
 *
 * Reads docs/design/design-tokens.json, resolves the semantic colour layer for
 * the light theme and again with the `dark` overrides applied, then measures
 * each pair. Exits non-zero if any pair misses its target ratio.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(here, '../design-tokens.json');

/** Text pairs need WCAG AA for normal text; UI boundaries need 3:1. */
const TEXT = 4.5;
const UI = 3;

const pairs = [
  ['foreground', 'background', TEXT],
  ['heading', 'background', TEXT],
  ['heading', 'card', TEXT],
  ['foreground', 'card', TEXT],
  ['card-foreground', 'card', TEXT],
  ['popover-foreground', 'popover', TEXT],
  ['foreground', 'surface-subtle', TEXT],
  ['muted-foreground', 'background', TEXT],
  ['muted-foreground', 'card', TEXT],
  ['muted-foreground', 'surface-subtle', TEXT],
  ['subheader-foreground', 'background', TEXT],
  ['subheader-foreground', 'card', TEXT],
  ['subheader-foreground', 'surface-subtle', TEXT],
  ['primary', 'background', TEXT],
  ['primary-foreground', 'primary', TEXT],
  ['primary-foreground', 'primary-hover', TEXT],
  ['secondary-foreground', 'secondary', TEXT],
  ['accent-foreground', 'accent', TEXT],
  ['destructive-foreground', 'destructive', TEXT],
  ['success-foreground', 'success', TEXT],
  ['warning-foreground', 'warning', TEXT],
  ['link', 'background', TEXT],
  ['link', 'card', TEXT],
  ['input', 'card', UI],
  ['input', 'background', UI],
  ['ring', 'background', UI],
  ['ring', 'card', UI],
];

function get(tokens, keyPath) {
  return keyPath
    .split('.')
    .reduce(
      (node, key) => (node === undefined ? undefined : node[key]),
      tokens,
    );
}

function resolveValue(tokens, keyPath) {
  const token = get(tokens, keyPath);
  if (token === undefined) return undefined;
  const value = token.$value;
  if (typeof value !== 'string' || !value.startsWith('{')) return value;
  return resolveValue(tokens, value.slice(1, -1));
}

function toRgb(hex) {
  const value = hex.replace('#', '').slice(0, 6);
  return [0, 2, 4].map((offset) =>
    Number.parseInt(value.slice(offset, offset + 2), 16),
  );
}

function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}

function themeColors(tokens, dark) {
  const names = Object.keys(tokens.semantic.color);
  const overrides = dark ? tokens.dark.semantic.color : {};
  const colors = {};
  for (const name of names) {
    const keyPath =
      name in overrides
        ? `dark.semantic.color.${name}`
        : `semantic.color.${name}`;
    colors[name] = resolveValue(tokens, keyPath);
  }
  return colors;
}

function report(theme, colors) {
  let failures = 0;
  console.log(`\n=== ${theme} ===`);
  console.log('| Pair | Ratio | Need | Result |');
  console.log('| --- | --- | --- | --- |');
  for (const [fg, bg, need] of pairs) {
    const ratio = contrast(colors[fg], colors[bg]);
    const pass = ratio >= need;
    if (!pass) failures += 1;
    console.log(
      `| ${fg} on ${bg} | ${ratio.toFixed(2)}:1 | ${need}:1 | ${pass ? 'pass' : 'FAIL'} |`,
    );
  }
  return failures;
}

const tokens = JSON.parse(readFileSync(tokensPath, 'utf8'));
const failures =
  report('light', themeColors(tokens, false)) +
  report('dark', themeColors(tokens, true));

if (failures > 0) {
  console.error(`\n${failures} pair(s) below the WCAG AA target.`);
  process.exit(1);
}
console.log('\nAll pairs meet WCAG AA.');
