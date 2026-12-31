#!/usr/bin/env node
// Package the contact submission Lambda function (GC-31).
//
// The function runs on provided.al2023, so the Go binary is the bootstrap
// entry point and has to sit at the zip root. This script builds
// backend/cmd/contactsubmit for the Lambda platform and replaces
// build/contact/contact.zip, the CodeUri of the contactSubmit function in
// deployment.yaml.
//
// Usage: node scripts/package-contact.mjs [--output <zip>] [--package <dir>]
//                                          [--module <dir>] [--goos <os>]
//                                          [--goarch <arch>]
//
// The script needs the go and zip binaries on the PATH.

import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

// The Go module, the entry point package, and the CodeUri of the function.
export const DEFAULTS = {
  module: 'backend',
  package: './cmd/contactsubmit',
  output: 'build/contact/contact.zip',
  goos: 'linux',
  goarch: 'arm64',
};

// Lambda reads a zip up to 50 MB; the unzipped package may reach 250 MB.
export const MAX_ZIP_BYTES = 50 * 1024 * 1024;
export const MAX_UNZIPPED_BYTES = 250 * 1024 * 1024;

// The file name the Lambda runtime invokes for provided.al2023.
const BOOTSTRAP = 'bootstrap';

// parseArguments reads the flags of the usage line.
export function parseArguments(argv) {
  const options = { ...DEFAULTS };
  const flags = {
    '--module': 'module',
    '--package': 'package',
    '--output': 'output',
    '--goos': 'goos',
    '--goarch': 'goarch',
  };

  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const key = flags[flag];

    if (key === undefined) {
      throw new Error(`Unknown argument: ${flag}`);
    }

    const value = argv[index + 1];
    if (value === undefined) {
      throw new Error(`Missing value for ${flag}`);
    }

    options[key] = value;
  }

  return options;
}

// binaryPath returns the path of the binary the zip holds.
export function binaryPath(output) {
  return join(dirname(resolve(output)), BOOTSTRAP);
}

// buildArgs returns the argument list of the go build call.
export function buildArgs(options, binary) {
  return [
    'build',
    '-trimpath',
    '-ldflags',
    '-s -w',
    '-o',
    binary,
    options.package,
  ];
}

// buildEnv returns the environment of the go build call.
export function buildEnv(base, options) {
  return {
    ...base,
    CGO_ENABLED: '0',
    GOARCH: options.goarch,
    GOOS: options.goos,
  };
}

// checkLimits fails when the artifact is too large for Lambda.
export function checkLimits(zippedBytes, unzippedBytes) {
  if (zippedBytes > MAX_ZIP_BYTES || unzippedBytes > MAX_UNZIPPED_BYTES) {
    throw new Error(
      `The artifact exceeds the Lambda limits: ${zippedBytes} bytes zipped, ${unzippedBytes} bytes unzipped. The limits are ${MAX_ZIP_BYTES} and ${MAX_UNZIPPED_BYTES}.`,
    );
  }
}

// main builds the binary and writes the artifact. run is the command runner, so
// a test can inspect the calls without a Go toolchain.
export function main(argv, run = execFileSync, write = console.log) {
  const options = parseArguments(argv);
  const artifact = resolve(options.output);
  const binary = binaryPath(options.output);

  mkdirSync(dirname(artifact), { recursive: true });

  run('go', buildArgs(options, binary), {
    cwd: resolve(options.module),
    env: buildEnv(process.env, options),
    stdio: 'inherit',
  });

  rmSync(artifact, { force: true });

  // -X drops the extra file attributes, -q silences the file list.
  run('zip', ['-X', '-q', artifact, BOOTSTRAP], {
    cwd: dirname(binary),
    stdio: 'inherit',
  });

  const zippedBytes = statSync(artifact).size;
  const unzippedBytes = statSync(binary).size;

  checkLimits(zippedBytes, unzippedBytes);

  write(
    `${relative(process.cwd(), artifact)}: ${zippedBytes} bytes zipped, ${unzippedBytes} bytes unzipped`,
  );

  return artifact;
}

// Run only when invoked as a script, so tests can import the helpers.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
