import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import {
  job,
  needs,
  readText,
  repoRoot,
  runs,
  setupBackend,
  stepsOf,
  usesStep,
} from '../test-utils/workflow';

// The four backend jobs cover the Go module: install with the module cache,
// unit tests with race detection and coverage, lint, and the Lambda build.

const backendJobs = [
  'backend-install',
  'backend-test',
  'backend-lint',
  'backend-build',
];
const checkJobs = ['backend-test', 'backend-lint', 'backend-build'];

const goMod = readText(join(repoRoot, 'backend', 'go.mod'));
const makefile = readText(join(repoRoot, 'Makefile'));
const golangciConfig = readText(join(repoRoot, '.golangci.yml'));
const golangciVersion = readText(
  join(repoRoot, '.golangci-lint-version'),
).trim();
const deployment = readText(join(repoRoot, 'deployment.yaml'));

describe('backend jobs', () => {
  it('guards every backend job on the backend flag', () => {
    for (const name of backendJobs) {
      expect(job(name).if, name).toBe(
        "needs.changes.outputs.backend == 'true'",
      );
    }
  });

  it('runs the checks only after the install job', () => {
    expect(needs(job('backend-install'))).toEqual(['changes']);
    for (const name of checkJobs) {
      expect(needs(job(name)), name).toEqual(['changes', 'backend-install']);
    }
  });
});

describe('backend toolchain and cache', () => {
  // Every backend job shares one setup path, so a pin change is one edit.
  it('sets the toolchain up through the shared composite action', () => {
    expect(setupBackend).toBeDefined();
    for (const name of backendJobs) {
      const uses = stepsOf(name).map((step) => step.uses ?? '');
      expect(uses, name).toContain('./.github/actions/setup-backend');
    }
  });

  it('checks out first, then sets up the toolchain', () => {
    // A local action resolves from the workspace, so the job checks out first.
    for (const name of backendJobs) {
      const order = stepsOf(name)
        .map((step) => step.uses ?? '')
        .filter(
          (uses) =>
            uses.startsWith('actions/checkout') || uses.startsWith('./'),
        );
      expect(order, name).toEqual([
        'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
        './.github/actions/setup-backend',
      ]);
    }
  });

  it('reads the Go version from the module file', () => {
    const steps = setupBackend?.steps ?? [];
    expect(usesStep(steps, 'actions/setup-go').with?.['go-version-file']).toBe(
      'backend/go.mod',
    );
    // The workflow pins no version of its own, so go.mod is the only source.
    expect(usesStep(steps, 'actions/setup-go').with).not.toHaveProperty(
      'go-version',
    );
    expect(goMod).toMatch(/^go \d+\.\d+/m);
  });

  it('keys the module and build caches on the module files', () => {
    const steps = setupBackend?.steps ?? [];
    const setup = usesStep(steps, 'actions/setup-go').with ?? {};
    expect(setup.cache).toBe(true);
    const keyed = String(setup['cache-dependency-path'])
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    expect(keyed).toEqual(['backend/go.mod', 'backend/go.sum']);
  });

  it('restores the cache before it downloads the modules', () => {
    const steps = setupBackend?.steps ?? [];
    const download = steps.findIndex((step) =>
      (step.run ?? '').includes('go mod download'),
    );
    expect(download).toBeGreaterThan(-1);
    // setup-go restores the cache in its own setup step, so the download has
    // to come after it.
    expect(download).toBeGreaterThan(
      steps.findIndex((step) => (step.uses ?? '').includes('setup-go')),
    );
    expect(steps[download]?.['working-directory']).toBe('backend');
  });

  // setup-go saves its cache on a miss only, and the install job is the one
  // that misses, so the cache the checks restore holds what that job compiles.
  it('warms the caches with the compiles the check jobs run', () => {
    const warm = runs(stepsOf('backend-install')).join('\n');
    expect(warm).toContain('go build ./...');
    // The race instrumented dependencies are what the test job compiles.
    expect(warm).toContain("go test -race -run='^$' ./...");
    // package-lambda compiles with -trimpath, which the plain build does not
    // cache, so the warm step runs the same target.
    expect(warm).toContain('make package-lambda');
    expect(warm).toContain('golangci-lint/v2/cmd/golangci-lint@');
    expect(warm).toContain('$(cat .golangci-lint-version)');
  });
});

