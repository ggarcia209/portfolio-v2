package main

import (
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	gomock "go.uber.org/mock/gomock"
	"go.uber.org/zap"

	"github.com/ggarcia209/portfolio-v2/backend/internal/contact"
	"github.com/ggarcia209/portfolio-v2/backend/pkg/sesmail/mocks"
)

func TestBuildHandler(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		env       map[string]string
		expectErr error
	}{
		{
			name: "both addresses set",
			env: map[string]string{
				contact.EnvarServiceEmailAddress: "service@example.com",
				contact.EnvarAdminEmailAddress:   "admin@example.com",
			},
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
				assert.Contains(t, err.Error(), "contact.LoadConfig")
				assert.Nil(t, handler)

				return
			}

			require.NoError(t, err)
			assert.Implements(t, (*http.Handler)(nil), handler)
		})
	}
}
