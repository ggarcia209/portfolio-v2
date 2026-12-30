# Epic 5: CI/CD Pipeline with GitHub Actions

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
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
- **Dependency install:** the frontend pnpm install with cache and the backend Go module install with cache.
- **Test jobs:** frontend unit tests and backend Go unit tests.
- **Lint jobs:** frontend ESLint with `eslint-plugin-astro` and backend Go lint.
- **Build jobs:** the frontend build and the backend build.
- **Action pinning:** every `uses:` reference pinned to a full commit SHA, with Dependabot enabled.
- **Triggers:** pull requests and pushes to main.

### Out of scope

- **Deployment automation:** `PROJECT.md` states deployments run manually through the CLI.
- **Application code:** the frontend belongs to Epic 1 and Epic 2, and the backend to Epic 3.
- **AWS stack:** the SAM template belongs to Epic 4.
- **Lighthouse assertions:** Epic 6 owns the Lighthouse target. This Epic owns the workflow mechanics that run it.

## Dependencies

- **Blockers:** Epic 1 supplies the frontend toolchain, and Epic 3 supplies the Go module.
- **Blocks:** none. Epic 6 adds one step after this Epic lands.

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

## Work Items

### Task: Add the Semgrep security scan job

**Description**

Scan the frontend and backend source on every pull request and every push to main. Semgrep is the first gate, so it runs before any install job.

**Requirements**

- **Gate position:** the job runs before the change detection and install jobs.
- **Failure behaviour:** a non-zero Semgrep exit fails the workflow and blocks every later job.
- **Coverage:** scan the frontend and the backend source.
- **Report output:** upload the findings as a SARIF artifact.
- **Action pin:** pin the Semgrep action to a full commit SHA from the latest stable release.

**Acceptance Criteria**

- [ ] A deliberate finding fails the workflow.
- [ ] Every later job is skipped when the Semgrep job fails.
- [ ] The SARIF artifact uploads on both a pass and a fail.
- [ ] The job runs on pull requests and on pushes to main.
- [ ] The `uses:` reference is a full commit SHA with no tag.

### Task: Add the Trivy security scan job

**Description**

Scan the frontend dependencies and the backend Go modules for known vulnerabilities, and scan the repository filesystem for configuration issues. Trivy is the second gate, alongside Semgrep.

**Requirements**

- **Scope:** the frontend dependency tree, the backend Go modules, and the filesystem for misconfiguration.
- **Severity gate:** fail on high and critical findings.
- **Report output:** upload the results as an artifact.
- **Action pin:** pin the Trivy action to a full commit SHA from the latest stable release.
- **Gate position:** the job blocks every later job on failure, like Semgrep.

**Acceptance Criteria**

- [ ] A deliberate high severity finding fails the workflow.
- [ ] Every later job is skipped when the Trivy job fails.
- [ ] The report artifact uploads on both a pass and a fail.
- [ ] The job runs on pull requests and on pushes to main.
- [ ] The `uses:` reference is a full commit SHA with no tag.

### Task: Add the change detection job

**Description**

Emit boolean outputs for frontend changes and backend changes from path filters. Every later install and check job reads these outputs.

**Requirements**

- **Path patterns:** define the frontend paths and the backend paths explicitly in the workflow filter configuration.
- **Shared files:** a change to a shared workflow file, the workspace file, or the planning documentation triggers both sides.
- **Ordering:** the job runs after the security gates and before any install job.
- **Outputs:** expose a frontend flag and a backend flag as job outputs.

**Acceptance Criteria**

- [ ] The path patterns are documented in the workflow file.
- [ ] A frontend only commit sets the frontend flag and clears the backend flag.
- [ ] A backend only commit sets the backend flag and clears the frontend flag.
- [ ] A shared file change sets both flags.
- [ ] The two test commits are recorded in the verification record.

### Task: Add the frontend install and cache job

**Description**

Install frontend dependencies with pnpm and cache the pnpm store from the lockfile. Later frontend jobs restore the cached store instead of downloading again.

**Requirements**

- **Install command:** use `pnpm install --frozen-lockfile`.
- **Cache key:** key the cache on the lockfile so a lockfile change invalidates it.
- **Cache timing:** restore the cache before the install step.
- **Package manager version:** read the pnpm version from the repository configuration rather than a hardcoded value.
- **Run condition:** run only when the frontend flag is set.

**Acceptance Criteria**

- [ ] A warm cache run completes faster than a cold cache run.
- [ ] A lockfile drift fails the install step.
- [ ] The cache restores before the install step.
- [ ] The job is skipped when the frontend flag is clear.
- [ ] The pnpm version comes from the repository configuration.

### Task: Add the backend install and cache job

**Description**

Install the Go modules and cache the module download and build caches. Later backend jobs restore those caches.

**Requirements**

- **Go version:** pin the Go version to match the `go.mod` file created in Epic 3.
- **Cache key:** key the cache on the module files.
- **Cache timing:** restore the cache before the module download.
- **Run condition:** run only when the backend flag is set.

**Acceptance Criteria**

- [ ] A warm cache run completes faster than a cold cache run.
- [ ] The Go version matches the `go.mod` file.
- [ ] A module file change invalidates the cache.
- [ ] The job is skipped when the backend flag is clear.

