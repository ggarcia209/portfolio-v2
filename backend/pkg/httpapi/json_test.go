package httpapi_test

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
)

type submission struct {
	Email   string `json:"email"`
	Subject string `json:"subject"`
}

// failingReader returns an error on the first read.
type failingReader struct{ err error }

func (r failingReader) Read([]byte) (int, error) { return 0, r.err }

func TestRequireJSON(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name        string
		contentType string
		expectErr   error
	}{
		{
			name:        "json media type",
			contentType: "application/json",
		},
		{
			name:        "json media type with charset",
			contentType: "application/json; charset=utf-8",
		},
		{
			name:        "missing header",
			contentType: "",
			expectErr:   httpapi.ErrUnsupportedMediaType,
		},
		{
			name:        "form encoded",
			contentType: "application/x-www-form-urlencoded",
			expectErr:   httpapi.ErrUnsupportedMediaType,
		},
		{
			name:        "plain text",
			contentType: "text/plain",
			expectErr:   httpapi.ErrUnsupportedMediaType,
		},
		{
			name:        "json prefix only",
			contentType: "application/jsonx",
			expectErr:   httpapi.ErrUnsupportedMediaType,
		},
		{
			name:        "malformed header",
			contentType: "application/json; charset",
			expectErr:   httpapi.ErrUnsupportedMediaType,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			request, err := http.NewRequestWithContext(t.Context(), http.MethodPost, "/contact/submit", nil)
			require.NoError(t, err)
			request.Header.Set("Content-Type", tt.contentType)

			err = httpapi.RequireJSON(request)

			if tt.expectErr != nil {
				assert.ErrorIs(t, err, tt.expectErr)
				return
			}

			assert.NoError(t, err)
		})
	}
}

func TestDecodeJSON(t *testing.T) {
	t.Parallel()

	valid := `{"email":"visitor@example.com","subject":"Photography session"}`

	tests := []struct {
		name       string
		body       string
		maxBytes   int64
		expectErr  error
		expectType string
		expectSub  submission
	}{
		{
			name:      "valid body",
			body:      valid,
			maxBytes:  httpapi.MaxBodyBytes,
			expectSub: submission{Email: "visitor@example.com", Subject: "Photography session"},
		},
		{
			name:      "body at the limit",
			body:      valid,
			maxBytes:  int64(len(valid)),
			expectSub: submission{Email: "visitor@example.com", Subject: "Photography session"},
		},
		{
			name:      "body above the limit",
			body:      valid,
			maxBytes:  int64(len(valid)) - 1,
			expectErr: httpapi.ErrBodyTooLarge,
		},
		{
			name:      "empty body",
			body:      "",
			maxBytes:  httpapi.MaxBodyBytes,
			expectErr: httpapi.ErrEmptyBody,
		},
		{
			name:      "whitespace only body",
			body:      "  \n\t ",
			maxBytes:  httpapi.MaxBodyBytes,
			expectErr: httpapi.ErrEmptyBody,
		},
		{
			name:      "unknown field",
			body:      `{"email":"visitor@example.com","nickname":"Gil"}`,
			maxBytes:  httpapi.MaxBodyBytes,
			expectErr: httpapi.ErrUnknownField,
		},
		{
			name:      "known field with different case",
			body:      `{"Email":"visitor@example.com"}`,
			maxBytes:  httpapi.MaxBodyBytes,
			expectSub: submission{Email: "visitor@example.com"},
		},
		{
			name:       "wrong type for a known field",
			body:       `{"email":42}`,
			maxBytes:   httpapi.MaxBodyBytes,
			expectErr:  httpapi.ErrInvalidJSON,
			expectType: "email",
		},
		{
			name:      "malformed json",
			body:      `{"email":`,
			maxBytes:  httpapi.MaxBodyBytes,
			expectErr: httpapi.ErrInvalidJSON,
		},
		{
			name:      "json array instead of object",
			body:      `[{"email":"visitor@example.com"}]`,
			maxBytes:  httpapi.MaxBodyBytes,
			expectErr: httpapi.ErrInvalidJSON,
		},
		{
			name:      "two values in one body",
			body:      `{"email":"a@example.com"}{"email":"b@example.com"}`,
			maxBytes:  httpapi.MaxBodyBytes,
			expectErr: httpapi.ErrInvalidJSON,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			request, err := http.NewRequestWithContext(
				t.Context(),
				http.MethodPost,
				"/contact/submit",
				strings.NewReader(tt.body),
			)
			require.NoError(t, err)

			var got submission
			err = httpapi.DecodeJSON(request, &got, tt.maxBytes)

			if tt.expectErr != nil {
				assert.ErrorIs(t, err, tt.expectErr)

				if tt.expectType != "" {
					typeErr := &json.UnmarshalTypeError{}
					require.ErrorAs(t, err, &typeErr)
					assert.Equal(t, tt.expectType, typeErr.Field)
				}

				return
			}

			require.NoError(t, err)
			assert.Equal(t, tt.expectSub, got)
		})
	}
}

func TestDecodeJSONNoBody(t *testing.T) {
	request, err := http.NewRequestWithContext(t.Context(), http.MethodPost, "/contact/submit", nil)
	require.NoError(t, err)
	request.Body = nil

	err = httpapi.DecodeJSON(request, &submission{}, httpapi.MaxBodyBytes)

	assert.ErrorIs(t, err, httpapi.ErrEmptyBody)
}

func TestDecodeJSONReadError(t *testing.T) {
	readErr := errors.New("connection reset")
	request, err := http.NewRequestWithContext(t.Context(), http.MethodPost, "/contact/submit", nil)
	require.NoError(t, err)
	request.Body = io.NopCloser(failingReader{err: readErr})

	err = httpapi.DecodeJSON(request, &submission{}, httpapi.MaxBodyBytes)

	assert.ErrorIs(t, err, readErr)
	assert.Contains(t, err.Error(), "io.ReadAll")
}
