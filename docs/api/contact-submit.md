# Contact submission API

This document is the contract for `POST /contact/submit`. The frontend contact
form (Epic 2, GC-2) and the Go handler (`backend/internal/contact`) both
implement it.

## Endpoint

| Item             | Value                                         |
| ---------------- | --------------------------------------------- |
| Method           | `POST`, and `OPTIONS` for the preflight       |
| Path             | `/contact/submit`                             |
| Base URL         | the site origin, through the distribution     |
| Authentication   | None                                          |
| Request body     | JSON object                                   |
| Response body    | JSON object                                   |
| Rate limit scope | Per caller, set by the abuse controls (GC-29) |

The form posts to `https://gcodes.io/contact/submit`: the site origin, which the
distribution serves from its own `/contact/submit` cache behaviour and forwards
to the API stage without caching. The request is same-origin, so the security
policy the distribution sets on every response allows it as it is.

`Outputs.Endpoint` and the `api.gcodes.io` custom domain answer the same handler
cross-origin. A caller on that path needs its origin on the `AllowedOrigins`
parameter of `deployment.yaml`, as the CORS section below describes. The site's
own form is not such a caller, so the allow list carries the site origins for
direct callers and for local development only.

`GET`, `HEAD`, `PUT`, `PATCH` and `DELETE` answer `405`. The gateway routes only
`POST` and `OPTIONS` to this function, so the guard in the handler is the
function's own contract rather than the deployed one.

## Request

The request body must declare `Content-Type: application/json`. A request with
any other media type, a missing header included, returns `415`.

Unknown fields are rejected with `400`. Field names match without regard to
case, and the documented spelling is lower case.

### Request fields

| Field      | Type   | Required | Limit      | Notes                                                |
| ---------- | ------ | -------- | ---------- | ---------------------------------------------------- |
| `email`    | string | Yes      | 254 chars  | Mailbox address of the submitter. Reply-to address.  |
| `subject`  | string | Yes      | 200 chars  | Short summary of the message.                        |
| `message`  | string | Yes      | 5000 chars | Body of the message.                                 |
| `honeypot` | string | No       | none       | Must be empty for a human submission. Not validated. |

### Limits and normalisation

- **Trimming:** the server trims leading and trailing whitespace from every
  field before validation, and sends the trimmed values in the email.
- **Length:** every limit counts Unicode code points of the trimmed value.
- **Required fields:** a value that is empty after trimming counts as missing.
- **Email format:** the address must be a bare mailbox address, with no display
  name, and the domain must contain a dot.
- **Request body size:** a body larger than 32768 bytes returns `413`. The body
  cap, not a field limit, bounds the `honeypot` value.
- **Honeypot:** the field is not validated. A filled honeypot marks a script,
  so the submission is accepted before validation runs.

### Request example

```json
{
  "email": "visitor@example.com",
  "subject": "Photography session",
  "message": "Hello, I would like to book a session in March.",
  "honeypot": ""
}
```

## Timeout budget

The `contactSubmit` function in `deployment.yaml` sets `Timeout: 10`. The budget
for one submission, from the API Gateway request to the response, is 10 seconds.

| Stage                   | Budget |
| ----------------------- | ------ |
| Request read and decode | 1 s    |
| Validation              | 1 s    |
| SES `SendEmail` attempt | 8 s    |
| Response write          | 1 s    |

The handler sends one SES request per submission. It holds no retry loop,
because the remaining budget after a failed attempt is too small for one.

## Response

Every response body carries `success` and `message`. `success` is `true` only
for `200`. `message` states the outcome: the success message on a `200`, and the
class of error the status code reports on any other status. The detail of a
failure belongs in `errors` and in the server log, not in `message`.

Visitor-facing copy is the form's own business (GC-33). This API reports the
outcome and the field errors, so the copy can change without a contract change.

### Status codes and messages

| Status | `message`                   | Condition                                                                                             |
| ------ | --------------------------- | ----------------------------------------------------------------------------------------------------- |
| `200`  | `request succeeded`         | The email was accepted by SES, or the honeypot field was filled.                                      |
| `400`  | `invalid request`           | The body is not valid JSON, holds an unknown field, holds a wrongly typed field, or fails validation. |
| `405`  | `method not allowed`        | The method is neither `POST` nor `OPTIONS`. The response carries an `Allow` header.                   |
| `413`  | `request body is too large` | The request body is larger than 32768 bytes.                                                          |
| `415`  | `unsupported media type`    | `Content-Type` is not `application/json`.                                                             |
| `429`  | `too many requests`         | The caller exceeded the rate limit. Enforced by the abuse controls (GC-29).                           |
| `502`  | `email delivery failed`     | SES did not accept the email. The visitor may retry the submission.                                   |

A filled `honeypot` returns `200` with the success body and sends no email,
whatever the other fields hold. The check runs before validation, so a bot
learns nothing about the traps it hit.

