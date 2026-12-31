import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import {
  DEFAULTS,
  MAX_ZIP_BYTES,
  binaryPath,
  buildArgs,
  buildEnv,
  checkLimits,
  main,
  parseArguments,
} from '../package-contact.mjs';

// Fixtures live under node_modules, so no test file lands in the repository.
const fixtureRoot = mkdtempSync(
  join(process.cwd(), 'node_modules', '.package-contact-test-'),
);

afterAll(() => {
  rmSync(fixtureRoot, { recursive: true, force: true });
});

describe('parseArguments', () => {
  it('returns the defaults for no arguments', () => {
    expect(parseArguments([])).toEqual(DEFAULTS);
  });

  it('reads every flag', () => {
    expect(
      parseArguments([
        '--module',
        'backend',
        '--package',
        './cmd/other',
        '--output',
        'build/other/other.zip',
        '--goos',
        'linux',
        '--goarch',
        'amd64',
      ]),
    ).toEqual({
      module: 'backend',
      package: './cmd/other',
      output: 'build/other/other.zip',
      goos: 'linux',
      goarch: 'amd64',
    });
  });

  it.each([
    {
      name: 'an unknown flag',
      argv: ['--bogus', 'x'],
      message: 'Unknown argument: --bogus',
    },
    {
      name: 'a flag with no value',
      argv: ['--output'],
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

describe('binaryPath', () => {
  it('puts bootstrap beside the artifact', () => {
    expect(binaryPath('build/contact/contact.zip')).toBe(
      join(process.cwd(), 'build/contact', 'bootstrap'),
    );
  });
});

describe('buildArgs', () => {
  it('builds the package into the bootstrap path', () => {
    expect(buildArgs(DEFAULTS, '/tmp/bootstrap')).toEqual([
      'build',
      '-trimpath',
      '-ldflags',
      '-s -w',
      '-o',
      '/tmp/bootstrap',
      './cmd/contactsubmit',
    ]);
  });
});

describe('buildEnv', () => {
  it('targets the Lambda platform without cgo', () => {
    expect(buildEnv({ PATH: '/usr/bin' }, DEFAULTS)).toEqual({
      PATH: '/usr/bin',
      CGO_ENABLED: '0',
      GOARCH: 'arm64',
      GOOS: 'linux',
    });
  });
});

describe('checkLimits', () => {
  it('accepts a small artifact', () => {
    expect(() => checkLimits(1024, 4096)).not.toThrow();
  });

  it('rejects a zipped artifact over the limit', () => {
    expect(() => checkLimits(MAX_ZIP_BYTES + 1, 4096)).toThrow(
      /exceeds the Lambda limits/u,
    );
  });
});

describe('main', () => {
  it('builds the Go binary and zips it as bootstrap', () => {
    const calls = [];
    const output = join(fixtureRoot, 'contact.zip');
    const binary = binaryPath(output);

    // The runner stands in for go and zip: it records the call and writes the
    // file the next step reads.
    const run = (command, args, options) => {
      calls.push({ command, args, options });

      if (command === 'go') {
        writeFileSync(binary, 'binary');
      } else {
        writeFileSync(output, 'zip');
      }
    };

    const lines = [];
    const artifact = main(['--output', output], run, (line) =>
      lines.push(line),
    );

    expect(artifact).toBe(output);
    expect(calls).toHaveLength(2);

    expect(calls[0].command).toBe('go');
    expect(calls[0].args).toContain('./cmd/contactsubmit');
    expect(calls[0].args).toContain(binary);
    expect(calls[0].options.env.GOOS).toBe('linux');
    expect(calls[0].options.env.GOARCH).toBe('arm64');
    expect(calls[0].options.env.CGO_ENABLED).toBe('0');

    expect(calls[1].command).toBe('zip');
    expect(calls[1].args).toContain('bootstrap');
    expect(calls[1].options.cwd).toBe(fixtureRoot);

    expect(lines[0]).toContain('contact.zip');
    expect(lines[0]).toContain('bytes zipped');
  });

  it('replaces an artifact left by an earlier run', () => {
    const output = join(fixtureRoot, 'rerun.zip');
    const binary = binaryPath(output);

    writeFileSync(output, 'stale artifact that is long enough to notice');

    const run = (command) => {
      if (command === 'go') {
        writeFileSync(binary, 'binary');
      } else {
        writeFileSync(output, 'zip');
      }
    };

    main(['--output', output], run, () => {});

    expect(binary).toBe(binaryPath(output));
  });
});
