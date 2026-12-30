#!/usr/bin/env node
/**
 * Check that the page mockups use tokens instead of colour literals.
 *
 * Usage:
 *   node docs/design/scripts/check-token-usage.mjs
 *
 * Two rules, over every file in docs/design/mockups:
 *
 *   1. No colour literal: hex, rgb() and hsl() values are a violation, because
 *      mockups must read colour from ../design-tokens.css.
 *   2. Hero tokens stay in the hero: the hero colour and type tokens are tuned
 *      for text over the hero photograph, so they may only appear inside rules
 *      scoped to .hero--brand. In markup they may not appear at all - the pages
 *      carry no hero styling, and an inline `var(--color-hero-foreground)` on a
 *      light page is the exact way the 1.24:1 contrast bug got in.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const mockups = join(root, 'mockups');

const extensions = ['.html', '.css'];
const patterns = [
  ['hex colour', /#[0-9A-Fa-f]{3,8}\b/g],
  ['rgb() colour', /\brgba?\s*\(/g],
  ['hsl() colour', /\bhsla?\s*\(/g],
];

/**
 * Hero colour and type tokens are tuned for text over the hero photograph. Using
 * them on a page surface makes text unreadable in light mode, so they may only
 * appear in rules scoped to .hero--brand.
 */
const heroOnlyTokens =
  /var\((--color-hero-[a-z-]+|--hero-(?:statement|identity|tagline|quote)-[a-z-]+)\)/g;

function collect(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) return collect(full);
    return extensions.some((extension) => full.endsWith(extension))
      ? [full]
      : [];
  });
}

/** Hero tokens inside a stylesheet, paired with the selector that uses them. */
function stylesheetProblems(file) {
  const problems = [];
  for (const match of readFileSync(file, 'utf8').matchAll(
    /([^{}]+)\{([^{}]*)\}/g,
  )) {
    const selector = match[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    if (selector.includes('.hero--brand')) continue;
    for (const token of match[2].matchAll(heroOnlyTokens)) {
      problems.push({ file: relative(root, file), selector, token: token[1] });
    }
  }
  return problems;
}

/** Hero tokens in markup: never valid, and reported with the line that has one. */
function markupProblems(file) {
  const problems = [];
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      for (const token of line.matchAll(heroOnlyTokens)) {
        problems.push({
          file: relative(root, file),
          line: index + 1,
          selector: line.trim().slice(0, 90),
          token: token[1],
        });
      }
    });
  return problems;
}

function colourLiterals(file) {
  const violations = [];
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
      for (const [label, pattern] of patterns) {
        for (const match of line.match(pattern) ?? []) {
          violations.push({
            file: relative(root, file),
            line: index + 1,
            label,
            value: match,
            context: trimmed.slice(0, 90),
          });
        }
      }
    });
  return violations;
}

const files = collect(mockups);
const violations = files.flatMap(colourLiterals);
const scopeProblems = files.flatMap((file) =>
  file.endsWith('.css') ? stylesheetProblems(file) : markupProblems(file),
);

if (scopeProblems.length > 0) {
  console.error(
    'Hero tokens used outside a .hero--brand rule (unreadable on a page surface):\n',
  );
  for (const problem of scopeProblems) {
    const at =
      problem.line === undefined ? problem.selector : `line ${problem.line}`;
    console.error(`  ${problem.file} ${at} -> ${problem.token}`);
  }
  process.exit(1);
}

if (violations.length > 0) {
  console.error(
    `Found ${violations.length} colour literal(s) in the mockups:\n`,
  );
  for (const violation of violations) {
    console.error(
      `  ${violation.file}:${violation.line} ${violation.label} "${violation.value}"`,
    );
    console.error(`    ${violation.context}`);
  }
  process.exit(1);
}

console.log(
  `No colour literals in ${files.length} mockup file(s), and hero tokens stay in .hero--brand.`,
);
