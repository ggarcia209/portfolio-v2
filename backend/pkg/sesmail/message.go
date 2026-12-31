// Package sesmail sends email through Amazon SES.
package sesmail

import (
	"context"
	"errors"
	"fmt"
	"strings"
)

// ErrInvalidMessage reports a message that lacks an address, a subject, or a body.
var ErrInvalidMessage = errors.New("message is incomplete")

// Message is one email with a plain text body and an HTML body.
type Message struct {
	From     string
	To       []string
	ReplyTo  []string
	Subject  string
	TextBody string
	HTMLBody string
}

// Sender sends a Message.
type Sender interface {
	Send(ctx context.Context, msg Message) error
}

// Validate returns ErrInvalidMessage when the message lacks a sender, a
// recipient, a subject, or a body.
func (m Message) Validate() error {
	switch {
	case strings.TrimSpace(m.From) == "":
		return fmt.Errorf("%w: from address is empty", ErrInvalidMessage)
	case len(m.To) == 0:
		return fmt.Errorf("%w: no recipient address", ErrInvalidMessage)
	case !allAddresses(m.To):
		return fmt.Errorf("%w: empty recipient address", ErrInvalidMessage)
	case !allAddresses(m.ReplyTo):
		return fmt.Errorf("%w: empty reply-to address", ErrInvalidMessage)
	case strings.TrimSpace(m.Subject) == "":
		return fmt.Errorf("%w: subject is empty", ErrInvalidMessage)
	case m.TextBody == "" && m.HTMLBody == "":
		return fmt.Errorf("%w: both bodies are empty", ErrInvalidMessage)
	}

	return nil
}

// allAddresses reports whether every address is non-empty after trimming.
func allAddresses(addresses []string) bool {
	for _, address := range addresses {
		if strings.TrimSpace(address) == "" {
			return false
		}
	}

	return true
}
