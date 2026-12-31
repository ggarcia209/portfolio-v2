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
	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail"
	sesmailmocks "github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail/mocks"
)

// testOrigins returns the allowlist the handler tests run against.
func testOrigins(t *testing.T) httpapi.OriginList {
	t.Helper()

	origins, err := httpapi.NewOriginList("https://gcodes.io,https://www.gcodes.io")
	require.NoError(t, err)

	return origins
}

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
			handler := contact.NewHandler(submitter, zap.NewNop().Sugar(), testOrigins(t))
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
	handler := contact.NewHandler(contact.NewService(sender, testConfig()), logger, testOrigins(t))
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
	handler := contact.NewHandler(mocks.NewMockSubmitter(ctrl), logger, testOrigins(t))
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
	handler := contact.NewHandler(mocks.NewMockSubmitter(ctrl), logger, testOrigins(t))
	handler.ServeHTTP(recorder, newRequest(t, "application/json", `[1]`))

	require.Equal(t, http.StatusBadRequest, recorder.Code)

	entries := logs.All()
	require.Len(t, entries, 1)
	assert.Equal(t, map[string]any{"reason": "wrong_body_type"}, entries[0].ContextMap())
}

// preflightRequest builds an OPTIONS /contact/submit request from an origin.
func preflightRequest(t *testing.T, origin string) *http.Request {
	t.Helper()

	request, err := http.NewRequestWithContext(t.Context(), http.MethodOptions, "/contact/submit", nil)
	require.NoError(t, err)

	if origin != "" {
		request.Header.Set("Origin", origin)
	}

	request.Header.Set("Access-Control-Request-Method", http.MethodPost)

	return request
}

