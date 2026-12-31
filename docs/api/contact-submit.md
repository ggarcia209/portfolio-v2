# Contact submission API

This document is the contract for `POST /contact/submit`. The frontend contact
form (Epic 2, GC-2) and the Go handler (`backend/internal/contact`) both
implement it.

## Endpoint

| Item             | Value                                         |
| ---------------- | --------------------------------------------- |
| Method           | `POST`                                        |
| Path             | `/contact/submit`                             |
| Base URL         | `Outputs.Endpoint` from `deployment.yaml`     |
| Authentication   | None                                          |
| Request body     | JSON object                                   |
| Response body    | JSON object                                   |
| Rate limit scope | Per caller, set by the abuse controls (GC-29) |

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
for `200`. `message` is safe to show to the visitor, and it is one of two
values: the success message on `200`, or the failure message on every other
status. The reason for a failure belongs in `errors` and in the server log, not
in `message`.

### Status codes

| Status | Condition                                                                                             |
| ------ | ----------------------------------------------------------------------------------------------------- |
| `200`  | The email was accepted by SES, or the honeypot field was filled.                                      |
| `400`  | The body is not valid JSON, holds an unknown field, holds a wrongly typed field, or fails validation. |
| `413`  | The request body is larger than 32768 bytes.                                                          |
| `415`  | `Content-Type` is not `application/json`.                                                             |
| `429`  | The caller exceeded the rate limit. Enforced by the abuse controls (GC-29).                           |
| `502`  | SES did not accept the email. The visitor may retry the submission.                                   |

A filled `honeypot` returns `200` with the success body and sends no email,
whatever the other fields hold. The check runs before validation, so a bot
learns nothing about the traps it hit.

### Success body

`200 OK`

```json
{
  "success": true,
  "message": "Your message has been sent. I will follow up at the email provided as soon as possible."
}
```

### Field error body

`400 Bad Request`

`errors` carries one entry per invalid field. A response for a reason that is
not a field, such as a `413` or a `502`, carries no `errors` field. The
`message` is the failure message on every status that is not a `200`.

```json
{
  "success": false,
  "message": "On no! Something went wrong! Please contact me on LinkedIn for now.",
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

A body that cannot be decoded returns the failure message and no `errors` entry,
except for a field that holds a value of the wrong type:

| Condition                                 | Response                                      |
| ----------------------------------------- | --------------------------------------------- |
| Empty body                                | `400`, failure message                        |
| Unknown field                             | `400`, failure message                        |
| Any other malformed JSON                  | `400`, failure message                        |
| Body that is not a JSON object            | `400`, failure message                        |
| Known field holding a value of wrong type | `400`, failure message and one `errors` entry |

Field error body for a wrongly typed field:

```json
{
  "success": false,
  "message": "On no! Something went wrong! Please contact me on LinkedIn for now.",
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
  "message": "On no! Something went wrong! Please contact me on LinkedIn for now.",
  "retryAfterSeconds": 60
}
```

The response carries the same value in a `Retry-After` header.

### Server error body

`502 Bad Gateway`

```json
{
  "success": false,
  "message": "On no! Something went wrong! Please contact me on LinkedIn for now."
}
```

The body carries no detail about the SES failure. The failure is logged with the
SES error code only, and the submitter content never reaches the log.

### Body for `413` and `415`

`413 Payload Too Large`

```json
{
  "success": false,
  "message": "On no! Something went wrong! Please contact me on LinkedIn for now."
}
```

`415 Unsupported Media Type`

```json
{
  "success": false,
  "message": "On no! Something went wrong! Please contact me on LinkedIn for now."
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

CORS headers are set by API Gateway from the `Globals.Api.Cors` block in
`deployment.yaml`. The handler sets none. GC-30 narrows the `AllowOrigin` value
to the production origins.

## Related

- `backend/internal/contact` holds the model, the validation, and the handler.
- `backend/pkg/httpapi` holds the decoding and response helpers.
- `backend/pkg/sesmail` holds the SES sender.
