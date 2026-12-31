import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  id?: string;
  uses?: string;
  run?: string;
  if?: string;
  shell?: string;
  env?: Record<string, string>;
  with?: Record<string, unknown>;
  'continue-on-error'?: boolean;
}

interface Job {
  name?: string;
  needs?: string | string[];
  if?: string;
  steps?: Step[];
  outputs?: Record<string, string>;
  permissions?: Record<string, string>;
  'timeout-minutes'?: number;
}

interface Workflow {
  on?: Record<string, unknown>;
  jobs: Record<string, Job | undefined>;
}

interface CompositeAction {
  runs?: { steps?: Step[] };
}

const repoRoot = join(import.meta.dirname, '..', '..');
const githubDir = join(repoRoot, '.github');
const workflowDir = join(githubDir, 'workflows');
const actionsDir = join(githubDir, 'actions');

const readText = (path: string): string => readFileSync(path, 'utf8');

const documents = readdirSync(workflowDir)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({
    name,
    text: readText(join(workflowDir, name)),
    doc: parse(readText(join(workflowDir, name))) as Workflow,
  }));

// A composite action carries the same pin rule as a workflow.
const actions = readdirSync(actionsDir)
  .filter((entry) => existsSync(join(actionsDir, entry, 'action.yml')))
  .map((entry) => {
    const text = readText(join(actionsDir, entry, 'action.yml'));
    return {
      name: `.github/actions/${entry}`,
      text,
      steps: (parse(text) as CompositeAction).runs?.steps ?? [],
    };
  });

const ciText = readText(join(workflowDir, 'ci.yml'));
const ci = parse(ciText) as Workflow;
const setupFrontend = actions.find(
  (action) => action.name === '.github/actions/setup-frontend',
);
const dependabot = parse(readText(join(githubDir, 'dependabot.yml'))) as {
  version?: number;
  updates?: { 'package-ecosystem'?: string }[];
};
const trivyIgnores = readText(join(repoRoot, '.trivyignore.yaml'));
const eslintConfig = readText(join(repoRoot, 'eslint.config.js'));
const packageJson = readText(join(repoRoot, 'package.json'));

/** The named job, or a clear failure when the workflow has no such job. */
const job = (name: string, doc: Workflow = ci): Job => {
  const found = doc.jobs[name];
  if (found === undefined) {
    throw new Error(`The workflow has no ${name} job.`);
  }
  return found;
};

/** The job names a job depends on, whether it writes one or a list. */
const needs = (target: Job): string[] => {
  if (typeof target.needs === 'string') {
    return [target.needs];
  }
  return target.needs ?? [];
};

/** Every shell command a list of steps runs. */
const runs = (list: Step[]): string[] =>
  list.map((step) => step.run).filter((run): run is string => !!run);

/** The step that runs a given action, matched on its `uses` reference. */
const usesStep = (list: Step[], action: string): Step => {
  const found = list.find((step) => (step.uses ?? '').includes(action));
  if (found === undefined) {
    throw new Error(`No step uses ${action}.`);
  }
  return found;
};

const allSteps = [
  ...documents.flatMap(({ name, doc }) =>
    Object.entries(doc.jobs).flatMap(([jobName, target]) =>
      (target?.steps ?? []).map((step) => ({
        source: `${name}#${jobName}`,
        step,
      })),
    ),
  ),
  ...actions.flatMap(({ name, steps }) =>
    steps.map((step) => ({ source: name, step })),
  ),
];

const usesRefs = allSteps
  .map(({ source, step }) => ({ source, ref: step.uses }))
  .filter((entry): entry is { source: string; ref: string } => !!entry.ref)
  // A local action reference has no version to pin.
  .filter(({ ref }) => !ref.startsWith('./'));

const frontendJobs = [
  'frontend-install',
  'frontend-test',
  'frontend-lint',
  'frontend-build',
];
const checkJobs = ['frontend-test', 'frontend-lint', 'frontend-build'];
const stepsOf = (name: string): Step[] => job(name).steps ?? [];

