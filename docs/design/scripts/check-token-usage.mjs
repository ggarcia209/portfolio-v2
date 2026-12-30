#!/usr/bin/env node
/**
 * Check that the page mockups use tokens instead of colour literals.
 *
 * Usage:
 *   node docs/design/scripts/check-token-usage.mjs
 *
 * Scans docs/design/mockups for hex, rgb() and hsl() colour values. Any match
 * is a violation: mockups must read colour from ../design-tokens.css.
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

function collect(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const full = join(directory, entry);
    if (statSync(full).isDirectory()) return collect(full);
    return extensions.some((extension) => full.endsWith(extension))
      ? [full]
      : [];
  });
}

/**
 * Hero colour and type tokens are tuned for text over the hero photograph. Using
 * them on a page surface makes text unreadable in light mode, so they may only
 * appear in rules scoped to .hero--brand.
 */
const heroOnlyTokens =
  /var\((--color-hero-[a-z-]+|--hero-(?:statement|identity|tagline|quote)-[a-z-]+)\)/g;

function checkHeroTokenScope(cssFile) {
  const css = readFileSync(cssFile, 'utf8');
  const problems = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].replace(/\/\*[\s\S]*?\*\//g, '').trim();
    const body = match[2];
    if (selector.includes('.hero--brand')) continue;
    for (const token of body.matchAll(heroOnlyTokens)) {
      problems.push({ selector, token: token[1] });
    }
  }
  return problems;
}

const violations = [];

for (const file of collect(mockups)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
    for (const [label, pattern] of patterns) {
      const matches = line.match(pattern);
      if (!matches) continue;
      for (const match of matches) {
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
}

const scopeProblems = checkHeroTokenScope(join(mockups, 'mockup.css'));
if (scopeProblems.length > 0) {
  console.error(
    'Hero tokens used outside a .hero--brand rule (unreadable on a page surface):\n',
  );
  for (const problem of scopeProblems) {
    console.error(`  ${problem.selector} -> ${problem.token}`);
  }
  process.exit(1);
}

if (violations.length === 0) {
  const files = collect(mockups).length;
  console.log(`No colour literals in ${files} mockup file(s).`);
  process.exit(0);
}

console.error(`Found ${violations.length} colour literal(s) in the mockups:\n`);
for (const violation of violations) {
  console.error(
    `  ${violation.file}:${violation.line} ${violation.label} "${violation.value}"`,
  );
  console.error(`    ${violation.context}`);
}
process.exit(1);