### Success body

`200 OK`

```json
{
  "success": true,
  "message": "request succeeded"
}
```

### Field error body

`400 Bad Request`

`errors` carries one entry per invalid field. A response for a reason that is
not a field, such as a `413` or a `502`, carries no `errors` field.

```json
{
  "success": false,
  "message": "invalid request",
  "errors": [
    {
      "field": "email",
      "message": "Enter a valid email address."
    },
    {
      "field": "message",
      "message": "Message is required."
    }
  ]
}
```

Field error messages:

| Field     | Message                                     |
| --------- | ------------------------------------------- |
| `email`   | `Email is required.`                        |
| `email`   | `Enter a valid email address.`              |
| `email`   | `Email must be 254 characters or fewer.`    |
| `subject` | `Subject is required.`                      |
| `subject` | `Subject must be 200 characters or fewer.`  |
| `message` | `Message is required.`                      |
| `message` | `Message must be 5000 characters or fewer.` |

A body that cannot be decoded returns `400` with `invalid request` and no
`errors` entry, except for a field that holds a value of the wrong type:

| Condition                                 | Response                                        |
| ----------------------------------------- | ----------------------------------------------- |
| Empty body                                | `400`, `invalid request`                        |
| Unknown field                             | `400`, `invalid request`                        |
| Any other malformed JSON                  | `400`, `invalid request`                        |
| Body that is not a JSON object            | `400`, `invalid request`                        |
| Known field holding a value of wrong type | `400`, `invalid request` and one `errors` entry |

Field error body for a wrongly typed field:

```json
{
  "success": false,
  "message": "invalid request",
  "errors": [
    {
      "field": "subject",
      "message": "Must be a string."
    }
  ]
}
```

### Rate limit body

`429 Too Many Requests`

```json
{
  "success": false,
  "message": "too many requests",
  "retryAfterSeconds": 60
}
```

The response carries the same value in a `Retry-After` header.

### Server error body

`502 Bad Gateway`

```json
{
  "success": false,
  "message": "email delivery failed"
}
```

The body carries no detail about the SES failure. The failure is logged with the
SES error code only, and the submitter content never reaches the log.

### Body for `413` and `415`

`413 Payload Too Large`

```json
{
  "success": false,
  "message": "request body is too large"
}
```

`415 Unsupported Media Type`

```json
{
  "success": false,
  "message": "unsupported media type"
}
```

## Limits summary

| Limit             | Value   |
| ----------------- | ------- |
| `email` length    | 254     |
| `subject` length  | 200     |
| `message` length  | 5000    |
| Request body size | 32768 B |
| Function timeout  | 10 s    |

The submission rate limit is owned by the abuse controls (GC-29). The `429`
body and the `Retry-After` header carry its value in `retryAfterSeconds`.

## CORS

The handler owns the CORS response headers. API Gateway carries one origin
string per stage and cannot reject an unlisted origin, so a preflight is routed
to the handler, which answers it from the allow list.

| Header                             | Value                                           |
| ---------------------------------- | ----------------------------------------------- |
| `Access-Control-Allow-Origin`      | the listed origin the request named, lower case |
| `Access-Control-Allow-Methods`     | `POST, OPTIONS`, on a preflight response        |
| `Access-Control-Allow-Headers`     | `Content-Type`, on a preflight response         |
| `Access-Control-Max-Age`           | `600`, on a preflight response                  |
| `Access-Control-Allow-Credentials` | never sent                                      |
| `Vary`                             | `Origin`                                        |

`Access-Control-Allow-Credentials` is absent because the form sends no cookie,
and a wildcard origin could not pair with it in any case. `Access-Control-Max-Age`
spares a browser a second preflight for the same submission; the default of five
seconds would send one before every submission.

The allow list comes from the `AllowedOrigins` parameter of `deployment.yaml`,
through the `ALLOWED_ORIGINS` environment variable of the `contactSubmit`
function. The parameter is the single source of truth: the handler refuses to
start when the list is empty, when it holds the wildcard, and when an entry is
not a scheme and a host. Each entry is compared lower case and trimmed, because
that is the form a browser serializes an origin in. An entry that carries a
trailing slash, a path, a query or a fragment would match no request, so the
function fails at startup rather than refusing every submission.

Outcomes:

- **Preflight from a listed origin:** `204` with the headers above and no body.
- **Preflight from an origin that is not listed, or from no origin at all:**
  `403` with the `origin not allowed` body and no CORS header.
- **Submission from a listed origin:** processed, and the response names the
  origin.
- **Submission from an origin that is not listed:** processed, with no CORS
  header, so the browser withholds the response from the page.

## Related

- `backend/internal/contact` holds the model, the validation, and the handler.
- `backend/pkg/httpapi` holds the decoding and response helpers.
- `backend/pkg/sesmail` holds the SES sender.
