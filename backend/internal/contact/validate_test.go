package contact_test

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
)

// validSubmission returns a submission every field of which is valid.
func validSubmission() contact.Submission {
	return contact.Submission{
		Email:   "visitor@example.com",
		Subject: "Photography session",
		Message: "Hello, I would like to book a session in March.",
	}
}

// repeat returns a string of n copies of value.
func repeat(value string, n int) string {
	return strings.Repeat(value, n)
}

func TestValidateEmail(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name        string
		email       string
		expectMsg   string
		expectField string
	}{
		{
			name:  "valid address",
			email: "visitor@example.com",
		},
		{
			name:  "valid address with plus tag",
			email: "visitor+contact@example.co.uk",
		},
		{
			name:  "valid address with dots and dash",
			email: "first.last@sub-domain.example.com",
		},
		{
			name:      "missing address",
			email:     "",
			expectMsg: contact.MessageEmailRequired,
		},
		{
			name:      "whitespace only address",
			email:     "   ",
			expectMsg: contact.MessageEmailRequired,
		},
		{
			name:      "no at sign",
			email:     "visitor.example.com",
			expectMsg: contact.MessageEmailInvalid,
		},
		{
			name:      "two at signs",
			email:     "visitor@@example.com",
			expectMsg: contact.MessageEmailInvalid,
		},
		{
			name:      "domain without a dot",
			email:     "visitor@example",
			expectMsg: contact.MessageEmailInvalid,
		},
		{
			name:      "domain with a leading dot",
			email:     "visitor@.example.com",
			expectMsg: contact.MessageEmailInvalid,
		},
		{
			name:      "address with a space",
			email:     "visitor name@example.com",
			expectMsg: contact.MessageEmailInvalid,
		},
		{
			name:      "address with a display name",
			email:     "Gil <visitor@example.com>",
			expectMsg: contact.MessageEmailInvalid,
		},
		{
			name:      "address at the limit",
			email:     repeat("a", contact.MaxEmailLength-len("@example.com")) + "@example.com",
			expectMsg: "",
		},
		{
			name:      "address above the limit",
			email:     repeat("a", contact.MaxEmailLength-len("@example.com")+1) + "@example.com",
			expectMsg: contact.MessageEmailTooLong,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			submission := validSubmission()
			submission.Email = tt.email

			fieldErrors := contact.Validate(submission)

			if tt.expectMsg == "" {
				assert.Empty(t, fieldErrors)

				return
			}

			assert.Equal(t, []contact.FieldError{{Field: contact.FieldEmail, Message: tt.expectMsg}}, fieldErrors)
		})
	}
}

func TestValidateSubject(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		subject   string
		expectMsg string
	}{
		{
			name:    "valid subject",
			subject: "Photography session",
		},
		{
			name:    "subject at the limit",
			subject: repeat("a", contact.MaxSubjectLength),
		},
		{
			name:    "subject of emoji at the limit counts code points",
			subject: repeat("📷", contact.MaxSubjectLength),
		},
		{
			name:      "missing subject",
			subject:   "",
			expectMsg: "Subject is required.",
		},
		{
			name:      "whitespace only subject",
			subject:   "\t\n  ",
			expectMsg: "Subject is required.",
		},
		{
			name:      "subject above the limit",
			subject:   repeat("a", contact.MaxSubjectLength+1),
			expectMsg: "Subject must be 200 characters or fewer.",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			submission := validSubmission()
			submission.Subject = tt.subject

			fieldErrors := contact.Validate(submission)

			if tt.expectMsg == "" {
				assert.Empty(t, fieldErrors)

				return
			}

			assert.Equal(t, []contact.FieldError{{Field: contact.FieldSubject, Message: tt.expectMsg}}, fieldErrors)
		})
	}
}

func TestValidateMessage(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		message   string
		expectMsg string
	}{
		{
			name:    "valid message",
			message: "Hello, I would like to book a session in March.",
		},
		{
			name:    "message at the limit",
			message: repeat("a", contact.MaxMessageLength),
		},
		{
			name:    "surrounding whitespace is trimmed before the limit",
			message: "  " + repeat("a", contact.MaxMessageLength) + "  ",
		},
		{
			name:      "missing message",
			message:   "",
			expectMsg: "Message is required.",
		},
		{
			name:      "whitespace only message",
			message:   "   \n\t ",
			expectMsg: "Message is required.",
		},
		{
			name:      "message above the limit",
			message:   repeat("a", contact.MaxMessageLength+1),
			expectMsg: "Message must be 5000 characters or fewer.",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			submission := validSubmission()
			submission.Message = tt.message

			fieldErrors := contact.Validate(submission)

			if tt.expectMsg == "" {
				assert.Empty(t, fieldErrors)

				return
			}

			assert.Equal(t, []contact.FieldError{{Field: contact.FieldMessage, Message: tt.expectMsg}}, fieldErrors)
		})
	}
}

