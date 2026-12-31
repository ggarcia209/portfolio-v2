# Pipeline run records

Epic 5 asks for the pipeline to pass on a clean pull request and on `main`.
This file records those runs for the job graph that GC-43, GC-44 and GC-45
built: the two security gates, change detection, and the four frontend and four
backend jobs.

## Pull request runs

Every run of pull request
[#12](https://github.com/ggarcia209/portfolio-v2/pull/12) passed. The commit
`56b1767` design cached the Go modules only, `c098650` added the cache warming
step, and `e59fbe1` is the commit that adds this record.

| Commit    | Run                                                                                | Attempts measured | Wall time      |
| --------- | ---------------------------------------------------------------------------------- | ----------------- | -------------- |
| `56b1767` | [52918864446](https://github.com/ggarcia209/portfolio-v2/actions/runs/52918864446) | cold and warm     | 2m 18s, 2m 20s |
| `c098650` | [52920172143](https://github.com/ggarcia209/portfolio-v2/actions/runs/52920172143) | cold and warm     | 3m 50s, 1m 39s |
| `e59fbe1` | [52921647997](https://github.com/ggarcia209/portfolio-v2/actions/runs/52921647997) | warm only         | 1m 45s         |

## What the warm step costs and pays

The backend side of the graph is the install job and the longest check that
waits behind it, which is the lint job. Measured, not estimated:

| Design                  | Cold backend side                 | Warm backend side              |
| ----------------------- | --------------------------------- | ------------------------------ |
| No warm step, `56b1767` | 1m 40s (install 14s, lint 86s)    | 1m 37s (install 13s, lint 84s) |
| Warm step, `c098650`    | 3m 09s (install 2m 36s, lint 33s) | 58s (install 24s, lint 34s)    |

So the warm step trades **1m 29s on every cold run for 39s on every warm one**,
and pays for itself after about two and a half warm runs following each cache
invalidation. That is worth taking: the cache key hashes `backend/go.mod` and
`backend/go.sum`, so a run is cold only when a dependency changes, and every
other run takes the 39s.

The cost is real and should not be read out of the table. On a cold run the
install job compiles what the three check jobs used to compile in parallel, and
they serialise behind it. The reason is that setup-go saves its cache on a miss
only, and a package compiled with other flags misses the cache: the first
version of this branch cached the modules alone, and the unit tests took 30s
cold against 46s warm, which is no gain at all.

## The warm run in detail

[Run attempt 3](https://github.com/ggarcia209/portfolio-v2/actions/runs/52920172143/attempts/3)
of commit `c098650`, with the cache the cold attempt saved:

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

Step by step in the backend jobs, cold attempt against warm attempt:

| Step                             | Cold   | Warm |
| -------------------------------- | ------ | ---- |
| Warm the module and build caches | 2m 16s | 5s   |
| Run the unit tests               | 3s     | 4s   |
| Lint the module                  | 9s     | 9s   |
| Build every package              | 1s     | 0s   |
| Package the Lambda artifact      | 1s     | 1s   |

The check jobs are fast on both attempts because the install job saves the
cache before they start. The entry is about 350 MB and holds the module cache,
the compiled packages, the race instrumented test dependencies, the Linux arm64
Lambda objects and the golangci-lint binary.

## Main run

Not recorded yet. The merge is manual, so this section is filled in from the
`main` run after the merge.

## Artifacts

The warm run uploaded six artifacts: `semgrep-sarif`, `trivy-reports`,
`vitest-report`, `frontend-build`, `backend-coverage` and `backend-lambda`. The
coverage profile reports 78.9% of statements across the Go module. The Lambda
artifact is the zip `deployment.yaml` names as the `CodeUri` of the
`contactSubmit` function, `build/contact/contact.zip`, which holds the arm64
`bootstrap` binary that `provided.al2023` invokes.
