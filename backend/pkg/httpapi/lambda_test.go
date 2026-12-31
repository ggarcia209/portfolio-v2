package httpapi_test

import (
	"encoding/base64"
	"io"
	"net/http"
	"testing"

	"github.com/aws/aws-lambda-go/events"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
)

func TestNewRequest(t *testing.T) {
	t.Parallel()

	encoded := base64.StdEncoding.EncodeToString([]byte(`{"email":"visitor@example.com"}`))

	tests := []struct {
		name           string
		event          events.APIGatewayProxyRequest
		expectURL      string
		expectBody     string
		expectHeader   map[string]string
		expectErrMatch string
	}{
		{
			name: "plain json body",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodPost,
				Path:       "/contact/submit",
				Headers: map[string]string{
					"Content-Type":      "application/json",
					"Host":              "api.example.com",
					"X-Forwarded-Proto": "https",
				},
				Body: `{"email":"visitor@example.com"}`,
			},
			expectURL:  "https://api.example.com/contact/submit",
			expectBody: `{"email":"visitor@example.com"}`,
			expectHeader: map[string]string{
				"Content-Type": "application/json",
			},
		},
		{
			name: "base64 body",
			event: events.APIGatewayProxyRequest{
				HTTPMethod:      http.MethodPost,
				Path:            "/contact/submit",
				IsBase64Encoded: true,
				Body:            encoded,
			},
			expectURL:  "https:///contact/submit",
			expectBody: `{"email":"visitor@example.com"}`,
		},
		{
			name: "invalid base64 body",
			event: events.APIGatewayProxyRequest{
				HTTPMethod:      http.MethodPost,
				Path:            "/contact/submit",
				IsBase64Encoded: true,
				Body:            "not base64!",
			},
			expectErrMatch: "base64.StdEncoding.DecodeString",
		},
		{
			name: "empty path becomes root",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodGet,
			},
			expectURL: "https:///",
		},
		{
			name: "scheme from proxy header",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodGet,
				Path:       "/contact/submit",
				Headers: map[string]string{
					"Host":              "localhost:3000",
					"X-Forwarded-Proto": "http",
				},
			},
			expectURL: "http://localhost:3000/contact/submit",
		},
		{
			name: "query parameters from both maps",
			event: events.APIGatewayProxyRequest{
				HTTPMethod:            http.MethodGet,
				Path:                  "/contact/submit",
				QueryStringParameters: map[string]string{"source": "contact"},
				MultiValueQueryStringParameters: map[string][]string{
					"tag": {"photo", "print"},
				},
			},
			expectURL: "https:///contact/submit?source=contact&tag=photo&tag=print",
		},
		{
			name: "multi value header",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodPost,
				Path:       "/contact/submit",
				MultiValueHeaders: map[string][]string{
					"X-Custom": {"one", "two"},
				},
			},
			expectURL: "https:///contact/submit",
			expectHeader: map[string]string{
				"X-Custom": "one",
			},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			request, err := httpapi.NewRequest(t.Context(), tt.event)

			if tt.expectErrMatch != "" {
				require.Error(t, err)
				assert.Contains(t, err.Error(), tt.expectErrMatch)

				return
			}

			require.NoError(t, err)
			assert.Equal(t, tt.expectURL, request.URL.String())
			assert.Equal(t, tt.event.HTTPMethod, request.Method)

			for key, value := range tt.expectHeader {
				assert.Equal(t, value, request.Header.Get(key))
			}

			body, err := io.ReadAll(request.Body)
			require.NoError(t, err)
			assert.Equal(t, tt.expectBody, string(body))
		})
	}
}

func TestLambdaHandler(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name           string
		event          events.APIGatewayProxyRequest
		handler        http.HandlerFunc
		expectStatus   int
		expectBody     string
		expectHeaders  map[string]string
		expectErrMatch string
	}{
		{
			name: "json response passes through",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodPost,
				Path:       "/contact/submit",
				Headers:    map[string]string{"Content-Type": "application/json"},
				Body:       `{"email":"visitor@example.com"}`,
			},
			handler: func(w http.ResponseWriter, _ *http.Request) {
				require.NoError(t, httpapi.WriteJSON(w, http.StatusOK, body{Success: true, Message: "sent"}))
			},
			expectStatus:  http.StatusOK,
			expectBody:    `{"success":true,"message":"sent"}`,
			expectHeaders: map[string]string{"Content-Type": httpapi.MediaTypeJSON},
		},
		{
			name: "handler reads the request body",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodPost,
				Path:       "/contact/submit",
				Headers:    map[string]string{"Content-Type": "application/json"},
				Body:       `{"email":"visitor@example.com","subject":"Session"}`,
			},
			handler: func(w http.ResponseWriter, r *http.Request) {
				var got submission

				if err := httpapi.DecodeJSON(r, &got, httpapi.MaxBodyBytes); err != nil {
					require.NoError(t, err)
				}

				w.WriteHeader(http.StatusCreated)
				_, err := w.Write([]byte(got.Subject))
				require.NoError(t, err)
			},
			expectStatus: http.StatusCreated,
			expectBody:   "Session",
		},
		{
			name: "error status is preserved",
			event: events.APIGatewayProxyRequest{
				HTTPMethod: http.MethodPost,
				Path:       "/contact/submit",
			},
			handler: func(w http.ResponseWriter, _ *http.Request) {
				require.NoError(t, httpapi.WriteJSON(w, http.StatusBadGateway, body{Success: false, Message: "failed"}))
			},
			expectStatus:  http.StatusBadGateway,
			expectBody:    `{"success":false,"message":"failed"}`,
			expectHeaders: map[string]string{"Content-Type": httpapi.MediaTypeJSON},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			response, err := httpapi.LambdaHandler(tt.handler)(t.Context(), tt.event)

			require.NoError(t, err)
			assert.Equal(t, tt.expectStatus, response.StatusCode)
			assert.Equal(t, tt.expectBody, response.Body)
			assert.False(t, response.IsBase64Encoded)

			for key, value := range tt.expectHeaders {
				assert.Equal(t, value, response.Headers[key])
			}
		})
	}
}

func TestLambdaHandlerBadEvent(t *testing.T) {
	handler := httpapi.LambdaHandler(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {}))

	_, err := handler(t.Context(), events.APIGatewayProxyRequest{
		HTTPMethod:      http.MethodPost,
		IsBase64Encoded: true,
		Body:            "not base64!",
	})

	require.Error(t, err)
	assert.Contains(t, err.Error(), "httpapi.NewRequest")
	assert.Contains(t, err.Error(), "base64.StdEncoding.DecodeString")
}

func TestRecorderDefaultStatus(t *testing.T) {
	handler := httpapi.LambdaHandler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, err := w.Write([]byte("ok"))
		require.NoError(t, err)
	}))

	response, err := handler(t.Context(), events.APIGatewayProxyRequest{
		HTTPMethod: http.MethodGet,
		Path:       "/",
	})

	require.NoError(t, err)
	assert.Equal(t, http.StatusOK, response.StatusCode)
	assert.Equal(t, "ok", response.Body)
}