describe('pins', () => {
  it('pins every action reference to a full commit SHA', () => {
    expect(usesRefs.length).toBeGreaterThan(0);
    const unpinned = usesRefs.filter(
      ({ ref }) => !/^[^@]+@[0-9a-f]{40}$/.test(ref),
    );
    expect(unpinned).toEqual([]);
  });

  // Comments do not survive parsing, so this one reads the raw text.
  it('names the release version in a trailing comment', () => {
    const uncommented = [...documents, ...actions].flatMap(({ name, text }) =>
      text
        .split('\n')
        .filter((line) => /^\s*(?:-\s*)?uses:/.test(line))
        .filter((line) => !line.includes('uses: ./'))
        .filter((line) => !/#\s+v\d+\.\d+\.\d+\s*$/.test(line))
        .map((line) => `${name}: ${line.trim()}`),
    );
    expect(uncommented).toEqual([]);
  });

  it('pins the semgrep scanner container by image digest', () => {
    expect(runs(stepsOf('semgrep')).join('\n')).toMatch(
      /semgrep\/semgrep@sha256:[0-9a-f]{64}/,
    );
  });
});

describe('helpers', () => {
  // The helpers above are the only reading logic left in this suite, so pin
  // their behaviour on a fixture instead of trusting them implicitly.
  const fixture = parse(
    [
      'jobs:',
      '  one:',
      '    needs: two',
      '    steps:',
      '      - uses: actions/checkout@0000000000000000000000000000000000000000',
      '      - run: echo one',
      '  two:',
      '    needs: [three, four]',
      '    steps: []',
      '  three:',
      '    steps: []',
      '  four:',
      '    steps: []',
    ].join('\n'),
  ) as Workflow;

  it('reads a single need and a need list the same way', () => {
    expect(needs(job('one', fixture))).toEqual(['two']);
    expect(needs(job('two', fixture))).toEqual(['three', 'four']);
    expect(needs(job('three', fixture))).toEqual([]);
  });

  it('collects shell commands and finds a step by its action', () => {
    expect(runs(job('one', fixture).steps ?? [])).toEqual(['echo one']);
    expect(
      usesStep(job('one', fixture).steps ?? [], 'actions/checkout').uses,
    ).toMatch(/^actions\/checkout@/);
  });

  it('fails loudly on a job or a step that does not exist', () => {
    expect(() => job('missing', fixture)).toThrow(/no missing job/);
    expect(() => usesStep(job('two', fixture).steps ?? [], 'checkout')).toThrow(
      /No step uses/,
    );
  });
});

describe('triggers and shape', () => {
  it('runs on pull requests and on pushes to main', () => {
    expect(ci.on).toHaveProperty('pull_request');
    expect(ci.on?.push).toEqual({ branches: ['main'] });
  });

  it('caps every job at a short timeout', () => {
    for (const name of Object.keys(ci.jobs)) {
      const minutes = job(name)['timeout-minutes'];
      expect(minutes, name).toBeTypeOf('number');
      expect(minutes, name).toBeLessThanOrEqual(30);
    }
  });

  it('passes no secret to any job', () => {
    for (const { name, text } of [...documents, ...actions]) {
      expect(text, name).not.toMatch(/\$\{\{\s*secrets\./);
    }
  });

  it('records that dependabot commits carry no ticket number', () => {
    expect(readText(join(githubDir, 'dependabot.yml'))).toContain(
      'exempt from the ticket rule',
    );
  });

  it('keeps dependabot on the github-actions and npm ecosystems', () => {
    expect(dependabot.version).toBe(2);
    const ecosystems = (dependabot.updates ?? []).map(
      (update) => update['package-ecosystem'],
    );
    expect(ecosystems).toEqual(
      expect.arrayContaining(['github-actions', 'npm']),
    );
  });
});

describe('security gates', () => {
  it('runs the security gates first', () => {
    for (const gate of ['semgrep', 'trivy']) {
      expect(needs(job(gate)), gate).toEqual([]);
    }
  });

  it('runs change detection only after both security gates pass', () => {
    expect(needs(job('changes')).sort()).toEqual(['semgrep', 'trivy']);
  });

  it('fails the semgrep job on any finding', () => {
    const scan = runs(stepsOf('semgrep')).join('\n');
    expect(scan).toContain('--error');
    expect(scan).toContain('--sarif');
    expect(scan).toContain('--output semgrep.sarif');
    expect(scan).toContain('--metrics off');
  });

  // The rules resolve from the registry at run time, so the test pins the set
  // of packs the gate asks for rather than their content.
  it('scans the frontend and backend with the community rule packs', () => {
    const scan = runs(stepsOf('semgrep')).join('\n');
    const packs = [...scan.matchAll(/--config (p\/\S+)/g)].map(
      (match) => match[1],
    );
    expect(packs.length).toBeGreaterThan(0);
    expect(packs).toEqual(
      expect.arrayContaining([
        'p/security-audit',
        'p/secrets',
        'p/typescript',
        'p/golang',
      ]),
    );
  });

  it('fails the trivy job on HIGH or CRITICAL findings in every scope', () => {
    const scans = runs(stepsOf('trivy')).filter((run) =>
      run.includes('trivy fs'),
    );
    expect(scans.length).toBeGreaterThan(0);
    for (const scan of scans) {
      expect(scan).toContain('--severity HIGH,CRITICAL');
      expect(scan).toContain('--exit-code 1');
    }
    const all = scans.join('\n');
    expect(all).toContain('--scanners vuln');
    expect(all).toContain('--scanners misconfig');
    expect(all).toContain('-name go.mod');
  });

  it('names each failing trivy scope in the gate step', () => {
    const trivy = stepsOf('trivy');
    const gate = trivy.find((step) => step.if?.includes('.outcome'));
    expect(gate).toBeDefined();
    const scans = trivy.filter((step) => step['continue-on-error'] === true);
    expect(scans.length).toBeGreaterThan(0);
    const env = gate?.env ?? {};
    for (const scan of scans) {
      const named = Object.values(env).some((value) =>
        value.includes(`${String(scan.id)}.outcome`),
      );
      expect(named, String(scan.id)).toBe(true);
    }
    expect(runs(gate ? [gate] : []).join('\n')).toContain('or the scan itself');
  });

  it('publishes the trivy reports to the job summary', () => {
    const trivy = stepsOf('trivy');
    const summary = trivy.find((step) =>
      (step.run ?? '').includes('GITHUB_STEP_SUMMARY'),
    );
    expect(summary).toBeDefined();
    expect(summary?.if).toBe('always()');
  });

  it('uploads both security reports whether the scan passes or fails', () => {
    for (const [name, artifact] of [
      ['semgrep', 'semgrep-sarif'],
      ['trivy', 'trivy-reports'],
    ]) {
      const upload = usesStep(stepsOf(name), 'actions/upload-artifact');
      expect(upload.if, name).toBe('always()');
      expect(upload.with?.['name'], name).toBe(artifact);
      // A missing report means the scan failed; a failing upload would hide it.
      expect(upload.with?.['if-no-files-found'], name).toBe('warn');
    }
  });

  it('reads the misconfiguration ignores from the documented file', () => {
    expect(runs(stepsOf('trivy')).join('\n')).toContain(
      '--ignorefile .trivyignore.yaml',
    );
  });

  // An empty ignore list suppresses nothing, which is the goal.
  it('gives every ignored finding an expiry date', () => {
    const entries = trivyIgnores.match(/^\s+-\s+id:/gm) ?? [];
    const expiries = trivyIgnores.match(/^\s+expiration:/gm) ?? [];
    expect(expiries).toHaveLength(entries.length);
  });
});

describe('change detection', () => {
  const filters = JSON.parse(
    readText(join(githubDir, 'path-filters.json')),
  ) as Record<string, string[]>;
  const patterns = (name: string): string[] => filters[name] ?? [];

  it('lists the frontend paths explicitly', () => {
    expect(patterns('frontend')).toEqual(
      expect.arrayContaining([
        'src/**',
        'public/**',
        'package.json',
        'pnpm-lock.yaml',
      ]),
    );
  });

  it('lists the backend paths explicitly', () => {
    expect(patterns('backend')).toEqual(
      expect.arrayContaining(['service/**', '**/go.mod', 'deployment.yaml']),
    );
    // **/ already matches a manifest at the root, so a bare entry is noise.
    expect(patterns('backend')).not.toContain('go.mod');
  });

  it('names the shared workflow, workspace and planning paths', () => {
    expect(patterns('shared')).toEqual(
      expect.arrayContaining([
        '.github/**',
        '.npmrc',
        'pnpm-workspace.yaml',
        'docs/planning/**',
        'PROJECT.md',
      ]),
    );
  });

  it('points every pattern at a path the repository can hold', () => {
    // The planning directory exists, so docs/planning/** is not a dead rule.
    expect(existsSync(join(repoRoot, 'docs', 'planning'))).toBe(true);
    expect(existsSync(join(repoRoot, '.npmrc'))).toBe(true);
    for (const [name, list] of Object.entries(filters)) {
      expect(Array.isArray(list), name).toBe(true);
      expect(list.length, name).toBeGreaterThan(0);
    }
  });

  it('keeps the frontend and backend path lists disjoint', () => {
    const backend = patterns('backend');
    const overlap = patterns('frontend').filter((pattern) =>
      backend.includes(pattern),
    );
    expect(overlap).toEqual([]);
  });

  // The filters live in one file, so the workflow cannot drift from them.
  it('keeps the pattern lists out of the workflow', () => {
    expect(ciText).not.toContain('src/**');
    expect(ciText).not.toContain('service/**');
  });

  it('diffs against the base commit and names where the base comes from', () => {
    const detection = runs(stepsOf('changes')).join('\n');
    expect(detection).toContain('git diff --name-only "$BASE" HEAD');
    // A missing base would silently clear both flags, so fall back to all paths.
    expect(detection).toContain('git ls-files');
    const base = usesStep(stepsOf('changes'), 'actions/checkout').with;
    expect(base?.['fetch-depth']).toBe(0);
    const env = stepsOf('changes').find((step) => step.id === 'flags')?.env;
    expect(env?.BASE).toBe(
      '${{ github.event.pull_request.base.sha || github.event.before }}',
    );
  });

  it('masks no commit behind a path filter action', () => {
    // dorny/paths-filter matches a commit against a SHA-1 pattern and cannot
    // resolve the base of a push in a SHA-256 repository.
    const uses = stepsOf('changes').map((step) => step.uses ?? '');
    expect(uses.some((ref) => ref.includes('paths-filter'))).toBe(false);
    expect(uses.some((ref) => ref.includes('changed-files'))).toBe(false);
  });

  it('exposes a frontend and a backend flag as job outputs', () => {
    const outputs = job('changes').outputs ?? {};
    expect(outputs.frontend).toBe('${{ steps.flags.outputs.frontend }}');
    expect(outputs.backend).toBe('${{ steps.flags.outputs.backend }}');
  });
});

describe('change flags script', () => {
  const script = join(githubDir, 'scripts', 'change-flags.mjs');

  const flagsFor = (paths: string[]): string[] =>
    execFileSync(process.execPath, [script], {
      input: paths.join('\n'),
      encoding: 'utf8',
    })
      .split('\n')
      .filter((line) => line.includes('='));

  it('sets the frontend flag for a frontend path only', () => {
    expect(flagsFor(['src/pages/index.astro'])).toEqual([
      'frontend=true',
      'backend=false',
    ]);
  });

  it('sets the backend flag for a backend path only', () => {
    expect(flagsFor(['service/contact/handler.go'])).toEqual([
      'frontend=false',
      'backend=true',
    ]);
  });

  it('matches a Go manifest at the root and under a directory', () => {
    expect(flagsFor(['go.mod'])).toEqual(['frontend=false', 'backend=true']);
    expect(flagsFor(['service/go.mod'])).toEqual([
      'frontend=false',
      'backend=true',
    ]);
  });

  it.each([
    '.github/workflows/ci.yml',
    '.npmrc',
    'pnpm-workspace.yaml',
    'docs/planning/README.md',
    'PROJECT.md',
    '.trivyignore.yaml',
  ])('sets both flags for the shared path %s', (path) => {
    expect(flagsFor([path])).toEqual(['frontend=true', 'backend=true']);
  });

  it.each(['README.md', 'docs/sample-img.jpg', 'docs/example/package.json'])(
    'clears both flags for %s',
    (path) => {
      expect(flagsFor([path])).toEqual(['frontend=false', 'backend=false']);
    },
  );

  it('clears both flags when the push changed nothing', () => {
    expect(flagsFor([])).toEqual(['frontend=false', 'backend=false']);
  });

  it('sets a flag from any path in a mixed change', () => {
    expect(flagsFor(['docs/notes.md', 'pnpm-lock.yaml', 'src/x.ts'])).toEqual([
      'frontend=true',
      'backend=false',
    ]);
  });
});

describe('frontend jobs', () => {
  it('guards every frontend job on the frontend flag', () => {
    for (const name of frontendJobs) {
      expect(job(name).if, name).toBe(
        "needs.changes.outputs.frontend == 'true'",
      );
    }
  });

  it('runs the checks only after the install job', () => {
    expect(needs(job('frontend-install'))).toEqual(['changes']);
    for (const name of checkJobs) {
      expect(needs(job(name)), name).toEqual(['changes', 'frontend-install']);
    }
  });

  // Every frontend job shares one setup path, so a pin change is one edit.
  it('sets the toolchain up through the shared composite action', () => {
    expect(setupFrontend).toBeDefined();
    for (const name of frontendJobs) {
      const uses = stepsOf(name).map((step) => step.uses ?? '');
      expect(uses, name).toContain('./.github/actions/setup-frontend');
    }
  });

  it('checks out first, then restores the pnpm store and installs frozen', () => {
    // A local action resolves from the workspace, so the job checks out first.
    for (const name of frontendJobs) {
      const order = stepsOf(name)
        .map((step) => step.uses ?? '')
        .filter(
          (uses) =>
            uses.startsWith('actions/checkout') || uses.startsWith('./'),
        );
      expect(order, name).toEqual([
        'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1',
        './.github/actions/setup-frontend',
      ]);
    }
    const steps = setupFrontend?.steps ?? [];
    expect(usesStep(steps, 'pnpm/action-setup').with?.cache).toBe(true);
    expect(runs(steps).join('\n')).toContain('pnpm install --frozen-lockfile');
  });

  it('reads the pnpm and Node versions from the repository', () => {
    const steps = setupFrontend?.steps ?? [];
    expect(
      usesStep(steps, 'actions/setup-node').with?.['node-version-file'],
    ).toBe('.nvmrc');
    expect(usesStep(steps, 'pnpm/action-setup').with).not.toHaveProperty(
      'version',
    );
    expect(readText(join(repoRoot, '.nvmrc')).trim()).toMatch(/^\d+\.\d+/);
    expect(packageJson).toContain('"packageManager": "pnpm@');
  });

  it('runs the developer test script and keeps the report', () => {
    const test = stepsOf('frontend-test');
    expect(runs(test).join('\n')).toContain(
      'pnpm test --reporter=default --reporter=json --outputFile=reports/vitest.json',
    );
    const upload = usesStep(test, 'actions/upload-artifact');
    expect(upload.if).toBe('always()');
    expect(upload.with?.['name']).toBe('vitest-report');
  });

  it('lints with the repository config and fails on a warning', () => {
    const script = /"lint":\s*"([^"]+)"/.exec(packageJson)?.[1] ?? '';
    expect(script).toContain('--max-warnings=0');
    expect(script).not.toContain('--fix');
    expect(runs(stepsOf('frontend-lint')).join('\n')).toContain('pnpm lint');
    expect(eslintConfig).toContain("from 'eslint-plugin-astro'");
    expect(eslintConfig).toContain('astro.configs');
  });

  it('builds the site and uploads the build artifact', () => {
    const build = stepsOf('frontend-build');
    expect(runs(build).join('\n')).toContain('pnpm build');
    const upload = usesStep(build, 'actions/upload-artifact');
    expect(upload.with?.['name']).toBe('frontend-build');
    expect(upload.with?.path).toBe('dist/');
  });
});
