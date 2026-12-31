package contact_test

import (
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	gomock "go.uber.org/mock/gomock"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
	"go.uber.org/zap/zaptest/observer"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
	sesmailmocks "github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail/mocks"
)

// testConfig returns a Config with both addresses set.
func testConfig() contact.Config {
	return contact.Config{
		FromAddress: "service@example.com",
		ToAddress:   "admin@example.com",
	}
}

// verifyMessage asserts the SES message the service builds.
func verifyMessage(t *testing.T, msg sesmail.Message) {
	t.Helper()

	assert.Equal(t, "service@example.com", msg.From)
	assert.Equal(t, []string{"admin@example.com"}, msg.To)
	assert.Equal(t, []string{"visitor@example.com"}, msg.ReplyTo, "the reply-to address is the submitter address")
	assert.Equal(t, contact.EmailSubject, msg.Subject)
	assert.Equal(
		t,
		"From: visitor@example.com\nSubject: Photography session\nMessage: Hello, I would like to book a session in March.\n",
		msg.TextBody,
	)
	assert.Contains(t, msg.HTMLBody, "visitor@example.com")
	assert.Contains(t, msg.HTMLBody, "Hello, I would like to book a session in March.")
}

func TestServiceSubmit(t *testing.T) {
	t.Parallel()

	sesErr := &sesmail.SendError{
		Code: "BadRequestException",
		Err:  errors.New("Email address is not verified: admin@example.com"),
	}

	tests := []struct {
		name          string
		submission    contact.Submission
		mockSetup     func(sender *sesmailmocks.MockSender)
		expectInvalid []contact.FieldError
		expectDeliver bool
	}{
		{
			name:       "valid submission is sent",
			submission: validSubmission(),
			mockSetup: func(sender *sesmailmocks.MockSender) {
				sender.EXPECT().Send(gomock.Any(), gomock.Any()).
					DoAndReturn(func(_ any, msg sesmail.Message) error {
						verifyMessage(t, msg)

						return nil
					})
			},
		},
		{
			name: "submitter markup is escaped in the html body",
			submission: contact.Submission{
				Email:   "visitor@example.com",
				Subject: "Photography session",
				Message: `<script>alert("hello")</script>`,
			},
			mockSetup: func(sender *sesmailmocks.MockSender) {
				sender.EXPECT().Send(gomock.Any(), gomock.Any()).
					DoAndReturn(func(_ any, msg sesmail.Message) error {
						assert.NotContains(t, msg.HTMLBody, "<script>")
						assert.Contains(t, msg.HTMLBody, "&lt;script&gt;alert(&#34;hello&#34;)&lt;/script&gt;")

						return nil
					})
			},
		},
		{
			name: "whitespace is trimmed before sending",
			submission: contact.Submission{
				Email:   "  visitor@example.com  ",
				Subject: "  Photography session  ",
				Message: "  Hello, I would like to book a session in March.  ",
			},
			mockSetup: func(sender *sesmailmocks.MockSender) {
				sender.EXPECT().Send(gomock.Any(), gomock.Any()).
					DoAndReturn(func(_ any, msg sesmail.Message) error {
						verifyMessage(t, msg)

						return nil
					})
			},
		},
		{
			name:       "filled honeypot is accepted and not sent",
			submission: contact.Submission{Email: "visitor@example.com", Subject: "Photography session", Message: "Hello", Honeypot: "https://spam.example.com"},
			mockSetup:  func(_ *sesmailmocks.MockSender) {},
		},
		{
			name:       "filled honeypot hides the field errors a bot would trigger",
			submission: contact.Submission{Honeypot: "https://spam.example.com"},
			mockSetup:  func(_ *sesmailmocks.MockSender) {},
		},
		{
			name: "filled honeypot is accepted whatever the other fields hold",
			submission: contact.Submission{
				Email:    "not-an-address",
				Honeypot: strings.Repeat("a", contact.MaxMessageLength),
			},
			mockSetup: func(_ *sesmailmocks.MockSender) {},
		},
		{
			name:       "invalid fields are not sent",
			submission: contact.Submission{Email: "not-an-address", Subject: "Photography session", Message: "   "},
			mockSetup:  func(_ *sesmailmocks.MockSender) {},
			expectInvalid: []contact.FieldError{
				{Field: contact.FieldEmail, Message: contact.MessageEmailInvalid},
				{Field: contact.FieldMessage, Message: "Message is required."},
			},
		},
		{
			name:          "every field missing is not sent",
			submission:    contact.Submission{},
			mockSetup:     func(_ *sesmailmocks.MockSender) {},
			expectInvalid: contact.Validate(contact.Submission{}),
		},
		{
			name:       "ses failure is reported as a delivery error",
			submission: validSubmission(),
			mockSetup: func(sender *sesmailmocks.MockSender) {
				sender.EXPECT().Send(gomock.Any(), gomock.Any()).Return(sesErr)
			},
			expectDeliver: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			sender := sesmailmocks.NewMockSender(ctrl)
			tt.mockSetup(sender)

			service := contact.NewService(sender, testConfig())
			err := service.Submit(t.Context(), tt.submission)

			invalid := &contact.InvalidSubmissionError{}
			delivery := &contact.DeliveryError{}

			switch {
			case tt.expectInvalid != nil:
				require.ErrorAs(t, err, &invalid)
				assert.Equal(t, tt.expectInvalid, invalid.Fields)
			case tt.expectDeliver:
				require.ErrorAs(t, err, &delivery)
				assert.ErrorIs(t, err, sesErr)
				assert.Equal(t, "BadRequestException", sesmail.CodeOf(err))
			default:
				assert.NoError(t, err)
			}
		})
	}
}

func TestServiceImplementsSubmitter(t *testing.T) {
	assert.Implements(t, (*contact.Submitter)(nil), contact.NewService(nil, testConfig()))
}

func TestDeliveryErrorLogFieldsHideSubmitterContent(t *testing.T) {
	sesErr := &sesmail.SendError{
		Code: "BadRequestException",
		Err:  errors.New(`Email address is not verified: visitor@example.com`),
	}

	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	sender := sesmailmocks.NewMockSender(ctrl)
	sender.EXPECT().Send(gomock.Any(), gomock.Any()).Return(sesErr)

	service := contact.NewService(sender, testConfig())
	err := service.Submit(t.Context(), validSubmission())
	require.Error(t, err)

	delivery := &contact.DeliveryError{}
	require.ErrorAs(t, err, &delivery)

	core, logs := observer.New(zapcore.DebugLevel)
	logger := zap.New(core)
	logger.Error("contact submission failed", delivery.LogFields()...)

	entries := logs.All()
	require.Len(t, entries, 1)

	entry := entries[0]
	assert.Equal(t, map[string]any{
		"code":      "BadRequestException",
		"operation": "contact.Service.Submit",
	}, entry.ContextMap())

	output := fmt.Sprint(entry.Message, entry.ContextMap())
	assert.NotContains(t, output, "visitor@example.com")
	assert.NotContains(t, output, "Photography session")
	assert.NotContains(t, output, "book a session")
	assert.NotContains(t, output, "not verified")
}
