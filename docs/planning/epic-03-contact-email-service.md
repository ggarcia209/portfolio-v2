# Epic 3: Go Contact Form Email Service

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
- **Ticket:** GC-3
- **Summary:** Go contact form email service
- **Team:** Dev
- **Assignee:** Unassigned
- **Priority:** High
- **Labels:** `backend`, `go`, `lambda`

## Goal

Deliver the Go backend that accepts contact form submissions and delivers them by email. The v1 service already sends mail through Amazon SES from a Lambda behind API Gateway, so v2 refactors that service rather than starting over. Validate base data models and validation logic before the handler, per the inductive proof test-driven development rule.

## Scope

### In scope

- **API contract:** the `POST /contact/submit` request and response shapes.
- **Data model:** the submission model and its validation rules.
- **Refactor:** the v1 handler and utilities moved into the v2 module layout.
- **Delivery:** SES email with plain text and HTML bodies.
- **Abuse controls:** a honeypot field, per-IP rate limiting, and a body size cap.
- **CORS:** origins restricted to the site origins.
- **Infrastructure:** the SAM function and its IAM role.
- **Tests:** Go unit tests covering the validation and handler packages.
- **Local run:** a harness that runs the handler without AWS credentials.

### Out of scope

- **Form UI:** the contact page belongs to Epic 2.
- **SSR and routing:** the SSR Lambda and CloudFront routing belong to Epic 4.
- **CI workflows:** GitHub Actions belongs to Epic 5.
- **v1 serve functions:** the per-page Go serve functions are deprecated in Epic 4.

## Dependencies

- **Blockers:** none.
- **Blocks:** GC-4 packages the function, and GC-21 binds the form to the API contract.

## Current v1 Behaviour

The v1 handler is `../portfolio/service/contact/contact.go`. It exposes `POST /contact/submit` through `github.com/apex/gateway`, reads a JSON body with the fields `email`, `subject`, and `message`, and calls `sesops.SendContactRequest` from `../portfolio/service/util/sesops/email.go`. Addresses come from the `SES_SERVICE_EMAIL_ADDRESS` and `SES_ADMIN_EMAIL_ADDRESS` environment variables, matching the `contactSubmit` function in `deployment.yaml`.

Known gaps to close in v2:

- **No field validation:** the handler checks the JSON types only. It never validates the email format and never caps a field length.
- **No Go module file:** no `go.mod` exists in the v1 repository, so the module layout needs to be established.
- **No tests:** no `_test.go` file exists in the v1 service.
- **Permissive CORS:** `util/httpops` sets `Access-Control-Allow-Origin: *` together with `Access-Control-Allow-Credentials: true`. That combination is invalid, and `deployment.yaml` also sets the global origin to `*`.
- **No abuse controls:** no rate limit, no body size cap, and no honeypot field exist.

## Epic Acceptance Criteria

- **Test gate:** `go test ./...` passes with at least 80 percent coverage on the handler and validation packages.
- **Static checks:** `go vet ./...` and the Go linter pass.
- **Success path:** a valid submission delivers one email through SES and returns 200.
- **Validation path:** an invalid submission returns 400 with a field level error list.
- **SES failure path:** a failed SES call returns 502 and logs the cause without personal data.
- **Environment contract:** the function reads `SES_SERVICE_EMAIL_ADDRESS` and `SES_ADMIN_EMAIL_ADDRESS`, matching `deployment.yaml`.
- **CORS hygiene:** the wildcard origin and the credentials combination are both gone.

## Work Items

### Task: Define the contact submission API contract

- **Ticket:** GC-25

**Description**

Specify `POST /contact/submit` before writing any Go code. Write the contract to `docs/api/contact-submit.md` so Epic 2 can bind the form to it.

**Requirements**

- **Request shape:** the `email`, `subject`, and `message` fields, plus the optional honeypot field.
- **Response shapes:** one success body, one field error body, one rate limit body, and one server error body.
- **Status codes:** 200, 400, 413, 415, 429, and 502, each with its condition.
- **Limits:** a maximum length per field and a maximum request body size.
- **Content type:** require `application/json` and return 415 otherwise.

**Acceptance Criteria**

- [ ] The document carries a field table with type, required flag, and limit per field.
- [ ] The document carries one request example and one response example per outcome.
- [ ] The timeout budget matches the `contactSubmit` timeout in `deployment.yaml`.
- [ ] Epic 2 can bind the form to the contract with no open question.

### Task: Implement the contact request data model and validation

- **Ticket:** GC-26

**Description**

Define the submission model and a pure validation function that returns a field level error list. Validation runs before any SES call.

**Requirements**

- **Required fields:** email, subject, and message must all be present after whitespace trimming.
- **Email format:** reject a malformed address.
- **Length caps:** enforce the limits from the API contract.
- **Purity:** the validation function performs no IO so it stays directly testable.
- **Error shape:** return a list of field name and message pairs.

**Acceptance Criteria**

- [ ] Each field has a table driven unit test covering the valid case and each invalid case.
- [ ] A submission with two invalid fields returns both errors.
- [ ] Whitespace-only values count as missing.
- [ ] No SES call happens when validation fails.

### Task: Refactor the v1 contact service into the v2 module layout

- **Ticket:** GC-27

**Description**

Move the v1 handler and the reusable helpers into the v2 repository with clear package boundaries. Create the `go.mod` the v1 repository lacks.

**Requirements**

- **Module file:** create `go.mod` with the module path and a pinned Go version.
- **Package boundaries:** one package per concern, with the HTTP helpers and the SES helpers as separate re-usable packages.
- **No hidden coupling:** no package reads another package's internal state.
- **Re-use:** extract the helpers rather than copying them, so Epic 4 reuses them where it can.