// TestHandlerPreflight covers the preflight response of the CORS allowlist.
func TestHandlerPreflight(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name         string
		origin       string
		expectStatus int
		expectAllow  string
		expectBody   string
	}{
		{
			name:         "listed apex origin",
			origin:       "https://gcodes.io",
			expectStatus: http.StatusNoContent,
			expectAllow:  "https://gcodes.io",
		},
		{
			name:         "listed www origin",
			origin:       "https://www.gcodes.io",
			expectStatus: http.StatusNoContent,
			expectAllow:  "https://www.gcodes.io",
		},
		{
			name:         "unlisted origin",
			origin:       "https://evil.example.com",
			expectStatus: http.StatusForbidden,
			expectBody:   `{"success":false,"message":"` + contact.MessageOriginNotAllowed + `"}`,
		},
		{
			name:         "no origin",
			origin:       "",
			expectStatus: http.StatusForbidden,
			expectBody:   `{"success":false,"message":"` + contact.MessageOriginNotAllowed + `"}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			submitter := mocks.NewMockSubmitter(ctrl)
			recorder := httptest.NewRecorder()
			handler := contact.NewHandler(submitter, zap.NewNop().Sugar(), testOrigins(t))
			handler.ServeHTTP(recorder, preflightRequest(t, tt.origin))

			assert.Equal(t, tt.expectStatus, recorder.Code)
			assert.Equal(t, tt.expectAllow, recorder.Header().Get(httpapi.HeaderAllowOrigin))
			assert.Contains(t, recorder.Header().Values(httpapi.HeaderVary), "Origin")
			assert.Empty(t, recorder.Header().Get("Access-Control-Allow-Credentials"))

			if tt.expectStatus == http.StatusNoContent {
				assert.Empty(t, recorder.Body.String())
				assert.Equal(t, httpapi.AllowMethods, recorder.Header().Get(httpapi.HeaderAllowMethods))
				assert.Equal(t, httpapi.AllowHeaders, recorder.Header().Get(httpapi.HeaderAllowHeaders))
				assert.Equal(t, httpapi.AllowMaxAge, recorder.Header().Get(httpapi.HeaderAllowMaxAge))

				return
			}

			assert.Empty(t, recorder.Header().Get(httpapi.HeaderAllowMethods))
			assert.Empty(t, recorder.Header().Get(httpapi.HeaderAllowMaxAge))
			assert.JSONEq(t, tt.expectBody, recorder.Body.String())
		})
	}
}

// TestHandlerRefusesOtherMethods covers the methods the handler does not serve.
// The gateway routes only POST and OPTIONS here, so this is the handler's own
// contract rather than the deployed one.
func TestHandlerRefusesOtherMethods(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		method string
	}{
		{name: "GET", method: http.MethodGet},
		{name: "HEAD", method: http.MethodHead},
		{name: "PUT", method: http.MethodPut},
		{name: "PATCH", method: http.MethodPatch},
		{name: "DELETE", method: http.MethodDelete},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			// The submitter is a mock with no expectation, so a call fails the
			// test: a refused method must not reach it.
			submitter := mocks.NewMockSubmitter(ctrl)

			request, err := http.NewRequestWithContext(t.Context(), tt.method, "/contact/submit", strings.NewReader(validBody()))
			require.NoError(t, err)
			request.Header.Set("Content-Type", "application/json")
			request.Header.Set("Origin", "https://gcodes.io")

			recorder := httptest.NewRecorder()
			handler := contact.NewHandler(submitter, zap.NewNop().Sugar(), testOrigins(t))
			handler.ServeHTTP(recorder, request)

			assert.Equal(t, http.StatusMethodNotAllowed, recorder.Code)
			assert.JSONEq(t, `{"success":false,"message":"`+contact.MessageMethodNotAllowed+`"}`, recorder.Body.String())
			assert.Equal(t, httpapi.AllowMethods, recorder.Header().Get("Allow"))
			assert.Equal(t, "https://gcodes.io", recorder.Header().Get(httpapi.HeaderAllowOrigin))
		})
	}
}

// TestHandlerCORSPreflightSendsNoEmail proves the preflight never reaches the
// submitter, whatever the origin.
func TestHandlerCORSPreflightSendsNoEmail(t *testing.T) {
	t.Parallel()

	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	submitter := mocks.NewMockSubmitter(ctrl)
	recorder := httptest.NewRecorder()
	handler := contact.NewHandler(submitter, zap.NewNop().Sugar(), testOrigins(t))
	handler.ServeHTTP(recorder, preflightRequest(t, "https://gcodes.io"))

	assert.Equal(t, http.StatusNoContent, recorder.Code)
}

// TestHandlerSubmissionCORSHeaders covers the CORS header of an actual request.
func TestHandlerSubmissionCORSHeaders(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name        string
		origin      string
		expectAllow string
	}{
		{name: "listed origin", origin: "https://gcodes.io", expectAllow: "https://gcodes.io"},
		{name: "unlisted origin", origin: "https://evil.example.com", expectAllow: ""},
		{name: "no origin", origin: "", expectAllow: ""},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			submitter := mocks.NewMockSubmitter(ctrl)
			submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).Return(nil)

			request := newRequest(t, "application/json", validBody())
			if tt.origin != "" {
				request.Header.Set("Origin", tt.origin)
			}

			recorder := httptest.NewRecorder()
			handler := contact.NewHandler(submitter, zap.NewNop().Sugar(), testOrigins(t))
			handler.ServeHTTP(recorder, request)

			assert.Equal(t, http.StatusOK, recorder.Code)
			assert.Equal(t, tt.expectAllow, recorder.Header().Get(httpapi.HeaderAllowOrigin))
			assert.Contains(t, recorder.Header().Values(httpapi.HeaderVary), "Origin")
			assert.Empty(t, recorder.Header().Get("Access-Control-Allow-Credentials"))
		})
	}
}

func TestHandlerImplementsHTTPHandler(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	assert.Implements(t, (*http.Handler)(nil), contact.NewHandler(mocks.NewMockSubmitter(ctrl), nil, testOrigins(t)))
}

func TestHandlerWithNilLogger(t *testing.T) {
	ctrl := gomock.NewController(t)
	defer ctrl.Finish()

	submitter := mocks.NewMockSubmitter(ctrl)
	submitter.EXPECT().Submit(gomock.Any(), gomock.Any()).Return(errors.New("delivery failed"))

	recorder := httptest.NewRecorder()
	contact.NewHandler(submitter, nil, testOrigins(t)).ServeHTTP(recorder, newRequest(t, "application/json", validBody()))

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
			name: "every variable set",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
				contact.EnvarAllowedOrigins:      "https://gcodes.io,https://www.gcodes.io",
			},
			expect: contact.Config{
				FromAddress:    "service@example.com",
				ToAddress:      "admin@example.com",
				AllowedOrigins: "https://gcodes.io,https://www.gcodes.io",
			},
		},
		{
			name: "values are trimmed",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "  service@example.com ",
				contact.EnvarAdminEmailAddress:   " admin@example.com ",
				contact.EnvarAllowedOrigins:      " https://gcodes.io ",
			},
			expect: contact.Config{
				FromAddress:    "service@example.com",
				ToAddress:      "admin@example.com",
				AllowedOrigins: "https://gcodes.io",
			},
		},
		{
			name: "missing service address",
			env: map[string]string{
				contact.EnvarAdminEmailAddress: "admin@example.com",
				contact.EnvarAllowedOrigins:    "https://gcodes.io",
			},
			expectErr: contact.ErrMissingFromAddress,
		},
		{
			name: "missing admin address",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAllowedOrigins:      "https://gcodes.io",
			},
			expectErr: contact.ErrMissingToAddress,
		},
		{
			name: "missing origin list",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
			},
			expectErr: contact.ErrMissingAllowedOrigins,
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
