# Epic 4: AWS Infrastructure and Server Side Rendering Deployment

## JIRA Epic

- **Project:** GC (portfolio-refactor)
- **Issue type:** Epic
- **Ticket:** GC-4
- **Summary:** AWS infrastructure and server side rendering deployment
- **Team:** Dev
- **Assignee:** Unassigned
- **Priority:** Highest
- **Labels:** `cloud`, `aws`, `sam`, `lambda`

## Goal

Deploy the v2 Astro application on AWS Lambda behind CloudFront and API Gateway. The v1 site serves HTML from separate per-page Go Lambda functions, so v2 replaces those with one server side rendering function. Route all traffic to the new origin and retire the v1 functions.

## Scope

### In scope

- **SSR function:** one new server side rendering Lambda function for the Astro build.
- **Zip packaging:** a repeatable script that packages the SSR artifact as a `.zip` file.
- **Gateway routes:** API Gateway routes for every rendered route plus the contact POST route.
- **CDN routing:** CloudFront origin and cache behaviour changes for the new SSR origin.
- **Function retirement:** deprecation and removal of the five v1 serve Lambda functions.
- **IAM roles:** least privilege execution roles for the SSR function.
- **Log groups:** a CloudWatch log group with a retention period for every function.
- **Deployment runbook:** a manual deployment runbook at `docs/deployment.md`.

### Out of scope

- **Contact internals:** the contact function internals belong to Epic 3.
- **Application code:** the Astro application code belongs to Epic 1 and Epic 2.
- **Automated deployment:** GitHub Actions does not deploy, because `PROJECT.md` states deployment is manual through the CLI. Epic 5 covers checks only.
- **Registrar changes:** DNS registrar changes sit outside this Epic.

## Dependencies

- **Blockers:** GC-1 supplies the adapter build artifact. GC-3 supplies the contact function.
- **Blocks:** none.

## Current v1 Infrastructure

The v1 stack lives in `../portfolio/template.yaml`. The v2 stack lives in `deployment.yaml`. The two files differ in one line only: the API access log group name is `acamoprjct-Api-Access-Logs-${ApiStageName}` in v1 and `placeholder-${ApiStageName}` in v2.

Both stacks declare four parameters:

- **Stage name:** `ApiStageName` with allowed values `Dev`, `Test`, `Prod`, and `LATEST`.
- **Service email:** `ServiceEmailAddress` for the SES sender address.
- **Service ARN:** `ServiceEmailAddressArn` for the SES identity ARN.
- **Admin email:** `AdminEmailAddress` for admin notifications.

Both stacks share one `Globals` block. `Globals.Api.Cors.AllowOrigin` is `"'*'"`, and `Globals.Api.BinaryMediaTypes` is `~1`. Both stacks declare `BinaryMediaTypes: ~1` again on the API resource.

The API resource is `ApiGatewayDeployment`, an `AWS::Serverless::Api` with `StageName` from `ApiStageName`. It writes access logs to `ApiAccessLogGroup`, which sets `RetentionInDays: 365`. It sets `Auth.ApiKeyRequired` to false. It depends on `ApiCWLRoleArn`, an `AWS::ApiGateway::Account` that points at `ApiAccessLogsCloudWatchRole`.

The v1 stack declares six Lambda functions, all with `Runtime: go1.x` and `Timeout: 10`:

- **`index`:** serves path `/` from `exec/serve/index.zip`.
- **`photography`:** serves path `/photography` from `exec/serve/photography.zip`.
- **`about`:** serves path `/about` from `exec/serve/about.zip`.
- **`resources`:** serves path `/resources` from `exec/serve/resources.zip`.
- **`contact`:** serves path `/contact` from `exec/serve/contact.zip`.
- **`contactSubmit`:** serves path `/contact/submit` with method `post` from `exec/contact/contactSubmit.zip`.

The five functions `index`, `photography`, `about`, `resources`, and `contact` share the execution role `ServeHtmlExecutionRole` and the policy `ServeHtmlLogsPolicy`. That policy allows `logs:CreateLogGroup`, `logs:CreateLogStream`, and `logs:PutLogEvents` on `Resource: '*'`.

`contactSubmit` uses `EmailExecutionRole` and `EmailSESPolicy`. That policy allows `ses:SendEmail` on `Resource: '*'`. The stack exposes one output, `Endpoint`, built from `ApiGatewayDeployment` and `ApiStageName`.

Resource disposition for this Epic:

- **Retained unchanged:** `ApiGatewayDeployment`, `ApiAccessLogGroup`, `ApiCWLRoleArn`, `ApiAccessLogsCloudWatchRole`, `contactSubmit`, `EmailExecutionRole`, and `EmailSESPolicy`.
- **Retained and edited:** `Globals.Api.Cors.AllowOrigin`, tightened from `"'*'"` to the production origins. `EmailSESPolicy` resource scope is tightened to the verified SES identity.
- **Replaced:** `ServeHtmlExecutionRole` and `ServeHtmlLogsPolicy` are replaced by a dedicated SSR execution role with a log group ARN scope instead of `Resource: '*'`.
- **Deprecated and removed:** the five serve functions `index`, `photography`, `about`, `resources`, and `contact`, together with their API events on paths `/`, `/photography`, `/about`, `/resources`, and `/contact`.
- **Added:** one SSR Lambda function, its execution role, its log group, and one CloudFront origin.

Neither `deployment.yaml` nor `../portfolio/template.yaml` declares a CloudFront distribution or an S3 bucket. The source is silent on the distribution ID, the S3 bucket name, the ACM certificate ARN, and the production hostname beyond the live site `https://gcodes.io` named in `PROJECT.md`. This Epic adds those values as stack parameters. The source is also silent on the Node.js runtime version for the SSR function, so the runtime choice requires documentation in the runbook.

The source leaves the Lambda packaging section of `PROJECT.md` empty. `PROJECT.md` states only that `@astro-aws/adapter` is the SSR adapter. The zip packaging step below therefore defines the packaging contract for this project.

## Epic Acceptance Criteria

- **Production domain:** the v2 site renders over HTTPS from the production domain.
- **Route parity:** every v1 route resolves on the SSR function for paths `/`, `/photography`, `/about`, `/resources`, and `/contact`.
- **Contact intact:** the contact POST route at `/contact/submit` still accepts a submission and sends email.
- **V1 removed:** the five v1 serve Lambda functions `index`, `photography`, `about`, `resources`, and `contact` no longer appear in the deployed stack.
- **No wildcard resources:** no Lambda function execution policy grants SES or S3 permissions on `Resource: '*'`.
- **Logging coverage:** every function in the stack has a CloudWatch log group with an explicit retention period.
- **Documented deploy:** the stack deploys from the CLI command sequence recorded in `docs/deployment.md`.

## Work Items

### Task: Add the SSR Lambda function and its IAM role to deployment.yaml

- **Ticket:** GC-34

**Description**

Add a single Lambda function that runs the Astro server build. The function replaces the per-page serving done today by `index`, `photography`, `about`, `resources`, and `contact`. It joins `contactSubmit` in the same stack.

**Requirements**

- **Function type:** declare the function as `AWS::Serverless::Function` in `deployment.yaml`.
- **Runtime:** choose the Node.js runtime supported by `@astro-aws/adapter` and record the choice in `docs/deployment.md`.
- **Execution role:** create a dedicated role assuming `lambda.amazonaws.com` only.
- **Log scope:** scope the log policy to the SSR function's own log group ARN.
- **Log actions:** allow only `logs:CreateLogStream` and `logs:PutLogEvents` on the SSR log group.
- **Limits:** set an explicit `Timeout` and `MemorySize`.
- **Environment:** pass non-secret configuration as environment variables only.
- **Template validity:** keep the template valid for `sam validate`.

**Acceptance Criteria**

- [ ] `sam validate` passes against `deployment.yaml`.
- [ ] The function declares an explicit `Timeout` value.
- [ ] The function declares an explicit `MemorySize` value.
- [ ] The execution role policy grants log write actions on the SSR log group ARN only.
- [ ] The runtime choice and its version appear in `docs/deployment.md`.
- [ ] No secret value appears in the template or in an environment variable.

### Task: Package the SSR build artifact as a zip file

- **Ticket:** GC-35

**Description**

Add a repeatable script that produces the deployment `.zip` from the `@astro-aws/adapter` build output. `PROJECT.md` states the Lambda functions are packaged as `.zip` files. The existing Go functions use `exec/serve/*.zip` and `exec/contact/contactSubmit.zip`.

**Requirements**

- **Single command:** expose one script command that builds and packages the SSR artifact.
- **Adapter output:** package the directory the adapter writes, not the whole repository.
- **CodeUri match:** point the SSR function `CodeUri` at the script output path.
- **Reproducibility:** clear the output directory before packaging so runs do not stack files.
- **Ignore rules:** exclude `node_modules` and source maps from the archive.
- **Size check:** fail the script when the archive exceeds the Lambda zip limit.

**Acceptance Criteria**

- [ ] One documented command produces the deployment `.zip`.
- [ ] The archive size stays under the 50 MB Lambda zip upload limit.
- [ ] The function `CodeUri` matches the script output path exactly.
- [ ] Two consecutive runs produce identical archive contents.
- [ ] The script exits non-zero when the archive exceeds the size limit.

### Task: Configure API Gateway routes for the SSR function

