import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// Change detection diffs with git and matches the paths in this script, because
// dorny/paths-filter matches a commit against a SHA-1 pattern and this
// repository uses the SHA-256 object format. The tests run the script the way
// the workflow does: a changed path list on stdin, the flags on stdout.

const script = join(
  import.meta.dirname,
  '..',
  '..',
  '.github',
  'scripts',
  'change-flags.mjs',
);

const flagsFor = (paths: string[]): string[] =>
  execFileSync(process.execPath, [script], {
    input: paths.join('\n'),
    encoding: 'utf8',
  })
    .split('\n')
    .filter((line) => line.includes('='));

describe('change flags script', () => {
  it('sets the frontend flag for a frontend path only', () => {
    expect(flagsFor(['src/pages/index.astro'])).toEqual([
      'frontend=true',
      'backend=false',
    ]);
    expect(flagsFor(['scripts/package-ssr.mjs'])).toEqual([
      'frontend=true',
      'backend=false',
    ]);
  });

  it('sets the backend flag for a backend path only', () => {
    expect(flagsFor(['service/contact/handler.go'])).toEqual([
      'frontend=false',
      'backend=true',
    ]);
    expect(flagsFor(['backend/internal/contact/handler.go'])).toEqual([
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

  it('sets the backend flag for the Go linter configuration', () => {
    expect(flagsFor(['.golangci.yml'])).toEqual([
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
