import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import {
  DEFAULTS,
  MAX_UNZIPPED_BYTES,
  MAX_ZIP_BYTES,
  checkLimits,
  directorySize,
  formatSize,
  parseArguments,
  requireServerBuild,
  writeZip,
} from '../package-ssr.mjs';

// Fixtures live under node_modules, so no test file lands in the repository.
const fixtureRoot = mkdtempSync(
  join(process.cwd(), 'node_modules', '.package-ssr-test-'),
);

afterAll(() => {
  rmSync(fixtureRoot, { recursive: true, force: true });
});

// makeBuild writes the named files into a fixture directory and returns it.
function makeBuild(name, files) {
  const dir = join(fixtureRoot, name);

  mkdirSync(dir, { recursive: true });

  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content);
  }

  return dir;
}

describe('parseArguments', () => {
  it('returns the defaults for no arguments', () => {
    expect(parseArguments([])).toEqual(DEFAULTS);
  });

  it('reads both flags', () => {
    expect(
      parseArguments(['--source', 'dist/x', '--output', 'build/x.zip']),
    ).toEqual({ source: 'dist/x', output: 'build/x.zip' });
  });

  it.each([
    {
      name: 'an unknown flag',
      argv: ['--bogus', 'x'],
      message: 'Unknown argument: --bogus',
    },
    {
      name: 'a source flag with no value',
      argv: ['--source'],
      message: 'Missing value for --source',
    },
    {
      name: 'an output flag with no value',
      argv: ['--source', 'dist/x', '--output'],
      message: 'Missing value for --output',
    },
    {
      name: 'an unknown last flag with no value',
      argv: ['--bogus'],
      message: 'Unknown argument: --bogus',
    },
  ])('rejects $name', ({ argv, message }) => {
    expect(() => parseArguments(argv)).toThrow(message);
  });
});

describe('requireServerBuild', () => {
  it('accepts a build that holds the server entry', () => {
    const dir = makeBuild('with-entry', { 'entry.mjs': 'export {};' });

    expect(() => requireServerBuild(dir)).not.toThrow();
  });

  it('names the missing entry and the ticket that writes it', () => {
    const dir = makeBuild('without-entry', { 'client/app.js': '' });

    expect(() => requireServerBuild(dir)).toThrow(/No server build at/u);
    expect(() => requireServerBuild(dir)).toThrow(/GC-8/u);
  });
});

describe('directorySize', () => {
  it('sums the files of a nested directory', () => {
    const dir = makeBuild('sizes', {
      'entry.mjs': '12345',
      'client/app.js': '123',
      'client/_astro/app.css': '1234567',
    });

    expect(directorySize(dir)).toBe(15);
  });
});

describe('formatSize', () => {
  it.each([
    { bytes: 0, expect: '0.00 MB' },
    { bytes: 1024 * 1024, expect: '1.00 MB' },
    { bytes: 50 * 1024 * 1024, expect: '50.00 MB' },
  ])('reports $bytes as $expect', ({ bytes, expect: expected }) => {
    expect(formatSize(bytes)).toBe(expected);
  });
});

describe('checkLimits', () => {
  it.each([
    { name: 'a small artifact', zipped: 1024, unzipped: 4096 },
    {
      name: 'an artifact at both limits',
      zipped: MAX_ZIP_BYTES,
      unzipped: MAX_UNZIPPED_BYTES,
    },
  ])('accepts $name', ({ zipped, unzipped }) => {
    expect(() => checkLimits(zipped, unzipped)).not.toThrow();
  });

  it.each([
    {
      name: 'a zipped artifact over the limit',
      zipped: MAX_ZIP_BYTES + 1,
      unzipped: 4096,
    },
    {
      name: 'an unzipped artifact over the limit',
      zipped: 1024,
      unzipped: MAX_UNZIPPED_BYTES + 1,
    },
  ])('rejects $name', ({ zipped, unzipped }) => {
    expect(() => checkLimits(zipped, unzipped)).toThrow(
      /The artifact exceeds the Lambda limits/u,
    );
  });
});

describe('writeZip', () => {
  // The zip call itself is not covered here: it needs the zip binary and a real
  // adapter build. The path guard runs before the zip call.
  it.each([
    {
      name: 'an output inside the source directory',
      output: 'client/ssr.zip',
    },
    {
      name: 'an output equal to the source directory',
      output: '',
    },
  ])('rejects $name', ({ output }) => {
    const source = makeBuild('guard', { 'entry.mjs': 'export {};' });
    const artifact = output === '' ? source : join(source, output);

    expect(() => writeZip(source, artifact)).toThrow(
      /inside the source directory/u,
    );
  });
});
