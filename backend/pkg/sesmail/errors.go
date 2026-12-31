package sesmail

import (
	"errors"
	"fmt"
	"log/slog"

	"github.com/aws/smithy-go"
)

// SendError reports a failed SES send. Code carries the SES error code, which
// lets a log line name the failure without the message text.
type SendError struct {
	Code string
	Err  error
}

// Error returns the SES error code and the underlying error.
func (e *SendError) Error() string {
	if e.Code == "" {
		return fmt.Sprintf("sesmail.Client.Send: %v", e.Err)
	}

	return fmt.Sprintf("sesmail.Client.Send: %s: %v", e.Code, e.Err)
}

// Unwrap returns the SES error.
func (e *SendError) Unwrap() error {
	return e.Err
}

// LogValue reports the SES error code only, so no message text reaches the log.
func (e *SendError) LogValue() slog.Value {
	code := e.Code
	if code == "" {
		code = "unknown"
	}

	return slog.GroupValue(
		slog.String("operation", "sesmail.SendEmail"),
		slog.String("code", code),
	)
}

// CodeOf returns the SES error code carried by err, or an empty string when
// err carries none.
func CodeOf(err error) string {
	sendErr := &SendError{}
	if errors.As(err, &sendErr) {
		return sendErr.Code
	}

	return ""
}

// newSendError wraps a failed SendEmail call with its SES error code.
func newSendError(err error) *SendError {
	code := ""
	apiErr := smithy.APIError(nil)

	if errors.As(err, &apiErr) {
		code = apiErr.ErrorCode()
	}

	return &SendError{Code: code, Err: err}
}
