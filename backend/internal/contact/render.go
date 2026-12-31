package contact

import (
	"bytes"
	"fmt"
	"html/template"
	"strings"
)

// EmailSubject is the fixed subject line of the admin notification.
const EmailSubject = "gcodes.io | New Contact Request"

// htmlBody renders the admin notification. html/template escapes the submitter
// text, so markup in a submission shows as text.
var htmlBody = template.Must(template.New("contact").Parse(`<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;font-family:system-ui,-apple-system,sans-serif;line-height:1.5">
    <h1 style="font-size:18px;margin:0 0 16px">New Contact Request</h1>
    <p style="margin:0 0 8px"><strong>From:</strong> {{.Email}}</p>
    <p style="margin:0 0 8px"><strong>Subject:</strong> {{.Subject}}</p>
    <p style="margin:0 0 8px"><strong>Message:</strong></p>
    <pre style="margin:0;white-space:pre-wrap;font-family:inherit">{{.Message}}</pre>
  </body>
</html>
`))

// RenderText trims the submission and returns the plain text body of the admin
// notification.
func RenderText(submission Submission) string {
	return renderText(submission.Normalized())
}

// renderText returns the plain text body of a normalized submission.
func renderText(normalized Submission) string {
	var body strings.Builder
	body.WriteString("From: " + normalized.Email + "\n")
	body.WriteString("Subject: " + normalized.Subject + "\n")
	body.WriteString("Message: " + normalized.Message + "\n")

	return body.String()
}

// RenderHTML trims the submission and returns the HTML body of the admin
// notification.
func RenderHTML(submission Submission) (string, error) {
	return renderHTML(submission.Normalized())
}

// renderHTML returns the HTML body of a normalized submission.
func renderHTML(normalized Submission) (string, error) {
	var body bytes.Buffer

	if err := htmlBody.Execute(&body, normalized); err != nil {
		return "", fmt.Errorf("contact.RenderHTML: %w", err)
	}

	return body.String(), nil
}
