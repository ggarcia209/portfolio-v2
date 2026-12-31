# Pipeline run records

Epic 5 asks for the pipeline to pass on a clean pull request and on `main`.
This file records those runs for the job graph that GC-43, GC-44 and GC-45
built: the two security gates, change detection, and the four frontend and four
backend jobs.

## Pull request run

| Field        | Value                                                     |
| ------------ | --------------------------------------------------------- |
| Pull request | [#12](https://github.com/ggarcia209/portfolio-v2/pull/12) |
| Branch       | `gc-45-backend-ci-jobs`                                   |
| Commit       | `c098650`                                                 |
| Trigger      | `pull_request`                                            |
| Result       | success on every attempt                                  |

### Cold cache

[Run attempt 2](https://github.com/ggarcia209/portfolio-v2/actions/runs/52920172143/attempts/2)
ran with the Go cache entry deleted, so the install job filled it from nothing.
The run took 3 minutes 50 seconds.

| Job                 | Duration |
| ------------------- | -------- |
| Semgrep scan        | 26s      |
| Trivy scan          | 17s      |
| Change detection    | 3s       |
| Frontend install    | 15s      |
| Frontend unit tests | 28s      |
| Frontend lint       | 23s      |
| Frontend build      | 20s      |
| Backend install     | 2m 36s   |
| Backend unit tests  | 28s      |
| Backend lint        | 33s      |
| Backend build       | 21s      |

### Warm cache

[Run attempt 3](https://github.com/ggarcia209/portfolio-v2/actions/runs/52920172143/attempts/3)
restored the cache the cold run saved. The run took 1 minute 38 seconds.

| Job                 | Duration |
| ------------------- | -------- |
| Semgrep scan        | 24s      |
| Trivy scan          | 15s      |
| Change detection    | 6s       |
| Frontend install    | 14s      |
| Frontend unit tests | 32s      |
| Frontend lint       | 26s      |
| Frontend build      | 22s      |
| Backend install     | 24s      |
| Backend unit tests  | 22s      |
| Backend lint        | 34s      |
| Backend build       | 21s      |

The warm run is 2 minutes 12 seconds faster than the cold one, and the backend
side of the graph, the install job and the longest check after it, drops from
3 minutes 9 seconds to 58 seconds.

### Where the time goes

| Step                             | Cold   | Warm |
| -------------------------------- | ------ | ---- |
| Warm the module and build caches | 2m 16s | 5s   |
| Run the unit tests               | 3s     | 4s   |
| Lint the module                  | 9s     | 9s   |
| Build every package              | 1s     | 0s   |
| Package the Lambda functions     | 1s     | 1s   |

The check jobs are fast on both attempts because the install job saves the
cache before they start. The cache is about 350 MB and holds the module cache,
the compiled packages, the race instrumented test dependencies, the Linux arm64
Lambda objects and the golangci-lint binary.

A change to `backend/go.mod` or `backend/go.sum` starts a new cache entry, so
that run is cold again. GC-45 measured the same trade one run earlier without
the warm step
([run 52918864446](https://github.com/ggarcia209/portfolio-v2/actions/runs/52918864446),
commit `56b1767`): the unit tests took 30 seconds cold and 46 seconds on the
warm re-run, because setup-go saves its cache on a miss only and the install
job compiled nothing, so the restored cache held the modules and no compiled
package.

## Main run

Not recorded yet. The merge is manual, so this section is filled in from the
`main` run after the merge.

## Artifacts

The warm run uploaded six artifacts: `semgrep-sarif`, `trivy-reports`,
`vitest-report`, `frontend-build`, `backend-coverage` and `backend-lambda`. The
coverage profile reports 78.9% of statements across the Go module, and the
Lambda artifact is a 5.1 MB zip holding the arm64 `bootstrap` binary.
