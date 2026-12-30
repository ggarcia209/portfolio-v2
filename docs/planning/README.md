# portfolio-v2 Planning Documents

Epic definitions for the portfolio v2 project. Each file defines one JIRA Epic for project `GC` (portfolio-refactor).

## Source

All requirements trace to [`../../PROJECT.md`](../../PROJECT.md).

## Epic Index

| Ticket | File | Epic | Priority | Items | Depends on |
| --- | --- | --- | --- | --- | --- |
| [GC-1](https://ggarciadev.atlassian.net/browse/GC-1) | [epic-01-project-foundation.md](epic-01-project-foundation.md) | Astro and TypeScript project foundation with design system | Highest | GC-7 to GC-16 (8 tasks, 1 story) | None |
| [GC-2](https://ggarciadev.atlassian.net/browse/GC-2) | [epic-02-content-and-pages.md](epic-02-content-and-pages.md) | Content migration and page implementation | High | GC-17 to GC-24 (3 tasks, 5 stories) | GC-1 |
| [GC-3](https://ggarciadev.atlassian.net/browse/GC-3) | [epic-03-contact-email-service.md](epic-03-contact-email-service.md) | Go contact form email service | High | GC-25 to GC-33 (8 tasks, 1 story) | None |
| [GC-4](https://ggarciadev.atlassian.net/browse/GC-4) | [epic-04-aws-infrastructure-ssr.md](epic-04-aws-infrastructure-ssr.md) | AWS infrastructure and server side rendering deployment | Highest | GC-34 to GC-42 (9 tasks) | GC-1, GC-3 |
| [GC-5](https://ggarciadev.atlassian.net/browse/GC-5) | [epic-05-cicd-github-actions.md](epic-05-cicd-github-actions.md) | CI/CD pipeline with GitHub Actions | High | GC-43 to GC-45 (3 tasks) | GC-1, GC-3 |
| [GC-6](https://ggarciadev.atlassian.net/browse/GC-6) | [epic-06-seo-accessibility-performance.md](epic-06-seo-accessibility-performance.md) | SEO, accessibility, and performance | Medium | GC-46 to GC-55 (7 tasks, 2 stories) | GC-2 |

## Totals

- **Epics:** 6, spanning `GC-1` to `GC-6`.
- **Active top level items:** 47, spanning `GC-7` to `GC-55`.
- **Tasks:** 38.
- **Stories:** 9.
- **Removed items:** 2, being `GC-10` and `GC-53`. Both stay in JIRA for cancellation.

## Removed Work Items

| Ticket | Was | Reason |
| --- | --- | --- |
| GC-10 | Story: remember a chosen theme | The theme always inherits the user operating system setting. No theme toggle and no stored preference exist. |
| GC-53 | Task: Lighthouse CI assertion over every route | Lighthouse does not run in CI. A local Lighthouse run against a production build confirms the score target. |

## Ticket Conventions

- **Project:** `GC` (portfolio-refactor).
- **Team:** `Dev`.
- **Assignee:** left unassigned. Sprint planners assign during sprint planning.
- **Priority:** Epic 1 and Epic 4 are highest because every other Epic depends on them.
- **Ticket numbers:** every work item carries a `- **Ticket:** GC-nn` line, and every Epic file carries its own Epic ticket in the metadata block.
- **Issue links:** the Epic blockers are recorded in JIRA as `Blocks` links. The same links appear in the Dependencies section of each Epic file.

## Blocking Links Recorded in JIRA

| Blocker | Blocked | Scope |
| --- | --- | --- |
| GC-1 | GC-2, GC-4, GC-5, GC-6 | Epic 1 blocks the four Epics that build on the foundation |
| GC-2 | GC-6 | Epic 2 supplies the finished pages for the quality checks |
| GC-3 | GC-4, GC-5 | Epic 3 supplies the contact function and the Go module |
| GC-25 | GC-21 | The contact API contract precedes the form binding |
| GC-34 | GC-45 | The SSR runtime choice sets the backend build target |

The `GC-43` blocks `GC-53` link recorded earlier is stale. `GC-53` is removed, and the link needs no replacement.

## Confluence

Implementation Plan pages for these Epics are deferred. The Atlassian connector scopes in this environment do not allow space creation, and no Confluence space exists for `portfolio-refactor`. Revisit after a space is created.

## Epic Level Constraints

These apply across all Epics.

- **Preserved quotes:** the About Me quote "The future belongs to those who prepare for it today" - Malcom X and the Home tagline "Engineer | Designer | Photographer" must appear in v2.
- **Primitive containment:** HTML primitives such as `<p>`, `<div>`, and `<a>` belong only in `src/components/core/`. Page and feature components compose core components.
- **Component library:** styled components come from Starwind UI. Handrolled layout and typography primitives live in `src/components/core/`.
- **Theme source:** the theme follows the user operating system setting only. No theme toggle and no stored preference.
- **Deployment model:** deployments run manually through the AWS CLI. GitHub Actions does not deploy.
- **Action pinning:** every GitHub Actions `uses:` reference pins a full commit SHA from the latest stable release.
- **V1 reference:** the v1 source lives at `../portfolio`. Treat it as the content and behaviour baseline.

## Styling Stack

`PROJECT.md` names Tailwind CSS and Starwind UI as the frontend styling stack. Starwind UI requires Astro 5 or newer, and its CLI adds the Tailwind Vite plugin along with `src/styles/starwind.css`.

- **Styled components:** Starwind UI, added with the Starwind CLI into `src/components/starwind`.
- **Layout and typography primitives:** handrolled in `src/components/core/`, because Starwind UI ships none.
- **Colour source:** the design token layer in GC-11 stays the single colour source, and the Starwind theme variables extend from it.
- **Theme:** light and dark themes follow the user OS setting. No theme toggle and no stored preference.
