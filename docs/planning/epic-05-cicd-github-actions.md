# Epic 5: CI/CD Pipeline with GitHub Actions

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
- **Ticket:** GC-5
- **Summary:** CI/CD pipeline with GitHub Actions
- **Team:** Dev
- **Assignee:** Unassigned
- **Priority:** High
- **Labels:** `devops`, `github-actions`, `security`

## Goal

Build the GitHub Actions pipeline that `PROJECT.md` specifies. The pipeline gates every pull request and every merge to main with security scanning, then runs the frontend and backend checks for the code that changed. Deployments stay manual through the AWS CLI, so no workflow deploys.

## Scope

### In scope

- **Security gates:** the Semgrep scan job and the Trivy scan job, each covering frontend and backend.
- **Change detection:** a job that emits frontend and backend change flags from path filters.
- **Frontend jobs:** dependency install with cache, unit tests, lint, and build.
- **Backend jobs:** Go module install with cache, unit tests, lint, and build.
- **Action pinning:** every `uses:` reference pinned to a full commit SHA, with Dependabot enabled.
- **Triggers:** pull requests and pushes to main.

### Out of scope

- **Deployment automation:** `PROJECT.md` states deployments run manually through the CLI.
- **Application code:** the frontend belongs to Epic 1 and Epic 2, and the backend to Epic 3.
- **AWS stack:** the SAM template belongs to Epic 4.
- **Lighthouse assertions:** Epic 6 owns the Lighthouse target. This Epic owns the workflow mechanics that run it.

## Dependencies

- **Blockers:** GC-1 supplies the frontend toolchain, and GC-3 supplies the Go module.
- **Blocks:** none. GC-53 adds the Lighthouse step after this Epic lands.

## Required Job Graph

1. **Security gates run first:** the Semgrep job and the Trivy job run on the unmodified pull request, before any install job.
2. **A failed security gate stops everything:** a failure in Semgrep or Trivy blocks every later job in the workflow.
3. **Change detection follows the gates:** the change detection job emits the frontend and backend flags.
4. **Install and cache follow change detection:** each side installs and caches its dependencies once.
5. **Checks follow install, per side:** tests, lint, and build run per side and only when that side changed.

## Epic Acceptance Criteria

- **Gate order:** the Semgrep and Trivy jobs run before the install jobs, and a failure in either blocks all later jobs.
- **SHA pinning:** every `uses:` reference pins a full length commit SHA from the latest stable release.
- **Dual triggers:** every job runs on pull requests and on pushes to main.
- **Change scoping:** a frontend only change skips the backend jobs and a backend only change skips the frontend jobs.
- **Cache effectiveness:** a warm cache run completes faster than a cold cache run.
- **No deployment step:** no workflow deploys the site or writes to AWS.
- **Green baseline:** the pipeline passes on a clean pull request and on main.
- **Written record:** the pull request run and the main run are recorded under `docs/`.

## Work Items

### Task: Security scans and change detection

- **Ticket:** GC-43

**Description**

Build the three jobs that gate every workflow run: the Semgrep scan, the Trivy scan, and the change detection job. These jobs run first and control whether any later job runs. This task also owns the action pinning that applies to every job in the workflow.

**Requirements**

- **Semgrep gate:** scan the frontend and backend source on every pull request and every push to main.
- **Semgrep failure behaviour:** a non-zero Semgrep exit fails the workflow and blocks every later job.
- **Semgrep report output:** upload the findings as a SARIF artifact on both a pass and a fail.
- **Trivy scope:** scan the frontend dependency tree, the backend Go modules, and the repository filesystem for misconfiguration.
- **Trivy severity gate:** fail on high and critical findings, and block every later job like Semgrep.
- **Trivy report output:** upload the results as an artifact on both a pass and a fail.
- **Change detection inputs:** define the frontend paths and the backend paths explicitly in the workflow filter configuration.
- **Shared file trigger:** a change to a shared workflow file, the workspace file, or the planning documentation sets both flags.
- **Change detection outputs:** expose a frontend flag and a backend flag as job outputs for every later job to read.
- **Action pinning:** pin every `uses:` reference in every workflow file to a full length commit SHA from the latest stable release, with a trailing comment naming the release version.
- **Update automation:** enable Dependabot for the `github-actions` ecosystem so the pins stay current.
- **Ordering:** the security jobs run before the change detection job, and the change detection job runs before any install job.

**Acceptance Criteria**

