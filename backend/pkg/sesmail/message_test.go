package sesmail_test

import (
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
)

func validMessage() sesmail.Message {
	return sesmail.Message{
		From:     "service@example.com",
		To:       []string{"admin@example.com"},
		ReplyTo:  []string{"visitor@example.com"},
		Subject:  "gcodes.io | New Contact Request",
		TextBody: "From: visitor@example.com",
		HTMLBody: "<p>From: visitor@example.com</p>",
	}
}

func TestMessageValidate(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		modify    func(msg *sesmail.Message)
		expectErr bool
	}{
		{
			name:   "complete message",
			modify: func(_ *sesmail.Message) {},
		},
		{
			name:   "text body only",
			modify: func(msg *sesmail.Message) { msg.HTMLBody = "" },
		},
		{
			name:   "html body only",
			modify: func(msg *sesmail.Message) { msg.TextBody = "" },
		},
		{
			name:   "no reply-to address",
			modify: func(msg *sesmail.Message) { msg.ReplyTo = nil },
		},
		{
			name:   "two recipients",
			modify: func(msg *sesmail.Message) { msg.To = []string{"admin@example.com", "team@example.com"} },
		},
		{
			name:      "empty from address",
			modify:    func(msg *sesmail.Message) { msg.From = "" },
			expectErr: true,
		},
		{
			name:      "blank from address",
			modify:    func(msg *sesmail.Message) { msg.From = "   " },
			expectErr: true,
		},
		{
			name:      "no recipient",
			modify:    func(msg *sesmail.Message) { msg.To = nil },
			expectErr: true,
		},
		{
			name:      "blank recipient",
			modify:    func(msg *sesmail.Message) { msg.To = []string{"admin@example.com", " "} },
			expectErr: true,
		},
		{
			name:      "blank reply-to address",
			modify:    func(msg *sesmail.Message) { msg.ReplyTo = []string{""} },
			expectErr: true,
		},
		{
			name:      "empty subject",
			modify:    func(msg *sesmail.Message) { msg.Subject = "" },
			expectErr: true,
		},
		{
			name:      "no body at all",
			modify:    func(msg *sesmail.Message) { msg.TextBody = ""; msg.HTMLBody = "" },
			expectErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			msg := validMessage()
			tt.modify(&msg)

			err := msg.Validate()

			if tt.expectErr {
				assert.ErrorIs(t, err, sesmail.ErrInvalidMessage)
				return
			}

			assert.NoError(t, err)
		})
	}
}
