#!/usr/bin/env node
/**
 * Generate the token CSS and the Tailwind theme mapping from the token source.
 *
 * Usage:
 *   node docs/design/scripts/generate-tokens.mjs
 *   node docs/design/scripts/generate-tokens.mjs --check
 *   node docs/design/scripts/generate-tokens.mjs --config <file> --output <file>
 *
 * Reads docs/design/design-tokens.json and writes two files next to it:
 *
 *   design-tokens.css     every primitive, semantic and component token as a
 *                         custom property, plus the `.dark` block that re-points
 *                         the semantic layer
 *   tailwind-theme.css    the `@theme inline` block that exposes the semantic
 *                         layer to Tailwind (see brand-guidelines.md, "Tailwind
 *                         and Starwind mapping")
 *   mockups/swatch-utilities.css
 *                         one class per semantic colour, so the specimen page
 *                         paints its swatches with a class instead of an inline
 *                         style
 *
 * `--check` regenerates both in memory and compares them with the committed
 * files, so a hand-edited or stale artefact fails instead of shipping.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { THEME_INVARIANT } from './token-rules.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const designDir = resolve(here, '..');

const DEFAULT_CONFIG = resolve(designDir, 'design-tokens.json');
const DEFAULT_CSS = resolve(designDir, 'design-tokens.css');
const DEFAULT_THEME = resolve(designDir, 'tailwind-theme.css');
const DEFAULT_SWATCHES = resolve(designDir, 'mockups', 'swatch-utilities.css');

/** Tailwind theme namespaces, and the semantic groups each one maps. */
const THEME_NAMESPACES = [
  { namespace: '--color', group: 'color' },
  { namespace: '--spacing', group: 'spacing' },
  { namespace: '--text', group: 'font-size', lineHeightGroup: 'line-height' },
  { namespace: '--leading', group: 'line-height' },
  { namespace: '--tracking', group: 'tracking' },
  { namespace: '--font', group: 'font-family' },
  { namespace: '--radius', group: 'radius' },
  { namespace: '--container', group: 'container' },
  { namespace: '--ease', group: 'easing' },
];

const VALUE_FLAGS = {
  '--config': 'config',
  '-c': 'config',
  '--output': 'output',
  '-o': 'output',
  '--theme': 'theme',
  '-t': 'theme',
  '--swatches': 'swatches',
  '-s': 'swatches',
};

function parseArgs(argv) {
  const options = {
    config: DEFAULT_CONFIG,
    output: DEFAULT_CSS,
    theme: DEFAULT_THEME,
    swatches: DEFAULT_SWATCHES,
    check: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--check') {
      options.check = true;
      continue;
    }
    if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node generate-tokens.mjs [--check] [--config f] [--output f] [--theme f] [--swatches f]',
      );
      process.exit(0);
    }
    const key = VALUE_FLAGS[arg];
    if (!key) {
      console.error(`Unknown option: ${arg}`);
      process.exit(1);
    }
    index += 1;
    options[key] = resolve(argv[index]);
  }
  return options;
}

function isToken(node) {
  return (
    node !== null &&
    typeof node === 'object' &&
    !Array.isArray(node) &&
    '$value' in node
  );
}

function lookup(tokens, keyPath) {
  return keyPath.split('.').reduce((node, key) => node?.[key], tokens);
}

/** Follow `{primitive.color.cerulean.600}` references to a literal value. */
function resolveValue(value, tokens) {
  if (typeof value !== 'string' || !value.startsWith('{')) return value;
  const target = lookup(tokens, value.slice(1, -1));
  return isToken(target) ? resolveValue(target.$value, tokens) : value;
}

function cssVarName(path) {
  return `--${path.join('-')}`;
}

/** Flatten a token group into `Map<custom-property, value>`, in source order. */
function flatten(node, tokens, prefix = [], out = new Map()) {
  for (const [key, value] of Object.entries(node ?? {})) {
    if (value === null || typeof value !== 'object') continue;
    const path = [...prefix, key];
    if (isToken(value))
      out.set(cssVarName(path), resolveValue(value.$value, tokens));
    else flatten(value, tokens, path, out);
  }
  return out;
}

function declarations(entries) {
  return [...entries].map(([name, value]) => `  ${name}: ${value};`).join('\n');
}

