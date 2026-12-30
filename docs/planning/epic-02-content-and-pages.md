# Epic 2: Content Migration and Page Implementation

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
- **Ticket:** GC-2
- **Summary:** Content migration and page implementation
- **Team:** Dev
- **Assignee:** Unassigned
- **Priority:** High
- **Labels:** `frontend`, `content`, `astro`

## Goal

Port every v1 page into the v2 Astro application using the components from Epic 1. Deliver the five routes named in `PROJECT.md`. Content parity with v1 is the measurable outcome.

## Scope

### In scope

- **Routes:** the Home, Photography, About Me, Resources, and Contact pages.
- **Navigation:** all five routes reachable from the site header on mobile and desktop.
- **Copy migration:** every v1 heading, paragraph, and link carried into v2.
- **Photo gallery:** photo collections grouped by theme, with a full-size carousel opened by clicking a photo.
- **Contact form UI:** the form bound to the Epic 3 endpoint.
- **Asset migration:** photo assets loaded from CloudFront with responsive derivatives. Photo binaries stay out of the repository.
- **Verification:** a content parity record and a responsive check from 320px to 1920px.

### Out of scope

- **Email service:** the Go backend belongs to Epic 3.
- **Infrastructure:** AWS resources belong to Epic 4.
- **CI workflows:** GitHub Actions belongs to Epic 5.
- **Score targets:** Lighthouse targets belong to Epic 6.
- **Design foundation:** the token layer and shared components belong to Epic 1.

## Dependencies

- **Blockers:** GC-1 supplies the layout, components, and content collections.
- **Blocks:** GC-6 measures the finished pages.

## Content Inventory

| v2 Route | v1 Source | Sections and Content |
| --- | --- | --- |
| Home | `../portfolio/web/html/index.html` | "Gilberto Garcia" heading, the "Engineer \| Designer \| Photographer" tagline, the Engineering section, and the Photography preview |
| Photography | `../portfolio/web/html/photography.html` | Three themes: Current Events, People, and Places |
| About Me | `../portfolio/web/html/about.html` | Elevator Pitch and the nine narrative sections |
| Resources | `../portfolio/web/html/resources.html` | Four topics: Software Engineering, Personal Growth, Finance, and Health and Fitness |
| Contact | `../portfolio/web/html/contact.html` | Three fields: Email Address, Subject, and Message |

### Home page project cards

- **uBook:** IT appointment scheduling for Uber Technologies employees.
- **acamoprjct.com:** business website with an e-commerce platform.
- **Uber Legal Team Apps:** Google Script apps automating tasks for the Uber Legal Team.
- **My Portfolio:** the portfolio site itself.
- **Other Work:** a list of additional links.

### Photography themes and collections

- **Current Events:** You Are My Other Me, Faces of Mission, No Justice No Peace, Lockdown.
- **People:** Portraits, Scenes.
- **Places:** Eagle Lake, Treasure Island, Yosemite, Los Angeles.

### About Me narrative sections

Elevator Pitch, Background, Modesto Junior College, Mobile Device Repair, Web Design, Photography and Filmmaking, Uber Headquarters, Just Learn to Code, Practical Application, and Next Moves.

### Resources entries

- **Software Engineering:** Team Treehouse, Automate the Boring Stuff with Python, Cracking the Coding Interview, Grokking Algorithms, Designing Data-Intensive Applications, The Go Programming Language, Code Complete, LeetCode, and On Writing Tests as an Induction Proof of System Correctness.
- **Personal Growth:** The Alchemist and Think and Grow Rich.
- **Finance:** The Investment Answer.
- **Health and Fitness:** How Not to Die and The New Encyclopedia of Modern Bodybuilding.

## Epic Acceptance Criteria

- **Route coverage:** all five routes render from the v2 application.
- **Section parity:** every section listed in the content inventory appears in v2.
- **Preserved quote:** the About Me quote "The future belongs to those who prepare for it today" - Malcom X renders verbatim.
- **Preserved tagline:** the Home tagline "Engineer | Designer | Photographer" renders verbatim.
- **Page priority:** the Home page leads with engineering work and places the photography preview at the bottom.
- **Responsive range:** every route lays out cleanly from 320px to 1920px with no horizontal scroll.
- **Link integrity:** no dead link appears on any route.

