package contact

import (
	"context"
	"fmt"

	"go.uber.org/zap"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
)

//go:generate mockgen -package=mocks -destination=mocks/contact.go github.com/ggarcia209/portfolio-v2/backend/internal/contact Submitter

// Submitter accepts a contact submission.
type Submitter interface {
	Submit(ctx context.Context, submission Submission) error
}

// Service sends contact submissions to the admin address.
type Service struct {
	sender sesmail.Sender
	config Config
}

// NewService returns a Service that sends through sender to the configured
// addresses.
func NewService(sender sesmail.Sender, cfg Config) *Service {
	return &Service{sender: sender, config: cfg}
}

// Submit validates submission and emails it to the admin address. A submission
// with a filled honeypot is accepted, returns no error, and sends no email.
func (s *Service) Submit(ctx context.Context, submission Submission) error {
	normalized := submission.Normalized()

	// A filled honeypot marks a submission a script sent. Accept it before
	// validation, so the trap and its message stay hidden from a bot.
	if isSpam(normalized) {
		return nil
	}

	if fieldErrors := validate(normalized); len(fieldErrors) > 0 {
		return &InvalidSubmissionError{Fields: fieldErrors}
	}

	htmlBody, err := renderHTML(normalized)
	if err != nil {
		return &DeliveryError{cause: err}
	}

	message := sesmail.Message{
		From:     s.config.FromAddress,
		To:       []string{s.config.ToAddress},
		ReplyTo:  []string{normalized.Email},
		Subject:  EmailSubject,
		TextBody: renderText(normalized),
		HTMLBody: htmlBody,
	}

	if err := s.sender.Send(ctx, message); err != nil {
		return &DeliveryError{cause: err}
	}

	return nil
}

// InvalidSubmissionError reports the fields a submission failed on.
type InvalidSubmissionError struct {
	Fields []FieldError
}

// Error returns the count of invalid fields.
func (e *InvalidSubmissionError) Error() string {
	return fmt.Sprintf("contact.Service.Submit: %d invalid field(s)", len(e.Fields))
}

// DeliveryError reports that the admin notification was not sent. Its log
// fields carry the SES error code only, so submitter content stays out of the
// log.
type DeliveryError struct {
	cause error
}

// Error returns the wrapped cause.
func (e *DeliveryError) Error() string {
	return fmt.Sprintf("contact.Service.Submit: %v", e.cause)
}

// Unwrap returns the cause.
func (e *DeliveryError) Unwrap() error {
	return e.cause
}

// LogFields returns the log fields of a failed delivery: the operation and the
// SES error code.
func (e *DeliveryError) LogFields() []zap.Field {
	code := sesmail.CodeOf(e.cause)
	if code == "" {
		code = "unknown"
	}

	return []zap.Field{
		zap.String("operation", "contact.Service.Submit"),
		zap.String("code", code),
	}
}
