import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const githubDir = join(import.meta.dirname, '..', '..', '.github');
const workflowDir = join(githubDir, 'workflows');
const repoRoot = join(githubDir, '..');

const readText = (path: string): string => readFileSync(path, 'utf8');

const workflows = readdirSync(workflowDir)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({ name, yaml: readText(join(workflowDir, name)) }));

const ci = readText(join(workflowDir, 'ci.yml'));
const dependabot = readText(join(githubDir, 'dependabot.yml'));
const trivyIgnores = readText(join(githubDir, '..', '.trivyignore.yaml'));
const eslintConfig = readText(join(repoRoot, 'eslint.config.js'));
const lintScript =
  /"lint":\s*"([^"]+)"/.exec(readText(join(repoRoot, 'package.json')))?.[1] ??
  '';

/** The lines of one job, from its key to the next job key. */
const jobBlock = (yaml: string, job: string): string => {
  const lines = yaml.split('\n');
  const start = lines.findIndex((line) => line === `  ${job}:`);
  if (start === -1) {
    throw new Error(`The workflow has no ${job} job.`);
  }
  const block: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^ {2}\S/.test(line)) {
      break;
    }
    block.push(line);
  }
  return block.join('\n');
};

/** The path filters inside the paths-filter step, keyed by filter name. */
const pathFilters = (yaml: string): Map<string, string[]> => {
  const lines = yaml.split('\n');
  const start = lines.findIndex((line) => line.trim() === 'filters: |');
  if (start === -1) {
    throw new Error('The workflow has no path filters.');
  }
  const filters = new Map<string, string[]>();
  let current: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const pattern = /^\s+-\s+'([^']+)'$/.exec(line);
    if (pattern?.[1]) {
      current.push(pattern[1]);
      continue;
    }
    const name = /^\s{2,}([a-z][a-z-]*):$/.exec(line);
    if (!name?.[1]) {
      break;
    }
    current = [];
    filters.set(name[1], current);
  }
  return filters;
};

const patterns = (filters: Map<string, string[]>, name: string): string[] =>
  filters.get(name) ?? [];

