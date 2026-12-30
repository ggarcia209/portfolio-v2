#!/usr/bin/env node
/**
 * Check WCAG AA contrast for every semantic colour pair in both themes.
 *
 * Usage:
 *   node docs/design/scripts/check-contrast.mjs
 *   node docs/design/scripts/check-contrast.mjs --write-docs
 *
 * Hero text sits on a photograph rather than on a surface token, so it is
 * measured against the real image pixels by check-hero-image.py.
 *
 * Reads docs/design/design-tokens.json, resolves the semantic colour layer for
 * the light theme and again with the `dark` overrides applied, then measures
 * each pair. Three assertions run alongside the ratios:
 *
 *   1. no measured pair resolves to a translucent colour - an alpha value would
 *      be measured against the wrong background, so it is an error rather than
 *      a silently opaque reading;
 *   2. the semantic tokens without a dark value are exactly the documented
 *      theme-invariant set, so a new token cannot quietly join the exemptions;
 *   3. the tables in docs/design/brand-guidelines.md match this run, so the
 *      documented numbers cannot drift from the measured ones.
 *
 * `--write-docs` rewrites those tables in place instead of failing.
 * Exits non-zero if any assertion fails.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { alphaOf, contrast, resolveToken } from './color.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(here, '../design-tokens.json');
const guidelinesPath = resolve(here, '../brand-guidelines.md');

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

/**
 * The hero is a dark band over a photograph in both themes, so those tokens
 * carry the same value in light and dark. Every other semantic colour token
 * has a dark value.
 */
const THEME_INVARIANT = [
  'overlay',
  'hero-scrim',
  'hero-foreground',
  'hero-muted-foreground',
  'hero-quote-bg',
];

function themeColors(tokens, dark) {
  const overrides = dark ? tokens.dark.semantic.color : {};
  const colors = {};
  for (const name of Object.keys(tokens.semantic.color)) {
    const keyPath =
      name in overrides
        ? `dark.semantic.color.${name}`
        : `semantic.color.${name}`;
    colors[name] = resolveToken(tokens, keyPath);
  }
  return colors;
}

function assertOpaque(theme, colors) {
  const problems = [];
  for (const [fg, bg] of pairs) {
    for (const name of [fg, bg]) {
      const value = colors[name];
      if (alphaOf(value) < 1)
        problems.push(`${theme}: ${name} is translucent (${value})`);
    }
  }
  if (problems.length === 0) return 0;
  console.error(
    'Pairs resolve to translucent colours, which cannot be measured as-is:',
  );
  for (const problem of problems) console.error(`  ${problem}`);
  console.error(
    '  Composite the token against its background first, or drop the pair.',
  );
  return problems.length;
}

function assertDarkCoverage(tokens) {
  const missing = Object.keys(tokens.semantic.color).filter(
    (name) => !(name in tokens.dark.semantic.color),
  );
  const unexpected = missing.filter((name) => !THEME_INVARIANT.includes(name));
  const stale = THEME_INVARIANT.filter((name) => !missing.includes(name));
  if (unexpected.length === 0 && stale.length === 0) return 0;
  if (unexpected.length > 0) {
    console.error(
      `Semantic tokens with no dark value outside the documented invariant set: ${unexpected.join(', ')}`,
    );
  }
  if (stale.length > 0) {
    console.error(
      `Theme-invariant tokens that now carry a dark value: ${stale.join(', ')}`,
    );
  }
  console.error(
    'Give the token a dark value, or add it to THEME_INVARIANT and to rule 3 in brand-guidelines.md.',
  );
  return 1;
}

/** Measured rows as cells, so the console and the docs share one source. */
function measure(colors) {
  return pairs.map(([fg, bg, need]) => {
    const ratio = contrast(colors[fg], colors[bg]);
    const pass = ratio >= need;
    return [
      `${fg} on ${bg}`,
      `${ratio.toFixed(2)}:1`,
      `${need}:1`,
      pass ? 'pass' : 'FAIL',
    ];
  });
}

/** Render cells as the padded Markdown table Prettier produces. */
function table(header, cells) {
  const widths = header.map((_, column) =>
    Math.max(3, ...[header, ...cells].map((row) => row[column].length)),
  );
  const rule = widths.map((width) => '-'.repeat(width));
  const rows = [header, rule, ...cells];
  return rows.map(
    (row) =>
      `| ${row.map((cell, column) => cell.padEnd(widths[column])).join(' | ')} |`,
  );
}

function report(theme, cells) {
  const lines = table(['Pair', 'Ratio', 'Need', 'Result'], cells);
  console.log(`\n=== ${theme} ===`);
  for (const line of lines) console.log(line);
  return cells.filter((cell) => cell[3] === 'FAIL').length;
}

/** Replace the measured table under `heading:` with the current numbers. */
function syncTable(document, heading, lines) {
  const lines2 = document.split('\n');
  const start = lines2.findIndex((line) => line.trim() === `${heading}:`);
  if (start === -1) return null;
  const first = lines2.findIndex(
    (line, index) => index > start && line.startsWith('|'),
  );
  if (first === -1) return null;
  const last = lines2.findIndex(
    (line, index) => index >= first && !line.startsWith('|'),
  );
  const end = last === -1 ? lines2.length : last;
  const next = [...lines2.slice(0, first), ...lines, ...lines2.slice(end)];
  return next.join('\n');
}

function assertDocs(measured) {
  const header = ['Pair', 'Ratio', 'Need', 'Result'];
  const document = readFileSync(guidelinesPath, 'utf8');
  const lightTable = syncTable(
    document,
    'Light theme',
    table(header, measured.light),
  );
  const synced =
    lightTable === null
      ? null
      : syncTable(lightTable, 'Dark theme', table(header, measured.dark));
  if (synced === null) {
    console.error(
      'brand-guidelines.md has no "Light theme:" / "Dark theme:" tables.',
    );
    return 1;
  }
  if (synced === document) return 0;
  if (process.argv.includes('--write-docs')) {
    writeFileSync(guidelinesPath, synced);
    console.log('\nbrand-guidelines.md contrast tables rewritten.');
    return 0;
  }
  console.error(
    '\nbrand-guidelines.md contrast tables are stale: run --write-docs.',
  );
  return 1;
}

const tokens = JSON.parse(readFileSync(tokensPath, 'utf8'));
const light = themeColors(tokens, false);
const dark = themeColors(tokens, true);
const measured = { light: measure(light), dark: measure(dark) };

const problems =
  assertOpaque('light', light) +
  assertOpaque('dark', dark) +
  assertDarkCoverage(tokens) +
  report('light', measured.light) +
  report('dark', measured.dark);

if (problems > 0) {
  console.error(`\n${problems} contrast problem(s).`);
  process.exit(1);
}

console.log('\nAll pairs meet WCAG AA.');

if (assertDocs(measured) > 0) process.exit(1);
