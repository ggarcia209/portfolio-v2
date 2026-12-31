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
Styling: Astro native scoped CSS, Astro CSS light / dark themes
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

See `deployment.yaml` for current infrastructure configuration, and
[`docs/deploy/cdn.md`](docs/deploy/cdn.md) for the stack parameters, the cache
invalidation command and the post-deploy checks.

### Lambda packaging

Each Lambda function ships as a `.zip` file, and the packaging scripts call the
`zip` binary, so CI needs `zip` on the PATH.

| Function        | Command                | Artifact                    | `CodeUri` of    |
| --------------- | ---------------------- | --------------------------- | --------------- |
| `ssr`           | `make package-ssr`     | `build/ssr/ssr.zip`         | `ssr`           |
| `contactSubmit` | `make package-contact` | `build/contact/contact.zip` | `contactSubmit` |

`make package-ssr` builds the site and zips the adapter output. `make
package-contact` builds `backend/cmd/contactsubmit` for the Lambda platform and
zips the binary as `bootstrap`, the entry point of the `provided.al2023`
runtime.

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