- **Ticket:** GC-36

**Description**

Route every rendered page path to the SSR function on `ApiGatewayDeployment`. Use a proxy integration so new Astro pages need no gateway change. `contactSubmit` keeps the `/contact/submit` POST event.

**Requirements**

- **Proxy integration:** attach the SSR function on a proxy path with a `{proxy+}` resource.
- **Route coverage:** cover the five v2 routes `/`, `/photography`, `/about`, `/resources`, and `/contact`.
- **Root path:** cover the root path separately from the proxy path.
- **Nested paths:** let nested paths such as `/photography/collections` reach the SSR function.
- **Contact POST:** keep the `/contact/submit` `post` event on `contactSubmit` ahead of the proxy.
- **Binary media type:** keep `BinaryMediaTypes` at `~1` so images pass through unmodified.
- **Access logging:** write gateway access logs to `ApiAccessLogGroup`.
- **Log retention:** keep the retention period on the access log group.

**Acceptance Criteria**

- [ ] All five v2 routes return HTML from the SSR function.
- [ ] A nested path resolves on the SSR function without a gateway change.
- [ ] `POST /contact/submit` reaches `contactSubmit`.
- [ ] `ApiGatewayDeployment` keeps `BinaryMediaTypes: ~1`.
- [ ] API access logging is enabled with a defined retention period.
- [ ] Adding a new Astro page needs no change to `deployment.yaml`.

### Task: Update CloudFront origins and cache behaviours

- **Ticket:** GC-37

**Description**

Add the API Gateway endpoint as a CloudFront origin for the SSR function. Point the default cache behaviour at that origin. Neither template declares the distribution, so this task also brings it under recorded configuration. The v1 pages already serve assets from the existing distribution at `https://d2bus5irtau496.cloudfront.net/web/`, which is the origin GC-22 depends on for photos.

**Requirements**

- **New origin:** add the API Gateway stage origin for the SSR function to the distribution.
- **Default behaviour:** route the default cache behaviour to the SSR origin.
- **Origin request policy:** forward the headers the Astro server reads.
- **Static behaviour:** keep an S3 origin with a path pattern for static assets.
- **Photo path:** keep `/web/img/` served from the S3 origin so the GC-22 photo keys resolve unchanged.
- **Recorded values:** record the distribution ID, the S3 bucket name, and the ACM certificate ARN as stack parameters.
- **Long TTL:** cache static assets from S3 with a long TTL.
- **Short TTL:** cap the TTL for rendered HTML responses.
- **Query strings:** forward query strings to the SSR origin.
- **HTTPS only:** redirect plain HTTP viewers to HTTPS.
- **Invalidation:** record the cache invalidation command for deploy steps.

**Acceptance Criteria**

- [ ] Static assets serve from the S3 origin with a long TTL.
- [ ] Rendered HTML caches for a short TTL only.
- [ ] The default cache behaviour targets the SSR origin.
- [ ] Query strings and required headers reach the SSR origin.
- [ ] The cache invalidation step is documented in `docs/deployment.md`.
- [ ] Plain HTTP requests redirect to HTTPS.

### Task: Deprecate the v1 serve Lambda functions

- **Ticket:** GC-38

**Description**

Remove the `index`, `photography`, `about`, `resources`, and `contact` functions and their API events from `deployment.yaml`. Remove them only after the SSR function serves all routes. Keep the old stack reachable until the cutover is verified.

**Requirements**

- **Traffic check:** confirm no live traffic reaches the five serve functions before removal.
- **Cutover order:** deploy the SSR function and routes first, then remove the serve functions.
- **Old stack reachable:** keep the previous stack version deployable until verification passes.
- **Event removal:** remove the five `Api` events on paths `/`, `/photography`, `/about`, `/resources`, and `/contact`.
- **Role cleanup:** remove `ServeHtmlExecutionRole` and `ServeHtmlLogsPolicy` when nothing references them.
- **Changelog entry:** record the removal in the project changelog.
- **Rollback step:** record the rollback command for the cutover.

**Acceptance Criteria**

- [ ] Zero v1 serve functions appear in the deployed stack.
- [ ] No API event remains on the removed paths.
- [ ] `ServeHtmlExecutionRole` and `ServeHtmlLogsPolicy` are gone or unreferenced.
- [ ] The changelog records the removal.
- [ ] A verified rollback step is documented and was exercised once.

### Task: Tighten CORS and security headers

- **Ticket:** GC-39

**Description**

Replace the wildcard origin in `deployment.yaml` with the production origins. Both templates set `Globals.Api.Cors.AllowOrigin` to `"'*'"`. Add security headers at the distribution.

**Requirements**

