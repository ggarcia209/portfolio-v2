# Epic 1: Astro and TypeScript Project Foundation with Design System

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
- **Ticket:** GC-1
- **Summary:** Astro and TypeScript project foundation with design system
- **Team:** Dev
- **Assignee:** Unassigned
- **Priority:** Highest
- **Labels:** `frontend`, `foundation`, `astro`

## Goal

Stand up the portfolio v2 application on Astro with TypeScript and pnpm. Deliver one design-token layer, light and dark themes, a page shell, and shared components. Every later Epic depends on this foundation.

## Scope

### In scope

- **Project scaffold:** Astro scaffold with TypeScript `strict` and pnpm as the only package manager.
- **Server adapter:** `@astro-aws/adapter` configured for AWS Lambda server output.
- **Theme system:** light and dark themes from CSS custom properties, always inherited from the user operating system setting.
- **Page shell:** base layout with header navigation, footer, and a skip-to-content link.
- **Shared components:** reusable typed components built on the FullDev UI component library, with unit tests.
- **Content collections:** Astro content collections with Zod schemas for photos, photo collections, resources, resume entries, and quotes.
- **Lint tooling:** ESLint with `eslint-plugin-astro`.
- **Test harness:** Vitest unit test setup.

### Out of scope

- **Page content:** page content and layout design belong to Epic 2.
- **AWS resources:** AWS resource definitions belong to Epic 4.
- **CI/CD workflows:** GitHub Actions workflows belong to Epic 5.
- **Performance targets:** Lighthouse score targets belong to Epic 6.

## Dependencies

- **Blockers:** none.
- **Blocks:** GC-2, GC-4, GC-5, GC-6.

## Epic Acceptance Criteria

- **Build gate:** `pnpm install && pnpm build && pnpm lint && pnpm test` exits zero on a clean checkout.
- **Token discipline:** no colour literal appears in any component file.
- **No-JavaScript baseline:** navigation, content, and the system colour preference work with client JavaScript disabled.
- **Theme source:** the theme follows the operating system setting only. No theme toggle, no stored preference, and no override exists.
- **Primitive containment:** HTML primitives appear only inside `src/components/core/`.
- **Adapter artifact:** `pnpm build` produces the adapter artifact that Epic 4 packages for Lambda.
- **Type safety:** `tsc --noEmit` passes with `strict` enabled.

## Work Items

### Task: Initialize the Astro project scaffold

- **Ticket:** GC-7

**Description**

Create the Astro project at the `portfolio-v2` repository root. The scaffold is the base every later task builds on.

**Requirements**

- **Astro version:** use the latest stable Astro release.
- **Type safety:** enable TypeScript `strict` in `tsconfig.json`.
- **Package manager:** use pnpm as the only package manager.
- **Workspace file:** honor the existing `pnpm-workspace.yaml`.
- **Ignore rules:** exclude `node_modules`, `dist`, and `.astro` in `.gitignore`.

**Acceptance Criteria**

- [ ] `pnpm dev` serves the site at `http://localhost:4321`.
- [ ] `package.json` pins an exact Astro version.
- [ ] `pnpm install` reports no peer dependency warnings.
- [ ] `tsconfig.json` sets `strict` to true.

### Task: Configure the @astro-aws/adapter for server output

- **Ticket:** GC-8

**Description**

Install and configure `@astro-aws/adapter` so the built site targets AWS Lambda. Epic 4 packages the adapter output for deployment.

**Requirements**

- **Adapter install:** run `pnpm astro add @astro-aws/adapter`.
- **Server output:** set `output: 'server'` in `astro.config.mjs`.
- **Region source:** read the AWS region from the `AWS_REGION` environment variable.
- **Credential safety:** never commit AWS credentials.

**Acceptance Criteria**

- [ ] `pnpm build` completes cleanly and writes the adapter artifact.
- [ ] The build emits no adapter warnings.
- [ ] `astro.config.mjs` sets `output: 'server'`.
- [ ] No credential file or secret appears in version control.

### Story: As a visitor, I want the site to follow my system colour preference so that it matches my device.

- **Ticket:** GC-9

**Description**

A first-time visitor sees a theme that matches the device setting. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **System detection:** resolve the theme from `prefers-color-scheme`.
- **Root attribute:** set a `data-theme` attribute on the root element to the active theme.
- **Single source:** treat the operating system setting as the only theme source.
- **No override:** provide no theme toggle control and store no theme preference.
- **Live update:** follow a change to the operating system setting without a reload.
- **Paint safety:** do not block largest contentful paint during theme resolution.

**Acceptance Criteria**

- [ ] A visit with a dark device preference renders the dark theme.
- [ ] A visit with a light device preference renders the light theme.
- [ ] The root element exposes `data-theme` with the active theme value.
- [ ] A change to the operating system setting switches the theme without a reload.
- [ ] No theme toggle control appears anywhere in the interface.
- [ ] Theme resolution adds no render-blocking step before largest contentful paint.

### Task: Define the design token layer

- **Ticket:** GC-11

**Description**

Define one token source that light and dark themes both read from. Components consume semantic tokens only.

**Requirements**

- **Token layers:** define three layers named primitive, semantic, and component.
- **Single source:** keep tokens as CSS custom properties in `src/styles/tokens.css`.
- **Dark theme:** scope dark theme values to `[data-theme='dark']`.
- **No colour literals:** forbid colour literals in component files.

**Acceptance Criteria**

- [ ] `src/styles/tokens.css` holds every primitive, semantic, and component token.
- [ ] `[data-theme='dark']` overrides every semantic colour token.
- [ ] Every text token meets WCAG AA contrast in both themes.
- [ ] No component file contains a colour literal.

