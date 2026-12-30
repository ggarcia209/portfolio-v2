# Epic 6: SEO, Accessibility, and Performance

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
- **Ticket:** GC-6
- **Summary:** SEO, accessibility, and performance
- **Team:** Dev
- **Assignee:** Unassigned
- **Priority:** Medium
- **Labels:** `frontend`, `seo`, `accessibility`, `performance`

## Goal

Meet the `PROJECT.md` quality bar of Lighthouse scores above 90 on mobile and desktop. The v1 site falls short on accessibility and SEO, so this Epic closes those gaps as the v2 pages land. Treat accessibility as a correctness requirement, not a polish pass.

## Scope

### In scope

- **Baseline record:** the v1 Lighthouse scores, stored with their report paths and measurement date.
- **Metadata:** per-page title, description, canonical, Open Graph, and Twitter card tags.
- **Crawl files:** `sitemap.xml` and `robots.txt`.
- **Structured data:** JSON-LD for the person, the page content, and the photo gallery.
- **Accessibility:** a WCAG 2.2 AA audit plus the fixes it finds.
- **Images:** responsive derivatives in modern formats with explicit dimensions.
- **Vitals:** Core Web Vitals budgets and their verification.
- **Assertion step:** a Lighthouse CI step over every route.

### Out of scope

- **Page content:** the pages belong to Epic 2.
- **Design tokens:** the token layer belongs to Epic 1.
- **Cache configuration:** the CloudFront cache behaviour belongs to Epic 4.
- **Workflow mechanics:** the pipeline structure belongs to Epic 5. This Epic adds one step to it.

## Dependencies

- **Blockers:** GC-2 supplies the finished pages.
- **Blocks:** none.

## v1 Lighthouse Baseline

| Device | Performance | Accessibility | Best Practices | SEO |
| --- | --- | --- | --- | --- |
| Mobile | 78 | 86 | 96 | 82 |
| Desktop (run 1) | 78 | 82 | 100 | 82 |
| Desktop (run 2) | 94 | 82 | 100 | 82 |

The target from `PROJECT.md` is a score above 90 in every category on both mobile and desktop, for every route. The v1 site misses that target in three places: performance on mobile and on one desktop run, accessibility on both devices, and SEO on both devices.

Report paths, all under `../portfolio`:

- **Mobile:** `gcodes.io_2026-12-29_21-14-31.report.html`
- **Desktop:** `gcodes.io_2026-12-29_21-16-33.report.html` and `gcodes.io_2026-12-29_21-16-59.report.html`

## Epic Acceptance Criteria

- **Score target:** Lighthouse reports above 90 in performance, accessibility, best practices, and SEO on both mobile and desktop for all five routes.
- **Accessibility conformance:** zero WCAG 2.2 AA level A and AA violations from the automated audit plus a manual keyboard pass.
- **Baseline record:** the baseline report and the v2 results are committed under `docs/`.
- **Crawl files:** `sitemap.xml` and `robots.txt` are served from the site root.
- **Image text alternatives:** every content image carries meaningful `alt` text.
- **Metadata uniqueness:** each of the five routes has a unique title and a unique description.

## Work Items

### Task: Record the v1 Lighthouse baseline

- **Ticket:** GC-46

**Description**

Commit the v1 Lighthouse scores to `docs/performance/baseline.md` with the report paths and the measurement date. The baseline anchors every later comparison.

**Requirements**

- **Fields:** record the device, the URL, the date, and all four category scores for each run.
- **Source note:** state that the v1 reports live in the `../portfolio` repository.
- **Target line:** record the above 90 goal from `PROJECT.md`.

**Acceptance Criteria**

- [ ] The baseline table matches the scores in the three v1 reports.
- [ ] Each run names its device, URL, and measurement date.
- [ ] The document states the above 90 target per category and per device.
- [ ] The file lives at `docs/performance/baseline.md`.