## Work Items

### Story: As a visitor, I want the home page to lead with engineering work so that I see the primary portfolio first.

- **Ticket:** GC-17

**Description**

As a visitor, I want the home page to lead with engineering work so that I see the primary portfolio first. Photography stays secondary and reads as a preview at the bottom of the page. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Intro block:** carry the v1 heading and the "Engineer | Designer | Photographer" tagline verbatim.
- **Engineering section:** render the five v1 project cards with title, subtitle, and description.
- **Photography preview:** a small selection of photos at the bottom linking to the Photography route.
- **Original quotes:** preserve any quote carried from the v1 Home page unchanged.

**Acceptance Criteria**

- [ ] The tagline renders verbatim as "Engineer | Designer | Photographer".
- [ ] All five v1 project cards appear with the v1 titles and descriptions.
- [ ] The photography preview sits below the engineering section.
- [ ] The preview links to the Photography route.

### Story: As a visitor, I want to browse photos grouped by theme and open any photo full size so that I can study the images.

- **Ticket:** GC-18

**Description**

As a visitor, I want to browse photos grouped by theme and open any photo full size so that I can study the images. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Theme grouping:** Current Events, People, and Places, each with its v1 collections.
- **Carousel:** clicking a photo opens a full-size view with previous and next controls.
- **Keyboard control:** arrow keys move between photos, Escape closes the carousel.
- **Focus handling:** focus returns to the triggering thumbnail when the carousel closes.
- **Image delivery:** each carousel image uses a large derivative and carries meaningful `alt` text.

**Acceptance Criteria**

- [ ] Each of the three themes renders with its v1 collections.
- [ ] Clicking any photo opens the full-size carousel at that photo.
- [ ] Arrow keys and Escape work with the keyboard alone.
- [ ] Focus returns to the thumbnail that opened the carousel.
- [ ] Every carousel image has descriptive `alt` text.

### Story: As a visitor, I want to read the About Me narrative so that I can understand the professional history.

- **Ticket:** GC-19

**Description**

As a visitor, I want to read the About Me narrative so that I can understand the professional history. The page narrates a career across multiple sections rather than one block of text. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Opening quote:** render "The future belongs to those who prepare for it today" - Malcom X verbatim near the top of the page.
- **Narrative sections:** carry all ten v1 sections in their original order.
- **Section headings:** keep the v1 section names so a reader can scan the history.
- **Preserved links:** keep every link from the v1 copy pointing to the same destination.

**Acceptance Criteria**

- [ ] The Malcom X quote renders verbatim with its attribution.
- [ ] All ten v1 sections appear in the original order.
- [ ] Every in-text link from the v1 copy resolves.
- [ ] Headings follow one correct order with no skipped level.

### Story: As a visitor, I want a resources page grouped by topic so that I can find books and websites for a subject.

- **Ticket:** GC-20

**Description**

As a visitor, I want a resources page grouped by topic so that I can find books and websites for a subject. Each entry names the resource and credits the author or source. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Topic grouping:** four topics matching v1: Software Engineering, Personal Growth, Finance, and Health and Fitness.
- **Software Engineering entries:** the nine v1 entries, from Team Treehouse to On Writing Tests as an Induction Proof of System Correctness.
- **Personal Growth entries:** The Alchemist and Think and Grow Rich.
- **Finance entries:** The Investment Answer.
- **Health and Fitness entries:** How Not to Die and The New Encyclopedia of Modern Bodybuilding.
- **Entry fields:** title, source or author, and a one line description.
- **External links:** open in a new tab with `rel="noopener noreferrer"`.
- **Link check:** every external URL returns a success status at build verification time.

**Acceptance Criteria**