### Task: Add the frontend unit test job

**Description**

Run the frontend Vitest suite. The job fails the workflow when any test fails.

**Requirements**

- **Run condition:** run only when the frontend flag is set.
- **Failure behaviour:** a failing test fails the workflow.
- **Report output:** upload the test report as an artifact.
- **Command:** use the same test script that developers run locally.

**Acceptance Criteria**

- [ ] A failing test fails the workflow.
- [ ] The test report artifact uploads.
- [ ] The job is skipped when the frontend flag is clear.
- [ ] The command matches the local `pnpm test` script.

### Task: Add the backend unit test job

**Description**

Run the Go test suite with race detection and coverage. Print the coverage percentage in the job summary.

**Requirements**

- **Command:** run `go test ./...` with race detection and a coverage profile.
- **Failure behaviour:** a failing test fails the workflow.
- **Report output:** upload the coverage profile as an artifact.
- **Summary:** write the coverage percentage to the job summary.
- **Run condition:** run only when the backend flag is set.

**Acceptance Criteria**

- [ ] A failing test fails the workflow.
- [ ] The race detector runs.
- [ ] The coverage artifact uploads and the percentage appears in the job summary.
- [ ] The job is skipped when the backend flag is clear.

### Task: Add the frontend lint job

**Description**

Run ESLint with `eslint-plugin-astro` over the frontend source. The job covers `.astro`, `.ts`, and `.tsx` files.

**Requirements**

- **Run condition:** run only when the frontend flag is set.
- **Failure behaviour:** any lint error fails the workflow, and warnings do not pass silently.
- **Configuration:** use the repository ESLint configuration from Epic 1.

**Acceptance Criteria**

- [ ] A deliberate violation fails the workflow.
- [ ] A warning fails the workflow or appears as an annotated failure.
- [ ] The job is skipped when the frontend flag is clear.
- [ ] The configuration matches the local `pnpm lint` setup.

### Task: Add the backend lint job

**Description**

Run the Go linter and `go vet` over the backend source. The linter configuration commits with the repository.

**Requirements**

- **Commands:** run the Go linter and `go vet ./...`.
- **Configuration:** commit the linter configuration with the repository.
- **Failure behaviour:** a finding fails the workflow.
- **Run condition:** run only when the backend flag is set.

**Acceptance Criteria**

- [ ] A deliberate violation fails the workflow.
- [ ] The linter configuration is committed.
- [ ] `go vet ./...` runs in the job.
- [ ] The job is skipped when the backend flag is clear.

### Task: Add the frontend build job

**Description**

Run the frontend build with the Astro adapter configured in Epic 1. The job proves the site builds on a clean runner.

**Requirements**

- **Run condition:** run only when the frontend flag is set.
- **Failure behaviour:** a failing build fails the workflow.
- **Report output:** upload the build artifact for inspection.
- **Environment:** supply non-secret build configuration only.

**Acceptance Criteria**

- [ ] A clean runner builds the site successfully.
- [ ] A deliberate build error fails the workflow.
- [ ] The build artifact uploads.
- [ ] No secret appears in the workflow environment.

### Task: Add the backend build job

**Description**

Build the Go packages and the Lambda zip artifact. The job targets the Lambda runtime configured in Epic 4.

**Requirements**

- **Commands:** run `go build ./...` and the Lambda zip build step.
- **Target:** build for the Lambda runtime and architecture recorded in Epic 4.
- **Report output:** upload the zip artifact.
- **Run condition:** run only when the backend flag is set.

**Acceptance Criteria**

- [ ] A clean runner builds every package.
- [ ] The Lambda zip artifact uploads.
- [ ] The runtime target matches Epic 4.
- [ ] The job is skipped when the backend flag is clear.

### Task: Pin every action to a commit SHA and automate updates

**Description**

Replace every tag reference with a full length commit SHA from the latest stable release of that action. Enable Dependabot so the pins stay current.

**Requirements**

- **Pinning:** every `uses:` reference names a full commit SHA, with a trailing comment naming the release version.
- **Coverage:** include every third party action and every official action.
- **Automation:** enable Dependabot for the `github-actions` ecosystem so update pull requests open automatically.
- **Review path:** Dependabot pull requests run the full pipeline before merge.

**Acceptance Criteria**

- [ ] No tag reference remains in any workflow file.
- [ ] Each SHA carries a comment naming its release version.
- [ ] The Dependabot configuration covers `github-actions`.
- [ ] A Dependabot pull request passes the full pipeline.

### Task: Verify the pipeline on a pull request and on main

**Description**

Open a test pull request to confirm every job, then merge it and confirm the main run. Record both runs under `docs/`.

**Requirements**

- **Pull request run:** confirm every job on the test pull request, including the skipped backend jobs.
- **Main run:** merge and confirm the same jobs on main.
- **Scoping proof:** include one frontend only commit and one backend only commit.
- **Record:** write the verification record under `docs/`.

**Acceptance Criteria**

- [ ] The pull request run is green with the expected job skips.
- [ ] The main run is green.
- [ ] The frontend only commit skips the backend jobs and the backend only commit skips the frontend jobs.
- [ ] The verification record is committed under `docs/`.