**Acceptance Criteria**

- [ ] `go build ./...` and `go test ./...` pass after the move.
- [ ] The `go.mod` file pins the Go version.
- [ ] The HTTP and SES helpers live in their own packages with no duplicated code.
- [ ] The v1 handler logic is preserved in behaviour, including the `DisallowUnknownFields` decode.

### Task: Implement SES email delivery with text and HTML bodies

- **Ticket:** GC-28

**Description**

Render a plain text body and an HTML body from the validated submission, then send through SES. Put the SES client behind an interface so tests can substitute it.

**Requirements**

- **Addresses:** the sender and the admin recipient come from the environment variables.
- **Reply-to:** set the submitter address as the reply-to address.
- **Bodies:** build one plain text body and one HTML body from the submission.
- **Escaping:** escape the submitter text before it reaches the HTML body.
- **Failure handling:** wrap the SES error with enough context to diagnose it.

**Acceptance Criteria**

- [ ] A mocked SES interface test covers the success path.
- [ ] A mocked SES interface test covers the failure path.
- [ ] The reply-to address equals the submitter address.
- [ ] Submitter text containing HTML markup renders as text, not markup.
- [ ] No submitter text reaches the log output.

### Task: Add abuse controls to the submission handler

- **Ticket:** GC-29

**Description**

Add a honeypot field, per-IP rate limiting, and a request body size cap to the handler. These controls run before validation work begins.

**Requirements**

- **Honeypot:** a hidden field that a human leaves empty. Accept a filled honeypot silently with 200 and send no mail.
- **Rate limit:** cap submissions per source IP in a short window and return 429 above the cap.
- **Body cap:** limit the request body read and return 413 above the cap.
- **Logging:** keep personal data out of log output on every path.

**Acceptance Criteria**

- [ ] A filled honeypot returns 200 and sends no mail.
- [ ] A request above the rate limit returns 429.
- [ ] A request above the body cap returns 413.
- [ ] Each control has at least one unit test.
- [ ] No log line contains an email address or message body.

### Task: Restrict CORS to the production origins

- **Ticket:** GC-30

**Description**

Replace the wildcard origin in both the handler helper and `deployment.yaml`. Keep the allowed origin list in one place.

**Requirements**

- **Allowed origins:** allow the site origins only.
- **Methods:** allow `POST` and `OPTIONS`.
- **Headers:** allow `Content-Type`.
- **Credentials:** remove `Access-Control-Allow-Credentials` unless a credentialed request is required, because a wildcard origin cannot pair with it.
- **Template change:** record the `deployment.yaml` global `AllowOrigin` change as part of this task.

**Acceptance Criteria**

- [ ] A preflight request from an allowed origin returns the matching origin.
- [ ] A preflight request from an unlisted origin is rejected.
- [ ] No wildcard origin remains in the handler helper or in `deployment.yaml`.
- [ ] The origin list has a single source of truth.

### Task: Define the SAM function and least privilege IAM role

- **Ticket:** GC-31

**Description**

Add the contact function to `deployment.yaml` and scope its mail permission to the verified SES identity. The v1 template grants `ses:SendEmail` on `Resource: '*'`.

**Requirements**

- **Function:** the `contactSubmit` function with its `POST /contact/submit` event, on a supported Go runtime.
- **Permissions:** an inline policy granting `ses:SendEmail` on the verified identity ARN, not a wildcard.
- **Configuration:** the two SES environment variables from the `ServiceEmailAddress` and `AdminEmailAddress` parameters.
- **Logging:** an explicit log group with a retention period and the permissions to write to it.

**Acceptance Criteria**

- [ ] `sam validate` passes.
- [ ] The policy names the specific SES identity ARN.
- [ ] No policy in the stack grants SES on `Resource: '*'`.
- [ ] The function timeout matches the API contract timeout budget.

### Task: Add a local test harness for the contact service

- **Ticket:** GC-32

**Description**

Provide a way to run the handler locally without AWS credentials. The SES client interface makes this possible.

**Requirements**

- **Substitute client:** a fake SES client that records the email it would send.
- **Command:** one documented command that starts the handler locally.
- **Documentation:** the command goes in the repository README.
- **Safety:** the harness never calls the real SES service.

**Acceptance Criteria**

- [ ] The documented command starts the handler locally and answers `POST /contact/submit`.
- [ ] A local submission prints the rendered email bodies and sends nothing.
- [ ] The harness requires no AWS credentials.

### Story: As a visitor, I want clear feedback after I submit the contact form so that I know my message was sent.

- **Ticket:** GC-33

**Description**

As a visitor, I want clear feedback after I submit the contact form so that I know my message was sent. Each outcome maps to one message a person can act on. The JIRA summary for this story is the full "As a..." sentence as written above.

**Requirements**

- **Success message:** return 200 with a `success` flag and a message that confirms delivery.
- **Field errors:** return 400 with a field level error list the form can render next to each field.
- **Limit messages:** return 429 and 413 with a message that tells the visitor to wait or shorten the message.
- **Server error message:** return 502 with a message that offers an alternative contact route, matching the v1 fallback text.
- **Response time:** answer within the `contactSubmit` timeout from `deployment.yaml`.

**Acceptance Criteria**

- [ ] A 200 response carries `success: true` and a confirmation message.
- [ ] A 400 response carries one entry per invalid field.
- [ ] The 429 and 413 responses each carry a distinct human readable message.
- [ ] The 502 response offers the alternative contact route.
- [ ] A normal response returns well inside the function timeout.