- [ ] All four topics render with all fourteen v1 entries.
- [ ] The Finance topic renders with The Investment Answer.
- [ ] The Health and Fitness topic renders with both v1 entries.
- [ ] Every entry shows its title and its author or source.
- [ ] `rel="noopener noreferrer"` appears on every external link, and the link text names its destination.
- [ ] No external link returns a failure status.

### Story: As a visitor, I want a contact page with a working form so that I can send a message.

- **Ticket:** GC-21

**Description**

As a visitor, I want a contact page with a working form so that I can send a message. The form keeps the three v1 fields and posts to the Epic 3 endpoint. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Fields:** Email Address, Subject, and Message, matching the v1 form field names.
- **Validation:** client-side checks with a message shown under each invalid field.
- **States:** a submitting state, a success confirmation, and an error state.
- **Endpoint binding:** post to `POST /contact/submit` as defined by Epic 3, item 1.
- **Dependency note:** the request and response shapes come from the Epic 3 API contract.

**Acceptance Criteria**

- [ ] All three fields render with an associated label.
- [ ] An invalid email blocks submission and shows a message under the field.
- [ ] A valid submission disables the button and shows a submitting state.
- [ ] A success response shows a confirmation and clears the form.
- [ ] A failure response shows a message that offers a retry.

### Task: Migrate the photo assets and generate responsive derivatives

- **Ticket:** GC-22

**Description**

Load the photo assets from CloudFront, as the v1 site does, and generate the responsive derivatives the Photography page needs. The v1 pages request images from the CloudFront distribution at `https://d2bus5irtau496.cloudfront.net/web/img/photo/`, which serves the S3 origin. Do not bundle photos into the repository or serve them from the Astro build output.

**Requirements**

- **Asset host:** load every photo from the CloudFront distribution. Do not commit photo binaries to the repository.
- **Base URL:** read the CloudFront asset host from an environment variable so the value is not hard-coded across files.
- **Path parity:** keep the v1 key layout under `/web/img/photo/` so the existing S3 objects need no move.
- **Derivatives:** serve at least two widths per photo in a modern format from the same host.
- **Aspect ratio:** keep the original aspect ratio for every derivative.
- **Alt text:** give every image meaningful `alt` text, or an empty `alt` for a decorative image.
- **Naming:** use descriptive, stable file names that survive a re-run of the upload step.
- **Script:** keep the derivative generation and upload in one repeatable script.

**Acceptance Criteria**

- [ ] Every Photography photo resolves from the CloudFront host.
- [ ] No photo binary appears in the repository.
- [ ] The asset host comes from one environment variable.
- [ ] Every photo keeps the v1 key path under `/web/img/photo/`.
- [ ] Each content image ships in at least two widths.
- [ ] No content image has an empty or missing `alt` attribute.
- [ ] Re-running the derivative script produces no duplicate objects.

### Task: Verify content parity against the v1 pages

- **Ticket:** GC-23

**Description**

Confirm every v1 section, heading, and link survives in v2. Record the result in a parity table committed under `docs/`.

**Requirements**

- **Coverage:** one table per v1 page, listing each v1 section and the v2 route section that carries it.
- **Gaps:** record any dropped item and the reason it was dropped.
- **Links:** include the external link check result.

**Acceptance Criteria**

- [ ] A parity table exists for all five v1 pages.
- [ ] Every v1 section maps to a v2 section or carries a written drop reason.
- [ ] The two preserved quotes appear in the parity table as verified verbatim.

### Task: Verify responsive behaviour from 320px to 1920px

- **Ticket:** GC-24

**Description**

Check every route at six widths for layout faults. Fix faults in the page or component that causes them.

**Requirements**

- **Widths:** 320px, 375px, 768px, 1024px, 1440px, and 1920px.
- **Checks:** horizontal scroll, clipped text, overlapping elements, tap target size, and readable measure.
- **Photo carousel:** include the carousel at the smallest and largest widths.

**Acceptance Criteria**

- [ ] No route scrolls horizontally at any of the six widths.
- [ ] No text is clipped or overlapped at any width.
- [ ] Tap targets stay at least 44px square on the two smallest widths.
- [ ] Line length stays readable at 1920px.
- [ ] The written check record is committed under `docs/`.