### Task: Build the BaseLayout shell

- **Ticket:** GC-12

**Description**

Build the shared layout that every page renders inside. The shell carries the document head, navigation, footer, and skip link.

**Requirements**

- **Document element:** set a `lang` attribute on `<html>`.
- **Viewport meta:** include a viewport meta tag.
- **Head slot:** expose an SEO head slot for per-page metadata.
- **Navigation:** link Home, Photography, About Me, Resources, and Contact in the header.
- **Footer:** render a site footer.
- **Skip link:** make the skip-to-content link the first focusable element.

**Acceptance Criteria**

- [ ] All five routes are reachable on mobile and desktop.
- [ ] The skip link becomes visible on keyboard focus.
- [ ] The layout renders with client JavaScript disabled.
- [ ] The `<html>` element carries a `lang` attribute and the head includes a viewport meta tag.

### Task: Build the shared UI components

- **Ticket:** GC-13

**Description**

Build the reusable components that later pages compose on top of the FullDev UI component library. Components live in `src/components/core/` and own the only permitted use of HTML primitives. Pages compose these components and never render a primitive directly.

**Requirements**

- **Component library:** build every component on FullDev UI, added through the `@fulldev` shadcn registry. Do not hand-roll a component that FullDev UI already provides.
- **Core directory:** place project components in `src/components/core/`.
- **Single definition:** define each component variation exactly once. Never repeat a variation at a call site.
- **Variation naming:** name each variation for its role, then wrap the FullDev component with fixed props. `MainHeader` wraps the FullDev `Heading` with `as="h1"`. `SubHeader` wraps the FullDev `Heading` with `as="h3"`.
- **Primitive containment:** allow HTML primitives such as `<p>`, `<div>`, `<span>`, and `<img>` only inside `src/components/core/`. Page and feature components compose core components instead.
- **Enforcement:** add an ESLint rule that rejects a raw HTML primitive outside `src/components/core/`.
- **Component set:** deliver `MainHeader`, `SubHeader`, `BodyText`, `SiteNav`, `SiteFooter`, `Section`, `Card`, `SiteLink`, `ResponsiveImage`, and `SEOHead`. No theme toggle component exists, because the theme follows the operating system setting.
- **Typed props:** give every component typed props.
- **Unit tests:** give every component at least one Vitest unit test.
- **Isolation:** forbid any component from reaching into another component's internal state.
- **Styling note:** FullDev UI requires Tailwind CSS v4, so record the styling change against the `PROJECT.md` frontend stack and keep the design tokens as the single colour source.

**Acceptance Criteria**

- [ ] Every component builds on a FullDev UI component, and no duplicate of a FullDev UI component exists.
- [ ] Each variation is defined exactly once inside `src/components/core/`.
- [ ] `MainHeader` renders an `h1` and `SubHeader` renders an `h3` through the FullDev `Heading` component.
- [ ] No HTML primitive appears outside `src/components/core/`, and the lint rule passes.
- [ ] All ten components exist with typed props.
- [ ] Each component has at least one passing Vitest unit test.
- [ ] No component reads another component's internal state.
- [ ] Component styling uses semantic tokens only.

### Task: Define the content collections and schemas

- **Ticket:** GC-14

**Description**

Define the content collections that pages read from in Epic 2. Zod schemas guard every entry at build time.

**Requirements**

- **Photos collection:** fields for src, alt, title, collection identifier, width, and height.
- **Photo collections collection:** fields for title, slug, description, and cover image.
- **Resources collection:** fields for title, url, type of book or website, topic, and description.
- **Resume collection:** fields for role, organization, period, and highlight list.
- **Quotes collection:** fields for text and attribution.
- **Preserved quotes:** keep the two preserved quotes from `PROJECT.md` in the `quotes` collection.

**Acceptance Criteria**

- [ ] Zod schemas validate every collection at build time.
- [ ] Invalid front matter fails the build with a clear message.
- [ ] The `quotes` collection holds both preserved quotes from `PROJECT.md`.
- [ ] Each named collection exposes every listed field.

### Task: Configure ESLint with eslint-plugin-astro

- **Ticket:** GC-15

**Description**

Add lint coverage for the Astro and TypeScript sources. Lint passes become a merge requirement for later Epics.

**Requirements**

- **File coverage:** cover `.astro`, `.ts`, and `.tsx` files.
- **Shared config:** extend the Astro recommended configuration.
- **Non-zero exit:** exit non-zero on any violation.

**Acceptance Criteria**

- [ ] `pnpm lint` checks `.astro`, `.ts`, and `.tsx` files.
- [ ] The configuration extends the Astro recommended configuration.
- [ ] Any violation makes `pnpm lint` exit non-zero.
- [ ] `pnpm lint` passes on a clean checkout.

### Task: Configure the Vitest unit test harness

- **Ticket:** GC-16

**Description**

Add the unit test runner that every component test uses. The harness supports coverage on request.

**Requirements**

- **Test runner:** run Vitest from `pnpm test`.
- **Sample test:** include a sample component test that passes.
- **Coverage:** report coverage on request.

**Acceptance Criteria**

- [ ] `pnpm test` runs Vitest and exits zero.
- [ ] The sample component test passes.
- [ ] A coverage command produces a coverage report.

## Removed Work Items

- **GC-10 removed:** the story covering a remembered theme choice is out of scope. The theme always inherits the user operating system setting, so no theme toggle and no stored preference exist. The ticket stays in JIRA for cancellation.