func TestValidateHoneypot(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		honeypot  string
		expectMsg string
	}{
		{
			name:     "empty honeypot",
			honeypot: "",
		},
		{
			name:     "honeypot at the limit",
			honeypot: repeat("a", contact.MaxHoneypotLength),
		},
		{
			name:      "honeypot above the limit",
			honeypot:  repeat("a", contact.MaxHoneypotLength+1),
			expectMsg: "Honeypot must be 100 characters or fewer.",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			submission := validSubmission()
			submission.Honeypot = tt.honeypot

			fieldErrors := contact.Validate(submission)

			if tt.expectMsg == "" {
				assert.Empty(t, fieldErrors)

				return
			}

			assert.Equal(t, []contact.FieldError{{Field: contact.FieldHoneypot, Message: tt.expectMsg}}, fieldErrors)
		})
	}
}

func TestValidateReportsEveryInvalidField(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name         string
		submission   contact.Submission
		expectFields []contact.FieldError
	}{
		{
			name:         "valid submission",
			submission:   validSubmission(),
			expectFields: []contact.FieldError{},
		},
		{
			name: "two invalid fields",
			submission: contact.Submission{
				Email:   "not-an-address",
				Subject: "Photography session",
				Message: "  ",
			},
			expectFields: []contact.FieldError{
				{Field: contact.FieldEmail, Message: contact.MessageEmailInvalid},
				{Field: contact.FieldMessage, Message: "Message is required."},
			},
		},
		{
			name:       "every field invalid",
			submission: contact.Submission{},
			expectFields: []contact.FieldError{
				{Field: contact.FieldEmail, Message: contact.MessageEmailRequired},
				{Field: contact.FieldSubject, Message: "Subject is required."},
				{Field: contact.FieldMessage, Message: "Message is required."},
			},
		},
		{
			name: "every field invalid and the honeypot too long",
			submission: contact.Submission{
				Email:    "",
				Subject:  "",
				Message:  "",
				Honeypot: repeat("a", contact.MaxHoneypotLength+1),
			},
			expectFields: []contact.FieldError{
				{Field: contact.FieldEmail, Message: contact.MessageEmailRequired},
				{Field: contact.FieldSubject, Message: "Subject is required."},
				{Field: contact.FieldMessage, Message: "Message is required."},
				{Field: contact.FieldHoneypot, Message: "Honeypot must be 100 characters or fewer."},
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			fieldErrors := contact.Validate(tt.submission)

			assert.Equal(t, tt.expectFields, fieldErrors)
		})
	}
}

func TestValidateDoesNotModifyItsInput(t *testing.T) {
	submission := contact.Submission{
		Email:    "  visitor@example.com  ",
		Subject:  " Photography session ",
		Message:  " Hello ",
		Honeypot: "",
	}

	assert.Empty(t, contact.Validate(submission))
	assert.Equal(t, "  visitor@example.com  ", submission.Email)
}

func TestSubmissionSpam(t *testing.T) {
	tests := []struct {
		name     string
		honeypot string
		expect   bool
	}{
		{
			name:     "empty honeypot",
			honeypot: "",
			expect:   false,
		},
		{
			name:     "whitespace only honeypot",
			honeypot: "   ",
			expect:   false,
		},
		{
			name:     "filled honeypot",
			honeypot: "https://spam.example.com",
			expect:   true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			submission := validSubmission()
			submission.Honeypot = tt.honeypot

			assert.Equal(t, tt.expect, submission.Spam())
		})
	}
}

func TestSubmissionNormalized(t *testing.T) {
	submission := contact.Submission{
		Email:    " visitor@example.com ",
		Subject:  "\nPhotography session\t",
		Message:  "  Hello  ",
		Honeypot: "  ",
	}

	assert.Equal(t, contact.Submission{
		Email:    "visitor@example.com",
		Subject:  "Photography session",
		Message:  "Hello",
		Honeypot: "",
	}, submission.Normalized())
}
