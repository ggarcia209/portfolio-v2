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
const packageContact = readText(
  join(repoRoot, 'scripts', 'package-contact.mjs'),
);
const workflowText = readText(join(repoRoot, '.github', 'workflows', 'ci.yml'));

/** The recipe lines of a make target, so a test can read its commands. */
const recipe = (target: string): string => {
  const lines = makefile.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`${target}:`));
  if (start === -1) {
    throw new Error(`The Makefile has no ${target} target.`);
  }
  const body: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.startsWith('\t')) {
      break;
    }
    body.push(line);
  }
  return body.join('\n');
};

/** The CodeUri a function declares in deployment.yaml. */
const codeUri = (resource: string): string => {
  const block =
    new RegExp(`\\n  ${resource}:\\n([\\s\\S]*?)(?=\\n  [A-Za-z]|$)`).exec(
      deployment,
    )?.[1] ?? '';
  const found = /CodeUri:\s*(\S+)/.exec(block)?.[1];
  if (found === undefined) {
    throw new Error(`deployment.yaml has no CodeUri for ${resource}.`);
  }
  return found;
};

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
  it('warms the caches through the targets the check jobs call', () => {
    const warm = runs(stepsOf('backend-install')).flatMap((run) =>
      run.trim().split('\n'),
    );
    expect(warm).toEqual([
      'make go-build',
      'make go-test-compile',
      'make package-contact',
      'make go-install-lint',
    ]);
    // A warm cache pays only for a package compiled with the same flags, so
    // the two targets the build job runs are the same targets warmed here.
    const build = runs(stepsOf('backend-build')).join('\n');
    expect(build).toContain('make go-build');
    expect(build).toContain('make package-contact');
    for (const line of warm) {
      const target = line.replace('make ', '');
      expect(recipe(target), target).not.toBe('');
    }
  });

  // go install and go test read the flags of the target they run, so the race
  // detector flags live once and the warm step cannot drift from the check.
  it('keeps the race detector flags in one place', () => {
    expect(makefile).toMatch(/^GO_TEST_RACE := -race$/m);
    expect(recipe('go-test-race')).toContain('$(GO_TEST_RACE)');
    expect(recipe('go-test-compile')).toContain('$(GO_TEST_RACE)');
    expect(recipe('go-test-compile')).toContain("-run='^$$'");
  });
});

describe('backend unit test job', () => {
  const test = stepsOf('backend-test');

  it('runs the tests with race detection and a coverage profile', () => {
    expect(runs(test).join('\n')).toContain('make go-test-race');
    const target = recipe('go-test-race');
    expect(target).toContain('$(GO) test');
    expect(target).toContain('-covermode=atomic');
    expect(target).toContain('-coverprofile=coverage.out');
    expect(target).toContain('./...');
    expect(target).toContain('cd $(BACKEND_DIR)');
  });

  it('fails on a failing test', () => {
    const runner = test.find((step) =>
      (step.run ?? '').includes('make go-test-race'),
    );
    expect(runner).toBeDefined();
    expect(runner?.['continue-on-error']).toBeUndefined();
    expect(runner?.if).toBeUndefined();
    expect(runner?.run ?? '').not.toContain('|| true');
    // The target returns the go test exit status, so a failing test fails the
    // step.
    expect(recipe('go-test-race')).not.toContain('|| true');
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

  // A profile go tool cover cannot read prints to stderr and nothing to stdout,
  // so the table names the gap instead of rendering an empty cell.
  it('names a coverage total it could not read', () => {
    const summary = test.find((step) =>
      (step.run ?? '').includes('GITHUB_STEP_SUMMARY'),
    );
    expect(summary?.run).toContain(
      'go tool cover -func=coverage.out 2>/dev/null',
    );
    expect(summary?.run).toContain('${total:-not reported}');
  });

  it('uploads the coverage profile', () => {
    const upload = usesStep(test, 'actions/upload-artifact');
    expect(upload.if).toBe('always()');
    expect(upload.with?.['name']).toBe('backend-coverage');
    expect(upload.with?.path).toBe('backend/coverage.out');
    // A run that failed to compile writes no profile, and a second failure
    // here would bury the real one.
    expect(upload.with?.['if-no-files-found']).toBe('warn');
  });
});

describe('backend lint job', () => {
  const lint = stepsOf('backend-lint');

  it('runs the linter and go vet', () => {
    expect(runs(lint).join('\n')).toContain('make go-vet');
    expect(recipe('go-vet')).toContain('$(GO) vet ./...');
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
  // GC-67 carries the change back to the released binary.
  it('builds the linter from source until a Go 1.27 release exists', () => {
    const linter = usesStep(lint, 'golangci/golangci-lint-action');
    expect(linter.with?.['install-mode']).toBe('goinstall');
    // The workaround has a written expiry, in the record and in the config.
    expect(workflowText).toContain('GC-67');
    expect(golangciConfig).toContain('GC-67');
    expect(recipe('go-install-lint')).toContain('$(GOLANGCI_LINT_VERSION)');
    expect(makefile).toContain('cat .golangci-lint-version');
    expect(goMod).toMatch(/^go 1\.27/m);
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
    expect(runs(build).join('\n')).toContain('make go-build');
    expect(recipe('go-build')).toContain('$(GO) build ./...');
  });

  // The job uploads the zip deployment.yaml packages, so the pipeline builds
  // the artifact the stack deploys instead of a path nothing reads.
  it('uploads the zip deployment.yaml names as the contact CodeUri', () => {
    expect(runs(build).join('\n')).toContain('make package-contact');
    expect(recipe('package-contact')).toContain(
      'node scripts/package-contact.mjs',
    );
    const upload = usesStep(build, 'actions/upload-artifact');
    expect(upload.with?.['name']).toBe('backend-lambda');
    expect(upload.with?.path).toBe(codeUri('contactSubmit'));
    expect(upload.with?.path).toBe('build/contact/contact.zip');
    expect(upload.with?.['if-no-files-found']).toBe('error');
  });

  it('packages for the Linux arm64 Lambda target GC-34 records', () => {
    // The script holds the platform, and the SSR function GC-34 wrote records
    // the same architecture.
    expect(packageContact).toContain("goos: 'linux'");
    expect(packageContact).toContain("goarch: 'arm64'");
    expect(packageContact).toContain("output: 'build/contact/contact.zip'");
    expect(deployment).toMatch(/Architectures:\n\s+- arm64/);
  });

  it('ships the bootstrap binary provided.al2023 runs', () => {
    expect(packageContact).toContain("CGO_ENABLED: '0'");
    expect(packageContact).toContain("const BOOTSTRAP = 'bootstrap'");
    expect(packageContact).toContain("'-trimpath'");
  });
});
