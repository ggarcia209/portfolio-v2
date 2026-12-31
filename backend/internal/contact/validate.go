package contact

import (
	"fmt"
	"net/mail"
	"strings"
	"unicode/utf8"
)

// Validation messages of the email field. The messages of the remaining fields
// are built from the field label and the limit.
const (
	MessageEmailRequired = "Email is required."
	MessageEmailInvalid  = "Enter a valid email address."
	MessageEmailTooLong  = "Email must be 254 characters or fewer."
)

// Validate trims the submission and returns one FieldError for each invalid
// field, in field order. It performs no IO, so it stays directly testable. The
// honeypot is not validated, because a filled honeypot is accepted before
// validation runs.
func Validate(s Submission) []FieldError {
	return validate(s.Normalized())
}

// validate returns one FieldError for each invalid field of a normalized
// submission, in field order.
func validate(normalized Submission) []FieldError {
	fieldErrors := make([]FieldError, 0, 3)

	fieldErrors = appendFieldError(fieldErrors, FieldEmail, emailError(normalized.Email))
	fieldErrors = appendFieldError(fieldErrors, FieldSubject, requiredLengthError(normalized.Subject, MaxSubjectLength, "Subject"))
	fieldErrors = appendFieldError(fieldErrors, FieldMessage, requiredLengthError(normalized.Message, MaxMessageLength, "Message"))

	return fieldErrors
}

// emailError returns the message for an invalid email field, or an empty string.
func emailError(email string) string {
	switch {
	case email == "":
		return MessageEmailRequired
	case utf8.RuneCountInString(email) > MaxEmailLength:
		return MessageEmailTooLong
	case !validEmail(email):
		return MessageEmailInvalid
	}

	return ""
}

// requiredLengthError returns the message for a required field that is missing
// or longer than maxLength.
func requiredLengthError(value string, maxLength int, label string) string {
	if value == "" {
		return fmt.Sprintf("%s is required.", label)
	}

	return optionalLengthError(value, maxLength, label)
}

// optionalLengthError returns the message for a field longer than maxLength.
func optionalLengthError(value string, maxLength int, label string) string {
	if utf8.RuneCountInString(value) > maxLength {
		return fmt.Sprintf("%s must be %d characters or fewer.", label, maxLength)
	}

	return ""
}

// validEmail reports whether value is a bare mailbox address with a dotted
// domain. A display name, such as "Gil <gil@example.com>", is rejected.
func validEmail(value string) bool {
	parsed, err := mail.ParseAddress(value)
	if err != nil || parsed.Address != value {
		return false
	}

	at := strings.LastIndexByte(value, '@')
	if at < 1 || at == len(value)-1 {
		return false
	}

	domain := value[at+1:]
	if strings.HasPrefix(domain, ".") || strings.HasSuffix(domain, ".") {
		return false
	}

	return strings.Contains(domain, ".")
}

// appendFieldError appends an error when message is not empty.
func appendFieldError(fieldErrors []FieldError, field, message string) []FieldError {
	if message == "" {
		return fieldErrors
	}

	return append(fieldErrors, FieldError{Field: field, Message: message})
}
