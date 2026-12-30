# portfolio-v2 Planning Documents

Epic definitions for the portfolio v2 project. Each file defines one JIRA Epic for project `GC` (portfolio-refactor).

## Source

All requirements trace to [`../../PROJECT.md`](../../PROJECT.md).

## Epic Index

| File | Epic | Area | Priority | Items | Depends on |
| --- | --- | --- | --- | --- | --- |
| [epic-01-project-foundation.md](epic-01-project-foundation.md) | Astro and TypeScript project foundation with design system | Frontend | Highest | 8 tasks, 2 stories | None |
| [epic-02-content-and-pages.md](epic-02-content-and-pages.md) | Content migration and page implementation | Frontend | High | 3 tasks, 5 stories | Epic 1 |
| [epic-03-contact-email-service.md](epic-03-contact-email-service.md) | Go contact form email service | Backend | High | 8 tasks, 1 story | None |
| [epic-04-aws-infrastructure-ssr.md](epic-04-aws-infrastructure-ssr.md) | AWS infrastructure and server-side rendering deployment | Cloud | Highest | 9 tasks | Epic 1, Epic 3 |
| [epic-05-cicd-github-actions.md](epic-05-cicd-github-actions.md) | CI/CD pipeline with GitHub Actions | DevOps | High | 13 tasks | Epic 1, Epic 3 |
| [epic-06-seo-accessibility-performance.md](epic-06-seo-accessibility-performance.md) | SEO, accessibility, and performance | Frontend | Medium | 8 tasks, 2 stories | Epic 2 |

## Totals

- **Epics:** 6.
- **Top level items:** 59.
- **Tasks:** 49.
- **Stories:** 10.

## Confluence

Implementation Plan pages for these Epics are deferred. The Atlassian connector scopes in this environment do not allow space creation, and no Confluence space exists for `portfolio-refactor`. Revisit after a space is created.

## Ticket Conventions

- **Project:** `GC` (portfolio-refactor).
- **Team:** `Dev`.
- **Assignee:** left unassigned. Sprint planners assign during sprint planning.
- **Priority:** Epic 1 and Epic 4 are highest because every other Epic depends on them.
- **Links:** each Epic file lists known blockers. Convert these to JIRA issue links after ticket creation.

## Epic Level Constraints

These apply across all Epics.

- **Preserved quotes:** the About Me quote "The future belongs to those who prepare for it today" - Malcom X and the Home tagline "Engineer | Designer | Photographer" must appear in v2.
- **Deployment model:** deployments run manually through the AWS CLI. GitHub Actions does not deploy.
- **Action pinning:** every GitHub Actions `uses:` reference pins a full commit SHA from the latest stable release.
- **V1 reference:** the v1 source lives at `../portfolio`. Treat it as the content and behaviour baseline.