function block(comment, entries) {
  return `/* === ${comment} === */\n:root {\n${declarations(entries)}\n}\n`;
}

function generateCss(tokens) {
  const primitives = flatten(tokens.primitive, tokens, ['primitive']);
  const semantics = flatten(tokens.semantic, tokens);
  const components = flatten(tokens.component, tokens);
  const dark = flatten(tokens.dark?.semantic, tokens);

  const sections = [
    '/* Design Tokens - Auto-generated */\n/* Do not edit directly - modify tokens.json instead */\n',
    block('PRIMITIVES', primitives),
    block('SEMANTIC', semantics),
    block('COMPONENTS', components),
  ];

  if (dark.size > 0) {
    sections.push(
      `/* === DARK MODE === */\n.dark {\n${declarations(dark)}\n}\n`,
    );
  }

  return sections.join('\n');
}

/** Semantic tokens in a group, keyed by custom property, in source order. */
function groupEntries(tokens, group) {
  return flatten(tokens.semantic?.[group], tokens, [group]);
}

/** The token name inside its group: `--font-size-body-lg` in `font-size` is `body-lg`. */
function nameIn(group, key) {
  return key.slice(`--${group}-`.length);
}

function textScaleLines(tokens) {
  const sizes = groupEntries(tokens, 'font-size');
  const lineHeights = new Map(
    [...groupEntries(tokens, 'line-height')].map(([key, value]) => [
      nameIn('line-height', key),
      value,
    ]),
  );
  return [...sizes].map(([key, value]) => {
    const name = nameIn('font-size', key);
    const lineHeight = lineHeights.get(name);
    const suffix = lineHeight
      ? ` --text-${name}--line-height: ${lineHeight};`
      : '';
    return `  --text-${name}: ${value};${suffix}`;
  });
}

function generateTheme(tokens) {
  const sections = THEME_NAMESPACES.map(
    ({ namespace, group, lineHeightGroup }) => {
      if (lineHeightGroup) return textScaleLines(tokens).join('\n');
      return [...groupEntries(tokens, group)]
        .map(([key]) => {
          const name = nameIn(group, key);
          return `  ${namespace}-${name}: var(--${group}-${name});`;
        })
        .join('\n');
    },
  );

  return [
    '/* Design Tokens — Tailwind theme mapping - Auto-generated */',
    '/* Do not edit directly - modify tokens.json instead */',
    '/* Import after design-tokens.css; the utilities resolve through the custom',
    '   properties, so the .dark block re-themes every utility. */',
    '',
    '@theme inline {',
    sections.join('\n\n'),
    '}',
    '',
  ].join('\n');
}

/**
 * One background class per semantic colour, for the mockup swatch grid. The
 * hero tokens are left out: they only make sense over the photograph, so a
 * swatch on a page surface would be a token used out of scope.
 */
function generateSwatches(tokens) {
  const lines = [...groupEntries(tokens, 'color')]
    .map(([key]) => nameIn('color', key))
    .filter((name) => !THEME_INVARIANT.includes(name))
    .map(
      (name) => `.swatch--${name} {\n  background: var(--color-${name});\n}`,
    );
  return [
    '/* Design Tokens — swatch utilities - Auto-generated */',
    '/* Do not edit directly - modify tokens.json instead */',
    '/* Paints the specimen swatches without an inline style. */',
    '',
    ...lines,
    '',
  ].join('\n');
}

function readIfPresent(path) {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
}

function writeIfChanged(path, content, check) {
  const current = readIfPresent(path);
  if (current === content) {
    console.log(`up to date: ${path}`);
    return 0;
  }
  if (check) {
    console.error(`stale: ${path}`);
    console.error(
      '  Regenerate with: node docs/design/scripts/generate-tokens.mjs',
    );
    return 1;
  }
  writeFileSync(path, content);
  console.log(`generated: ${path}`);
  return 0;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const tokens = JSON.parse(readFileSync(options.config, 'utf8'));
  const failures =
    writeIfChanged(options.output, generateCss(tokens), options.check) +
    writeIfChanged(options.theme, generateTheme(tokens), options.check) +
    writeIfChanged(options.swatches, generateSwatches(tokens), options.check);
  process.exit(failures > 0 ? 1 : 0);
}

main();
