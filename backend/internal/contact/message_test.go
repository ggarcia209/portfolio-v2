package contact

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestMessageFor(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		statusCode int
		expect     string
	}{
		{
			name:       "success",
			statusCode: http.StatusOK,
			expect:     MessageSuccess,
		},
		{
			name:       "bad request",
			statusCode: http.StatusBadRequest,
			expect:     MessageInvalidRequest,
		},
		{
			name:       "payload too large",
			statusCode: http.StatusRequestEntityTooLarge,
			expect:     MessageBodyTooLarge,
		},
		{
			name:       "method not allowed",
			statusCode: http.StatusMethodNotAllowed,
			expect:     MessageMethodNotAllowed,
		},
		{
			name:       "unsupported media type",
			statusCode: http.StatusUnsupportedMediaType,
			expect:     MessageUnsupportedMediaType,
		},
		{
			name:       "rate limited",
			statusCode: http.StatusTooManyRequests,
			expect:     MessageTooManyRequests,
		},
		{
			name:       "bad gateway",
			statusCode: http.StatusBadGateway,
			expect:     MessageDeliveryFailed,
		},
		{
			name:       "an unmapped status falls back to the invalid request message",
			statusCode: http.StatusInternalServerError,
			expect:     MessageInvalidRequest,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.expect, messageFor(tt.statusCode))
		})
	}
}