- [ ] A deliberate Semgrep finding fails the workflow and skips every later job.
- [ ] A deliberate high severity Trivy finding fails the workflow and skips every later job.
- [ ] The SARIF artifact and the Trivy report artifact both upload on a pass and on a fail.
- [ ] A frontend only commit sets the frontend flag and clears the backend flag.
- [ ] A backend only commit sets the backend flag and clears the frontend flag.
- [ ] A shared file change sets both flags.
- [ ] No tag reference remains in any workflow file, and each SHA carries a version comment.
- [ ] The Dependabot configuration covers `github-actions`, and a Dependabot pull request passes the full pipeline.
- [ ] The Semgrep and Trivy jobs run before every install job on both pull requests and pushes to main.

### Task: Frontend CI jobs

- **Ticket:** GC-44

**Description**

Build the four frontend jobs: install with cache, unit tests, lint, and build. Each job runs only when the frontend flag from the change detection job is set, and each job restores the cached dependency store produced by the install job.

**Requirements**

- **Install command:** use `pnpm install --frozen-lockfile`.
- **Install cache:** key the pnpm store cache on the lockfile, and restore the cache before the install step.
- **Package manager version:** read the pnpm version from the repository configuration rather than a hardcoded value.
- **Unit tests:** use the same test script developers run locally, and fail the workflow on any failing test.
- **Test report output:** upload the test report as an artifact.
- **Lint scope:** run ESLint with `eslint-plugin-astro` over `.astro`, `.ts`, and `.tsx` files, using the repository configuration from Epic 1.
- **Lint strictness:** fail the workflow on any lint error, and do not let warnings pass silently.
- **Build command:** run the frontend build with the Astro adapter configured in Epic 1.
- **Build report output:** upload the build artifact for inspection.
- **Build environment:** supply non-secret build configuration only.
- **Run condition:** guard every one of the four frontend jobs on the frontend flag from the change detection job.
- **Action pinning:** pin every `uses:` reference to a full commit SHA, per the pinning rule in the security task.

**Acceptance Criteria**

- [ ] A warm cache run completes faster than a cold cache run.
- [ ] A lockfile drift fails the install step.
- [ ] A failing frontend test fails the workflow, and the test report artifact uploads.
- [ ] A deliberate lint violation fails the workflow.
- [ ] A clean runner builds the site successfully, and the build artifact uploads.
- [ ] A deliberate build error fails the workflow.
- [ ] All four frontend jobs are skipped when the frontend flag is clear.
- [ ] No secret appears in the workflow environment.
- [ ] Every `uses:` reference in the frontend jobs is a full commit SHA.

### Task: Backend CI jobs

- **Ticket:** GC-45

**Description**

Build the four backend jobs: Go module install with cache, unit tests, lint, and build. Each job runs only when the backend flag from the change detection job is set, and the build job produces the Lambda zip artifact that Epic 4 packages.

**Requirements**

- **Go version:** pin the Go version to match the `go.mod` file created in Epic 3.
- **Install cache:** key the module and build caches on the module files, and restore the cache before the module download.
- **Unit test command:** run `go test ./...` with race detection and a coverage profile.
- **Test failure behaviour:** fail the workflow on any failing test.
- **Coverage output:** upload the coverage profile as an artifact and write the coverage percentage to the job summary.
- **Lint commands:** run the Go linter and `go vet ./...`.
- **Lint configuration:** commit the linter configuration with the repository, and fail the workflow on any finding.
- **Build commands:** run `go build ./...` and the Lambda zip build step.
- **Build target:** build for the Lambda runtime and architecture recorded in Epic 4.
- **Build report output:** upload the Lambda zip artifact.
- **Run condition:** guard every one of the four backend jobs on the backend flag from the change detection job.
- **Action pinning:** pin every `uses:` reference to a full commit SHA, per the pinning rule in the security task.

**Acceptance Criteria**

- [ ] A warm cache run completes faster than a cold cache run.
- [ ] The Go version matches the `go.mod` file, and a module file change invalidates the cache.
- [ ] A failing backend test fails the workflow, the race detector runs, and the coverage artifact uploads.
- [ ] The coverage percentage appears in the job summary.
- [ ] A deliberate lint violation fails the workflow, and the linter configuration is committed.
- [ ] A clean runner builds every package, and the Lambda zip artifact uploads.
- [ ] The runtime target matches Epic 4.
- [ ] All four backend jobs are skipped when the backend flag is clear.
- [ ] Every `uses:` reference in the backend jobs is a full commit SHA.
