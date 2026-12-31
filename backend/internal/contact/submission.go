// Package contact holds the contact submission model, its validation, the admin
// notification, and the HTTP handler of POST /contact/submit.
package contact

import "strings"

// Field names of the validated request fields. They match the field error
// entries of docs/api/contact-submit.md.
const (
	FieldEmail   = "email"
	FieldSubject = "subject"
	FieldMessage = "message"
)

// Field limits of the request body. They match docs/api/contact-submit.md and
// count Unicode code points of the trimmed value.
const (
	MaxEmailLength   = 254
	MaxSubjectLength = 200
	MaxMessageLength = 5000
)

// Submission is the contact form request body.
type Submission struct {
	Email    string `json:"email"`
	Subject  string `json:"subject"`
	Message  string `json:"message"`
	Honeypot string `json:"honeypot,omitempty"`
}

// FieldError names one invalid field and why the field is invalid.
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// Normalized returns a copy with the surrounding whitespace trimmed from every
// field.
func (s Submission) Normalized() Submission {
	return Submission{
		Email:    strings.TrimSpace(s.Email),
		Subject:  strings.TrimSpace(s.Subject),
		Message:  strings.TrimSpace(s.Message),
		Honeypot: strings.TrimSpace(s.Honeypot),
	}
}

// Spam reports whether the honeypot field is filled. A filled honeypot marks a
// submission a script sent, so the submission is accepted, validated no
// further, and never sent.
func (s Submission) Spam() bool {
	return isSpam(s.Normalized())
}

// isSpam reports whether the honeypot field of a normalized submission is
// filled.
func isSpam(normalized Submission) bool {
	return normalized.Honeypot != ""
}