### Task: Implement per-page SEO metadata

- **Ticket:** GC-47

**Description**

Drive the `SEOHead` component from page props so each route carries its own metadata. No route falls back to a shared default title.

**Requirements**

- **Title and description:** a unique title and a unique description per route.
- **Canonical link:** a canonical link matching the served URL.
- **Social tags:** Open Graph tags and a Twitter card per route.
- **Value length:** keep titles and descriptions inside the length the search engines display.
- **Source:** read the page copy from the finished Epic 2 pages.

**Acceptance Criteria**

- [ ] Each of the five routes has a unique title and a unique description.
- [ ] The canonical link matches the served URL on each route.
- [ ] Open Graph and Twitter card tags verify on both platforms.
- [ ] No route shares a default title with another route.

### Task: Generate sitemap.xml and robots.txt

- **Ticket:** GC-48

**Description**

Emit both crawl files from the route list at build time. The sitemap stays correct when a route is added.

**Requirements**

- **Sitemap content:** every public route with its last-modified date.
- **Robots content:** a robots file that references the sitemap location.
- **Exclusions:** no draft or admin route appears in either file.
- **Generation:** generate both files from one route list rather than a handwritten file.

**Acceptance Criteria**

- [ ] Both files are served from the site root.
- [ ] The sitemap lists all five routes with last-modified dates.
- [ ] `robots.txt` references the sitemap location.
- [ ] The sitemap validates in a validator with no errors.
- [ ] Adding a route to the route list updates both files with no hand edit.

### Task: Add JSON-LD structured data

- **Ticket:** GC-49

**Description**

Emit `Person` markup on the Home and About Me pages, and `ImageGallery` markup on the Photography page. The markup mirrors the visible page content only.

**Requirements**

- **Person markup:** on the Home and About Me pages, describing the person the pages name.
- **Gallery markup:** on the Photography page, describing the collections and images shown.
- **Content parity:** the markup describes no content the page does not display.
- **Validation:** the markup validates against the schema validation tool.

**Acceptance Criteria**

- [ ] The Home and About Me pages carry `Person` markup that validates.
- [ ] The Photography page carries `ImageGallery` markup that validates.
- [ ] No markup describes content absent from the page.
- [ ] The markup appears in the server-rendered HTML, not only after client hydration.

### Task: Run a WCAG 2.2 AA accessibility audit and fix findings

- **Ticket:** GC-50

**Description**

Run an automated pass and a manual keyboard and screen reader pass over all five routes. Fix every finding in the page or component that causes it.

**Requirements**

- **Structure checks:** landmark regions, heading order, and a page `lang` value.
- **Focus checks:** focus order, a visible focus indicator on every interactive element, and no focus trap.
- **Colour contrast:** every text and control colour meets AA contrast in both themes.
- **Forms:** a programmatically associated label for every field, plus an error message tied to its field.
- **Carousel:** the photo carousel is usable from the keyboard alone and announces the current photo.

**Acceptance Criteria**

- [ ] The automated audit reports zero level A and AA violations on all five routes.
- [ ] A visible focus indicator appears on every interactive element in both themes.
- [ ] Every form field has an associated label and an error message bound to its field.
- [ ] The carousel moves between photos, closes on Escape, and announces the current photo.
- [ ] The manual pass result is written to `docs/`.
- [ ] Focus indicators and announcements work in both the light and the dark theme.

### Task: Optimize images for delivery

- **Ticket:** GC-51

**Description**

Serve responsive sizes in modern formats with explicit dimensions. Reserve layout space for every image so nothing shifts on load.

**Requirements**

- **Responsive sizes:** `srcset` and `sizes` on every content image, with at least two widths.
- **Formats:** serve a modern format with a fallback.
- **Layout stability:** explicit `width` and `height` on every image.
- **Loading priority:** lazy load below the fold, and load the first hero image eagerly with high priority.
- **Alt text:** meaningful `alt` text, or an empty `alt` for a decorative image.