- **Origin list:** set `AllowOrigin` to the production origins only.
- **Header list:** review `AllowHeaders` and drop unused entries.
- **Method list:** review `AllowMethods` and keep only the used methods.
- **Preflight reject:** return no CORS header for an unlisted origin.
- **Content type options:** add a `nosniff` content type options header.
- **Frame options:** add a frame options header that denies framing.
- **Referrer policy:** add a `strict-origin-when-cross-origin` referrer policy.
- **Content security policy:** add a policy that allows only required sources, including the contact form target.

**Acceptance Criteria**

- [ ] A preflight from an unlisted origin receives no CORS allow header.
- [ ] A preflight from a production origin succeeds.
- [ ] Responses carry a content type options header.
- [ ] Responses carry a frame options header.
- [ ] Responses carry a referrer policy header.
- [ ] Responses carry a content security policy header.
- [ ] No `AllowOrigin: "'*'"` remains in `deployment.yaml`.

### Task: Add CloudWatch log groups with retention for every function

- **Ticket:** GC-40

**Description**

Declare an explicit `AWS::Logs::LogGroup` per function with a retention period. Follow the pattern already used by `ApiAccessLogGroup`, which sets `RetentionInDays: 365`. The v2 log group name uses `placeholder-${ApiStageName}` and needs a real name.

**Requirements**

- **Explicit groups:** declare one `AWS::Logs::LogGroup` per function resource.
- **Naming:** name each group deterministically from the stack and stage.
- **Retention:** set `RetentionInDays` on every group.
- **API group name:** replace `placeholder-${ApiStageName}` with a real name.
- **SSR group:** name the SSR log group to match the role policy ARN scope.
- **Stage separation:** keep stage names distinct so environments do not share logs.

**Acceptance Criteria**

- [ ] Every function in the stack has a declared log group.
- [ ] Every log group sets an explicit `RetentionInDays` value.
- [ ] `ApiAccessLogGroup` no longer uses a `placeholder-` name.
- [ ] The SSR log group ARN matches the resource ARN in the SSR role policy.
- [ ] No log group is left with an infinite retention period.

### Task: Write the manual deployment runbook

- **Ticket:** GC-41

**Description**

Write `docs/deployment.md` with the ordered CLI command sequence. The runbook covers the full path from build to verification. `PROJECT.md` states deployment is manual through the CLI.

**Requirements**

- **Frontend build:** cover the `pnpm` build that produces the adapter output.
- **Zip packaging:** cover the packaging script from the SSR packaging task.
- **Stack deploy:** cover the `sam` deploy command with its parameter values.
- **Cache invalidation:** cover the CloudFront invalidation step.
- **Environment variables:** list every required variable and note `AWS_REGION` from `PROJECT.md`.
- **Secrets:** point at `.env.example` for variable names and never commit secret values.
- **Rollback:** list the rollback commands for a failed deploy.
- **Verification:** list the checks to run after deploy.
- **Stack parameters:** list values for `ApiStageName`, `ServiceEmailAddress`, `ServiceEmailAddressArn`, and `AdminEmailAddress`.
- **Runtime note:** record the SSR runtime choice and version.

**Acceptance Criteria**

- [ ] `docs/deployment.md` gives an ordered command sequence from build to verification.
- [ ] The runbook covers frontend build, zip packaging, stack deploy, and cache invalidation.
- [ ] Every required environment variable is listed.
- [ ] Rollback steps are included.
- [ ] Post deploy verification checks are included.
- [ ] A reviewer with stack access completes the runbook end to end without asking questions.

### Task: Verify the deployed site end to end

- **Ticket:** GC-42

**Description**

Verify the deployed stack against the Epic acceptance criteria. Record the results in a committed verification record. Name the file from the evidence gathered; the source does not fix a filename.

**Requirements**

- **Route sweep:** request every route and record the status and body source.
- **Contact POST:** submit the contact form and confirm delivery.
- **TLS check:** confirm a valid certificate and an HTTPS redirect.
- **Header check:** record the response security headers from the distribution.
- **Cache check:** record static and HTML cache hit ratio and TTLs.
- **Log check:** read the CloudWatch logs for errors and unhandled exceptions.
- **Retirement check:** confirm the five v1 serve functions are absent from the stack.
- **Policy check:** confirm no policy grants SES or S3 on `Resource: '*'`.
- **Record commit:** commit the verification record under `docs/`.

**Acceptance Criteria**

- [ ] Every route returns the expected status and renders from the SSR function.
- [ ] The contact POST delivers email to the admin address.
- [ ] The production domain serves over HTTPS with a valid certificate.
- [ ] Response security headers match the distribution configuration.
- [ ] Static assets show a high cache hit ratio.
- [ ] CloudWatch logs show no errors for the verification window.
- [ ] The verification record is committed under `docs/`.