describe('backend unit test job', () => {
  const test = stepsOf('backend-test');

  it('runs the tests with race detection and a coverage profile', () => {
    const command = runs(test).join('\n');
    expect(command).toContain('go test');
    expect(command).toContain('-race');
    expect(command).toContain('-coverprofile=coverage.out');
    expect(command).toContain('./...');
    expect(
      test.find((step) => (step.run ?? '').includes('go test'))?.[
        'working-directory'
      ],
    ).toBe('backend');
  });

  it('fails on a failing test', () => {
    const runner = test.find((step) => (step.run ?? '').includes('go test'));
    expect(runner).toBeDefined();
    expect(runner?.['continue-on-error']).toBeUndefined();
    expect(runner?.if).toBeUndefined();
    expect(runner?.run ?? '').not.toContain('|| true');
  });

  it('writes the coverage percentage to the job summary', () => {
    const summary = test.find((step) =>
      (step.run ?? '').includes('GITHUB_STEP_SUMMARY'),
    );
    expect(summary).toBeDefined();
    expect(summary?.run).toContain('go tool cover -func=coverage.out');
    expect(summary?.run).toContain('>> "$GITHUB_STEP_SUMMARY"');
    // A failed test run still reports the coverage of the tests that ran.
    expect(summary?.if).toBe('always()');
  });

  it('uploads the coverage profile', () => {
    const upload = usesStep(test, 'actions/upload-artifact');
    expect(upload.if).toBe('always()');
    expect(upload.with?.['name']).toBe('backend-coverage');
    expect(upload.with?.path).toBe('backend/coverage.out');
    expect(upload.with?.['if-no-files-found']).toBe('error');
  });
});

describe('backend lint job', () => {
  const lint = stepsOf('backend-lint');

  it('runs the linter and go vet', () => {
    const vet = runs(lint).join('\n');
    expect(vet).toContain('go vet ./...');
    expect(
      lint.find((step) => (step.run ?? '').includes('go vet'))?.[
        'working-directory'
      ],
    ).toBe('backend');
  });

  // One file names the linter version, so the build command in the README and
  // the install job cannot drift from the action.
  it('reads the linter version from the committed version file', () => {
    const linter = usesStep(lint, 'golangci/golangci-lint-action');
    expect(linter.with?.['version-file']).toBe('../.golangci-lint-version');
    expect(linter.with).not.toHaveProperty('version');
    expect(golangciVersion).toMatch(/^v\d+\.\d+\.\d+$/);
  });

  // The released golangci-lint binaries are built with go 1.26 and refuse a
  // module that pins a newer Go, so the action builds it with that toolchain.
  it('builds the linter with the Go version the module pins', () => {
    expect(
      usesStep(lint, 'golangci/golangci-lint-action').with?.['install-mode'],
    ).toBe('goinstall');
  });

  it('points the linter at the committed configuration', () => {
    const linter = usesStep(lint, 'golangci/golangci-lint-action');
    expect(linter.with?.['working-directory']).toBe('backend');
    expect(String(linter.with?.args)).toContain('--config=../.golangci.yml');
    expect(parse(golangciConfig)).toMatchObject({ version: '2' });
  });

  it('fails on any finding', () => {
    const linter = usesStep(lint, 'golangci/golangci-lint-action');
    expect(String(linter.with?.args)).not.toContain('issues-exit-code 0');
    expect(linter.with?.['only-new-issues']).toBeUndefined();
    expect(linter['continue-on-error']).toBeUndefined();
    // An empty enable list would switch the linters off instead of on.
    expect(golangciConfig).toMatch(/^\s+default: standard$/m);
  });
});

describe('backend build job', () => {
  const build = stepsOf('backend-build');

  it('builds every package', () => {
    expect(runs(build).join('\n')).toContain('go build ./...');
  });

  it('packages the Lambda functions and uploads the zip', () => {
    expect(runs(build).join('\n')).toContain('make package-lambda');
    const upload = usesStep(build, 'actions/upload-artifact');
    expect(upload.with?.['name']).toBe('backend-lambda');
    expect(upload.with?.path).toBe('build/lambda/*.zip');
    expect(upload.with?.['if-no-files-found']).toBe('error');
  });

  it('builds for the Linux arm64 target GC-34 records', () => {
    expect(makefile).toContain('LAMBDA_GOOS ?= linux');
    expect(makefile).toContain('LAMBDA_GOARCH ?= arm64');
    // deployment.yaml records arm64 for the SSR function, and the Go
    // functions follow the same architecture.
    expect(deployment).toMatch(/Architectures:\n\s+- arm64/);
    expect(makefile).toContain('GOOS=$(LAMBDA_GOOS) GOARCH=$(LAMBDA_GOARCH)');
  });

  it('ships each function as the bootstrap binary provided.al2023 runs', () => {
    expect(makefile).toContain('CGO_ENABLED=0');
    expect(makefile).toContain('-tags lambda.norpc');
    expect(makefile).toContain('/bootstrap ./cmd/');
    expect(makefile).toContain('LAMBDA_FUNCTIONS := contactsubmit');
  });
});