**Acceptance Criteria**

- [ ] Every content image ships in at least two widths.
- [ ] Every image declares explicit `width` and `height`.
- [ ] Cumulative layout shift stays at zero from images.
- [ ] The first hero image loads eagerly with high priority.
- [ ] Lazy loading applies to every image below the fold.

### Task: Set and verify Core Web Vitals budgets

- **Ticket:** GC-52

**Description**

Define a budget per Core Web Vital and verify it against a production build on a throttled mobile profile. A metric over budget blocks the change.

**Requirements**

- **Metrics:** largest contentful paint, cumulative layout shift, and interaction to next paint.
- **Target per metric:** state a numeric target for each metric.
- **Measurement profile:** a production build on a throttled mobile profile, in line with the Lighthouse mobile baseline.
- **Record:** the measured result goes in the verification record.

**Acceptance Criteria**

- [ ] A documented budget table states a target per metric.
- [ ] Each metric is measured against a production build on a throttled mobile profile.
- [ ] Each measured metric meets its budget.
- [ ] The measured results are committed under `docs/`.

### Task: Add a Lighthouse CI assertion over every route

- **Ticket:** GC-53

**Description**

Run Lighthouse against all five routes and assert the above 90 threshold in all four categories. This task adds one step to the Epic 5 pipeline.

**Requirements**

- **Route coverage:** all five routes on both the mobile and the desktop preset.
- **Thresholds:** fail when any of the four categories falls to 90 or below.
- **Artifacts:** upload the Lighthouse reports as an artifact.
- **Dependency note:** the workflow mechanics come from Epic 5, and this task adds the Lighthouse step only.
- **Local parity:** the same assertion runs locally before a push.

**Acceptance Criteria**

- [ ] The step runs against all five routes on both presets.
- [ ] A deliberate regression fails the step.
- [ ] The report artifacts upload.
- [ ] A green run shows every category above 90 on both presets.
- [ ] The local command matches the pipeline step.

### Story: As a visitor using a screen reader, I want the site to work with my assistive technology so that I can read and navigate it.

- **Ticket:** GC-54

**Description**

As a visitor using a screen reader, I want the site to work with my assistive technology so that I can read and navigate it. The reader announces the structure, the links, and the gallery state in an order a person can follow. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Landmarks:** one landmark region per page area, with a `main` region on every route.
- **Link text:** link text names its destination on its own, with no bare "click here".
- **Image text:** every content image carries meaningful `alt` text.
- **Gallery announcements:** the carousel announces the current photo and the total count.
- **Form labels:** every form label is programmatically associated with its field.

**Acceptance Criteria**

- [ ] A screen reader announces the landmarks on all five routes.
- [ ] No link uses bare text such as "click here" or "read more".
- [ ] Every content image carries meaningful `alt` text.
- [ ] The carousel announces the current photo and the total count.
- [ ] Every form field has a programmatically associated label.

### Story: As a search engine crawler, I want clear metadata and structure so that the site ranks correctly.

- **Ticket:** GC-55

**Description**

As a search engine crawler, I want clear metadata and structure so that the site ranks correctly. The crawl finds one canonical URL per route and a complete link graph with no orphans. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Metadata:** a unique title, a description, and a canonical link per route.
- **Structured data:** JSON-LD present in the server-rendered HTML.
- **Sitemap:** every public route listed with a last-modified date.
- **Link graph:** every route reachable from the site header, and no orphan route.
- **Rendering:** all content arrives in the server-rendered HTML, with no client-only content behind a crawler.

**Acceptance Criteria**

- [ ] Each route returns a unique title, description, and canonical link.
- [ ] Structured data appears in the initial HTML response.
- [ ] The sitemap lists every public route.
- [ ] Every route is reachable from the site header.
- [ ] No route depends on client JavaScript for its content.
