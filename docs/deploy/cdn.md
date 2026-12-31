# Deployment notes

`deployment.yaml` holds the whole stack: the API Gateway stage, the Lambda
functions, and the CloudFront distribution. Deploy it with the SAM CLI from the
repository root, in `us-east-1`, because the distribution certificate lives in
that region.

```sh
sam validate --template deployment.yaml
sam build --template deployment.yaml
sam deploy --template-file .aws-sam/build/template.yaml --guided
```

## Stack parameters

| Parameter                | Value                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------ |
| `ApiStageName`           | `Dev`, `Test`, `Prod` or `LATEST`. It names the stage, the log groups and the deployed function names. |
| `ApiDomainName`          | Custom domain of the API stage, which carries the TLS 1.2 security policy.                             |
| `ApiCertificateArn`      | ACM certificate ARN for `ApiDomainName`.                                                               |
| `SiteDomainName`         | Public domain the distribution serves.                                                                 |
| `SiteCertificateArn`     | ACM certificate ARN for `SiteDomainName`, in `us-east-1`.                                              |
| `StaticBucketName`       | S3 bucket of the static assets and the photo keys under `/web/img/`.                                   |
| `AllowedOrigins`         | Comma separated origins the contact form may call from. Single source of the CORS allow list.          |
| `ServiceEmailAddress`    | Verified SES address the contact function sends from.                                                  |
| `ServiceEmailAddressArn` | ARN of that identity. `ses:SendEmail` is scoped to it.                                                 |
| `AdminEmailAddress`      | Address that receives the contact notifications.                                                       |

Every ARN default in the template is a placeholder. Set each one at deploy time;
a deploy with a placeholder grants a permission to an identity that does not
exist and fails at the first send.

## Cache invalidation

The distribution holds rendered pages for at most 300 seconds and static assets
for a year, so a deploy needs an invalidation of the rendered paths. Read the
distribution ID from the stack output:

```sh
DISTRIBUTION_ID=$(aws cloudformation describe-stacks \
  --stack-name portfolio \
  --query 'Stacks[0].Outputs[?OutputKey==`DistributionId`].OutputValue' \
  --output text)

aws cloudfront create-invalidation \
  --distribution-id "${DISTRIBUTION_ID}" \
  --paths '/*'
```

A static asset upload needs the changed keys only:

```sh
aws cloudfront create-invalidation \
  --distribution-id "${DISTRIBUTION_ID}" \
  --paths '/web/img/*'
```

`aws cloudfront wait invalidation-completed --distribution-id "${DISTRIBUTION_ID}" --id <invalidation-id>`
blocks until the invalidation lands, which is the last step of a deploy that
follows an invalidation.

## What the distribution serves

CloudFront picks the longest matching path pattern, so the two cache behaviours
win over the default wherever they apply.

| Path              | Origin            | Methods                          | Cached                                           |
| ----------------- | ----------------- | -------------------------------- | ------------------------------------------------ |
| `/contact/submit` | API Gateway stage | `GET`, `HEAD`, `OPTIONS`, `POST` | Never. The response varies by request `Origin`.  |
| `/web/img/*`      | S3 bucket         | `GET`, `HEAD`, `OPTIONS`         | Up to a year. A key changes when the asset does. |
| every other path  | API Gateway stage | reads only                       | Up to 300 seconds.                               |

The default behaviour answers reads only. The one write the site makes is the
contact submission, which has a behaviour of its own, so a `PUT` or `DELETE`
against any other path is refused at the edge instead of travelling to the
function.

## Security headers and the security policy

`SiteResponseHeadersPolicy` overrides the value of every header it sets, on
rendered pages and on static assets alike. The policy it publishes is
`default-src 'self'` with every directive the site needs spelled out: the site
reads and posts to itself, imports no script, style, font or frame from another
host, and the photo assets are served from the site domain under `/web/img/`.

Two consequences are worth knowing before a change lands:

- **A photo on another host is blocked.** `img-src` lists `'self'` and `data:`
  only, so GC-22 has to point the asset host variable at the site domain. A
  browser refuses an image from the CloudFront host name itself without an
  error the page can see, so the failure is a silently missing photo.
- **No inline style is allowed.** The six built pages carry one external
  stylesheet and no style block and no style attribute, which is what
  `style-src 'self'` rests on. A component that inlines its own style would
  need its hash in the policy rather than `'unsafe-inline'`.

`script-src` still carries `'unsafe-inline'` for the one inline script the build
emits, the Starwind theme bootstrap. GC-66 hashes that script so the directive
can drop the allowance.

The form posts to `https://gcodes.io/contact/submit`, so a submission is
same-origin and the allow list of the contact function serves direct callers
alone. See `docs/api/contact-submit.md` for that contract.

## Health of the distribution

| Check                                                | Command                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Rendered page resolves through the SSR function      | `curl -sSI https://gcodes.io/ \| head -n 1`                                                                   |
| A nested path resolves through the same function     | `curl -sSI https://gcodes.io/about \| head -n 1`                                                              |
| Photo keys resolve from the S3 origin                | `curl -sSI https://gcodes.io/web/img/photo/ \| head -n 1`                                                     |
| Contact preflight from a listed origin is allowed    | `curl -sS -X OPTIONS -H 'Origin: https://gcodes.io' -D- -o /dev/null https://gcodes.io/contact/submit`        |
| Contact preflight from an unlisted origin is refused | `curl -sS -X OPTIONS -H 'Origin: https://evil.example.com' -D- -o /dev/null https://gcodes.io/contact/submit` |
