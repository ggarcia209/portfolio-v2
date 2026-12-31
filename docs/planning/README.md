# Planning Documentation

Planning records for the portfolio v2 project. Requirements trace to
[`../../PROJECT.md`](../../PROJECT.md), which stays the source of truth.

## What lives here

- **Epic definitions.** One file per JIRA Epic in project `GC`
  (portfolio-refactor), named `epic-nn-<slug>.md`, with the goal, scope,
  dependencies, acceptance criteria and work items.
- **Pipeline run records.** The Epic 5 CI/CD acceptance criteria ask for a
  record of the pull request run and the `main` run for the pipeline. Those
  records live beside the epic definitions, added by GC-45 once the frontend
  and backend jobs complete the job graph.

## Why the CI change detection watches this directory

The `shared` path filter in
[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) lists
`docs/planning/**`, so a change here sets both the frontend and the backend
flag. Planning affects both sides of the pipeline, and this directory is the
place where those changes land.
