package contact_test

import (
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	gomock "go.uber.org/mock/gomock"
	"go.uber.org/zap"
	"go.uber.org/zap/zapcore"
	"go.uber.org/zap/zaptest/observer"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
	"github.com/ggarcia209/portfolio-v2/backend/internal/contact/mocks"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
	sesmailmocks "github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail/mocks"
)

// newRequest builds a POST /contact/submit request with the given body and
// content type.
func newRequest(t *testing.T, contentType, body string) *http.Request {
	t.Helper()

	request, err := http.NewRequestWithContext(
		t.Context(),
		http.MethodPost,
		"/contact/submit",
		strings.NewReader(body),
	)
	require.NoError(t, err)

	if contentType != "" {
		request.Header.Set("Content-Type", contentType)
	}

	return request
}

// overflowBody returns a JSON body larger than httpapi.MaxBodyBytes.
func overflowBody() string {
	return `{"message":"` + strings.Repeat("a", 40<<10) + `"}`
}

// validBody returns the JSON body of a valid submission.
func validBody() string {
	return `{"email":"visitor@example.com","subject":"Photography session","message":"Hello, I would like to book a session in March."}`
}

func TestHandlerServeHTTP(t *testing.T) {
	t.Parallel()

	const jsonType = "application/json"

	tests := []struct {
		name         string
		contentType  string
		body         string
		mockSetup    func(submitter *mocks.MockSubmitter)
		expectStatus int
		expectBody   string
	}{
		{
			name:        "valid submission is accepted",
			contentType: jsonType,
			body:        validBody(),
			mockSetup: func(submitter *mocks.MockSubmitter) {
				submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).
					DoAndReturn(func(_ any, submission contact.Submission) error {
						assert.Equal(t, "visitor@example.com", submission.Email)
						assert.Equal(t, "Photography session", submission.Subject)

						return nil
					})
			},
			expectStatus: http.StatusOK,
			expectBody:   `{"success":true,"message":"` + contact.MessageSuccess + `"}`,
		},
		{
			name:        "content type with charset is accepted",
			contentType: "application/json; charset=utf-8",
			body:        validBody(),
			mockSetup: func(submitter *mocks.MockSubmitter) {
				submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).Return(nil)
			},
			expectStatus: http.StatusOK,
			expectBody:   `{"success":true,"message":"` + contact.MessageSuccess + `"}`,
		},
		{
			name:         "wrong content type",
			contentType:  "text/plain",
			body:         validBody(),
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusUnsupportedMediaType,
			expectBody:   `{"success":false,"message":"` + contact.MessageUnsupportedMediaType + `"}`,
		},
		{
			name:         "missing content type",
			contentType:  "",
			body:         validBody(),
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusUnsupportedMediaType,
			expectBody:   `{"success":false,"message":"` + contact.MessageUnsupportedMediaType + `"}`,
		},
		{
			name:         "empty body",
			contentType:  jsonType,
			body:         "",
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody:   `{"success":false,"message":"` + contact.MessageInvalidRequest + `"}`,
		},
		{
			name:         "unknown field",
			contentType:  jsonType,
			body:         `{"email":"visitor@example.com","nickname":"Gil"}`,
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody:   `{"success":false,"message":"` + contact.MessageInvalidRequest + `"}`,
		},
		{
			name:         "field with a wrong type",
			contentType:  jsonType,
			body:         `{"email":42}`,
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody: `{"success":false,"message":"` + contact.MessageInvalidRequest +
				`","errors":[{"field":"email","message":"` + contact.MessageWrongType + `"}]}`,
		},
		{
			name:         "body is an array",
			contentType:  jsonType,
			body:         `[{"email":"visitor@example.com"}]`,
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody:   `{"success":false,"message":"` + contact.MessageInvalidRequest + `"}`,
		},
		{
			name:         "body is a string",
			contentType:  jsonType,
			body:         `"visitor@example.com"`,
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody:   `{"success":false,"message":"` + contact.MessageInvalidRequest + `"}`,
		},
		{
			name:         "body is a number",
			contentType:  jsonType,
			body:         `42`,
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody:   `{"success":false,"message":"` + contact.MessageInvalidRequest + `"}`,
		},
		{
			name:         "malformed json",
			contentType:  jsonType,
			body:         `{"email":`,
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusBadRequest,
			expectBody:   `{"success":false,"message":"` + contact.MessageInvalidRequest + `"}`,
		},
		{
			name:         "body above the limit",
			contentType:  jsonType,
			body:         overflowBody(),
			mockSetup:    func(_ *mocks.MockSubmitter) {},
			expectStatus: http.StatusRequestEntityTooLarge,
			expectBody:   `{"success":false,"message":"` + contact.MessageBodyTooLarge + `"}`,
		},
		{
			name:        "invalid fields are reported",
			contentType: jsonType,
			body:        `{"email":"not-an-address","subject":"Photography session","message":"  "}`,
			mockSetup: func(submitter *mocks.MockSubmitter) {
				submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).Return(&contact.InvalidSubmissionError{
					Fields: []contact.FieldError{
						{Field: contact.FieldEmail, Message: contact.MessageEmailInvalid},
						{Field: contact.FieldMessage, Message: "Message is required."},
					},
				})
			},
			expectStatus: http.StatusBadRequest,
			expectBody: `{"success":false,"message":"` + contact.MessageInvalidRequest + `","errors":[` +
				`{"field":"email","message":"` + contact.MessageEmailInvalid + `"},` +
				`{"field":"message","message":"Message is required."}]}`,
		},
		{
			name:        "delivery failure is reported as a bad gateway",
			contentType: jsonType,
			body:        validBody(),
			mockSetup: func(submitter *mocks.MockSubmitter) {
				submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).Return(errors.New("delivery failed"))
			},
			expectStatus: http.StatusBadGateway,
			expectBody:   `{"success":false,"message":"` + contact.MessageDeliveryFailed + `"}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			submitter := mocks.NewMockSubmitter(ctrl)
			tt.mockSetup(submitter)

			recorder := httptest.NewRecorder()
			handler := contact.NewHandler(submitter, zap.NewNop().Sugar())
			handler.ServeHTTP(recorder, newRequest(t, tt.contentType, tt.body))

			assert.Equal(t, tt.expectStatus, recorder.Code)
			assert.JSONEq(t, tt.expectBody, recorder.Body.String())
			assert.Equal(t, "application/json", recorder.Header().Get("Content-Type"))
		})
	}
}

// TestHandlerLogsNoSubmitterContent drives a real Service with a mocked SES
// sender, to prove submitter content never reaches the log output.
func TestHandlerLogsNoSubmitterContent(t *testing.T) {
	sesErr := &sesmail.SendError{
		Code: "BadRequestException",
		Err:  errors.New("Email address is not verified: visitor@example.com"),
	}

	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	sender := sesmailmocks.NewMockSender(ctrl)
	sender.EXPECT().Send(gomock.Any(), gomock.Any()).Return(sesErr)

	core, logs := observer.New(zapcore.DebugLevel)
	logger := zap.New(core).Sugar()

	recorder := httptest.NewRecorder()
	handler := contact.NewHandler(contact.NewService(sender, testConfig()), logger)
	handler.ServeHTTP(recorder, newRequest(t, "application/json", validBody()))

	require.Equal(t, http.StatusBadGateway, recorder.Code)

	entries := logs.All()
	require.Len(t, entries, 1)

	entry := entries[0]
	assert.Equal(t, zapcore.ErrorLevel, entry.Level)
	assert.Equal(t, "contact submission failed", entry.Message)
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

// TestHandlerLogsNoBodyContentOnRejection proves a rejected body is logged
// without the content the submitter sent.
func TestHandlerLogsNoBodyContentOnRejection(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	core, logs := observer.New(zapcore.DebugLevel)
	logger := zap.New(core).Sugar()

	recorder := httptest.NewRecorder()
	handler := contact.NewHandler(mocks.NewMockSubmitter(ctrl), logger)
	handler.ServeHTTP(recorder, newRequest(t, "application/json", `{"secret":"do not log me"}`))

	require.Equal(t, http.StatusBadRequest, recorder.Code)

	entries := logs.All()
	require.Len(t, entries, 1)

	entry := entries[0]
	assert.Equal(t, map[string]any{"reason": "unknown_field"}, entry.ContextMap())

	output := fmt.Sprint(entry.Message, entry.ContextMap())
	assert.NotContains(t, output, "secret")
	assert.NotContains(t, output, "do not log me")
}

// TestHandlerLogsWrongBodyTypeReason proves a body that is not an object is
// logged as a malformed body, with no field to name.
func TestHandlerLogsWrongBodyTypeReason(t *testing.T) {
	t.Parallel()

	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	core, logs := observer.New(zapcore.DebugLevel)
	logger := zap.New(core).Sugar()

	recorder := httptest.NewRecorder()
	handler := contact.NewHandler(mocks.NewMockSubmitter(ctrl), logger)
	handler.ServeHTTP(recorder, newRequest(t, "application/json", `[1]`))

	require.Equal(t, http.StatusBadRequest, recorder.Code)

	entries := logs.All()
	require.Len(t, entries, 1)
	assert.Equal(t, map[string]any{"reason": "wrong_body_type"}, entries[0].ContextMap())
}

func TestHandlerImplementsHTTPHandler(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	assert.Implements(t, (*http.Handler)(nil), contact.NewHandler(mocks.NewMockSubmitter(ctrl), nil))
}

func TestHandlerWithNilLogger(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	submitter := mocks.NewMockSubmitter(ctrl)
	submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).Return(errors.New("delivery failed"))

	recorder := httptest.NewRecorder()
	contact.NewHandler(submitter, nil).ServeHTTP(recorder, newRequest(t, "application/json", validBody()))

	assert.Equal(t, http.StatusBadGateway, recorder.Code)
}

func TestLoadConfig(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		env       map[string]string
		expect    contact.Config
		expectErr error
	}{
		{
			name: "both addresses set",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
			},
			expect: contact.Config{FromAddress: "service@example.com", ToAddress: "admin@example.com"},
		},
		{
			name: "addresses are trimmed",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "  service@example.com ",
				contact.EnvarAdminEmailAddress:   " admin@example.com ",
			},
			expect: contact.Config{FromAddress: "service@example.com", ToAddress: "admin@example.com"},
		},
		{
			name: "missing service address",
			env: map[string]string{
				contact.EnvarAdminEmailAddress: "admin@example.com",
			},
			expectErr: contact.ErrMissingFromAddress,
		},
		{
			name: "missing admin address",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
			},
			expectErr: contact.ErrMissingToAddress,
		},
		{
			name:      "no environment variables",
			env:       map[string]string{},
			expectErr: contact.ErrMissingFromAddress,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			getenv := func(key string) string { return tt.env[key] }

			cfg, err := contact.LoadConfig(getenv)

			if tt.expectErr != nil {
				assert.ErrorIs(t, err, tt.expectErr)
				assert.Contains(t, err.Error(), "contact.LoadConfig")

				return
			}

			require.NoError(t, err)
			assert.Equal(t, tt.expect, cfg)
		})
	}
}
