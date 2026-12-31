package httpapi_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
)

type body struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
}

func TestWriteJSON(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name         string
		statusCode   int
		payload      any
		expectStatus int
		expectBody   string
	}{
		{
			name:         "success response",
			statusCode:   http.StatusOK,
			payload:      body{Success: true, Message: "sent"},
			expectStatus: http.StatusOK,
			expectBody:   `{"success":true,"message":"sent"}`,
		},
		{
			name:         "error response",
			statusCode:   http.StatusBadGateway,
			payload:      body{Success: false, Message: "failed"},
			expectStatus: http.StatusBadGateway,
			expectBody:   `{"success":false,"message":"failed"}`,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			recorder := httptest.NewRecorder()

			err := httpapi.WriteJSON(recorder, tt.statusCode, tt.payload)

			require.NoError(t, err)
			assert.Equal(t, tt.expectStatus, recorder.Code)
			assert.Equal(t, httpapi.MediaTypeJSON, recorder.Header().Get("Content-Type"))
			assert.JSONEq(t, tt.expectBody, recorder.Body.String())
		})
	}
}

func TestWriteJSONMarshalError(t *testing.T) {
	recorder := httptest.NewRecorder()

	err := httpapi.WriteJSON(recorder, http.StatusOK, make(chan int))

	assert.Error(t, err)
	assert.Contains(t, err.Error(), "json.Marshal")
	assert.False(t, recorder.Flushed)
	assert.Empty(t, recorder.Header().Get("Content-Type"))
	assert.Empty(t, recorder.Body.String())
}
