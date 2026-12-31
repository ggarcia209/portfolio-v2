#!/usr/bin/env node
// Package the Astro server build for the SSR Lambda function (GC-34, GC-35).
//
// The adapter (GC-8) writes the bundled server entry and the client assets to
// dist/lambda. This script replaces build/ssr/ssr.zip with the contents of that
// directory, and the ssr function in deployment.yaml points its CodeUri at it.
//
// Usage: node scripts/package-ssr.mjs [--source <dir>] [--output <zip>]

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';

// The adapter output, and the CodeUri of the ssr function in deployment.yaml.
const DEFAULTS = { source: 'dist/lambda', output: 'build/ssr/ssr.zip' };

// Lambda reads a zip up to 50 MB; the unzipped package may reach 250 MB.
const MAX_ZIP_BYTES = 50 * 1024 * 1024;
const MAX_UNZIPPED_BYTES = 250 * 1024 * 1024;

// The bundled server entry that the handler entry.handler resolves to.
const HANDLER_ENTRY = 'entry.mjs';

// parseArguments reads the --source and --output flags.
function parseArguments(argv) {
  const options = { ...DEFAULTS };

  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];

    if (value === undefined) {
      throw new Error(`Missing value for ${flag}`);
    }

    if (flag === '--source') {
      options.source = value;
    } else if (flag === '--output') {
      options.output = value;
    } else {
      throw new Error(`Unknown argument: ${flag}`);
    }
  }

  return options;
}

// directorySize returns the byte count of every file under dir.
function directorySize(dir) {
  let total = 0;

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    total += entry.isDirectory() ? directorySize(path) : statSync(path).size;
  }

  return total;
}

// requireServerBuild fails when the adapter output is absent.
function requireServerBuild(source) {
  const entry = join(source, HANDLER_ENTRY);
  let isFile;

  try {
    isFile = statSync(entry).isFile();
  } catch {
    isFile = false;
  }

  if (!isFile) {
    throw new Error(
      `No server build at ${entry}. Build the site with @astro-aws/adapter configured (GC-8) before packaging.`,
    );
  }
}

// formatSize returns a byte count for the report line.
function formatSize(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// writeZip replaces output with a zip of the contents of source. The zip holds
// the source directory contents at its root, so entry.mjs sits beside the
// handler that Lambda invokes.
function writeZip(source, output) {
  const artifact = resolve(output);

  rmSync(dirname(artifact), { recursive: true, force: true });
  mkdirSync(dirname(artifact), { recursive: true });

  // -r recurses, -X drops the extra file attributes, -q silences the file list.
  execFileSync('zip', ['-r', '-X', '-q', artifact, '.'], {
    cwd: resolve(source),
    stdio: 'inherit',
  });

  return artifact;
}

// main packages the server build and checks the Lambda limits.
function main() {
  const options = parseArguments(process.argv.slice(2));
  requireServerBuild(options.source);

  const artifact = writeZip(options.source, options.output);
  const zippedBytes = statSync(artifact).size;
  const unzippedBytes = directorySize(options.source);

  if (zippedBytes > MAX_ZIP_BYTES || unzippedBytes > MAX_UNZIPPED_BYTES) {
    throw new Error(
      `The artifact exceeds the Lambda limits: ${formatSize(zippedBytes)} zipped, ${formatSize(unzippedBytes)} unzipped. The limits are 50.00 MB and 250.00 MB.`,
    );
  }

  console.log(
    `${relative(process.cwd(), artifact)}: ${formatSize(zippedBytes)} zipped, ${formatSize(unzippedBytes)} unzipped`,
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
