#!/usr/bin/env node
// Reads the changed paths, one per line, on stdin and writes the frontend and
// backend change flags as GitHub step outputs, plus a job summary table.
//
// The change detection job runs this instead of a third party path filter
// action because dorny/paths-filter matches a commit against a 40 character
// SHA-1 pattern, and this repository uses the SHA-256 object format: on a push
// it cannot resolve the base commit, so it fails the job and skips everything.
//
// Patterns live in .github/path-filters.json, so the workflow and the guard
// tests read one list. A shared path sets both flags.

import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const filters = JSON.parse(
  readFileSync(join(root, '.github', 'path-filters.json'), 'utf8'),
);

/**
 * Converts a path pattern into an anchored regular expression. Supports `**`
 * for any run of directories, `*` and `?` within one path segment, and literal
 * characters everywhere else.
 */
export const toRegExp = (pattern) => {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const source = escaped
    .replaceAll('**/', '\u0000d')
    .replaceAll('**', '\u0000a')
    .replaceAll('*', '[^/]*')
    .replaceAll('?', '[^/]')
    .replaceAll('\u0000d', '(?:[^/]+/)*')
    .replaceAll('\u0000a', '.*');
  return new RegExp(`^${source}$`);
};

/** True when any changed path matches any of the patterns. */
export const matchesAny = (paths, patterns) =>
  paths.some((path) =>
    patterns.some((pattern) => toRegExp(pattern).test(path)),
  );

/** The frontend and backend flags for a list of changed paths. */
export const flagsFor = (paths) => {
  const shared = matchesAny(paths, filters.shared);
  return {
    frontend: shared || matchesAny(paths, filters.frontend),
    backend: shared || matchesAny(paths, filters.backend),
  };
};

const run = () => {
  const paths = readFileSync(0, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const { frontend, backend } = flagsFor(paths);
  const lines = [`frontend=${frontend}`, `backend=${backend}`];

  const outputFile = process.env.GITHUB_OUTPUT;
  if (outputFile) {
    appendFileSync(outputFile, `${lines.join('\n')}\n`);
  }

  const summaryFile = process.env.GITHUB_STEP_SUMMARY;
  if (summaryFile) {
    appendFileSync(
      summaryFile,
      [
        '### Change detection',
        '',
        '| Flag | Value |',
        '| --- | --- |',
        `| frontend | ${frontend} |`,
        `| backend | ${backend} |`,
        '',
        `${paths.length} changed path(s)`,
        '',
      ].join('\n'),
    );
  }

  console.log(`${paths.length} changed path(s)`);
  for (const line of lines) {
    console.log(line);
  }
};

// Importable for tests; only acts as a program when run as one.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run();
}
