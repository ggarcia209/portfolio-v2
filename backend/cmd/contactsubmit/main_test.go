package main

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	gomock "go.uber.org/mock/gomock"
	"go.uber.org/zap"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/httpapi"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail/mocks"
)

func TestBuildHandler(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name         string
		env          map[string]string
		expectErr    error
		expectCaller string
	}{
		{
			name: "every variable set",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
				contact.EnvarAllowedOrigins:      "https://gcodes.io,https://www.gcodes.io",
			},
		},
		{
			name: "missing service address",
			env: map[string]string{
				contact.EnvarAdminEmailAddress: "admin@example.com",
				contact.EnvarAllowedOrigins:    "https://gcodes.io",
			},
			expectErr:    contact.ErrMissingFromAddress,
			expectCaller: "contact.LoadConfig",
		},
		{
			name: "missing admin address",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAllowedOrigins:      "https://gcodes.io",
			},
			expectErr:    contact.ErrMissingToAddress,
			expectCaller: "contact.LoadConfig",
		},
		{
			name: "missing origin list",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
			},
			expectErr:    contact.ErrMissingAllowedOrigins,
			expectCaller: "contact.LoadConfig",
		},
		{
			name: "wildcard origin is refused",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
				contact.EnvarAllowedOrigins:      "*",
			},
			expectErr:    httpapi.ErrWildcardOrigin,
			expectCaller: "httpapi.NewOriginList",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			ctrl := gomock.NewController(t)
			defer ctrl.Finish()

			sender := mocks.NewMockSender(ctrl)
			getenv := func(key string) string { return tt.env[key] }

			handler, err := buildHandler(getenv, sender, zap.NewNop().Sugar())

			if tt.expectErr != nil {
				assert.ErrorIs(t, err, tt.expectErr)
				assert.Contains(t, err.Error(), tt.expectCaller)
				assert.Nil(t, handler)

				return
			}

			require.NoError(t, err)
			assert.Implements(t, (*http.Handler)(nil), handler)
		})
	}
}
