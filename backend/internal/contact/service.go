package contact

import (
	"context"
	"fmt"
	"log/slog"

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
// with a filled honeypot returns no error and sends no email.
func (s *Service) Submit(ctx context.Context, submission Submission) error {
	normalized := submission.Normalized()

	if fieldErrors := Validate(normalized); len(fieldErrors) > 0 {
		return &InvalidSubmissionError{Fields: fieldErrors}
	}

	if normalized.Spam() {
		return nil
	}

	htmlBody, err := RenderHTML(normalized)
	if err != nil {
		return &DeliveryError{cause: err}
	}

	message := sesmail.Message{
		From:     s.config.FromAddress,
		To:       []string{s.config.ToAddress},
		ReplyTo:  []string{normalized.Email},
		Subject:  EmailSubject,
		TextBody: RenderText(normalized),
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
// representation carries the SES error code only, so submitter content stays
// out of the log.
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

// LogValue reports the operation and the SES error code.
func (e *DeliveryError) LogValue() slog.Value {
	code := sesmail.CodeOf(e.cause)
	if code == "" {
		code = "unknown"
	}

	return slog.GroupValue(
		slog.String("operation", "contact.Service.Submit"),
		slog.String("code", code),
	)
}