// The composite actions carry the same pin rule as the workflows.
const actionFiles = readdirSync(join(githubDir, 'actions'), {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => ({
    name: `.github/actions/${entry.name}/action.yml`,
    yaml: readText(join(githubDir, 'actions', entry.name, 'action.yml')),
  }));

const pinTargets = [...workflows, ...actionFiles];

// A local action reference has no version to pin.
const usesRefs = pinTargets.flatMap(({ name, yaml }) =>
  yaml
    .split('\n')
    .map((line) => /^\s*(?:-\s*)?uses:\s*(\S+)/.exec(line)?.[1])
    .filter((ref): ref is string => ref !== undefined && !ref.startsWith('./'))
    .map((ref) => ({ workflow: name, ref })),
);

describe('workflow action pins', () => {
  it('pins every action to a full commit SHA', () => {
    expect(usesRefs.length).toBeGreaterThan(0);
    const unpinned = usesRefs.filter(
      ({ ref }) => !/^[^@]+@[0-9a-f]{40}$/.test(ref),
    );
    expect(unpinned).toEqual([]);
  });

  it('names the release version in a trailing comment', () => {
    const uncommented = pinTargets.flatMap(({ name, yaml }) =>
      yaml
        .split('\n')
        .filter((line) => /^\s*(?:-\s*)?uses:/.test(line))
        .filter((line) => !line.includes('uses: ./'))
        .filter((line) => !/#\s+v\d+\.\d+\.\d+\s*$/.test(line))
        .map((line) => `${name}: ${line.trim()}`),
    );
    expect(uncommented).toEqual([]);
  });

  it('keeps Dependabot on the github-actions ecosystem', () => {
    expect(dependabot).toMatch(/^version: 2$/m);
    expect(dependabot).toMatch(/package-ecosystem: github-actions/);
  });
});

describe('ci workflow order', () => {
  // Only the jobs section: the trigger block also holds keys at this indent.
  const jobsText = ci.slice(ci.indexOf('\njobs:'));
  const jobNames = [...jobsText.matchAll(/^ {2}([a-z][a-z-]+):$/gm)].map(
    (match) => match[1],
  );

  it('caps every job with a timeout', () => {
    expect(jobNames.length).toBeGreaterThan(0);
    for (const name of jobNames) {
      const minutes = /timeout-minutes: (\d+)/.exec(jobBlock(ci, name))?.[1];
      expect(minutes, name).toBeDefined();
      expect(Number(minutes), name).toBeLessThanOrEqual(30);
    }
  });

  it('runs on pull requests and on pushes to main', () => {
    const triggers = ci.slice(ci.indexOf('\non:'), ci.indexOf('\njobs:'));
    expect(triggers).toContain('pull_request:');
    expect(triggers).toMatch(/push:\s*\n\s+branches: \[main\]/);
  });

  it('runs the security gates first', () => {
    for (const gate of ['semgrep', 'trivy']) {
      expect(jobBlock(ci, gate)).not.toMatch(/^\s+needs:/m);
    }
  });

  it('runs change detection only after both security gates pass', () => {
    expect(jobBlock(ci, 'changes')).toMatch(/needs: \[semgrep, trivy\]/);
  });

  it('fails the Semgrep job on any finding', () => {
    const semgrep = jobBlock(ci, 'semgrep');
    expect(semgrep).toContain('--error');
    expect(semgrep).toContain('--sarif');
    expect(semgrep).toContain('--output semgrep.sarif');
    expect(semgrep).toContain('--config p/typescript');
    expect(semgrep).toContain('--config p/golang');
  });

  it('pins the semgrep scanner by image digest', () => {
    expect(jobBlock(ci, 'semgrep')).toMatch(
      /semgrep\/semgrep@sha256:[0-9a-f]{64}/,
    );
  });

  it('fails the Trivy job on HIGH or CRITICAL findings in every scope', () => {
    const trivy = jobBlock(ci, 'trivy');
    expect(trivy.match(/--scanners vuln/g)).toHaveLength(2);
    expect(trivy).toContain('--scanners misconfig');
    expect(trivy.match(/--severity HIGH,CRITICAL/g)).toHaveLength(3);
    expect(trivy.match(/--exit-code 1/g)).toHaveLength(3);
    expect(trivy).toMatch(/find \. -name go\.mod/);
    expect(trivy).toMatch(
      /steps\.frontend\.outcome == 'failure' \|\| steps\.backend\.outcome == 'failure' \|\| steps\.misconfig\.outcome == 'failure'/,
    );
  });

  it('names the failing Trivy scope in the gate step', () => {
    const trivy = jobBlock(ci, 'trivy');
    expect(trivy).toContain('FRONTEND: ${{ steps.frontend.outcome }}');
    expect(trivy).toContain('BACKEND: ${{ steps.backend.outcome }}');
    expect(trivy).toContain('MISCONFIG: ${{ steps.misconfig.outcome }}');
    expect(trivy).toContain('or the scan itself errored');
  });

  it('publishes the trivy reports to the job summary', () => {
    expect(jobBlock(ci, 'trivy')).toContain('GITHUB_STEP_SUMMARY');
  });

  it('reads the misconfiguration ignores from the documented file', () => {
    expect(jobBlock(ci, 'trivy')).toContain('--ignorefile .trivyignore.yaml');
  });

  // An empty ignore file lists no findings, which is the goal.
  it('gives every ignored finding an expiry date', () => {
    const entries = trivyIgnores.match(/^\s+-\s+id:/gm) ?? [];
    const expiries = trivyIgnores.match(/^\s+expiration:/gm) ?? [];
    expect(expiries).toHaveLength(entries.length);
  });

  it('uploads both security reports on a pass and on a fail', () => {
    const semgrep = jobBlock(ci, 'semgrep');
    expect(semgrep).toMatch(
      /if: always\(\)\n\s+uses: actions\/upload-artifact@/,
    );
    expect(semgrep).toContain('name: semgrep-sarif');

    const trivy = jobBlock(ci, 'trivy');
    expect(trivy).toMatch(/if: always\(\)\n\s+uses: actions\/upload-artifact@/);
    expect(trivy).toContain('name: trivy-reports');
  });
});

describe('ci change detection', () => {
  const filters = pathFilters(ci);

  it('lists the frontend paths explicitly', () => {
    expect(patterns(filters, 'frontend')).toEqual(
      expect.arrayContaining([
        'src/**',
        'public/**',
        'package.json',
        'pnpm-lock.yaml',
      ]),
    );
  });

  it('lists the backend paths explicitly', () => {
    expect(patterns(filters, 'backend')).toEqual(
      expect.arrayContaining([
        'service/**',
        '**/go.mod',
        '**/go.sum',
        'deployment.yaml',
      ]),
    );
  });

  it('names the shared workflow, workspace and planning paths', () => {
    expect(patterns(filters, 'shared')).toEqual(
      expect.arrayContaining([
        '.github/**',
        '.npmrc',
        'pnpm-workspace.yaml',
        'docs/planning/**',
      ]),
    );
  });

  it('keeps the frontend and backend path lists disjoint', () => {
    const backend = patterns(filters, 'backend');
    const overlap = patterns(filters, 'frontend').filter((pattern) =>
      backend.includes(pattern),
    );
    expect(overlap).toEqual([]);
  });

  it('exposes a frontend and a backend flag as job outputs', () => {
    const changes = jobBlock(ci, 'changes');
    expect(changes).toMatch(
      /frontend: \$\{\{ steps\.flags\.outputs\.frontend \}\}/,
    );
    expect(changes).toMatch(
      /backend: \$\{\{ steps\.flags\.outputs\.backend \}\}/,
    );
  });

  it('sets a flag when its own filter or the shared filter matches', () => {
    const changes = jobBlock(ci, 'changes');
    expect(changes).toContain(
      '$CHANGED_FRONTEND == true || $CHANGED_SHARED == true',
    );
    expect(changes).toContain(
      '$CHANGED_BACKEND == true || $CHANGED_SHARED == true',
    );
  });
});

describe('ci frontend jobs', () => {
  const frontendJobs = [
    'frontend-install',
    'frontend-test',
    'frontend-lint',
    'frontend-build',
  ];
  const checkJobs = ['frontend-test', 'frontend-lint', 'frontend-build'];

  it('guards every frontend job on the frontend flag', () => {
    for (const job of frontendJobs) {
      expect(jobBlock(ci, job), job).toContain(
        "if: needs.changes.outputs.frontend == 'true'",
      );
    }
  });

  it('runs the checks only after the install job', () => {
    expect(jobBlock(ci, 'frontend-install')).toMatch(/needs: changes/);
    for (const job of checkJobs) {
      expect(jobBlock(ci, job), job).toContain(
        'needs: [changes, frontend-install]',
      );
    }
  });

  const setupFrontend = readText(
    join(githubDir, 'actions', 'setup-frontend', 'action.yml'),
  );

  it('sets the toolchain up through the shared composite action', () => {
    for (const job of frontendJobs) {
      expect(jobBlock(ci, job), job).toContain(
        'uses: ./.github/actions/setup-frontend',
      );
    }
  });

  it('restores the pnpm store keyed on the lockfile and installs frozen', () => {
    expect(setupFrontend).toMatch(/uses: pnpm\/action-setup@[0-9a-f]{40}/);
    expect(setupFrontend).toContain('cache: true');
    expect(setupFrontend).toContain('pnpm install --frozen-lockfile');
  });

  it('reads the pnpm and Node versions from the repository', () => {
    expect(setupFrontend).toContain('node-version-file: .nvmrc');
    expect(setupFrontend).not.toMatch(/^\s+version:/m);
  });

  it('runs the developer test script and keeps the report', () => {
    const test = jobBlock(ci, 'frontend-test');
    expect(test).toContain(
      'pnpm test --reporter=default --reporter=json --outputFile=reports/vitest.json',
    );
    expect(test).toMatch(/if: always\(\)\n\s+uses: actions\/upload-artifact@/);
    expect(test).toContain('name: vitest-report');
  });

  it('lints with the repository config and fails on a warning', () => {
    expect(jobBlock(ci, 'frontend-lint')).toContain('run: pnpm lint');
    expect(lintScript).toBe('eslint . --max-warnings=0');
    expect(eslintConfig).toContain("from 'eslint-plugin-astro'");
    expect(eslintConfig).toContain('astro.configs');
  });

  it('builds the site and uploads the build artifact', () => {
    const build = jobBlock(ci, 'frontend-build');
    expect(build).toContain('run: pnpm build');
    expect(build).toContain('name: frontend-build');
    expect(build).toContain('path: dist/');
  });

  it('passes no secret to any job', () => {
    for (const { name, yaml } of workflows) {
      expect(yaml, name).not.toMatch(/\$\{\{\s*secrets\./);
    }
  });
});
