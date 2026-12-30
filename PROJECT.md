# Personal Portfolio Refactor and Redesign

## Purpose
This project is a complete refactor and redesign of my personal portfolio website. The goal is to create a modern, responsive, and professional portfolio website that showcases my skills, experience, and projects. 

## Original Portfolio Website
The original portfolio is plain HTML + Bootstrap CSS static site. It is served through AWS Lambda, API Gateway + Cloudfront. 

Source code: `../portfolio`
Live site: `https://gcodes.io`

## Frontend Tech Stack
Language: TypeScript / HTML 
Framework: Astro 
Styling: Tailwind CSS, Starwind UI (`@starwind-ui/astro`)
Components: Starwind UI styled components, plus handrolled layout and typography primitives in `src/components/core/`
Themes: Light / dark themes that follow the user OS setting. No theme toggle and no stored preference.
Package manager: `pnpm`

## Backend Tech Stack
Language: Go
Hosting: AWS

## Cloud Deployment on AWS
Cloud resources already exist for live website:
  - AWS S3 (static files and assets)
  - AWS Lambda (server side rendering)
  - AWS API Gateway
  - AWS Cloudfront (API Gateway and S3 origins)
  - AWS Cloudformation (deploy hosting infrastructure)

### Deployment changes needed
1. New lambda function for server-side rendering
2. Deprecation of old lambda functions in V1 site
3. Cloudfront CDN config changes routing to new Lambda origin

See `deployment.yaml` for current infrastructure configuration.

### Lambda packaging
Lambda funcs will be packaged as .zip files

### Server Side Rendering
Use `@astro-aws/adapter` to deploy the Astro site on AWS Lambda

```bash
pnpm astro add @astro-aws/adapter`
```

## Website pages

### Home Page
- Intro, engineering resume, photography portfolio preview at bottom.
- Primary purpose is to showcase engineering work. Photography is secondary. 

### Photography
- Photo collections grouped by themes. 
- Clicking photos on page opens full-size image in carousel. 

### About Me
- Elevator pitch
- Background
- Professional History narrated across multiple sections 

### Resources
- List of educational resources for different topics
- Includes books and websites with links

### Contact
- Contact form that routes to email

## Constraints
- Quotes on home page and About Me must be preserved. 

## SEO Performance
- Site must be optimized for SEO and accessibility 
- Google `lighthouse` scores >90 for mobile and desktop (baseline reports in v1 repo)

## CI/CD
GitHub actions CI/CD jobs required for:
1a. Semgrep security scan (frontend and backend -- blocks all other jobs if fail)
1b. Trivy security scan (frontend and backend -- blocks all other jobs if fail)
2. Detect changes 
  - frontend code: runs downstream frontend jobs
  - backend code: runs downstream backend jobs
3a. Frontend package install + cache for downstream jobs
3b. Backend go mod install + cache for downstream jobs
4a. Frontend unit testing
4b. Backend unit testing (Go)
5a. Frontend linting (ESLint + eslint-plugin-astro)
5b. Backend linting (Go)
6a. Frontend build
6b. Backend build

Notes:
- All github actions must be pinned to latest stable release SHAs.
- Jobs run in both PRs and after merge to main branch.
- Deployments will be done manually through CLI.

## Planning

Epic definitions live in `docs/planning/`. Each file defines one JIRA Epic for project `GC`.

| Epic | File |
| --- | --- |
| 1. Astro and TypeScript project foundation with design system | `docs/planning/epic-01-project-foundation.md` |
| 2. Content migration and page implementation | `docs/planning/epic-02-content-and-pages.md` |
| 3. Go contact form email service | `docs/planning/epic-03-contact-email-service.md` |
| 4. AWS infrastructure and server side rendering deployment | `docs/planning/epic-04-aws-infrastructure-ssr.md` |
| 5. CI/CD pipeline with GitHub Actions | `docs/planning/epic-05-cicd-github-actions.md` |
| 6. SEO, accessibility, and performance | `docs/planning/epic-06-seo-accessibility-performance.md` |

See `docs/planning/README.md` for the index, priorities, and dependency graph.

